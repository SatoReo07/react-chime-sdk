import { defineFunction } from '@aws-amplify/backend';

// Lambda function for starting transcription
export const startTranscriptionFunction = defineFunction({
  name: 'start-transcription',
  entry: './handler.ts',
  timeoutSeconds: 300,
});