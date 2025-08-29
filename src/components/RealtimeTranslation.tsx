import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ConsoleLogger,
  DefaultDeviceController,
  DefaultMeetingSession,
  LogLevel,
  MeetingSessionConfiguration,
  TranscriptionStatus,
  TranscriptionStatusType,
} from 'amazon-chime-sdk-js';
import RealtimeTranslationService, { 
  RealtimeTranslationSegment, 
  TranslationProgress 
} from '../services/realtimeTranslateService';
import { SUPPORTED_LANGUAGES, getLanguageName } from '../services/translateService';
import './RealtimeTranslation.css';

interface RealtimeTranslationProps {
  meetingId: string;
  attendeeId: string;
  joinToken: string;
  meeting: any;
}

interface TranscriptionSegment {
  id: string;
  text: string;
  speaker: string;
  timestamp: Date;
  isPartial: boolean;
  translation?: RealtimeTranslationSegment;
  isTranslating?: boolean;
  confidence?: number;
}

const RealtimeTranslation: React.FC<RealtimeTranslationProps> = ({
  meetingId,
  attendeeId,
  joinToken,
  meeting,
}) => {
  const [isJoined, setIsJoined] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionSegments, setTranscriptionSegments] = useState<TranscriptionSegment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [targetLanguage, setTargetLanguage] = useState<string>('en');
  const [autoTranslate, setAutoTranslate] = useState<boolean>(true);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [translationStats, setTranslationStats] = useState<any>(null);
  
  const meetingSessionRef = useRef<DefaultMeetingSession | null>(null);
  const audioElementRef = useRef<HTMLAudioElement>(null);
  const transcriptionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const segmentsContainerRef = useRef<HTMLDivElement>(null);
  const currentPartialSegmentRef = useRef<TranscriptionSegment | null>(null);
  const realtimeTranslationServiceRef = useRef<RealtimeTranslationService | null>(null);
  const accumulatedTextRef = useRef<string>('');

  // リアルタイム翻訳サービスの初期化
  useEffect(() => {
    realtimeTranslationServiceRef.current = new RealtimeTranslationService(targetLanguage);
    
    // コールバック関数を設定
    realtimeTranslationServiceRef.current.setCallbacks(
      handleTranslationProgress,
      handleTranslationComplete
    );
    
    return () => {
      if (realtimeTranslationServiceRef.current) {
        realtimeTranslationServiceRef.current.clearSegments();
      }
    };
  }, [targetLanguage]);

  // 翻訳進捗の処理
  const handleTranslationProgress = useCallback((progress: TranslationProgress) => {
    setTranscriptionSegments(prev => 
      prev.map(segment => {
        if (segment.id === progress.segmentId) {
          return {
            ...segment,
            isTranslating: progress.status === 'translating',
          };
        }
        return segment;
      })
    );
  }, []);

  // 翻訳完了の処理
  const handleTranslationComplete = useCallback((translationSegment: RealtimeTranslationSegment) => {
    setTranscriptionSegments(prev => 
      prev.map(segment => {
        if (segment.text.includes(translationSegment.originalText)) {
          return {
            ...segment,
            translation: translationSegment,
            isTranslating: false,
          };
        }
        return segment;
      })
    );
    
    // 統計情報を更新
    if (realtimeTranslationServiceRef.current) {
      setTranslationStats(realtimeTranslationServiceRef.current.getStats());
    }
  }, []);

  // 自動スクロール機能
  const scrollToBottom = () => {
    if (segmentsContainerRef.current) {
      segmentsContainerRef.current.scrollTop = segmentsContainerRef.current.scrollHeight;
    }
  };

  // 新しいセグメントが追加されたときに自動スクロール
  useEffect(() => {
    scrollToBottom();
  }, [transcriptionSegments]);

  // ミーティングセッションの設定
  const createMeetingSession = async () => {
    try {
      const logger = new ConsoleLogger('RealtimeTranslation', LogLevel.INFO);
      const deviceController = new DefaultDeviceController(logger);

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

  // リアルタイム文字起こしの開始
  const startTranscription = async () => {
    try {
      if (!meetingSessionRef.current) {
        throw new Error('Meeting session not available');
      }

      setIsTranscribing(true);
      console.log('Real-time transcription started');
      
      // 初期メッセージ
      const initialSegment: TranscriptionSegment = {
        id: Date.now().toString(),
        text: '🎙️ リアルタイム音声認識と翻訳を開始しました。マイクに向かって話してください。',
        speaker: 'システム',
        timestamp: new Date(),
        isPartial: false,
      };
      
      setTranscriptionSegments([initialSegment]);
      
      // 音声認識の開始（Web Speech API）
      startWebSpeechRecognition();
      
    } catch (error) {
      console.error('Error starting transcription:', error);
      setError(`文字起こし開始に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Web Speech APIによる音声認識
  const startWebSpeechRecognition = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setError('このブラウザでは音声認識がサポートされていません。Chrome、Edge、Safariをお試しください。');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'ja-JP';
    
    recognition.onstart = () => {
      console.log('Web Speech API started');
    };
    
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      let interimTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
      
      // 部分的な結果がある場合、現在の部分セグメントを更新
      if (interimTranscript && !finalTranscript) {
        updatePartialSegment(interimTranscript);
      }
      
      // 最終結果がある場合、新しいセグメントを追加
      if (finalTranscript) {
        // 部分的なセグメントがあれば削除
        if (currentPartialSegmentRef.current) {
          removePartialSegment();
        }
        
        // リアルタイム翻訳サービスにテキストを追加
        if (realtimeTranslationServiceRef.current && autoTranslate) {
          const segmentIds = realtimeTranslationServiceRef.current.addText(finalTranscript, 'ユーザー');
          console.log(`Added ${segmentIds.length} segments for translation`);
        }
        
        const speechSegment: TranscriptionSegment = {
          id: Date.now().toString(),
          text: `🗣️ "${finalTranscript}"`,
          speaker: 'ユーザー',
          timestamp: new Date(),
          isPartial: false,
        };
        
        setTranscriptionSegments(prev => [...prev, speechSegment]);
      }
    };
    
    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'no-speech') {
        return;
      }
      setError(`音声認識エラー: ${event.error}`);
    };
    
    recognition.onend = () => {
      console.log('Speech recognition ended');
      
      // 部分的なセグメントがあれば削除
      if (currentPartialSegmentRef.current) {
        removePartialSegment();
      }
      
      // 自動的に再開（連続認識）
      if (isTranscribing) {
        setTimeout(() => {
          startWebSpeechRecognition();
        }, 100);
      }
    };
    
    try {
      recognition.start();
    } catch (error) {
      console.error('Error starting Web Speech API:', error);
      setError('音声認識の開始に失敗しました。ブラウザの設定を確認してください。');
    }
  };

  // 部分的なセグメントを更新
  const updatePartialSegment = (partialText: string) => {
    if (!currentPartialSegmentRef.current) {
      const partialSegment: TranscriptionSegment = {
        id: `partial-${Date.now()}`,
        text: `🗣️ "${partialText}"`,
        speaker: 'ユーザー',
        timestamp: new Date(),
        isPartial: true,
      };
      
      currentPartialSegmentRef.current = partialSegment;
      setTranscriptionSegments(prev => [...prev, partialSegment]);
    } else {
      setTranscriptionSegments(prev => 
        prev.map(s => 
          s.id === currentPartialSegmentRef.current?.id
            ? { ...s, text: `🗣️ "${partialText}"` }
            : s
        )
      );
    }
  };

  // 部分的なセグメントを削除
  const removePartialSegment = () => {
    if (currentPartialSegmentRef.current) {
      setTranscriptionSegments(prev => 
        prev.filter(s => s.id !== currentPartialSegmentRef.current?.id)
      );
      currentPartialSegmentRef.current = null;
    }
  };

  // 手動で翻訳を実行
  const handleManualTranslate = async (segmentId: string) => {
    const segment = transcriptionSegments.find(s => s.id === segmentId);
    if (segment && realtimeTranslationServiceRef.current) {
      const segmentIds = realtimeTranslationServiceRef.current.addText(
        segment.text.replace('🗣️ "', '').replace('"', ''),
        'ユーザー'
      );
      console.log(`Manual translation started for ${segmentIds.length} segments`);
    }
  };

  // 既存のセグメントをすべて翻訳
  const translateAllSegments = async () => {
    if (!realtimeTranslationServiceRef.current) return;
    
    setIsTranslating(true);
    try {
      const segmentsToTranslate = transcriptionSegments.filter(
        s => s.text && !s.translation && !s.isTranslating && !s.isPartial && s.speaker === 'ユーザー'
      );
      
      for (const segment of segmentsToTranslate) {
        const cleanText = segment.text.replace('🗣️ "', '').replace('"', '');
        realtimeTranslationServiceRef.current.addText(cleanText, 'ユーザー');
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } catch (error) {
      console.error('Error translating all segments:', error);
      setError(`一括翻訳に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsTranslating(false);
    }
  };

  // ミーティングから退出
  const leaveMeeting = async () => {
    try {
      if (meetingSessionRef.current) {
        if (transcriptionTimerRef.current) {
          clearInterval(transcriptionTimerRef.current);
          transcriptionTimerRef.current = null;
        }
        
        if (currentPartialSegmentRef.current) {
          removePartialSegment();
        }
        
        await meetingSessionRef.current.audioVideo.stop();
        await meetingSessionRef.current.audioVideo.stopAudioInput();
        meetingSessionRef.current = null;
      }

      setIsJoined(false);
      setIsTranscribing(false);
      setTranscriptionSegments([]);
      
      // 翻訳サービスもクリア
      if (realtimeTranslationServiceRef.current) {
        realtimeTranslationServiceRef.current.clearSegments();
      }
      
      console.log('Left meeting');
    } catch (error) {
      console.error('Error leaving meeting:', error);
    }
  };

  // 翻訳言語が変更されたときの処理
  useEffect(() => {
    if (realtimeTranslationServiceRef.current) {
      realtimeTranslationServiceRef.current.setTargetLanguage(targetLanguage);
    }
  }, [targetLanguage]);

  // 統計情報の定期更新
  useEffect(() => {
    if (isTranscribing && realtimeTranslationServiceRef.current) {
      const interval = setInterval(() => {
        setTranslationStats(realtimeTranslationServiceRef.current!.getStats());
      }, 1000);
      
      return () => clearInterval(interval);
    }
  }, [isTranscribing]);

  // クリーンアップ
  useEffect(() => {
    return () => {
      if (meetingSessionRef.current) {
        leaveMeeting();
      }
    };
  }, []);

  return (
    <div className="realtime-translation">
      <h3>🎙️ リアルタイム音声認識 & 翻訳</h3>
      
      {error && <div className="error-message">{error}</div>}
      
      {/* 音声要素（非表示） */}
      <audio ref={audioElementRef} autoPlay />
      
      {/* 翻訳設定 */}
      <div className="translation-settings">
        <h4>⚙️ 翻訳設定</h4>
        <div className="setting-group">
          <label>
            翻訳先言語:
            <select 
              value={targetLanguage} 
              onChange={(e) => setTargetLanguage(e.target.value)}
              disabled={isTranslating}
            >
              {SUPPORTED_LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.name})
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="setting-group">
          <label>
            <input
              type="checkbox"
              checked={autoTranslate}
              onChange={(e) => setAutoTranslate(e.target.checked)}
              disabled={isTranslating}
            />
            リアルタイム自動翻訳を有効にする
          </label>
        </div>
        <div className="setting-group">
          <button
            onClick={translateAllSegments}
            disabled={isTranslating || transcriptionSegments.length === 0}
            className="secondary-button"
          >
            {isTranslating ? '🔄 翻訳中...' : '📝 すべて翻訳'}
          </button>
        </div>
      </div>
      
      {/* 翻訳統計情報 */}
      {translationStats && (
        <div className="translation-stats">
          <h4>📊 翻訳統計</h4>
          <div className="stats-grid">
            <div className="stat-item">
              <span className="stat-label">総セグメント:</span>
              <span className="stat-value">{translationStats.total}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">翻訳完了:</span>
              <span className="stat-value">{translationStats.completed}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">翻訳中:</span>
              <span className="stat-value">{translationStats.translating}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">キュー:</span>
              <span className="stat-value">{translationStats.queueLength}</span>
            </div>
          </div>
        </div>
      )}
      
      {/* コントロールボタン */}
      <div className="controls">
        {!isJoined ? (
          <button onClick={joinMeeting} className="primary-button">
            🎯 ミーティングに参加
          </button>
        ) : (
          <div className="button-group">
            {!isTranscribing ? (
              <button onClick={startTranscription} className="primary-button">
                🎙️ リアルタイム文字起こし開始
              </button>
            ) : (
              <button disabled className="primary-button">
                🔴 文字起こし中...
              </button>
            )}
            <button onClick={leaveMeeting} className="secondary-button">
              🚪 ミーティング退出
            </button>
          </div>
        )}
      </div>

      {/* ステータス表示 */}
      <div className="status">
        <div className="status-item">
          <span className="label">参加状態:</span>
          <span className={`value ${isJoined ? 'active' : 'inactive'}`}>
            {isJoined ? '✅ 参加中' : '❌ 未参加'}
          </span>
        </div>
        <div className="status-item">
          <span className="label">文字起こし:</span>
          <span className={`value ${isTranscribing ? 'active' : 'inactive'}`}>
            {isTranscribing ? '🎙️ アクティブ' : '⏸️ 停止中'}
          </span>
        </div>
        <div className="status-item">
          <span className="label">翻訳:</span>
          <span className={`value ${autoTranslate ? 'active' : 'inactive'}`}>
            {autoTranslate ? '🌐 リアルタイム翻訳有効' : '📝 手動翻訳'}
          </span>
        </div>
      </div>

      {/* リアルタイム文字起こし結果 */}
      <div className="transcription-results">
        <h4>📝 リアルタイム文字起こし & 翻訳</h4>
        <div className="segments" ref={segmentsContainerRef}>
          {transcriptionSegments.length > 0 ? (
            transcriptionSegments.map((segment) => (
              <div key={segment.id} className={`segment ${segment.isPartial ? 'partial' : 'complete'}`}>
                <div className="segment-header">
                  <span className="speaker">{segment.speaker}</span>
                  <span className="timestamp">
                    {segment.timestamp.toLocaleTimeString()}
                  </span>
                  {segment.isPartial && <span className="partial-indicator">🔄 認識中...</span>}
                </div>
                <div className="text">{segment.text}</div>
                
                {/* 翻訳結果 */}
                {segment.translation && (
                  <div className="translation">
                    <div className="translation-header">
                      <span className="translation-label">
                        🌐 {getLanguageName(segment.translation.sourceLanguage)} → {getLanguageName(segment.translation.targetLanguage)}
                      </span>
                    </div>
                    <div className="translated-text">{segment.translation.translatedText}</div>
                  </div>
                )}
                
                {/* 翻訳中の表示 */}
                {segment.isTranslating && (
                  <div className="translation-loading">
                    <span>🔄 翻訳中...</span>
                  </div>
                )}
                
                {/* 手動翻訳ボタン */}
                {!segment.translation && !segment.isTranslating && segment.text && !segment.isPartial && segment.speaker === 'ユーザー' && (
                  <button
                    onClick={() => handleManualTranslate(segment.id)}
                    className="translate-button"
                    disabled={isTranslating}
                  >
                    🌐 翻訳
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="no-results">
              <p>📝 文字起こしの結果がありません</p>
              <p>「リアルタイム文字起こし開始」ボタンをクリックして開始してください</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RealtimeTranslation;


