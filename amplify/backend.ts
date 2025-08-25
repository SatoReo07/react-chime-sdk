import { defineBackend } from '@aws-amplify/backend';
import { createMeetingFunction } from './function/create-meeting/resource'
import { joinMeetingFunction } from './function/join-meeting/resource'
import { startTranscriptionFunction } from './function/start-transcription/resource'
import * as iam from 'aws-cdk-lib/aws-iam';
import { Stack } from 'aws-cdk-lib';
import { CustomAPIGateway } from './custom/CustomAPIGateway/resource';

const backend = defineBackend({
  createMeetingFunction,
  joinMeetingFunction,
  startTranscriptionFunction,
  
});


// Lambda function permissions for Chime
const chimeStatement = new iam.PolicyStatement({
    effect: iam.Effect.ALLOW,
    actions: [
        'chime:CreateMeeting',
        'chime:CreateAttendee',
        'chime:StartMeetingTranscription',
        'chime:StopMeetingTranscription',
        'chime:DeleteMeeting',
        'chime:ListMeetings',
        'chime:GetMeeting',
        'chime:ListAttendees',
        'chime:GetAttendee',
    ],
    resources: ['*']
});

// Add Chime permissions to all Lambda functions
backend.createMeetingFunction.resources.lambda.addToRolePolicy(chimeStatement);
backend.joinMeetingFunction.resources.lambda.addToRolePolicy(chimeStatement);
backend.startTranscriptionFunction.resources.lambda.addToRolePolicy(chimeStatement);

const apigateway = new CustomAPIGateway(backend.createStack('CustomAPIGateway'), 'CustomAPIGateway', {
  createMeetingFunction: backend.createMeetingFunction.resources.lambda,
  joinMeetingFunction: backend.joinMeetingFunction.resources.lambda,
  startTranscriptionFunction: backend.startTranscriptionFunction.resources.lambda,
});


backend.addOutput({
  custom: {
      invokeBedrockFunctionName: backend.createMeetingFunction.resources.lambda.functionName,
      joinMeetingFunctionName: backend.joinMeetingFunction.resources.lambda.functionName,
      startTranscriptionFunctionName: backend.startTranscriptionFunction.resources.lambda.functionName,
      apiGatewayUrl: apigateway.api.url,
  },
});
