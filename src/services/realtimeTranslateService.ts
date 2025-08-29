import { translateText, detectLanguage } from './translateService';
import type { TranslationResult } from './translateService';

export interface RealtimeTranslationSegment {
  id: string;
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  timestamp: Date;
  isComplete: boolean;
  confidence?: number;
}

export interface TranslationProgress {
  segmentId: string;
  progress: number;
  status: 'pending' | 'translating' | 'completed' | 'error';
}

export class RealtimeTranslationService {
  private segments: Map<string, RealtimeTranslationSegment> = new Map();
  private translationQueue: string[] = [];
  private isProcessing: boolean = false;
  private onProgressCallback?: (progress: TranslationProgress) => void;
  private onTranslationCompleteCallback?: (segment: RealtimeTranslationSegment) => void;

  constructor(
    private targetLanguage: string = 'en',
    private sourceLanguage?: string,
    private sentenceEndPatterns: RegExp[] = [
      /[。！？\.\!\?]/, // 日本語・英語の文末
      /[。！？\.\!\?]\s*$/, // 文末 + 空白
      /\n\s*\n/, // 段落区切り
    ]
  ) {}

  // コールバック関数を設定
  setCallbacks(
    onProgress?: (progress: TranslationProgress) => void,
    onTranslationComplete?: (segment: RealtimeTranslationSegment) => void
  ) {
    this.onProgressCallback = onProgress;
    this.onTranslationCompleteCallback = onTranslationComplete;
  }

  // 新しいテキストを追加（リアルタイム文字起こし用）
  addText(text: string, speakerId: string = 'user'): string[] {
    const segmentIds: string[] = [];
    
    // テキストを文単位で分割
    const sentences = this.splitIntoSentences(text);
    
    for (const sentence of sentences) {
      if (sentence.trim()) {
        const segmentId = this.createSegment(sentence.trim(), speakerId);
        segmentIds.push(segmentId);
        
        // 翻訳キューに追加
        this.addToTranslationQueue(segmentId);
      }
    }
    
    return segmentIds;
  }

  // テキストを文単位で分割
  private splitIntoSentences(text: string): string[] {
    // 基本的な文分割ロジック
    let sentences: string[] = [];
    let currentSentence = '';
    
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      currentSentence += char;
      
      // 文末パターンをチェック
      if (this.isSentenceEnd(currentSentence)) {
        sentences.push(currentSentence.trim());
        currentSentence = '';
      }
    }
    
    // 残りのテキストがあれば追加
    if (currentSentence.trim()) {
      sentences.push(currentSentence.trim());
    }
    
    return sentences;
  }

  // 文末かどうかを判定
  private isSentenceEnd(text: string): boolean {
    return this.sentenceEndPatterns.some(pattern => pattern.test(text));
  }

  // 翻訳セグメントを作成
  private createSegment(text: string, speakerId: string): string {
    const segmentId = `segment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const segment: RealtimeTranslationSegment = {
      id: segmentId,
      originalText: text,
      translatedText: '',
      sourceLanguage: 'auto',
      targetLanguage: this.targetLanguage,
      timestamp: new Date(),
      isComplete: false,
    };
    
    this.segments.set(segmentId, segment);
    return segmentId;
  }

  // 翻訳キューに追加
  private addToTranslationQueue(segmentId: string) {
    if (!this.translationQueue.includes(segmentId)) {
      this.translationQueue.push(segmentId);
      this.processTranslationQueue();
    }
  }

  // 翻訳キューを処理
  private async processTranslationQueue() {
    if (this.isProcessing || this.translationQueue.length === 0) {
      return;
    }
    
    this.isProcessing = true;
    
    while (this.translationQueue.length > 0) {
      const segmentId = this.translationQueue.shift()!;
      await this.translateSegment(segmentId);
      
      // API制限を考慮して少し待機
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    this.isProcessing = false;
  }

  // 個別セグメントを翻訳
  private async translateSegment(segmentId: string) {
    const segment = this.segments.get(segmentId);
    if (!segment) return;
    
    try {
      // 翻訳開始の進捗を通知
      this.notifyProgress({
        segmentId,
        progress: 0.1,
        status: 'translating'
      });
      
      // 言語を自動検出
      const detectedLanguage = await detectLanguage(segment.originalText);
      segment.sourceLanguage = detectedLanguage;
      
      this.notifyProgress({
        segmentId,
        progress: 0.3,
        status: 'translating'
      });
      
      // 翻訳を実行
      const translation = await translateText(
        segment.originalText,
        this.targetLanguage,
        detectedLanguage
      );
      
      this.notifyProgress({
        segmentId,
        progress: 0.8,
        status: 'translating'
      });
      
      // 翻訳結果を更新
      segment.translatedText = translation.translatedText;
      segment.isComplete = true;
      segment.confidence = translation.confidence;
      
      this.notifyProgress({
        segmentId,
        progress: 1.0,
        status: 'completed'
      });
      
      // 翻訳完了を通知
      if (this.onTranslationCompleteCallback) {
        this.onTranslationCompleteCallback(segment);
      }
      
    } catch (error) {
      console.error(`Translation error for segment ${segmentId}:`, error);
      
      this.notifyProgress({
        segmentId,
        progress: 0,
        status: 'error'
      });
      
      // エラーの場合も完了としてマーク
      segment.isComplete = true;
    }
  }

  // 進捗を通知
  private notifyProgress(progress: TranslationProgress) {
    if (this.onProgressCallback) {
      this.onProgressCallback(progress);
    }
  }

  // セグメントを取得
  getSegment(segmentId: string): RealtimeTranslationSegment | undefined {
    return this.segments.get(segmentId);
  }

  // すべてのセグメントを取得
  getAllSegments(): RealtimeTranslationSegment[] {
    return Array.from(this.segments.values()).sort((a, b) => 
      a.timestamp.getTime() - b.timestamp.getTime()
    );
  }

  // 完了したセグメントを取得
  getCompletedSegments(): RealtimeTranslationSegment[] {
    return this.getAllSegments().filter(s => s.isComplete);
  }

  // 翻訳中のセグメントを取得
  getTranslatingSegments(): RealtimeTranslationSegment[] {
    return this.getAllSegments().filter(s => !s.isComplete);
  }

  // 翻訳言語を変更
  setTargetLanguage(language: string) {
    this.targetLanguage = language;
    // 既存のセグメントの翻訳言語も更新
    this.segments.forEach(segment => {
      segment.targetLanguage = language;
    });
  }

  // 翻訳言語を変更
  setSourceLanguage(language: string) {
    this.sourceLanguage = language;
  }

  // セグメントをクリア
  clearSegments() {
    this.segments.clear();
    this.translationQueue = [];
    this.isProcessing = false;
  }

  // 特定のセグメントを削除
  removeSegment(segmentId: string) {
    this.segments.delete(segmentId);
    this.translationQueue = this.translationQueue.filter(id => id !== segmentId);
  }

  // 統計情報を取得
  getStats() {
    const allSegments = this.getAllSegments();
    return {
      total: allSegments.length,
      completed: allSegments.filter(s => s.isComplete).length,
      translating: allSegments.filter(s => !s.isComplete).length,
      queueLength: this.translationQueue.length,
      isProcessing: this.isProcessing,
    };
  }
}

export default RealtimeTranslationService;


