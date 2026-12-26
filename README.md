# Homepage

Wiiメニューの操作感を参考にしたポートフォリオサイトです。

## モーションの方針

ボタンの発光や押し込み、チャンネルの開閉や切り替えは、ポートフォリオの体験を伝えるための演出です。OSやブラウザの「動きを減らす」設定（`prefers-reduced-motion`）にかかわらず、サイト内のアニメーションとトランジションは同じ動きとタイミングで再生します。演出を追加・変更するときも、この方針を適用します。

## 配信環境

| 環境 | 起動・配信 | 出力先 | 開発メモ |
| --- | --- | --- | --- |
| ローカル | `npm run dev` | Vite 開発サーバー | `.dev.vars` のキーで利用 |
| [ステージング](https://wii-portfolio-staging.pigmentarchives26.workers.dev/) | `npm run deploy:staging` | `dist-staging/` | [開発メモ](https://wii-portfolio-staging.pigmentarchives26.workers.dev/notes/) でログイン |
| [本番](https://wii-portfolio.pigmentarchives26.workers.dev/) | `npm run deploy` | `dist/` | なし |

ステージングに配信して実機で確認した後、本番に反映するときだけ `npm run deploy` を実行します。それぞれ専用の設定と出力先を使ってビルドします。`npm run preview` で確認できるのは本番用の静的ファイルです。

ステージングのサイトはURLを知っていれば閲覧できます。検索エンジン向けに `X-Robots-Tag: noindex, nofollow` を付けています。メモの本文・画像・API・MCPには認証が必要です。本番の配信物には投稿画面、管理画面、撮影ライブラリ、メモ用のWorkerや保存先を含めません。

## ストア

ストアは隣の `../pigment-store` にある独立したGitリポジトリです。ホームページのビルドにストア本体は含みません。Wiiボタンと旧URL（`/store`、`/store/`、`/store/index.html`）の行き先を [vite.config.ts](vite.config.ts) で環境ごとに設定しています。

- ローカルではホームページをポート5173、ストアをポート5174で起動します。それぞれのディレクトリで `npm run dev` を実行します。
- [ストアのステージング](https://pigment-store-staging.pigmentarchives26.workers.dev/) はストア側の `npm run deploy:staging` で更新します。[ストアの開発メモ](https://pigment-store-staging.pigmentarchives26.workers.dev/notes/) には同じステージングキーで別途ログインします。APIはサービスバインディングでホームページのWorkerに転送し、既存のメモを共有します。
- 本番への初回切り替えは、ストア側の `npm run deploy` で `pigment-store.pigmentarchives26.workers.dev` の動作を確認した後に、ホームページをデプロイします。

## 開発メモ

1. 対象の環境で `/notes/` を開きます。ローカルは `.dev.vars`、ステージングは `.dev.vars.staging` に保存した `NOTES_KEY=` の右側の値を使います。ファイルはGit管理外です。
2. ログイン後、左上の「Wii Menu」から戻ってください。メニューでは封筒、サイト全体では鉛筆ボタンまたは M キーで書けます。一般の訪問者には従来の伝言板が表示されます。
3. 名前と本文を入力して投稿します。画面を添付したくないときはチェックを外してください。投稿時の場所と画面サイズ、メニューではスタイル・テーマ・ページ・チャンネルの状態も記録します。
4. `/notes/` で状態・場所・投稿者を絞り込み、メモを開いてコメントや対応状態を更新できます。対応済みへのコメントで未対応に戻ります。詳細ページのURLはログイン済みの人に共有できます。

撮影はブラウザの表示内容をDOMから再構成します。動画、Webカメラ、入力欄、メモ画面は除外します。ぼかしや動き、フォントなどが実際の表示と異なる場合があります。画像は投稿時にのみ送信します。取得に失敗しても本文だけで投稿できます。

### 設定とテスト

- ローカルの [wrangler.notes.jsonc](wrangler.notes.jsonc) とステージングの [wrangler.staging.jsonc](wrangler.staging.jsonc) は同じWorker実装を使います。SQLite付きDurable Objectの保存先と認証キーは環境ごとに独立しています。本番の [wrangler.jsonc](wrangler.jsonc) は静的配信専用です。
- ローカルのキーは初回起動時に作成します。ステージングではCloudflareのSecretに登録済みのキーを通常の再デプロイでも引き継ぎます。新規作成時やキーの更新時だけ、ランダムなキーを `NOTES_KEY=値` の1行で `.dev.vars.staging` に保存して `npm run deploy:staging -- --secrets-file .dev.vars.staging` を実行します。環境変数 `NOTES_KEY` がファイルの設定を上書きしないようにしてください。
- キーを知る人はその環境の全メモを閲覧・更新できます。名前は表示用で、ログインは7日間有効です。キーを変更すると以前のログインは無効になります。
- `npm run test:environments` は本番とステージングの両方をビルドし、配信設定と生成物の分離を確認します。`npm run check:worker` はWorkerの型を生成・検査します。`npm run test:notes` は一時Workerで認証、投稿、画像、返信、状態変更、MCPを検査します。

### AIからの利用

`npm run notes -- list open` で未対応を取得できます。既定の接続先は `http://127.0.0.1:5173` です。別ポートで起動したときは `NOTES_URL` にローカル開発サーバーのURLを指定してください。

```sh
npm run notes -- list all
npm run notes -- get <ID>
npm run notes -- get <ID> /tmp/note.jpg
npm run notes -- comment <ID> "名前" "確認した内容"
npm run notes -- done <ID>
npm run notes -- open <ID>
```

一覧は30件ずつ返します。続きは `list open <nextの値>` で取得できます。画像の保存先には新しいファイル名を指定します。

ステージングには `npm run notes:staging -- list open` のように同じ引数を使います。ステージングの接続先は固定です。キーは環境変数 `STAGING_NOTES_KEY` または `.dev.vars.staging` から取得します。

MCPクライアントからは対象環境の `/api/notes/mcp` にHTTP POSTで接続します。`Authorization: Bearer <NOTES_KEY>` が必要です。対応ツールは `list_notes`、`get_note`（`image: true` で画像も取得）、`create_note`、`comment_note`、`set_note_status` です。接続先の登録はクライアントごとに行ってください。

### 別プロジェクトで使う

共通部分は [dev-notes/](dev-notes/) にあります。ホームページ固有の表示状態や操作は [src/main.ts](src/main.ts) に、ストア固有の処理はストアリポジトリの `store-notes.js` にあります。

1. `dev-notes/`、`notes/index.html` と開発用の [worker/index.ts](worker/index.ts)、[wrangler.notes.jsonc](wrangler.notes.jsonc) をコピーします。Worker名、プロジェクト名、管理画面の `data-project` と `data-home` は移植先に合わせます。
2. `modern-screenshot`、`@cloudflare/vite-plugin`、`wrangler` を開発用依存に追加し、`predev` で `node dev-notes/init.mjs` を実行します。`.dev.vars*` と `.wrangler/` はGit管理と開発サーバーの配信対象から外します。
3. [vite.config.ts](vite.config.ts) の環境別設定を取り込み、対象ページで以下のように呼びます。`notes/index.html` は本番のビルド入力や公開ディレクトリに入れません。

   ```ts
   declare const __DEV_NOTES__: boolean

   if (__DEV_NOTES__) {
     void import('../dev-notes/enable').then(({ enableNotes }) => {
       enableNotes({ describe: () => ({ place: '商品一覧', context: 'サムネイル表示' }) })
     })
   }
   ```

`onReady` でサイト固有のボタンに投稿処理を接続し、`capture` でJPEGのデータURLを返す撮影処理に差し替えられます。画像に含めたくない領域には `data-notes-private` 属性を付けます。
