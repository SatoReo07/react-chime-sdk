import React, { useState } from 'react';
import { translateText, SUPPORTED_LANGUAGES } from '../services/translateService';

const TranslationTest: React.FC = () => {
  const [inputText, setInputText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('en');
  const [translatedText, setTranslatedText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTranslate = async () => {
    if (!inputText.trim()) {
      setError('翻訳するテキストを入力してください');
      return;
    }

    setIsTranslating(true);
    setError(null);
    setTranslatedText('');

    try {
      const result = await translateText(inputText, targetLanguage);
      setTranslatedText(result.translatedText);
      console.log('Translation successful:', result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(`翻訳エラー: ${errorMessage}`);
      console.error('Translation error:', err);
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <div style={{ padding: '20px', border: '1px solid #ccc', margin: '20px' }}>
      <h3>翻訳機能テスト</h3>
      
      <div style={{ marginBottom: '15px' }}>
        <label>
          翻訳するテキスト:
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="翻訳したいテキストを入力"
            style={{ marginLeft: '10px', padding: '5px', width: '300px' }}
          />
        </label>
      </div>

      <div style={{ marginBottom: '15px' }}>
        <label>
          翻訳先言語:
          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            style={{ marginLeft: '10px', padding: '5px' }}
          >
            {SUPPORTED_LANGUAGES.map(lang => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </label>
      </div>

      <button
        onClick={handleTranslate}
        disabled={isTranslating || !inputText.trim()}
        style={{ padding: '10px 20px', marginBottom: '15px' }}
      >
        {isTranslating ? '翻訳中...' : '翻訳'}
      </button>

      {error && (
        <div style={{ color: 'red', marginBottom: '15px' }}>
          エラー: {error}
        </div>
      )}

      {translatedText && (
        <div style={{ marginBottom: '15px' }}>
          <strong>翻訳結果:</strong> {translatedText}
        </div>
      )}

      <div style={{ fontSize: '12px', color: '#666' }}>
        <p>環境変数:</p>
        <p>Region: {import.meta.env.VITE_AWS_REGION || '未設定'}</p>
        <p>Access Key: {import.meta.env.VITE_AWS_ACCESS_KEY_ID ? '設定済み' : '未設定'}</p>
        <p>Secret Key: {import.meta.env.VITE_AWS_SECRET_ACCESS_KEY ? '設定済み' : '未設定'}</p>
      </div>
    </div>
  );
};

export default TranslationTest;
