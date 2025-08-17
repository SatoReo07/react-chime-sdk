# React Chime CDK - ミーティング & 文字起こしアプリケーション

このプロジェクトは、AWS Chime SDKを使用してミーティングを作成し、参加者を追加し、リアルタイムの文字起こしを行うReactアプリケーションです。

## 機能

- 🎯 **ミーティング作成**: 新しいChimeミーティングを作成
- 👥 **ミーティング参加**: 既存のミーティングに参加者として参加
- 🗣️ **文字起こし**: 日本語でのリアルタイム文字起こし
- 🔄 **フォールバック機能**: API Gatewayが利用できない場合の直接Chime SDK使用
- 📱 **レスポンシブデザイン**: モバイルとデスクトップに対応

## アーキテクチャ

```
React App (Frontend)
    ↓
API Gateway (REST API)
    ↓
Lambda Functions
    ↓
AWS Chime SDK
```

### インフラストラクチャ

- **API Gateway**: RESTful APIエンドポイント
- **Lambda Functions**: 
  - ミーティング作成
  - ミーティング参加
  - 文字起こし開始
- **IAM Roles**: Chime SDKの権限管理

## セットアップ

### 前提条件

- Node.js 18.x以上
- AWS CLIが設定済み
- AWS CDKがインストール済み

### 1. 依存関係のインストール

```bash
npm install
```

### 2. AWS CDKの初期化

```bash
npm run cdk:synth
```

### 3. インフラストラクチャのデプロイ

```bash
npm run cdk:deploy
```

### 4. 環境変数の設定

デプロイ後、出力されたAPI Gateway URLを環境変数に設定：

```bash
export REACT_APP_API_URL="https://your-api-gateway-url.amazonaws.com"
```

### 5. アプリケーションの起動

```bash
npm run dev
```

## 使用方法

### ミーティング作成

1. ミーティングタイトルを入力
2. 「API経由でミーティング作成」または「直接Chime SDKで作成」をクリック
3. 作成されたミーティングIDをメモ

### ミーティング参加

1. ミーティングIDを入力
2. ユーザーIDを入力
3. 表示名を入力（オプション）
4. 「ミーティングに参加」をクリック

### 文字起こし開始

1. ミーティングIDが設定されていることを確認
2. 「文字起こしを開始」をクリック
3. 文字起こしのステータスを確認

## API エンドポイント

### ミーティング作成
```
POST /meetings
Content-Type: application/json

{
  "title": "ミーティングタイトル",
  "clientRequestId": "unique-id"
}
```

### ミーティング参加
```
POST /meetings/join
Content-Type: application/json

{
  "meetingId": "meeting-id",
  "externalUserId": "user-id",
  "name": "表示名"
}
```

### 文字起こし開始
```
POST /meetings/{meetingId}/transcription
Content-Type: application/json

{
  "meetingId": "meeting-id"
}
```

## 設定

### 文字起こし設定

- **言語**: 日本語 (ja-JP)
- **部分結果の安定性**: 高 (high)
- **話者ラベル**: 有効
- **PII検出**: 有効
- **PII編集**: 有効

### ミーティング設定

- **音声**: エコーリダクション有効
- **ビデオ**: HD解像度
- **コンテンツ共有**: FHD解像度

## トラブルシューティング

### よくある問題

1. **権限エラー**: IAMロールにChime SDKの権限が不足
2. **リージョンエラー**: us-east-1リージョンでのみ利用可能
3. **API Gatewayエラー**: CORS設定の確認

### ログの確認

```bash
# CloudWatchログの確認
aws logs describe-log-groups --log-group-name-prefix "/aws/lambda/ReactChimeCdkStack"
```

## 開発

### ローカル開発

```bash
# 開発サーバー起動
npm run dev

# ビルド
npm run build

# リント
npm run lint
```

### CDK開発

```bash
# スタックの合成
npm run cdk:synth

# デプロイ
npm run cdk:deploy

# スタックの削除
npm run cdk:destroy
```

## セキュリティ

- IAMロールによる最小権限の原則
- PII（個人識別情報）の自動検出と編集
- CORS設定による適切なアクセス制御

## ライセンス

MIT License

## 貢献

プルリクエストやイシューの報告を歓迎します。

## サポート

問題が発生した場合は、GitHubのイシューを作成してください。
