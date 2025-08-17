#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as logs from 'aws-cdk-lib/aws-logs';

export class ReactChimeCdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // IAM Role for Lambda functions
    const lambdaRole = new iam.Role(this, 'ChimeLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    // Add Chime permissions
    lambdaRole.addToPolicy(new iam.PolicyStatement({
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
      resources: ['*'],
    }));

    // Lambda function for creating meetings
    const createMeetingFunction = new lambda.Function(this, 'CreateMeetingFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/create-meeting'),
      role: lambdaRole,
      environment: {
        REGION: this.region,
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
    });

    // Lambda function for joining meetings
    const joinMeetingFunction = new lambda.Function(this, 'JoinMeetingFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/join-meeting'),
      role: lambdaRole,
      environment: {
        REGION: this.region,
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
    });

    // Lambda function for starting transcription
    const startTranscriptionFunction = new lambda.Function(this, 'StartTranscriptionFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/start-transcription'),
      role: lambdaRole,
      environment: {
        REGION: this.region,
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
    });

    // API Gateway
    const api = new apigateway.RestApi(this, 'ChimeApi', {
      restApiName: 'Chime Meeting API',
      description: 'API for managing Chime meetings and transcription',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'X-Amz-Date', 'Authorization', 'X-Api-Key'],
      },
    });

    // API Gateway resources and methods
    const meetings = api.root.addResource('meetings');
    meetings.addMethod('POST', new apigateway.LambdaIntegration(createMeetingFunction));
    
    const joinMeeting = meetings.addResource('join');
    joinMeeting.addMethod('POST', new apigateway.LambdaIntegration(joinMeetingFunction));
    
    const transcription = meetings.addResource('{meetingId}').addResource('transcription');
    transcription.addMethod('POST', new apigateway.LambdaIntegration(startTranscriptionFunction));

    // Output the API Gateway URL
    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: api.url,
      description: 'API Gateway URL',
    });
  }
}

const app = new cdk.App();
new ReactChimeCdkStack(app, 'ReactChimeCdkStack', {
  env: { 
    account: process.env.CDK_DEFAULT_ACCOUNT, 
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1' 
  },
});
