import { describe, expect, it, vi } from 'vitest';
import { openNodeDb } from '@danbro96/lupira-expo-sqlite/node';
import type { Db, Tx } from '@danbro96/lupira-expo-sqlite/types';
import { cmd, create, createHarness, HttpError, page, retitle, serverNote, titleIndex } from '../test/harness.ts';

describe('opening', () => {
  it('survives concurrent first use on a virgin database', async () => {
    const h = createHarness();
    const engine = h.engine();
    await Promise.all([engine.sync(), engine.enqueue(create(1, 'a')), engine.doc('note', 'a'), h.engine().doc('note', 'a')]);
    await engine.push();

    expect(await h.db.first('PRAGMA user_version')).toEqual({ user_version: 1 });
    expect(h.replayed).toEqual([cmd(1)]);
  });

  it('rebuilds a module index when its version changes', async () => {
    const h = createHarness();
    h.feeds.note.script.push(page('1', { changed: [serverNote('a', 'Alpha')] }));
    await h.engine().sync();
    h.events.length = 0;

    const upgraded = h.engine({ modules: h.modules(2) });
    await upgraded.doc('note', 'a');

    expect(await h.db.all('SELECT id, shout FROM note_titles')).toEqual([{ id: 'a', shout: 'ALPHA' }]);
    expect(h.events).toEqual([{ aggregate: 'note', ids: ['a'], origin: 'local' }]);

    h.events.length = 0;
    await h.engine({ modules: h.modules(2) }).doc('note', 'a');
    expect(h.events).toEqual([]);
  });

  it('drops pulled data on a cacheVersion bump but keeps queued ops and their effect', async () => {
    const h = createHarness();
    h.feeds.note.script.push(page('1', { changed: [serverNote('a', 'A'), serverNote('b', 'B')] }));
    await h.engine().sync();
    h.failures.set(cmd(1), new HttpError(0));
    const engine = h.engine();
    await engine.enqueue(retitle(1, 'a', 'Mine'));
    await engine.push();

    const bumped = h.engine({ cacheVersion: 2 });
    expect(await bumped.docs('note')).toEqual([]);
    expect(await h.titles()).toEqual([]);
    expect(await h.outbox()).toMatchObject([{ command_id: cmd(1) }]);

    h.feeds.note.script.push(page('7', { changed: [serverNote('a', 'A'), serverNote('b', 'B')] }));
    await bumped.sync();
    expect(h.feeds.note.calls.at(-1)).toBeNull();
    expect((await bumped.docs<{ title: string }, unknown>('note')).map((d) => d.state.doc.title)).toEqual(['Mine', 'B']);
  });
});

describe('reindex', () => {
  it('rewrites every visible doc into the index', async () => {
    const h = createHarness();
    const engine = h.engine();
    h.feeds.note.script.push(page('1', { changed: [serverNote('a', 'A'), serverNote('b', 'B')] }));
    await engine.sync();
    await h.db.run('DELETE FROM note_titles');

    await engine.reindex('note');

    expect(await h.titles()).toEqual([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }]);
  });

  it('runs the index DDL on the main connection, not inside an exclusive transaction', async () => {
    const db = openNodeDb();
    const onMain: string[] = [];
    const inExclusive: string[] = [];
    const spied: Db = {
      ...db,
      exec: (sql) => {
        onMain.push(sql);
        return db.exec(sql);
      },
      exclusive: <T,>(fn: (tx: Tx) => Promise<T>) => db.exclusive((tx) => fn({
        ...tx,
        exec: (sql) => {
          inExclusive.push(sql);
          return tx.exec(sql);
        },
      })),
    };
    const engine = createHarness(spied).engine();
    await engine.ready();
    onMain.length = 0;

    await engine.reindex('note');

    expect(onMain).toEqual([expect.stringContaining('DROP TABLE IF EXISTS note_titles;\nCREATE TABLE note_titles')]);
    expect(inExclusive).toEqual([]);
  });

  it('redoes a rebuild cut short before its rewrite commits on the next open', async () => {
    const h = createHarness();
    h.feeds.note.script.push(page('1', { changed: [serverNote('a', 'A')] }));
    await h.engine().sync();
    const crashing = h.modules();
    crashing[0] = { ...crashing[0], index: { ...titleIndex(), write: async () => { throw new Error('crash'); } } };

    await expect(h.engine({ modules: crashing }).reindex('note')).rejects.toThrow('crash');
    expect(await h.titles()).toEqual([]);

    await h.engine().ready();
    expect(await h.titles()).toEqual([{ id: 'a', title: 'A' }]);
  });
});

describe('wipe', () => {
  it('clears docs, outbox, cursors and index rows', async () => {
    const h = createHarness();
    const engine = h.engine();
    h.feeds.note.script.push(page('1', { changed: [serverNote('a', 'A')] }));
    await engine.sync();
    h.failures.set(cmd(1), new HttpError(0));
    await engine.enqueue(create(1, 'b'));
    await engine.push();

    await engine.wipe();

    expect(await engine.docs('note')).toEqual([]);
    expect(await h.outbox()).toEqual([]);
    expect(await h.titles()).toEqual([]);
    expect(await h.db.all('SELECT * FROM cursors')).toEqual([]);
    expect(engine.status.getSnapshot()).toMatchObject({ pending: 0, parked: 0 });
  });
});

