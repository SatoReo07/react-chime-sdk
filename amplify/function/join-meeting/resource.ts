import { defineFunction } from '@aws-amplify/backend';

// Lambda function for joining meetings
export const joinMeetingFunction = defineFunction({
  name: 'join-meeting',
  entry: './handler.ts',
  timeoutSeconds: 300,
});