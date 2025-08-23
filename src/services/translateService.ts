import { TranslateClient, TranslateTextCommand } from '@aws-sdk/client-translate';

// AWS Translateクライアントの設定
const translateClient = new TranslateClient({
  region: import.meta.env.REACT_APP_AWS_REGION || 'ap-northeast-1',
  credentials: {
    accessKeyId: import.meta.env.REACT_APP_AWS_ACCESS_KEY_ID || '',
    secretAccessKey: import.meta.env.REACT_APP_AWS_SECRET_ACCESS_KEY || '',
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

// テキストを翻訳する
export const translateText = async (
  text: string,
  targetLanguage: string,
  sourceLanguage?: string
): Promise<TranslationResult> => {
  try {
    if (!text.trim()) {
      throw new Error('翻訳するテキストが空です');
    }

    const command = new TranslateTextCommand({
      Text: text,
      SourceLanguageCode: sourceLanguage || 'auto',
      TargetLanguageCode: targetLanguage,
    });

    const response = await translateClient.send(command);

    return {
      originalText: text,
      translatedText: response.TranslatedText || '',
      sourceLanguage: response.SourceLanguageCode || 'auto',
      targetLanguage: response.TargetLanguageCode || targetLanguage,
      confidence: response.AppliedSettings?.AppliedTerminologies?.[0]?.Name ? 0.9 : undefined,
    };
  } catch (error) {
    console.error('Translation error:', error);
    throw new Error(`翻訳に失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
