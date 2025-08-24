// import { ChimeSDKMeetings } from '@aws-sdk/client-chime-sdk-meetings';

// API GatewayのベースURL（デプロイ後に更新）
const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://cfcen7aak6.execute-api.ap-northeast-1.amazonaws.com/prod/';

export interface Meeting {
  MeetingId: string;
  ExternalMeetingId: string;
  MediaRegion: string;
  MediaPlacement: {
    AudioHostUrl: string;
    AudioFallbackUrl: string;
    SignalingUrl: string;
    TurnControlUrl: string;
    ScreenDataUrl: string;
    ScreenViewingUrl: string;
    ScreenRecordingUrl: string;
    EventIngestionUrl: string;
  };
  MeetingFeatures: {
    Audio: {
      EchoReduction: string;
    };
    Video: {
      MaxResolution: string;
    };
    Content: {
      MaxResolution: string;
      MaxFrameRate: string;
    };
  };
}

export interface Attendee {
  AttendeeId: string;
  ExternalUserId: string;
  JoinToken: string;
}

export interface CreateMeetingRequest {
  title?: string;
  clientRequestId?: string;
}

export interface JoinMeetingRequest {
  meetingId: string;
  externalUserId: string;
  name?: string;
}

export interface StartTranscriptionRequest {
  meetingId: string;
}

export class ChimeService {
  // private client: ChimeSDKMeetings;

  // constructor(region: string = 'us-east-1') {
  //   this.client = new ChimeSDKMeetings({ region });
  // }

  // ミーティング作成
  async createMeeting(request: CreateMeetingRequest): Promise<{ meetingId: string; meeting: Meeting }> {
    try {
      const response = await fetch(`${API_BASE_URL}/meetings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`Failed to create meeting: ${response.statusText}`);
      }

      const data = await response.json();
      return {
        meetingId: data.meetingId,
        meeting: data.meeting,
      };
    } catch (error) {
      console.error('Error creating meeting:', error);
      throw error;
    }
  }

  // ミーティング参加
  async joinMeeting(request: JoinMeetingRequest): Promise<{ attendeeId: string; attendee: Attendee; meeting: Meeting }> {
    try {
      const response = await fetch(`${API_BASE_URL}/meetings/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`Failed to join meeting: ${response.statusText}`);
      }

      const data = await response.json();
      return {
        attendeeId: data.attendeeId,
        attendee: data.attendee,
        meeting: data.meeting,
      };
    } catch (error) {
      console.error('Error joining meeting:', error);
      throw error;
    }
    }

  // 文字起こし開始
  async startTranscription(request: StartTranscriptionRequest): Promise<{ message: string; meetingId: string }> {
    try {
      console.log('Starting transcription for meeting:', request.meetingId);
      console.log('API URL:', `${API_BASE_URL}/meetings/${request.meetingId}/transcription`);
      
      const response = await fetch(`${API_BASE_URL}/meetings/${request.meetingId}/transcription`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response body:', errorText);
        throw new Error(`Failed to start transcription: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      console.log('Success response:', data);
      return {
        message: data.message,
        meetingId: data.meetingId,
      };
    } catch (error) {
      console.error('Error starting transcription:', error);
      throw error;
    }
  }

  // 注意: ブラウザ環境ではAWS SDKを直接使用しない
  // セキュリティ上の理由から、すべての操作はAPI Gateway経由で行う
}

export default ChimeService;
