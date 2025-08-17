import React, { useState, useEffect } from 'react';
import ChimeService, { Meeting, Attendee } from '../services/chimeService';
import './ChimeMeeting.css';

const ChimeMeeting: React.FC = () => {
  const [chimeService] = useState(() => new ChimeService());
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingId, setMeetingId] = useState('');
  const [externalUserId, setExternalUserId] = useState('');
  const [userName, setUserName] = useState('');
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [attendee, setAttendee] = useState<Attendee | null>(null);
  const [isTranscriptionActive, setIsTranscriptionActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // エラーメッセージをクリア
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // 成功メッセージをクリア
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  // ミーティング作成
  const handleCreateMeeting = async () => {
    if (!meetingTitle.trim()) {
      setError('ミーティングタイトルを入力してください');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await chimeService.createMeeting({
        title: meetingTitle,
      });

      setMeetingId(result.meetingId);
      setMeeting(result.meeting);
      setSuccess('ミーティングが作成されました！');
    } catch (err) {
      setError(`ミーティング作成に失敗しました: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  // ミーティング参加
  const handleJoinMeeting = async () => {
    if (!meetingId.trim() || !externalUserId.trim()) {
      setError('ミーティングIDとユーザーIDを入力してください');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await chimeService.joinMeeting({
        meetingId,
        externalUserId,
        name: userName || externalUserId,
      });

      setAttendee(result.attendee);
      setMeeting(result.meeting);
      setSuccess('ミーティングに参加しました！');
    } catch (err) {
      setError(`ミーティング参加に失敗しました: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  // 文字起こし開始
  const handleStartTranscription = async () => {
    if (!meetingId) {
      setError('ミーティングIDが必要です');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await chimeService.startTranscription({
        meetingId,
      });

      setIsTranscriptionActive(true);
      setSuccess('文字起こしが開始されました！');
    } catch (err) {
      setError(`文字起こし開始に失敗しました: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  // 直接Chime SDKを使用したミーティング作成（フォールバック）
  const handleCreateMeetingDirect = async () => {
    if (!meetingTitle.trim()) {
      setError('ミーティングタイトルを入力してください');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await chimeService.createMeetingDirect({
        title: meetingTitle,
      });

      setMeetingId(result.meetingId);
      setMeeting(result.meeting);
      setSuccess('ミーティングが直接作成されました！');
    } catch (err) {
      setError(`直接ミーティング作成に失敗しました: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chime-meeting">
      <h1>Chime ミーティング & 文字起こし</h1>
      
      {/* エラーと成功メッセージ */}
      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {/* ミーティング作成セクション */}
      <div className="section">
        <h2>新しいミーティングを作成</h2>
        <div className="form-group">
          <label htmlFor="meetingTitle">ミーティングタイトル:</label>
          <input
            type="text"
            id="meetingTitle"
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            placeholder="ミーティングタイトルを入力"
            disabled={loading}
          />
        </div>
        <div className="button-group">
          <button
            onClick={handleCreateMeeting}
            disabled={loading || !meetingTitle.trim()}
            className="primary-button"
          >
            {loading ? '作成中...' : 'API経由でミーティング作成'}
          </button>
          <button
            onClick={handleCreateMeetingDirect}
            disabled={loading || !meetingTitle.trim()}
            className="secondary-button"
          >
            {loading ? '作成中...' : '直接Chime SDKで作成'}
          </button>
        </div>
      </div>

      {/* ミーティング参加セクション */}
      <div className="section">
        <h2>ミーティングに参加</h2>
        <div className="form-group">
          <label htmlFor="meetingId">ミーティングID:</label>
          <input
            type="text"
            id="meetingId"
            value={meetingId}
            onChange={(e) => setMeetingId(e.target.value)}
            placeholder="ミーティングIDを入力"
            disabled={loading}
          />
        </div>
        <div className="form-group">
          <label htmlFor="externalUserId">ユーザーID:</label>
          <input
            type="text"
            id="externalUserId"
            value={externalUserId}
            onChange={(e) => setExternalUserId(e.target.value)}
            placeholder="ユーザーIDを入力"
            disabled={loading}
          />
        </div>
        <div className="form-group">
          <label htmlFor="userName">表示名（オプション）:</label>
          <input
            type="text"
            id="userName"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="表示名を入力"
            disabled={loading}
          />
        </div>
        <button
          onClick={handleJoinMeeting}
          disabled={loading || !meetingId.trim() || !externalUserId.trim()}
          className="primary-button"
        >
          {loading ? '参加中...' : 'ミーティングに参加'}
        </button>
      </div>

      {/* 文字起こしセクション */}
      <div className="section">
        <h2>文字起こし</h2>
        <button
          onClick={handleStartTranscription}
          disabled={loading || !meetingId || isTranscriptionActive}
          className="primary-button"
        >
          {loading ? '開始中...' : '文字起こしを開始'}
        </button>
        {isTranscriptionActive && (
          <div className="transcription-status">
            <span className="status-indicator active"></span>
            文字起こしがアクティブです
          </div>
        )}
      </div>

      {/* ミーティング情報表示 */}
      {meeting && (
        <div className="section">
          <h2>ミーティング情報</h2>
          <div className="meeting-info">
            <p><strong>ミーティングID:</strong> {meeting.MeetingId}</p>
            <p><strong>タイトル:</strong> {meeting.ExternalMeetingId}</p>
            <p><strong>リージョン:</strong> {meeting.MediaRegion}</p>
          </div>
        </div>
      )}

      {/* アテンダー情報表示 */}
      {attendee && (
        <div className="section">
          <h2>参加者情報</h2>
          <div className="attendee-info">
            <p><strong>アテンダーID:</strong> {attendee.AttendeeId}</p>
            <p><strong>ユーザーID:</strong> {attendee.ExternalUserId}</p>
            <p><strong>参加トークン:</strong> {attendee.JoinToken}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChimeMeeting;
