import { setAuthPort, type AuthPort } from '@danbro96/lupira-http/authPort';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { decodeJwt, type OidcClient, type RefreshError, type TokenSet } from './oidc.ts';
import { REFRESH_MARGIN_MS, createTokenRefresher, secureSessionStore } from './tokenSession.ts';

export type AuthMode = 'oidc' | 'dev';

export interface AuthUser {
  /** Email when the token carries one, else the OIDC subject. */
  sub: string;
  name?: string;
}

export interface AuthState {
  /** Hydration gate: the app renders nothing until the persisted session is loaded and, if due, refreshed. */
  loaded: boolean;
  apiUrl: string;
  authMode: AuthMode;
  token: string | null;
  refreshToken: string | null;
  /** Epoch ms; 0 = no session. */
  expiresAt: number;
  user: AuthUser | null;
}

export interface AuthActions {
  load(): Promise<void>;
  /** Clears the session: a token minted for one backend is meaningless against another. */
  setBackend(urls: Record<string, string>, authMode: AuthMode): Promise<void>;
  setSession(tokens: TokenSet): Promise<void>;
  /** `reason: 'expired'` = the refresher dropped the session; a deliberate sign-out passes none. */
  clearSession(opts?: { reason?: 'expired' }): Promise<void>;
  refreshIfNeeded(opts?: { force?: boolean; sentToken?: string }): Promise<string | null>;
  isAuthenticated(): boolean;
  /** Fires on a sign-in and on switching to the dev backend; returns the unsubscribe. */
  onSignIn(cb: () => void): () => void;
  /** Fires after every `clearSession`, whatever the reason; returns the unsubscribe. */
  onSignOut(cb: () => void): () => void;
  /** Refreshes on foregrounding and just before expiry while active; returns the stop. */
  startAutoRefresh(): () => void;
}

export type AuthStore = AuthState & AuthActions;

export interface AuthStoreOptions<X extends object> {
  /** SecureStore key prefix: `<prefix>.token|refreshToken|expiresAt|idToken|userSub|userName|lastSub|apiUrl|authMode`. */
  keyPrefix: string;
  /** Overrides for installs that already hold these values under other keys. */
  storageKeys?: { apiUrl?: string; authMode?: string };
  defaultApiUrl: string;
  defaultAuthMode: AuthMode;
  oidc: Pick<OidcClient, 'refreshTokens'>;
  log?: (tag: string, detail: string) => void;
  /** Awaited before a sign-in as a different account than the last one lands; a throw aborts the sign-in. */
  onAccountChange?(prevSub: string | null, nextSub: string): Promise<void> | void;
  /** Awaited while the session is still live, so a final authenticated call can go out. */
  beforeSignOut?(reason?: 'expired'): Promise<void> | void;
  onDefinitiveFailure?(e: RefreshError): void;
  /** Awaited inside `load()` before `loaded` flips; hydrates `extend` state. */
  onLoad?(): Promise<void>;
  /** `extend` state read from the session's tokens, `null` without a session; applied on load, sign-in, refresh and sign-out. */
  deriveFromTokens?(tokens: TokenSet | null): Partial<X>;
  extend?(set: StoreApi<AuthStore & X>['setState'], get: () => AuthStore & X): X;
}

// A hanging network must not hold the app behind its hydration gate; the refresh finishes in the background.
const LOAD_REFRESH_WAIT_MS = 3_000;

async function settleWithin(work: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([work, new Promise((resolve) => (timer = setTimeout(resolve, ms)))]);
  clearTimeout(timer);
}

const claim = (claims: Record<string, unknown>, ...names: string[]): string | undefined =>
  names.map((n) => claims[n]).find((v): v is string => typeof v === 'string');