describe('onChange', () => {
  it('fires after commit, once per aggregate per transaction, tagged with its origin', async () => {
    const h = createHarness();
    const engine = h.engine();
    h.failures.set(cmd(1), new HttpError(0));
    h.failures.set(cmd(2), new HttpError(0));
    await engine.enqueue([create(1, 'a'), create(2, 'L1', { aggregate: 'list' }), retitle(3, 'a', 'again')]);
    expect(h.events).toEqual([
      { aggregate: 'note', ids: ['a'], origin: 'local' },
      { aggregate: 'list', ids: ['L1'], origin: 'local' },
    ]);

    h.events.length = 0;
    h.feeds.note.script.push(page('1', { changed: [serverNote('x', 'X'), serverNote('y', 'Y')] }));
    await engine.sync();
    expect(h.events).toEqual([{ aggregate: 'note', ids: ['x', 'y'], origin: 'pull' }]);
  });

  it('stays quiet when a replay is acknowledged, since the visible doc is unchanged', async () => {
    const h = createHarness();
    const engine = h.engine();
    await engine.enqueue(create(1, 'a'));
    h.events.length = 0;
    await engine.push();
    expect(h.replayed).toEqual([cmd(1)]);
    expect(h.events).toEqual([]);
  });
});

describe('status', () => {
  it('notifies subscribers and returns to idle with lastSyncAt after a sync', async () => {
    const h = createHarness();
    const engine = h.engine();
    const phases: string[] = [];
    engine.status.subscribe(() => phases.push(engine.status.getSnapshot().phase));

    await engine.sync();

    expect(phases).toContain('push');
    expect(phases).toContain('pull');
    expect(engine.status.getSnapshot()).toMatchObject({ phase: 'idle', progress: null, lastSyncAt: h.clock, lastError: null });
  });

  it('runs the hooks around push and pull', async () => {
    const h = createHarness();
    const order: string[] = [];
    const engine = h.engine({
      hooks: {
        beforePush: async () => {
          order.push('beforePush');
        },
        afterPull: async () => {
          order.push('afterPull');
        },
      },
    });
    h.feeds.note.script.push(async () => (order.push('pull'), page('1')));
    const replay = h.replay;
    h.replay = async (o) => (order.push('push'), replay(o));
    await engine.enqueue(create(1, 'a'), { holdMs: 1 });
    h.clock += 1;

    await engine.sync();

    expect(order).toEqual(['beforePush', 'push', 'pull', 'afterPull']);
  });

  it.each(['beforePush', 'afterPull'] as const)('reports a throwing %s hook under its own phase', async (hook) => {
    const h = createHarness();
    const onFailure = vi.fn();
    const error = new Error('hook');
    const engine = h.engine({ onFailure, hooks: { [hook]: async () => { throw error; } } });
    h.feeds.note.script.push(page('1'));

    await engine.sync();

    expect(onFailure).toHaveBeenCalledExactlyOnceWith({ phase: hook, decision: expect.objectContaining({ outcome: 'park' }), error });
    expect(engine.status.getSnapshot()).toMatchObject({ phase: 'idle', lastError: 'client error: Error: hook' });
  });

  it('reports a drain started by enqueue that fails outside a replay', async () => {
    const db = openNodeDb();
    let broken = false;
    const error = new Error('disk I/O error');
    const h = createHarness({ ...db, first: (sql, params) => (broken ? Promise.reject(error) : db.first(sql, params)) });
    const onFailure = vi.fn();
    const engine = h.engine({ onFailure });
    h.replay = async () => {
      broken = true;
    };

    await engine.enqueue(create(1, 'a'));

    await vi.waitFor(() => expect(onFailure).toHaveBeenCalledExactlyOnceWith({ phase: 'push', decision: expect.objectContaining({ outcome: 'park' }), error }));
    expect(engine.status.getSnapshot().lastError).toBe('client error: Error: disk I/O error');
  });

  it('reports once when a sync joins a kicked drain that fails outside a replay', async () => {
    const db = openNodeDb();
    let broken = false;
    const error = new Error('disk I/O error');
    const h = createHarness({ ...db, first: (sql, params) => (broken ? Promise.reject(error) : db.first(sql, params)) });
    const onFailure = vi.fn();
    const engine = h.engine({ onFailure });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    h.replay = async () => {
      await gate;
      broken = true;
    };

    await engine.enqueue(create(1, 'a'));
    const syncing = engine.sync();
    await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    await syncing;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(onFailure).toHaveBeenCalledExactlyOnceWith({ phase: 'push', decision: expect.objectContaining({ outcome: 'park' }), error });
    expect(engine.status.getSnapshot()).toMatchObject({ phase: 'idle', lastError: 'client error: Error: disk I/O error', lastSyncAt: null });
    expect(h.feeds.note.calls).toEqual([]);
  });
});
