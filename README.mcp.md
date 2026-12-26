# MCP サーバー

サイトとは別の Cloudflare Worker `yugo-ibuki-portfolio-mcp` を起動できます。
エンドポイントは `/mcp` です。ツールは公開プロフィール、スキル、作品と
swinwin の詳細、副業・メンタリング、職歴、学歴、資格、出版、登壇、ボランティア、記事の
情報を JSON で返します。サイトと同じ `src/content` を参照し、内部ページ・画像の URL は
本番サイトの絶対 URL に変換します。GitHub の動的なコントリビューションや認証情報は含みません。
内容は MCP Worker のデプロイ時点で固定されるため、content を変更したら MCP も再デプロイしてください。

### 認証トークンを用意する

トークンの生成規則は `SHA256(hex(SHA256(secret)))` です。内側の SHA256 を小文字の
16進文字列にし、その文字列を再び SHA256 に渡します。次のコマンドはランダムな入力から
64 桁の小文字16進トークンを生成し、macOS のクリップボードへコピーします。
端末には秘密値を出力しません。

```bash
bun --no-env-file -e 'import { createHash, randomBytes } from "node:crypto"; const sha256 = (value) => createHash("sha256").update(value).digest("hex"); process.stdout.write(sha256(sha256(randomBytes(32))))' | pbcopy
```

このハッシュ値自体が秘密の認証トークンです。漏れた場合は新しい値に差し替えてください。
サーバーは受け取った値を再ハッシュせず、設定値と定時間比較します。
固定トークン方式なので、OAuth の自動ログインは行いません。

### ローカルで起動する

```bash
cp mcp/.dev.vars.example mcp/.dev.vars
```

`mcp/.dev.vars` の `MCP_AUTH_TOKEN=` に生成したトークンを貼り付けます。
このファイルは Git の対象外です。サイト用の `.env` や `.dev.vars` とは別にしてください。
以前の `.dev.vars.mcp.local` を使っていた場合も、自分で `mcp/.dev.vars` に設定してください。

```bash
bun run mcp:dev
```

ローカル URL は通常 `http://localhost:8787/mcp` です。開発コマンドは `mcp/` を作業ディレクトリとして、専用の `.dev.vars` を読み込みます。トークンが未設定・形式不正の場合は 503、
Authorization が未指定・不一致の場合は 401、異なる Origin ヘッダーがある場合は 403 を返します。
認証情報を URL のクエリパラメーターで渡すことはできません。

### Cloudflare への設定・デプロイ

初回は `mcp/.dev.vars` に設定したトークンを、Worker と同時に登録します。
Cloudflare にログイン済みの環境で、リポジトリのルートから実行してください。
CLI はプロジェクトに固定した `cf` を使用します。実行には Node.js 22.23 / 24.22 / 26.12 以上の対応系列が必要です。

```bash
bun run mcp:build
bun run mcp:deploy --secrets-file .dev.vars
```

`mcp:deploy` は `mcp/` 内で実行するため、`.dev.vars` は `mcp/.dev.vars` を指します。
既存 Worker のトークンだけを更新する場合は、次の対話プロンプトに新しい値を入力します。

```bash
(cd mcp && bunx cf workers secrets update MCP_AUTH_TOKEN --worker yugo-ibuki-portfolio-mcp --type secret_text)
```

Cloudflare ダッシュボードの専用 Worker の **Settings > Variables and Secrets** から
`MCP_AUTH_TOKEN` を Secret として追加する方法でも設定できます。
トークンの値を `mcp/cloudflare.config.ts` に直接記載しないでください。
デプロイ先 URL はコマンドの出力で確認し、その末尾に `/mcp` を付けて接続します。
サイト用の Worker とそのデプロイ設定は独立しています。

専用 Worker の型を再生成する場合は `bun run mcp:typegen` を実行します。
`mcp:build` はローカルビルドで、Cloudflare へ公開しません。
公開前の確認には `(cd mcp && bunx cf deploy --dry-run)` を使用できます。

### GitHub push による自動デプロイ

Cloudflare Workers Builds で `yugo-ibuki/portfolio` を接続し、`main` への push で
MCP Worker を本番デプロイする設定です。他のブランチのプレビュービルドは無効です。
設定は専用 Worker の **設定 > ビルド** で管理します。ルートディレクトリは `/`、
デプロイコマンドは `bun run mcp:deploy` です。`cf deploy` がビルドも行うため、
ビルドコマンドは空欄にしています。ビルド環境は `NODE_VERSION=26.14.0`、`BUN_VERSION=1.3.6` です。

認証には Worker に登録済みの `MCP_AUTH_TOKEN` Secret を引き続き使用し、GitHub や
ビルド変数へコピーしません。上記のコマンドによる手動デプロイも可能です。

### MCP クライアントと curl から使う

Streamable HTTP 対応クライアントに URL と次のヘッダーを設定します。
`<token>` を生成したトークンで置き換えてください。

```text
Authorization: Bearer <token>
```

全体の取得には `get_portfolio`、カテゴリごとの取得には次の専用ツールを使います。
いずれも引数 `{}` で呼び出せます。

| ツール | 取得する情報 |
| --- | --- |
| `get_portfolio` | 全カテゴリ |
| `get_profile` | プロフィール・自己紹介・活動リンク |
| `get_skills` | カテゴリ別のスキル・経験年数・習熟度 |
| `get_works` | 作品・ソースと公開先のリンク・詳細 |
| `get_background` | 副業・メンタリング・参考リンク |
| `get_experience` | 職歴・役職・在籍期間・職務概要・主な実績 |
| `get_education` | 学歴・所在地・専攻 |
| `get_certificates` | 資格・スコア・レベル |
| `get_publications` | 出版・公開日・貢献内容 |
| `get_presentations` | 登壇・説明・リンク |
| `get_volunteer` | ボランティア活動・関連リンク |
| `get_articles` | 記事・説明・リンク |

互換性のため、従来の `get_portfolio` の任意引数 `section` も引き続き使えます。
値には専用ツール名の `get_` を除いたカテゴリ名を指定します。
戻り値は `{ "section": "all または指定カテゴリ", "data": ... }` で、
`structuredContent` とテキストの両方に同じ JSON を含めます。`skills` の `terms` は公開中の
経験年数で、日付の `null` や会社名の伏字もサイトの値を保持します。

次は従来の MCP initialize を使う例です。トークンを端末に表示せず入力します。
接続ごとのセッション ID は不要です。応答は SDK により JSON または SSE 形式になります。

```bash
read -r -s 'MCP_TOKEN?MCP token: '
printf '\n'
MCP_URL=http://localhost:8787/mcp
curl -sS "$MCP_URL" \
  -H "Authorization: Bearer $MCP_TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'
curl -sS "$MCP_URL" \
  -H "Authorization: Bearer $MCP_TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_profile","arguments":{}}}'
unset MCP_TOKEN
```
