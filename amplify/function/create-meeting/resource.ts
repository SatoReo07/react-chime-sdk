import { defineFunction } from '@aws-amplify/backend';

// Lambda function for creating meetings
export const createMeetingFunction = defineFunction({
  name: 'create-meeting',
  entry: './handler.ts',
  timeoutSeconds: 300,
});