import { TranslateClient, TranslateTextCommand } from '@aws-sdk/client-translate';

// AWS Translateクライアントの設定
const translateClient = new TranslateClient({
  region: import.meta.env.VITE_AWS_REGION || 'ap-northeast-1',
  credentials: {
    accessKeyId: import.meta.env.VITE_AWS_ACCESS_KEY_ID || '',
    secretAccessKey: import.meta.env.VITE_AWS_SECRET_ACCESS_KEY || '',
  },
});

export interface TranslationResult {
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  confidence?: number;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
}

// サポートされている言語のリスト
export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '中文（简体）' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
];

// 翻訳キャッシュ（パフォーマンス向上のため）
const translationCache = new Map<string, TranslationResult>();

// キャッシュキーを生成
const generateCacheKey = (text: string, targetLanguage: string, sourceLanguage?: string): string => {
  return `${text.toLowerCase().trim()}_${targetLanguage}_${sourceLanguage || 'auto'}`;
};

// テキストを翻訳する（基本関数）
const translateTextInternal = async (
  text: string,
  targetLanguage: string,
  sourceLanguage?: string
): Promise<TranslationResult> => {
  try {
    if (!text.trim()) {
      throw new Error('翻訳するテキストが空です');
    }

    // キャッシュをチェック
    const cacheKey = generateCacheKey(text, targetLanguage, sourceLanguage);
    if (translationCache.has(cacheKey)) {
      const cached = translationCache.get(cacheKey)!;
      console.log('Translation cache hit:', cacheKey);
      return cached;
    }

    const command = new TranslateTextCommand({
      Text: text,
      SourceLanguageCode: sourceLanguage || 'auto',
      TargetLanguageCode: targetLanguage,
    });

    const response = await translateClient.send(command);

    const result: TranslationResult = {
      originalText: text,
      translatedText: response.TranslatedText || '',
      sourceLanguage: response.SourceLanguageCode || 'auto',
      targetLanguage: response.TargetLanguageCode || targetLanguage,
      confidence: response.AppliedTerminologies?.length ? 0.9 : undefined,
    };

    // 結果をキャッシュに保存
    translationCache.set(cacheKey, result);
    
    // キャッシュサイズを制限（メモリ使用量を制御）
    if (translationCache.size > 1000) {
      const firstKey = translationCache.keys().next().value;
      if (firstKey) {
        translationCache.delete(firstKey);
      }
    }

    return result;
  } catch (error) {
    console.error('Translation error:', error);
    throw new Error(`翻訳に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

// テキストを翻訳する（公開API）
export const translateText = async (
  text: string,
  targetLanguage: string,
  sourceLanguage?: string
): Promise<TranslationResult> => {
  return translateTextInternal(text, targetLanguage, sourceLanguage);
};

// 複数のテキストを一括翻訳（ストリーミング翻訳用）
export const translateBatch = async (
  texts: string[],
  targetLanguage: string,
  sourceLanguage?: string,
  delayMs: number = 100
): Promise<TranslationResult[]> => {
  const results: TranslationResult[] = [];
  
  for (let i = 0; i < texts.length; i++) {
    try {
      const result = await translateTextInternal(texts[i], targetLanguage, sourceLanguage || 'auto');
      results.push(result);
      
      // API制限を考慮して遅延を追加（最後の要素以外）
      if (i < texts.length - 1) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    } catch (error) {
      console.error(`Batch translation error for text ${i}:`, error);
      // エラーが発生しても他の翻訳は続行
      results.push({
        originalText: texts[i],
        translatedText: `[翻訳エラー: ${error instanceof Error ? error.message : 'Unknown error'}]`,
        sourceLanguage: sourceLanguage || 'auto',
        targetLanguage: targetLanguage,
        confidence: 0,
      });
    }
  }
  
  return results;
};

// ストリーミング翻訳（リアルタイム翻訳用）
export const streamTranslate = async (
  text: string,
  targetLanguage: string,
  sourceLanguage?: string,
  onProgress?: (progress: number) => void
): Promise<TranslationResult> => {
  try {
    console.log(`Starting streaming translation: ${text} -> ${targetLanguage}`);
    
    // 進捗をシミュレート（実際のAPIでは部分結果が利用可能）
    if (onProgress) {
      onProgress(0.1); // 10% - 翻訳開始
      await new Promise(resolve => setTimeout(resolve, 150));
      onProgress(0.3); // 30% - 言語検出
      await new Promise(resolve => setTimeout(resolve, 150));
      onProgress(0.6); // 60% - 翻訳処理中
      await new Promise(resolve => setTimeout(resolve, 150));
      onProgress(0.8); // 80% - 翻訳完了
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    const result = await translateTextInternal(text, targetLanguage, sourceLanguage || 'auto');
    
    if (onProgress) {
      onProgress(1.0); // 100% - 完了
    }
    
    console.log(`Translation completed: ${result.translatedText}`);
    return result;
  } catch (error) {
    console.error('Stream translation error:', error);
    throw error;
  }
};

// 言語コードから言語名を取得
export const getLanguageName = (languageCode: string): string => {
  const language = SUPPORTED_LANGUAGES.find(lang => lang.code === languageCode);
  return language ? language.nativeName : languageCode;
};

// 言語名から言語コードを取得
export const getLanguageCode = (languageName: string): string => {
  const language = SUPPORTED_LANGUAGES.find(lang => 
    lang.name === languageName || lang.nativeName === languageName
  );
  return language ? language.code : 'en';
};

// 自動言語検出
export const detectLanguage = async (text: string): Promise<string> => {
  try {
    // 簡単な言語検出ロジック（実際のプロジェクトではAWS Comprehendを使用することを推奨）
    const japaneseRegex = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/;
    const koreanRegex = /[\uAC00-\uD7AF]/;
    const chineseRegex = /[\u4E00-\u9FFF]/;
    
    if (japaneseRegex.test(text)) return 'ja';
    if (koreanRegex.test(text)) return 'ko';
    if (chineseRegex.test(text)) return 'zh';
    
    // 英語の可能性が高い場合
    return 'en';
  } catch (error) {
    console.error('Language detection error:', error);
    return 'en'; // デフォルトは英語
  }
};

// 翻訳キャッシュをクリア
export const clearTranslationCache = (): void => {
  translationCache.clear();
  console.log('Translation cache cleared');
};

// 翻訳キャッシュの統計情報を取得
export const getTranslationCacheStats = (): { size: number; hitRate: number } => {
  // 実際の実装では、ヒット率の追跡が必要
  return {
    size: translationCache.size,
    hitRate: 0.8, // 仮の値
  };
};
