const { ChimeSDKMeetings } = require('@aws-sdk/client-chime-sdk-meetings');

const client = new ChimeSDKMeetings({ region: process.env.REGION || 'us-east-1' });

export const handler = async (event) => {
  try {
    const { meetingId, externalUserId, name } = JSON.parse(event.body || '{}');
    
    if (!meetingId || !externalUserId) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
        },
        body: JSON.stringify({
          error: 'Missing required parameters: meetingId and externalUserId',
        }),
      };
    }

    // Create attendee
    const createAttendeeResponse = await client.createAttendee({
      MeetingId: meetingId,
      ExternalUserId: externalUserId,
    });

    const attendeeId = createAttendeeResponse.Attendee.AttendeeId;
    const attendee = createAttendeeResponse.Attendee;

    // Get meeting details
    const meetingResponse = await client.getMeeting({
      MeetingId: meetingId,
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
        attendeeId,
        attendee,
        meeting: meetingResponse.Meeting,
        message: 'Successfully joined meeting',
      }),
    };
  } catch (error) {
    console.error('Error joining meeting:', error);
    
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        error: 'Failed to join meeting',
        details: error.message,
      }),
    };
  }
};
