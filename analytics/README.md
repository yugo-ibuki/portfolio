# ポートフォリオのアクセス解析

`y-ibuki91.app` の Cloudflare Web Analytics を集計し、本人用のダッシュボードに表示します。
公開サイトと MCP とは別の Worker です。サイト側の計測タグは既存の自動挿入を使います。
[Worker の入口](./src/index.ts) はハンドラーの登録だけを行い、HTTP リクエストは [handleRequest()](./src/server.ts)、定期実行は [handleScheduled()](./src/jobs/collect.ts) が処理します。

## 画面を開く

リポジトリのルートで次を実行し、[ローカルの画面](http://127.0.0.1:8788/) を開きます。

```sh
bun install --frozen-lockfile
bun run analytics:dev
```

取得用の設定がない場合は「デモデータ」と明記したサンプルを表示します。
実測値が入っているローカルの D1 を読むには、代わりに次のコマンドで起動します。

```sh
ANALYTICS_LOCAL_D1=true bun run analytics:dev
```

開発時の認証省略は `127.0.0.1` と `localhost` に限定しています。サーバーを外部に公開しないでください。
ローカルの D1 は本番と別です。新規のローカル DB では、開発サーバーの Cloudflare Explorer で
DB に [初期 SQL](./migrations/0001_daily_analytics.sql) を一度実行します。実測値や秘密情報は Git に含めません。

## 数字の読み方

- 7・28・90日間のいずれかと集計終了日を選べます。日本時間の前日までが対象です。棒グラフで日を選ぶと、その日の流入元、入口ページ、国、端末、ブラウザ、OS に切り替わります。
- 訪問数は Cloudflare の Visits です。同じ人が複数回訪問することがあります。流入割合は参照元別の訪問数を参照元不明も含む全訪問数で割ります。
- 閲覧ページの構成比には PV を使います。表示速度は日ごとの LCP の75パーセンタイルです。
- 欠測と訪問ゼロを区別し、比較する両期間が揃った場合だけ前期間比を計算します。サンプリングの有無が不明な日も表示します。
- `GET /api/dashboard?days=7&end=YYYY-MM-DD` は対象期間と直前の同じ日数のデータを返します。終了日を省略すると前日までの集計になります。

## 日次バッチ

1. [Cron の設定](./cloudflare.config.ts) により、毎日 16:00 UTC（翌日 01:00 JST）に [handleScheduled()](./src/jobs/collect.ts) が起動します。
2. [collectDaily()](./src/jobs/collect.ts) が前日と直近6日間の未取得日を選びます。初回は最大6日分です。[Web Analytics の保存期間](https://developers.cloudflare.com/web-analytics/faq/) を考慮し、7日以内に収まる完了日を対象にしています。
3. [fetchDay()](./src/cloudflare.ts) が GraphQL で対象ホストのボットを除くデータを取得します。日付の境界は日本時間の午前0時から翌日の午前0時直前までです。
4. [saveDay()](./src/storage.ts) が日付をキーに D1 の `daily_analytics` を更新します。保存するのは項目別の集計で、IP や属性の組み合わせは保存しません。取得できない日は既存の値を保持し、失敗した日付をエラーに記録します。

週報と月報はこの Worker の外で動く Codex の端末スケジュールです。毎週月曜と毎月1日の午前9時に前週・前月を振り返ります。
Worker のデプロイやリポジトリの複製だけでは、これらのスケジュールは作成されません。

## 本番の初期設定

本体のビルド対象に影響しないよう、解析画面はルートの Vite で独立してビルドします。
本体と MCP のデプロイでは解析 Worker は更新されません。公開前の確認は次のコマンドで行います。

```sh
bun run lint
bun run typecheck
bun test
bun run analytics:deploy --dry-run
```

1. Cloudflare Access に `analytics.y-ibuki91.app` 全体を対象とする Self-hosted アプリを作り、本人のメールアドレスだけを許可します。[Access の JWT 検証](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) を Worker 側でも行います。
2. 次の6項目をリポジトリ外の専用 JSON ファイルに文字列として用意します。取得用トークンには対象アカウントの [Account Analytics の読み取り権限](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/) を使用します。

| Secret | 設定する値 |
| --- | --- |
| `ANALYTICS_ACCOUNT_ID` | 対象の Cloudflare アカウント ID |
| `ANALYTICS_SITE_TAG` | Web Analytics の対象サイト画面の URL にある `siteTag`。ゾーン ID とは異なります |
| `ANALYTICS_API_TOKEN` | GraphQL 取得用の読み取り専用 API トークン |
| `ACCESS_TEAM_DOMAIN` | `チーム名.cloudflareaccess.com` の形式のホスト名。スキーム、パスは不要です |
| `ACCESS_AUD` | 上記の Access アプリの Application Audience（AUD） |
| `ACCESS_EMAIL` | 本人のログインメールアドレス |

3. 対象アカウントで CLI にログインし、以下を実行します。初回デプロイ時に [D1 の自動作成](https://developers.cloudflare.com/d1/examples/d1-and-vinext/) を使用します。D1 の管理画面で Worker の `DB` に紐づいた `portfolio-analytics` の UUID を確認し、初回の定時実行前にテーブルを作ります。

```sh
bun run analytics:deploy --secrets-file /absolute/path/to/analytics-secrets.json
D1_ID='ここを作成されたD1のUUIDに置き換える'
bunx cf d1 migrations apply "$D1_ID" --dir ./analytics/migrations
```

4. 未ログイン時に画面と API の両方が保護され、本人でログインすると開けることを確認します。
   初回集計後に `isDemo: false`、対象日、訪問数、PV、参照元が Web Analytics の同じ日付・ホスト・ボット除外条件と一致するか照合します。
   取得失敗時は Worker の実行履歴、Secret、D1 のテーブルを確認してください。

## D1 の型と保存先

`D1Database` は `bun run analytics:typecheck` 内の `cf workers types` で生成される型です。
実行時は [Worker の設定](./cloudflare.config.ts) で紐づけたデータベースを `env.DB` から操作します。
型生成やローカルビルドだけで、本番のデータベースやテーブルが作られることはありません。
Workers Free でも D1 を使用できます。利用前に [料金](https://developers.cloudflare.com/d1/platform/pricing/) と
[アカウントや DB ごとの上限](https://developers.cloudflare.com/d1/platform/limits/) を確認してください。
