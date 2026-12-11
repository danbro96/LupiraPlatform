import { vitestConfig } from '@danbro96/lupira-config-ts/vitest';

export default vitestConfig({ include: ['packages/*/src/**/*.test.ts'], setupFiles: ['scripts/temporal-setup.ts'] });
