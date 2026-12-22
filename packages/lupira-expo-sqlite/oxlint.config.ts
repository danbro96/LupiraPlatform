import { pure } from '@danbro96/lupira-config-oxlint';

export default pure({
  element: 'sqlite',
  allowModules: [
    'expo-sqlite',
    'node:sqlite',
  ],
});
