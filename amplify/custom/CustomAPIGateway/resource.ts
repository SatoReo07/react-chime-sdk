import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import { Construct } from 'constructs';
import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';

export interface CustomAPIGatewayProps {
  createMeetingFunction: lambda.IFunction;
  joinMeetingFunction: lambda.IFunction;
  startTranscriptionFunction: lambda.IFunction;
  streamTranslateFunction: lambda.IFunction;
}

export class CustomAPIGateway extends Construct {
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: CustomAPIGatewayProps) {
    super(scope, id);
    const api = new apigateway.RestApi(this, 'ChimeApi', {
      restApiName: 'Chime Meeting API',
      description: 'API for managing Chime meetings, transcription, and streaming translation',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'X-Amz-Date', 'Authorization', 'X-Api-Key'],
      },
    });

    // API Gateway resources and methods
    const meetings = api.root.addResource('meetings');
    meetings.addMethod('POST', new apigateway.LambdaIntegration(props.createMeetingFunction));
    
    const joinMeeting = meetings.addResource('join');
    joinMeeting.addMethod('POST', new apigateway.LambdaIntegration(props.joinMeetingFunction));
    
    const transcription = meetings.addResource('{meetingId}').addResource('transcription');
    transcription.addMethod('POST', new apigateway.LambdaIntegration(props.startTranscriptionFunction));

    // ストリーミング翻訳エンドポイント
    const translate = api.root.addResource('translate');
    translate.addMethod('POST', new apigateway.LambdaIntegration(props.streamTranslateFunction));

    // Output the API Gateway URL
    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: api.url,
      description: 'API Gateway URL',
    });

    this.api = api;
  }
}

// API Gateway

