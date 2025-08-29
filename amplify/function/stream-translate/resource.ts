import { defineFunction } from '@aws-amplify/backend';

export const streamTranslateFunction = defineFunction({
  name: 'stream-translate',
  entry: './handler.ts',
  timeoutSeconds: 300,
  memoryMB: 256,
  environment: {
    REGION: 'ap-northeast-1',
  },
});
