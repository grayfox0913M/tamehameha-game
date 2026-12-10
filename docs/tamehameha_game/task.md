# ためはめ波ゲーム タスクリスト（フェーズ1：CPU戦プロトタイプ）

- [x] フェーズ1仕様整理（固有技・オンライン要素を後回しにし、基本CPU戦に集中）
- [x] 基本バトル＆CPU思考ロジック (`public/js/game-core.js`) の実装
  - [x] 体力制・気力・基本3段階攻撃（気弾 / ためはめ波 / 超ためはめ波）・ためる・ガードの判定
  - [x] シンプルな基礎ステータス割り振り（体力・攻撃・気力）の反映
  - [x] 気力状況を読むCPU思考AI（よわい・ふつう・つよい）
- [x] 縦長UI・パーツアニメーション・サウンドの実装
  - [x] `public/js/sound.js`（パン・パンの手拍子音＆ため・ガード・ビーム効果音）
  - [x] `public/js/fighter-view.js`（頭＋胴体ベース＋表情差分＋左右の手パーツ移動アニメーション）
  - [x] `public/index.html` ＆ `public/css/style.css`（スマホ縦長レイアウト・ビーム相殺エフェクト）
  - [x] `public/js/main.js`（パン・パン・ACT・行動処理のリズムループと先行入力制御）
- [x] 動作確認環境と説明書の整備
  - [x] `scripts/dev-server.mjs` / `package.json` の作成と単体テスト確認
  - [x] `docs/tamehameha_game/walkthrough.md` の作成
