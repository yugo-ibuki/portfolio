# Portfolio

TanStack Start + TypeScript のポートフォリオです。本番サイト: https://y-ibuki91.app

## 開発・確認

Bun をパッケージ管理に使用し、Cloudflare CLI `cf` は Node.js で実行します。
Node.js 22.23 / 24.22 / 26.12 以上の対応系列が必要です。

```bash
bun install --frozen-lockfile
bun dev
```

ローカルURLは `http://localhost:3000` です。GitHub contributions API も試す場合は
`.dev.vars.example` を `.dev.vars` にコピーし、GitHub の認証情報を設定してください。

```bash
bun run lint
bun run typecheck
bun test
bun run build
bun start
```

`bun run cf-typegen` はサイトの型、`bun run mcp:typegen` は MCP の型を生成します。
サーバー起動中に `bun run test:routes` でリダイレクト・404・詳細ページを確認できます。

## Cloudflare Workers

サイト設定は `cloudflare.config.ts`、Vite 設定は `vite.config.ts` です。
`bun run build` はローカルビルド、`bun run deploy` はビルド後の本番デプロイです。
`bun run preview` はビルド後にローカルでプレビューします。
公開せず確認する場合は `bunx cf deploy --dry-run` を使用します。

Cloudflare Workers Builds の本番ブランチは `release` です。公開する変更を `main` から
`release` に取り込み、`release` をpushします。`main` へのpushでは本番公開しません。
Workers Builds のコマンドには、ビルドで `bun run build`、本番デプロイで `bun run deploy`、
本番以外のバージョンアップロードで `bun run upload` を使用します。

Cloudflare Web Analytics のタグは本番ドメインに自動挿入されます。手動で重複設置しないでください。

## アクセス解析

`analytics/` は日別の流入とサイト内での行動を集計する本人用の Worker です。
公開サイトは滞在時間、スクロール到達率、GitHub とメールのクリックを `POST /api/events` に送り、同じ D1 に保存します。
`bun run analytics:dev` で画面を確認できます。実測値の読み込み、日次バッチ、D1、Cloudflare Access の設定は
[アクセス解析の README](./analytics/README.md) を参照してください。

## MCP サーバー

公開プロフィールや作品などをJSONで取得する、認証必須の別Workerを用意しています。
構成・ローカル設定・Secret・デプロイ・クライアント接続は [README.mcp.md](./README.mcp.md) を参照してください。
