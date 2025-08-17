import { ChimeSDKMeetings } from '@aws-sdk/client-chime-sdk-meetings';

// API GatewayのベースURL（デプロイ後に更新）
const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://63wg4jyx3j.execute-api.ap-northeast-1.amazonaws.com/prod';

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
  private client: ChimeSDKMeetings;

  constructor(region: string = 'us-east-1') {
    this.client = new ChimeSDKMeetings({ region });
  }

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

  // 直接Chime SDKを使用してミーティング作成（フォールバック用）
  async createMeetingDirect(request: CreateMeetingRequest): Promise<{ meetingId: string; meeting: Meeting }> {
    try {
      const createMeetingResponse = await this.client.createMeeting({
        MediaRegion: 'us-east-1',
        ExternalMeetingId: request.title || `Meeting-${Date.now()}`,
        MeetingFeatures: {
          Audio: {
            EchoReduction: 'AVAILABLE',
          },
          Video: {
            MaxResolution: 'HD',
          },
          Content: {
            MaxResolution: 'FHD',
          },
        },
      });

      const meetingId = createMeetingResponse.Meeting!.MeetingId!;
      const meeting = createMeetingResponse.Meeting! as Meeting;

      return { meetingId, meeting };
    } catch (error) {
      console.error('Error creating meeting directly:', error);
      throw error;
    }
  }

  // 直接Chime SDKを使用してアテンダー作成（フォールバック用）
  async createAttendeeDirect(meetingId: string, externalUserId: string): Promise<{ attendeeId: string; attendee: Attendee }> {
    try {
      const createAttendeeResponse = await this.client.createAttendee({
        MeetingId: meetingId,
        ExternalUserId: externalUserId,
      });

      const attendeeId = createAttendeeResponse.Attendee!.AttendeeId!;
      const attendee = createAttendeeResponse.Attendee! as Attendee;

      return { attendeeId, attendee };
    } catch (error) {
      console.error('Error creating attendee directly:', error);
      throw error;
    }
  }

  // 直接Chime SDKを使用して文字起こし開始（フォールバック用）
  async startTranscriptionDirect(meetingId: string): Promise<void> {
    try {
      await this.client.startMeetingTranscription({
        MeetingId: meetingId,
        TranscriptionConfiguration: {
          EngineTranscribeSettings: {
            LanguageCode: 'ja-JP',
            PartialResultsStability: 'high',
            VocabularyFilterMethod: 'remove',
            EnablePartialResultsStabilization: true,
            ContentIdentificationType: 'PII',
            ContentRedactionType: 'PII',
            PiiEntityTypes: 'BANK_ACCOUNT_NUMBER,BANK_ROUTING,CREDIT_DEBIT_NUMBER,CREDIT_DEBIT_CVV,CREDIT_DEBIT_EXPIRY,PIN,EMAIL,ADDRESS,NAME,PHONE,SSN,ALL',
            LanguageOptions: 'ja-JP',
            PreferredLanguage: 'ja-JP',
          },
        },
      });
    } catch (error) {
      console.error('Error starting transcription directly:', error);
      throw error;
    }
  }
}

export default ChimeService;
