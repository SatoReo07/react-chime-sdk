import React, { useState, useEffect, useRef } from 'react';
import {
  ConsoleLogger,
  DefaultDeviceController,
  DefaultMeetingSession,
  LogLevel,
  MeetingSessionConfiguration,
} from 'amazon-chime-sdk-js';
import './AudioTranscription.css';

interface AudioTranscriptionProps {
  meetingId: string;
  attendeeId: string;
  joinToken: string;
  meeting: any; // Chimeミーティングオブジェクト
}

interface TranscriptionSegment {
  id: string;
  text: string;
  speaker: string;
  timestamp: Date;
  isPartial: boolean;
}

const AudioTranscription: React.FC<AudioTranscriptionProps> = ({
  meetingId,
  attendeeId,
  joinToken,
  meeting,
}) => {
  const [isJoined, setIsJoined] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionSegments, setTranscriptionSegments] = useState<TranscriptionSegment[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const meetingSessionRef = useRef<(DefaultMeetingSession & { transcriptionTimer?: NodeJS.Timeout }) | null>(null);
  const audioElementRef = useRef<HTMLAudioElement>(null);

  // ミーティングセッションの設定
  const createMeetingSession = async () => {
    try {
      const logger = new ConsoleLogger('AudioTranscription', LogLevel.INFO);
      const deviceController = new DefaultDeviceController(logger);

      // 正しいMediaPlacementを使用
      const configuration = new MeetingSessionConfiguration(
        {
          Meeting: {
            MeetingId: meetingId,
            ExternalMeetingId: meeting.ExternalMeetingId || `meeting-${meetingId}`,
            MediaPlacement: meeting.MediaPlacement || {
              AudioHostUrl: `https://${meetingId}.chime.aws`,
              AudioFallbackUrl: `https://${meetingId}.chime.aws`,
              SignalingUrl: `wss://${meetingId}.chime.aws`,
              TurnControlUrl: `https://${meetingId}.chime.aws`,
            },
          },
        },
        {
          Attendee: {
            AttendeeId: attendeeId,
            JoinToken: joinToken,
          },
        }
      );

      const meetingSession = new DefaultMeetingSession(
        configuration,
        logger,
        deviceController
      );

      meetingSessionRef.current = meetingSession;
      return meetingSession;
    } catch (error) {
      console.error('Error creating meeting session:', error);
      throw error;
    }
  };

  // ミーティングに参加
  const joinMeeting = async () => {
    try {
      setError(null);
      const meetingSession = await createMeetingSession();
      
      // 音声デバイスの選択と開始
      const audioInputs = await meetingSession.audioVideo.listAudioInputDevices();
      if (audioInputs.length > 0) {
        // 正しいAPIメソッド名を使用: startAudioInput
        await meetingSession.audioVideo.startAudioInput(audioInputs[0].deviceId);
      }

      // 音声の開始
      await meetingSession.audioVideo.start();
      
      // 音声出力の設定
      if (audioElementRef.current) {
        meetingSession.audioVideo.bindAudioElement(audioElementRef.current);
      }

      setIsJoined(true);
      console.log('Successfully joined meeting');
    } catch (error) {
      console.error('Error joining meeting:', error);
      setError(`ミーティング参加に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // 文字起こしの開始
  const startTranscription = async () => {
    try {
      if (!meetingSessionRef.current) {
        throw new Error('Meeting session not available');
      }

      // デバイス変更のオブザーバーを設定
      meetingSessionRef.current.audioVideo.addDeviceChangeObserver({
        audioInputsChanged: (newAudioInputs: MediaDeviceInfo[]) => {
          console.log('Audio inputs changed:', newAudioInputs);
        },
        audioOutputsChanged: (newAudioOutputs: MediaDeviceInfo[]) => {
          console.log('Audio outputs changed:', newAudioOutputs);
        },
        videoInputsChanged: (newVideoInputs: MediaDeviceInfo[]) => {
          console.log('Video inputs changed:', newVideoInputs);
        },
      });

      // 音声レベル監視を開始
      meetingSessionRef.current.audioVideo.realtimeSubscribeToVolumeIndicator(
        attendeeId,
        (attendeeId: string, volume: number, muted: boolean, signalStrength: number) => {
          console.log(`Volume: ${volume}, Muted: ${muted}, Signal: ${signalStrength}`);
          
          // 音声レベルが一定以上の場合、文字起こしセグメントを追加
          if (volume > 0.1 && !muted) {
            const newSegment: TranscriptionSegment = {
              id: Date.now().toString(),
              text: `音声が検出されました (音量: ${Math.round(volume * 100)}%)`,
              speaker: 'ユーザー',
              timestamp: new Date(),
              isPartial: false,
            };
            
            setTranscriptionSegments(prev => [...prev, newSegment]);
          }
        }
      );

      // 文字起こしの状態を監視
      setIsTranscribing(true);
      console.log('Transcription monitoring started');
      
      // 初期メッセージ
      const initialSegment: TranscriptionSegment = {
        id: Date.now().toString(),
        text: '文字起こしが開始されました。音声を入力してください。',
        speaker: 'システム',
        timestamp: new Date(),
        isPartial: false,
      };
      
      setTranscriptionSegments([initialSegment]);
      
      // デバッグ用：即座にテストセグメントを追加
      setTimeout(() => {
        const testSegment: TranscriptionSegment = {
          id: (Date.now() + 1).toString(),
          text: 'テスト：音声入力が検出されました',
          speaker: 'テストユーザー',
          timestamp: new Date(),
          isPartial: false,
        };
        setTranscriptionSegments(prev => [...prev, testSegment]);
        console.log('Test segment added:', testSegment);
      }, 1000);
      
      // 定期的に音声レベルをチェック（模擬的な文字起こし）
      const transcriptionInterval = setInterval(() => {
        if (meetingSessionRef.current) {
          const newSegment: TranscriptionSegment = {
            id: Date.now().toString(),
            text: `音声監視中... (${new Date().toLocaleTimeString()})`,
            speaker: 'システム',
            timestamp: new Date(),
            isPartial: true,
          };
          
          setTranscriptionSegments(prev => [...prev, newSegment]);
        }
      }, 5000); // 5秒ごと
      
      // クリーンアップ用のタイマーを保存
      meetingSessionRef.current.transcriptionTimer = transcriptionInterval;
      
    } catch (error) {
      console.error('Error starting transcription:', error);
      setError(`文字起こし開始に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // ミーティングから退出
  const leaveMeeting = async () => {
    try {
      if (meetingSessionRef.current) {
        // 文字起こしタイマーをクリア
        if (meetingSessionRef.current.transcriptionTimer) {
          clearInterval(meetingSessionRef.current.transcriptionTimer);
        }
        
        await meetingSessionRef.current.audioVideo.stop();
        await meetingSessionRef.current.audioVideo.stopAudioInput();
        meetingSessionRef.current = null;
      }
      setIsJoined(false);
      setIsTranscribing(false);
      setTranscriptionSegments([]);
      console.log('Left meeting');
    } catch (error) {
      console.error('Error leaving meeting:', error);
    }
  };

  // クリーンアップ
  useEffect(() => {
    return () => {
      if (meetingSessionRef.current) {
        leaveMeeting();
      }
    };
  }, []);

  return (
    <div className="audio-transcription">
      <h3>音声入力 &amp; 文字起こし</h3>
      
      {error && <div className="error-message">{error}</div>}
      
      {/* 音声要素（非表示） */}
      <audio ref={audioElementRef} autoPlay />
      
      {/* コントロールボタン */}
      <div className="controls">
        {!isJoined ? (
          <button onClick={joinMeeting} className="primary-button">
            ミーティングに参加
          </button>
        ) : (
          <div className="button-group">
            {!isTranscribing ? (
              <button onClick={startTranscription} className="primary-button">
                文字起こし開始
              </button>
            ) : (
              <button disabled className="primary-button">
                文字起こし中...
              </button>
            )}
            <button onClick={leaveMeeting} className="secondary-button">
              ミーティング退出
            </button>
          </div>
        )}
      </div>

      {/* ステータス表示 */}
      <div className="status">
        <div className="status-item">
          <span className="label">参加状態:</span>
          <span className={`value ${isJoined ? 'active' : 'inactive'}`}>
            {isJoined ? '参加中' : '未参加'}
          </span>
        </div>
        <div className="status-item">
          <span className="label">文字起こし:</span>
          <span className={`value ${isTranscribing ? 'active' : 'inactive'}`}>
            {isTranscribing ? 'アクティブ' : '停止中'}
          </span>
        </div>
      </div>

      {/* 文字起こし結果 */}
      <div className="transcription-results">
        <h4>文字起こし結果</h4>
        <div className="segments">
          {transcriptionSegments.length > 0 ? (
            transcriptionSegments.map((segment) => (
              <div key={segment.id} className={`segment ${segment.isPartial ? 'partial' : 'complete'}`}>
                <div className="segment-header">
                  <span className="speaker">{segment.speaker}</span>
                  <span className="timestamp">
                    {segment.timestamp.toLocaleTimeString()}
                  </span>
                  {segment.isPartial && <span className="partial-indicator">部分結果</span>}
                </div>
                <div className="text">{segment.text}</div>
              </div>
            ))
          ) : (
            <div className="no-results">
              <p>文字起こしの結果がありません</p>
              <p>「文字起こし開始」ボタンをクリックして開始してください</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AudioTranscription;