function userFrom(accessToken: string): AuthUser | null {
  const claims = decodeJwt(accessToken);
  const sub = claim(claims, 'email', 'preferred_username', 'sub');
  return sub ? { sub, name: claim(claims, 'name', 'given_name') } : null;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The lupira-http AuthPort over an auth store; apps with a wider port spread it into theirs. */
export function toAuthPort(getState: () => AuthStore): AuthPort {
  return {
    getApiUrl: () => getState().apiUrl,
    getToken: () => (getState().authMode === 'dev' ? null : getState().token),
    refresh: (force, sentToken) => getState().refreshIfNeeded({ force, sentToken }),
    onSignIn: (cb) => getState().onSignIn(cb),
    onSignOut: (cb) => getState().onSignOut(cb),
  };
}

/** The app's session store; registers itself as the lupira-http AuthPort. */
export function createAuthStore<X extends object = object>(options: AuthStoreOptions<X>): UseBoundStore<StoreApi<AuthStore & X>> {
  const { keyPrefix, defaultApiUrl, defaultAuthMode, log = () => {} } = options;
  const keys = {
    apiUrl: options.storageKeys?.apiUrl ?? `${keyPrefix}.apiUrl`,
    authMode: options.storageKeys?.authMode ?? `${keyPrefix}.authMode`,
    idToken: `${keyPrefix}.idToken`,
    userSub: `${keyPrefix}.userSub`,
    userName: `${keyPrefix}.userName`,
    lastSub: `${keyPrefix}.lastSub`,
  };
  const sessionStore = secureSessionStore(keyPrefix);
  const put = (key: string, value: string | undefined) =>
    value ? SecureStore.setItemAsync(key, value) : SecureStore.deleteItemAsync(key);
  const signInListeners = new Set<() => void>();
  const notifySignIn = () => signInListeners.forEach((cb) => cb());
  const signOutListeners = new Set<() => void>();
  const notifySignOut = () => signOutListeners.forEach((cb) => cb());
  // Outlives sign-out so a same-account re-login keeps the local data.
  let lastSub: string | null = null;
  // Storage lags memory after a rotation, so a second hydration could restore a rotated-out refresh token.
  let loading: Promise<void> | null = null;
  let idToken: string | undefined;

  const useAuth = create<AuthStore & X>()((set, get, api) => {
    const setAuth = set as (partial: Partial<AuthState>) => void;
    const applySession = set as (partial: Partial<AuthState> & Partial<X>) => void;
    const derive = (t: TokenSet | null): Partial<X> => options.deriveFromTokens?.(t) ?? {};
    const hydrate = async () => {
      const [apiUrl, authMode, userSub, userName, storedLastSub, storedIdToken, session] = await Promise.all([
        SecureStore.getItemAsync(keys.apiUrl),
        SecureStore.getItemAsync(keys.authMode),
        SecureStore.getItemAsync(keys.userSub),
        SecureStore.getItemAsync(keys.userName),
        SecureStore.getItemAsync(keys.lastSub),
        SecureStore.getItemAsync(keys.idToken),
        sessionStore.load(),
        options.onLoad?.(),
      ]);
      // An install signed in before lastSub existed adopts its account instead of announcing a change.
      lastSub = storedLastSub ?? userSub;
      if (!storedLastSub && userSub) {
        await SecureStore.setItemAsync(keys.lastSub, userSub).catch((e: unknown) => log('auth:persist-error', message(e)));
      }
      idToken = storedIdToken || undefined;
      applySession({
        ...derive(session.token ? { accessToken: session.token, idToken } : null),
        apiUrl: apiUrl || defaultApiUrl,
        // 'none' is the pre-rename value of 'dev'.
        authMode: authMode === 'none' ? 'dev' : ((authMode as AuthMode | null) ?? defaultAuthMode),
        token: session.token,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
        user: userSub ? { sub: userSub, name: userName || undefined } : null,
      });
      const refreshing = get()
        .refreshIfNeeded()
        .catch((e: unknown) => log('auth:refresh-error', message(e)));
      await settleWithin(refreshing, LOAD_REFRESH_WAIT_MS);
      setAuth({ loaded: true });
    };
    const base: AuthStore = {
      loaded: false,
      apiUrl: defaultApiUrl,
      authMode: defaultAuthMode,
      token: null,
      refreshToken: null,
      expiresAt: 0,
      user: null,

      load() {
        loading ??= hydrate().catch((e: unknown) => {
          loading = null;
          throw e;
        });
        return loading;
      },

      async setBackend(urls, authMode) {
        await get().clearSession();
        setAuth({ apiUrl: urls.api, authMode });
        await Promise.all([SecureStore.setItemAsync(keys.apiUrl, urls.api), SecureStore.setItemAsync(keys.authMode, authMode)]);
        log('auth', `backend → ${urls.api} (${authMode})`);
        if (authMode === 'dev') notifySignIn();
      },

      async setSession(t) {
        const signingIn = get().token === null;
        const user = userFrom(t.accessToken) ?? get().user;
        const accountChanged = user !== null && user.sub !== lastSub;
        if (accountChanged) {
          await options.onAccountChange?.(lastSub, user.sub);
          lastSub = user.sub;
        }
        const expiresAt = Date.now() + (t.expiresIn ?? 3600) * 1000;
        const refreshToken = t.refreshToken ?? get().refreshToken;
        idToken = t.idToken ?? (accountChanged ? undefined : idToken);
        // In-memory first: a rotated refresh token must survive a persistence failure or the session is stranded.
        applySession({ ...derive({ ...t, idToken }), token: t.accessToken, refreshToken, expiresAt, user });
        try {
          await Promise.all([
            sessionStore.save({ token: t.accessToken, refreshToken, expiresAt }),
            put(keys.idToken, idToken),
            put(keys.userSub, user?.sub),
            put(keys.userName, user?.name),
            accountChanged ? SecureStore.setItemAsync(keys.lastSub, user.sub) : undefined,
          ]);
        } catch (e) {
          log('auth:persist-error', message(e));
        }
        if (signingIn) notifySignIn();
      },

      async clearSession(opts) {
        await options.beforeSignOut?.(opts?.reason);
        applySession({ ...derive(null), token: null, refreshToken: null, expiresAt: 0, user: null });
        idToken = undefined;
        try {
          await Promise.all([
            sessionStore.clear(),
            SecureStore.deleteItemAsync(keys.idToken),
            SecureStore.deleteItemAsync(keys.userSub),
            SecureStore.deleteItemAsync(keys.userName),
          ]);
        } catch (e) {
          log('auth:persist-error', message(e));
        }
        notifySignOut();
      },

      refreshIfNeeded(opts) {
        return get().authMode === 'dev' ? Promise.resolve(get().token) : refresh(opts);
      },

      isAuthenticated() {
        const s = get();
        return s.authMode === 'dev' || s.token !== null;
      },

      onSignIn(cb) {
        signInListeners.add(cb);
        return () => signInListeners.delete(cb);
      },

      onSignOut(cb) {
        signOutListeners.add(cb);
        return () => signOutListeners.delete(cb);
      },

      startAutoRefresh() {
        let timer: ReturnType<typeof setTimeout> | undefined;
        // iOS can report 'unknown' before the first change event, so only 'background' counts as inactive.
        let foreground = AppState.currentState !== 'background';
        const refreshNow = () => {
          get()
            .refreshIfNeeded()
            .catch((e: unknown) => log('auth:refresh-error', message(e)));
        };
        const arm = () => {
          clearTimeout(timer);
          const { token, expiresAt } = get();
          if (foreground && token) timer = setTimeout(refreshNow, Math.max(0, expiresAt - REFRESH_MARGIN_MS - Date.now()));
        };
        const appState = AppState.addEventListener('change', (next) => {
          foreground = next !== 'background';
          arm();
        });
        const unsubscribe = api.subscribe((s, prev) => {
          if (s.expiresAt !== prev.expiresAt || s.token !== prev.token) arm();
        });
        arm();
        return () => {
          appState.remove();
          unsubscribe();
          clearTimeout(timer);
        };
      },
    };
    return { ...base, ...(options.extend?.(set, get) as X) };
  });

  const refresh = createTokenRefresher({
    read: () => {
      const { token, refreshToken, expiresAt } = useAuth.getState();
      return { token, refreshToken, expiresAt };
    },
    refreshTokens: (refreshToken) => options.oidc.refreshTokens(refreshToken),
    apply: (t) => useAuth.getState().setSession(t),
    signOut: () => useAuth.getState().clearSession({ reason: 'expired' }),
    log,
    onDefinitiveFailure: options.onDefinitiveFailure,
  });

  setAuthPort(toAuthPort(useAuth.getState));
  return useAuth;
}
