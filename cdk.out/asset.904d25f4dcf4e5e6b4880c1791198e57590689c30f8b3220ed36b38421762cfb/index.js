const { ChimeSDKMeetings } = require('@aws-sdk/client-chime-sdk-meetings');

const client = new ChimeSDKMeetings({ region: process.env.REGION || 'us-east-1' });

exports.handler = async (event) => {
  try {
    const { meetingId } = JSON.parse(event.body || '{}');
    const pathMeetingId = event.pathParameters?.meetingId;
    
    const targetMeetingId = meetingId || pathMeetingId;
    
    if (!targetMeetingId) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
        },
        body: JSON.stringify({
          error: 'Missing required parameter: meetingId',
        }),
      };
    }

    // Start meeting transcription
    await client.startMeetingTranscription({
      MeetingId: targetMeetingId,
      TranscriptionConfiguration: {
        EngineTranscribeSettings: {
          LanguageCode: 'ja-JP',
          PartialResultsStability: 'HIGH',
          ShowSpeakerLabels: true,
          MaxSpeakerLabels: 10,
          VocabularyName: '',
          VocabularyFilterName: '',
          VocabularyFilterMethod: 'REMOVE',
          LanguageModelName: '',
          EnablePartialResultsStabilization: true,
          PartialResultsStability: 'HIGH',
          ContentIdentificationType: 'PII',
          ContentRedactionType: 'PII',
          PiiEntityTypes: 'BANK_ACCOUNT_NUMBER,BANK_ROUTING,CREDIT_DEBIT_NUMBER,CREDIT_DEBIT_CVV,CREDIT_DEBIT_EXPIRY,PIN,EMAIL,ADDRESS,NAME,PHONE,SSN,ALL',
          LanguageOptions: 'ja-JP',
          PreferredLanguage: 'ja-JP',
        },
      },
    });

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        message: 'Transcription started successfully',
        meetingId: targetMeetingId,
      }),
    };
  } catch (error) {
    console.error('Error starting transcription:', error);
    
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        error: 'Failed to start transcription',
        details: error.message,
      }),
    };
  }
};
