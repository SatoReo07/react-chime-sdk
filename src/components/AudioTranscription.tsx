import React, { useState, useEffect, useRef } from 'react';
import {
  ConsoleLogger,
  DefaultDeviceController,
  DefaultMeetingSession,
  LogLevel,
  MeetingSessionConfiguration,
} from 'amazon-chime-sdk-js';
import { 
  translateText, 
  SUPPORTED_LANGUAGES,
  getLanguageName,
  detectLanguage 
} from '../services/translateService';
import type { TranslationResult } from '../services/translateService';
import './AudioTranscription.css';

// Web Speech APIの型定義
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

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
  translation?: TranslationResult;
  isTranslating?: boolean;
  confidence?: number;
  partialText?: string; // 部分的なテキスト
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
  const [targetLanguage, setTargetLanguage] = useState<string>('en');
  const [autoTranslate, setAutoTranslate] = useState<boolean>(false);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  
  const meetingSessionRef = useRef<DefaultMeetingSession | null>(null);
  const audioElementRef = useRef<HTMLAudioElement>(null);
  const transcriptionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any | null>(null);
  const isListeningRef = useRef<boolean>(false);
  const segmentsContainerRef = useRef<HTMLDivElement>(null);
  const currentPartialSegmentRef = useRef<TranscriptionSegment | null>(null);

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

  // 文字起こしの開始（Chime SDK統合版）
  const startTranscription = async () => {
    try {
      if (!meetingSessionRef.current) {
        throw new Error('Meeting session not available');
      }

      // 文字起こしの状態を監視
      setIsTranscribing(true);
      console.log('Transcription started');
      
      // 初期メッセージ
      const initialSegment: TranscriptionSegment = {
        id: Date.now().toString(),
        text: '🎙️ 音声認識を開始しました。マイクに向かって話してください。',
        speaker: 'システム',
        timestamp: new Date(),
        isPartial: false,
      };
      
      setTranscriptionSegments([initialSegment]);
      
      // Web Speech APIによる実際の音声認識を開始
      recognitionRef.current = initializeSpeechRecognition();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
          console.log('Web Speech API started');
        } catch (error) {
          console.error('Error starting Web Speech API:', error);
          setError('音声認識の開始に失敗しました。ブラウザの設定を確認してください。');
        }
      } else {
        setError('このブラウザでは音声認識がサポートされていません。Chrome、Edge、Safariをお試しください。');
      }
      
    } catch (error) {
      console.error('Error starting transcription:', error);
      setError(`文字起こし開始に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Web Speech APIの初期化
  const initializeSpeechRecognition = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      console.warn('Web Speech API is not supported in this browser');
      return null;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = true;
    recognition.interimResults = true; // 中間結果を有効化
    recognition.lang = 'ja-JP'; // 日本語
    
    recognition.onstart = () => {
      console.log('Speech recognition started');
      isListeningRef.current = true;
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
        
        const speechSegment: TranscriptionSegment = {
          id: Date.now().toString(),
          text: `🗣️ "${finalTranscript}"`,
          speaker: 'ユーザー',
          timestamp: new Date(),
          isPartial: false,
        };
        
        setTranscriptionSegments(prev => [...prev, speechSegment]);
        
        // 自動翻訳が有効な場合、翻訳を実行
        if (autoTranslate) {
          translateSegment(speechSegment);
        }
      }
    };
    
    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'no-speech') {
        // 音声が検出されない場合は無視
        return;
      }
      setError(`音声認識エラー: ${event.error}`);
    };
    
    recognition.onend = () => {
      console.log('Speech recognition ended');
      isListeningRef.current = false;
      
      // 部分的なセグメントがあれば削除
      if (currentPartialSegmentRef.current) {
        removePartialSegment();
      }
      
      // 自動的に再開（連続認識）
      if (isTranscribing) {
        setTimeout(() => {
          if (recognitionRef.current && isTranscribing) {
            recognitionRef.current.start();
          }
        }, 100);
      }
    };
    
    return recognition;
  };

  // 部分的なセグメントを更新
  const updatePartialSegment = (partialText: string) => {
    if (!currentPartialSegmentRef.current) {
      // 新しい部分セグメントを作成
      const partialSegment: TranscriptionSegment = {
        id: `partial-${Date.now()}`,
        text: `🗣️ "${partialText}"`,
        speaker: 'ユーザー',
        timestamp: new Date(),
        isPartial: true,
        partialText: partialText,
      };
      
      currentPartialSegmentRef.current = partialSegment;
      setTranscriptionSegments(prev => [...prev, partialSegment]);
    } else {
      // 既存の部分セグメントを更新
      setTranscriptionSegments(prev => 
        prev.map(s => 
          s.id === currentPartialSegmentRef.current?.id
            ? { ...s, text: `🗣️ "${partialText}"`, partialText: partialText }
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

  // テキストを翻訳する
  const translateSegment = async (segment: TranscriptionSegment): Promise<void> => {
    if (!segment.text || segment.translation || segment.isTranslating || segment.isPartial) {
      return;
    }

    try {
      // 翻訳中の状態を設定
      setTranscriptionSegments(prev => 
        prev.map(s => 
          s.id === segment.id 
            ? { ...s, isTranslating: true }
            : s
        )
      );

      // 言語を自動検出
      const detectedLanguage = await detectLanguage(segment.text);
      
      // 翻訳を実行
      const translation = await translateText(
        segment.text,
        targetLanguage,
        detectedLanguage
      );

      // 翻訳結果を更新
      setTranscriptionSegments(prev => 
        prev.map(s => 
          s.id === segment.id 
            ? { ...s, translation, isTranslating: false }
            : s
        )
      );
    } catch (error) {
      console.error('Translation error:', error);
      // 翻訳エラーの場合、翻訳中の状態を解除
      setTranscriptionSegments(prev => 
        prev.map(s => 
          s.id === segment.id 
            ? { ...s, isTranslating: false }
            : s
        )
      );
    }
  };

  // 手動で翻訳を実行
  const handleManualTranslate = async (segmentId: string) => {
    const segment = transcriptionSegments.find(s => s.id === segmentId);
    if (segment) {
      await translateSegment(segment);
    }
  };

  // 既存のセグメントをすべて翻訳
  const translateAllSegments = async () => {
    setIsTranslating(true);
    try {
      const segmentsToTranslate = transcriptionSegments.filter(
        s => s.text && !s.translation && !s.isTranslating && !s.isPartial
      );
      
      for (const segment of segmentsToTranslate) {
        await translateSegment(segment);
        // API制限を考慮して少し待機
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
        // 文字起こしタイマーをクリア
        if (transcriptionTimerRef.current) {
          clearInterval(transcriptionTimerRef.current);
          transcriptionTimerRef.current = null;
        }
        
        // Web Speech APIを停止
        if (recognitionRef.current && isListeningRef.current) {
          recognitionRef.current.stop();
          recognitionRef.current = null;
          isListeningRef.current = false;
        }
        
        // 部分的なセグメントをクリア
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
            自動翻訳を有効にする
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
                🎙️ 文字起こし開始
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
            {autoTranslate ? '🌐 自動翻訳有効' : '📝 手動翻訳'}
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
                {!segment.translation && !segment.isTranslating && segment.text && !segment.isPartial && (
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
              <p>「文字起こし開始」ボタンをクリックして開始してください</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AudioTranscription;
