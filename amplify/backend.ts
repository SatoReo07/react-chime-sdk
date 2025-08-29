import { defineBackend } from '@aws-amplify/backend';
import { createMeetingFunction } from './function/create-meeting/resource'
import { joinMeetingFunction } from './function/join-meeting/resource'
import { startTranscriptionFunction } from './function/start-transcription/resource'
import { streamTranslateFunction } from './function/stream-translate/resource'
import * as iam from 'aws-cdk-lib/aws-iam';
import { Stack } from 'aws-cdk-lib';
import { CustomAPIGateway } from './custom/CustomAPIGateway/resource';

const backend = defineBackend({
  createMeetingFunction,
  joinMeetingFunction,
  startTranscriptionFunction,
  streamTranslateFunction,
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

// Lambda function permissions for Translate and EventBridge
const translateStatement = new iam.PolicyStatement({
    effect: iam.Effect.ALLOW,
    actions: [
        'translate:TranslateText',
        'translate:DetectLanguage',
        'events:PutEvents',
    ],
    resources: ['*']
});

// Add Chime permissions to all Lambda functions
backend.createMeetingFunction.resources.lambda.addToRolePolicy(chimeStatement);
backend.joinMeetingFunction.resources.lambda.addToRolePolicy(chimeStatement);
backend.startTranscriptionFunction.resources.lambda.addToRolePolicy(chimeStatement);

// Add Translate and EventBridge permissions to stream translate function
backend.streamTranslateFunction.resources.lambda.addToRolePolicy(translateStatement);

const apigateway = new CustomAPIGateway(backend.createStack('CustomAPIGateway'), 'CustomAPIGateway', {
  createMeetingFunction: backend.createMeetingFunction.resources.lambda,
  joinMeetingFunction: backend.joinMeetingFunction.resources.lambda,
  startTranscriptionFunction: backend.startTranscriptionFunction.resources.lambda,
  streamTranslateFunction: backend.streamTranslateFunction.resources.lambda,
});

backend.addOutput({
  custom: {
      invokeBedrockFunctionName: backend.createMeetingFunction.resources.lambda.functionName,
      joinMeetingFunctionName: backend.joinMeetingFunction.resources.lambda.functionName,
      startTranscriptionFunctionName: backend.startTranscriptionFunction.resources.lambda.functionName,
      streamTranslateFunctionName: backend.streamTranslateFunction.resources.lambda.functionName,
      apiGatewayUrl: apigateway.api.url,
  },
});
