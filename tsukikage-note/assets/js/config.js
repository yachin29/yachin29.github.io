/*!
 * 月影ノート（Tsukikage Note）— サイト設定
 * --------------------------------------------------------------
 * GAS_ENDPOINT に Google Apps Script の Web アプリ URL（…/exec）を
 * 設定すると「今の月」投稿・ギャラリーが本番モードで動作します。
 * 空文字のままの場合はデモモード（送信なし・サンプル投稿表示）になります。
 * デプロイ手順は /tsukikage-note/gas/README.md を参照してください。
 */
(function () {
  'use strict';
  var TK = (window.TK = window.TK || {});

  TK.CONFIG = {
    /** Google Apps Script Web アプリの URL（例: https://script.google.com/macros/s/XXXX/exec） */
    GAS_ENDPOINT: '',

    /** 投稿画像の長辺最大ピクセル */
    UPLOAD_MAX_EDGE: 1200,
    /** WebP / JPEG 変換品質 */
    UPLOAD_QUALITY: 0.8,
    /** 変換後に許容する最大バイト数（GAS 側の上限と揃える） */
    UPLOAD_MAX_BYTES: 3 * 1024 * 1024,

    /** NASA Image and Video Library API（API キー不要） */
    NASA_API: 'https://images-api.nasa.gov',

    /** 通信タイムアウト（ミリ秒） */
    FETCH_TIMEOUT: 20000,
    POST_TIMEOUT: 60000,

    /** 既定の都市（都市別ムーンビュー・トップの「今夜の月」） */
    DEFAULT_CITY: 'tokyo'
  };
})();
