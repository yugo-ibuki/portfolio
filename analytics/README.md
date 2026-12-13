# ポートフォリオのアクセス解析

`y-ibuki91.app` の流入とサイト内での行動を[本人用のダッシュボード](https://analytics.y-ibuki91.app/)に表示します。
公開サイトと MCP とは別の Worker です。流入は自動挿入された Cloudflare Web Analytics のタグ、滞在時間などはサイト側のコードで計測します。
[Worker の入口](./src/index.ts) はハンドラーの登録だけを行い、HTTP リクエストは [handleRequest()](./src/server.ts)、定期実行は [handleScheduled()](./src/jobs/collect.ts) が処理します。

## 画面を開く

リポジトリのルートで次を実行し、[ローカルの画面](http://127.0.0.1:8788/) を開きます。

```sh
bun install --frozen-lockfile
bun run analytics:dev
```

取得用の設定がない場合は「デモデータ」と明記したサンプルを表示します。
ローカルの D1 を使う場合は、リポジトリのルートからテーブルを準備して起動します。

```sh
D1_ID=$(bun -e "import { analyticsDatabase } from './analytics/database.js'; console.log(analyticsDatabase.id)")
bunx cf d1 migrations apply "$D1_ID" --dir ./analytics/migrations --local
ANALYTICS_LOCAL_D1=true bun run analytics:dev
```

開発時の認証省略は `127.0.0.1` と `localhost` に限定しています。サーバーを外部に公開しないでください。
別のターミナルで `bun dev` を実行して [公開サイトの開発版](http://localhost:3000/) を操作します。
両方の Worker はルートの `.cloudflare/state` 内のローカル D1 を共有します。本番や以前の `analytics/.cloudflare/state` とは別です。
実測値や秘密情報は Git に含めません。

## 数字の読み方

- 7・28・90日間のいずれかと集計終了日を選べます。日本時間の前日までが対象です。棒グラフで日を選ぶと、その日の流入元、入口ページ、国、端末、ブラウザ、OS に切り替わります。
- 訪問数は Cloudflare の Visits です。同じ人が複数回訪問することがあります。流入割合は参照元別の訪問数を参照元不明も含む全訪問数で割ります。
- 閲覧ページの構成比には PV を使います。表示速度は日ごとの LCP の75パーセンタイルです。
- 欠測と訪問ゼロを区別し、比較する両期間が揃った場合だけ前期間比を計算します。サンプリングの有無が不明な日も表示します。
- `GET /api/dashboard?days=7&end=YYYY-MM-DD` は対象期間と直前の同じ日数のデータを返します。終了日を省略すると前日までの集計になります。

## 閲覧とリンクの利用

1. [usePageEngagement](../src/features/analytics/usePageEngagement.ts) が、ページを表示するごとに一時的な ID を作ります。別のタブを見ている時間を除き、画面が表示された時間を累積します。表示したまま離席した時間は含みます。
2. 表示中は60秒ごと、リンクを押したとき、タブが非表示になったとき、ページを移動したときに、累計値を公開サイトの `POST /api/events` に送ります。リンクは掲載中の GitHub プロフィールとリポジトリ、メールリンクが対象です。問い合わせの送信完了は計測しません。
3. [受信処理](../src/features/analytics/ingest.ts) が送信元・項目・サイズ・値を検証し、同じ ID の新しい連番だけを D1 の `page_engagement` に保存します。日付は最初の受信日（日本時間）です。テーブルに IP、メールアドレス、クエリ文字列、ページをまたぐ訪問者 ID は保存しません。
4. 本人限定の [集計 API](./src/dashboard.ts) がリクエスト時に日別・ページ別の合計と GitHub のリンク先別の回数を取得します。当日分は翌日から表示され、日次バッチでの取り込みは不要です。画面や API には閲覧 ID を返しません。

平均滞在時間と平均スクロール到達率の分母は、独自に計測できた閲覧数です。各閲覧のスクロール可能な距離に対する最も下まで進んだ位置を記録し、1画面に収まるページは100%とします。
JavaScript が動かない場合や送信に失敗した場合は記録が欠けます。Cloudflare の PV や訪問数とは別集計で、過去の滞在時間を復元したり、個々の流入元と行動を結びつけたりはできません。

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

3. 対象アカウントで CLI にログインし、[共有設定](./database.js) の UUID が `portfolio-analytics` のものと一致することを確認します。
   新しい環境では先に D1 を作成し、共有設定を更新します。リポジトリのルートでマイグレーションを適用し、解析画面、公開サイトの順でデプロイします。設定済みの環境での更新は `--secrets-file` を省略します。

```sh
D1_ID=$(bun -e "import { analyticsDatabase } from './analytics/database.js'; console.log(analyticsDatabase.id)")
bunx cf d1 migrations list "$D1_ID" --dir ./analytics/migrations
bunx cf d1 migrations apply "$D1_ID" --dir ./analytics/migrations
bun run analytics:deploy --secrets-file /absolute/path/to/analytics-secrets.json
bun run deploy
```

4. 未ログイン時に画面と API の両方が保護され、本人でログインすると開けることを確認します。
   初回集計後に `isDemo: false`、対象日、訪問数、PV、参照元が Web Analytics の同じ日付・ホスト・ボット除外条件と一致するか照合します。
   取得失敗時は Worker の実行履歴、Secret、D1 のテーブルを確認してください。

## D1 の型と保存先

`D1Database` は `bun run analytics:typecheck` 内の `cf workers types` で生成される型です。
実行時は [解析 Worker](./cloudflare.config.ts) の `env.DB` と [公開サイト](../cloudflare.config.ts) の `env.ANALYTICS_DB` が同じ D1 を参照します。
型生成やローカルビルドだけで、本番のデータベースやテーブルが作られることはありません。
Workers Free でも D1 を使用できます。利用前に [料金](https://developers.cloudflare.com/d1/platform/pricing/) と
[アカウントや DB ごとの上限](https://developers.cloudflare.com/d1/platform/limits/) を確認してください。
