const { ChimeSDKMeetings } = require('@aws-sdk/client-chime-sdk-meetings');

const client = new ChimeSDKMeetings({ region: process.env.REGION || 'us-east-1' });

export const handler = async (event) => {
  try {
    const { title, clientRequestId } = JSON.parse(event.body || '{}');
    
    // Create meeting
    const createMeetingResponse = await client.createMeeting({
      ClientRequestId: clientRequestId || `meeting-${Date.now()}`,
      MediaRegion: process.env.REGION || 'us-east-1',
      ExternalMeetingId: title || `Meeting-${Date.now()}`,
      MeetingFeatures: {
        Audio: {
          EchoReduction: 'AVAILABLE',
        },
        Video: {
          MaxResolution: 'HD',
        },
        Content: {
          MaxResolution: 'FHD',
          MaxFrameRate: '30fps',
        },
      },
    });

    const meetingId = createMeetingResponse.Meeting.MeetingId;
    const meeting = createMeetingResponse.Meeting;

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        meetingId,
        meeting,
        message: 'Meeting created successfully',
      }),
    };
  } catch (error) {
    console.error('Error creating meeting:', error);
    
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        error: 'Failed to create meeting',
        details: error.message,
      }),
    };
  }
};
