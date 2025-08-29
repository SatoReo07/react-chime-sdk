import { TranslateClient, TranslateTextCommand } from '@aws-sdk/client-translate';

const translateClient = new TranslateClient({ region: process.env.REGION || 'ap-northeast-1' });

export const handler = async (event) => {
  try {
    const { text, targetLanguage, sourceLanguage, sessionId, segmentId } = JSON.parse(event.body || '{}');
    
    if (!text || !targetLanguage || !sessionId || !segmentId) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
        },
        body: JSON.stringify({
          error: 'Missing required parameters: text, targetLanguage, sessionId, segmentId',
        }),
      };
    }

    // 翻訳の進行状況をログ出力（EventBridgeの代わり）
    console.log(`Translation progress: 10% - started for segment ${segmentId}`);
    await new Promise(resolve => setTimeout(resolve, 150));
    console.log(`Translation progress: 30% - detecting language for segment ${segmentId}`);
    await new Promise(resolve => setTimeout(resolve, 150));
    console.log(`Translation progress: 60% - translating for segment ${segmentId}`);
    await new Promise(resolve => setTimeout(resolve, 150));
    console.log(`Translation progress: 80% - finalizing for segment ${segmentId}`);
    await new Promise(resolve => setTimeout(resolve, 100));

    // 実際の翻訳を実行
    const command = new TranslateTextCommand({
      Text: text,
      SourceLanguageCode: sourceLanguage || 'auto',
      TargetLanguageCode: targetLanguage,
    });

    const response = await translateClient.send(command);

    // 翻訳完了をログ出力
    console.log(`Translation completed: 100% - finished for segment ${segmentId}`);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        message: 'Translation completed successfully',
        sessionId,
        segmentId,
        translation: {
          originalText: text,
          translatedText: response.TranslatedText,
          sourceLanguage: response.SourceLanguageCode,
          targetLanguage: response.TargetLanguageCode,
        },
      }),
    };
  } catch (error) {
    console.error('Error in stream translation:', error);
    
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'OPTIONS,POST,GET',
      },
      body: JSON.stringify({
        error: 'Failed to perform stream translation',
        details: error.message,
      }),
    };
  }
};
