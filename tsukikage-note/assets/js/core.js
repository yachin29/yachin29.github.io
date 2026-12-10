/*!
 * 月影ノート — 共通コア（ヘッダー／フッター／ユーティリティ／ダイアログ）
 * 全ページで読み込むクラシックスクリプト。window.TK 名前空間に機能を公開します。
 */
(function () {
  'use strict';
  var TK = (window.TK = window.TK || {});
  var doc = document;
  var body = doc.body;

  /* ------------------------------------------------------------------
   * 基本情報・URL ヘルパー
   * ------------------------------------------------------------------ */
  TK.root = (body && body.dataset.root) || './';
  TK.page = (body && body.dataset.page) || 'home';
  TK.isFileProtocol = location.protocol === 'file:';

  /**
   * サイト内 URL を生成する。file:// で開いた場合は index.html を補完。
   * @param {string} path 例: 'moon-schedule/'（トップは ''）
   * @param {Object} [params] クエリパラメータ（null / '' は除外）
   * @param {string} [hash]
   */
  TK.url = function (path, params, hash) {
    var p = TK.root + (path || '');
    if (TK.isFileProtocol && (p.slice(-1) === '/' || !path)) {
      p += (p.slice(-1) === '/' ? '' : '/') + 'index.html';
    }
    if (params) {
      var qs = new URLSearchParams();
      Object.keys(params).forEach(function (k) {
        var v = params[k];
        if (v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v))) return;
        qs.set(k, String(v));
      });
      var s = qs.toString();
      if (s) p += '?' + s;
    }
    if (hash) p += '#' + hash;
    return p;
  };

  TK.asset = function (path) {
    return TK.root + 'assets/' + path;
  };

  TK.params = new URLSearchParams(location.search);

  /* ------------------------------------------------------------------
   * DOM ユーティリティ
   * ------------------------------------------------------------------ */
  TK.$ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  TK.$$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  TK.esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  };

  /** HTML 文字列から要素を 1 つ生成 */
  TK.html = function (str) {
    var t = doc.createElement('template');
    t.innerHTML = String(str).trim();
    return t.content.firstElementChild;
  };

  TK.clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
  TK.pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

  TK.debounce = function (fn, wait) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  };

  TK.formatBytes = function (bytes) {
    if (!isFinite(bytes)) return '-';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + ' KB';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  };

  /** タイムアウト付き fetch */
  TK.fetchWithTimeout = function (url, options, timeout) {
    options = options || {};
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    if (ctrl) {
      options.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, timeout || (TK.CONFIG && TK.CONFIG.FETCH_TIMEOUT) || 20000);
    }
    return fetch(url, options).finally(function () { if (timer) clearTimeout(timer); });
  };

  /** localStorage の安全なラッパー */
  TK.store = {
    get: function (k, def) {
      try { var v = localStorage.getItem('tk:' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) {
      try { localStorage.setItem('tk:' + k, JSON.stringify(v)); } catch (e) { /* noop */ }
    }
  };

  /* ------------------------------------------------------------------
   * タイムゾーン（IANA）ユーティリティ
   * ------------------------------------------------------------------ */
  var dtfCache = {};
  function dtf(tz) {
    if (!dtfCache[tz]) {
      dtfCache[tz] = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'
      });
    }
    return dtfCache[tz];
  }
  var WEEK_EN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  var WEEK_JA = ['日', '月', '火', '水', '木', '金', '土'];

  TK.tz = {
    browser: (function () {
      try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; }
    })(),
    /** 指定タイムゾーンでの日時成分 */
    parts: function (date, tz) {
      var o = {};
      dtf(tz).formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
      return {
        y: +o.year, m: +o.month, d: +o.day,
        h: +o.hour % 24, mi: +o.minute, s: +o.second,
        wd: WEEK_EN[o.weekday]
      };
    },
    /** UTC からのオフセット（分） */
    offset: function (date, tz) {
      var p = TK.tz.parts(date, tz);
      var asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
      return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
    },
    /** タイムゾーン上の壁時計時刻 → Date（UTC 瞬間） */
    zonedToUtc: function (y, m, d, h, mi, tz) {
      var guess = Date.UTC(y, m - 1, d, h || 0, mi || 0);
      var off1 = TK.tz.offset(new Date(guess), tz);
      var t = guess - off1 * 60000;
      var off2 = TK.tz.offset(new Date(t), tz);
      if (off2 !== off1) t = guess - off2 * 60000;
      return new Date(t);
    },
    today: function (tz) {
      var p = TK.tz.parts(new Date(), tz);
      return { y: p.y, m: p.m, d: p.d };
    },
    /** 'HH:mm' */
    time: function (date, tz) {
      var p = TK.tz.parts(date, tz);
      return TK.pad2(p.h) + ':' + TK.pad2(p.mi);
    },
    /** 'YYYY年M月D日（曜）' */
    dateJa: function (y, m, d) {
      var wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      return y + '年' + m + '月' + d + '日（' + WEEK_JA[wd] + '）';
    },
    /** 'M/D HH:mm' */
    shortDateTime: function (date, tz) {
      var p = TK.tz.parts(date, tz);
      return p.m + '/' + p.d + '（' + WEEK_JA[p.wd] + '） ' + TK.pad2(p.h) + ':' + TK.pad2(p.mi);
    },
    offsetLabel: function (date, tz) {
      var off = TK.tz.offset(date, tz);
      var sign = off >= 0 ? '+' : '−';
      var a = Math.abs(off);
      return 'UTC' + sign + Math.floor(a / 60) + (a % 60 ? ':' + TK.pad2(a % 60) : '');
    },
    /** 'YYYY-MM-DD' */
    iso: function (y, m, d) { return y + '-' + TK.pad2(m) + '-' + TK.pad2(d); },
    parseIso: function (s) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
      if (!m) return null;
      var y = +m[1], mo = +m[2], d = +m[3];
      var t = new Date(Date.UTC(y, mo - 1, d));
      if (t.getUTCMonth() !== mo - 1) return null;
      return { y: y, m: mo, d: d };
    },
    addDays: function (ymd, n) {
      var t = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + n));
      return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
    }
  };

  /* ------------------------------------------------------------------
   * アイコン（線画 SVG）
   * ------------------------------------------------------------------ */
  var ICON_PATHS = {
    moon: '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 5 9-5" opacity=".55"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7h8M8 10.5h5"/>',
    scroll: '<path d="M7 3h11a2 2 0 0 1 2 2v12"/><path d="M7 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2H9v2a2 2 0 1 1-4 0"/><path d="M9 8h7M9 11.5h5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chevronLeft: '<path d="m15 6-6 6 6 6"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    pin: '<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-9 8.5"/>',
    imageOff: '<path d="M3 3l18 18"/><path d="M20.5 16.5V6.5a2 2 0 0 0-2-2H8.5M3.5 7v10.5a2 2 0 0 0 2 2H17"/><path d="m14 14 2.5 2.5"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
    zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
    zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.5M12 17.2v.2"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    move: '<path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>',
    send: '<path d="M21 3 10 14"/><path d="M21 3 14.5 21 10 14 3 9.5 21 3Z"/>',
    filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8L4 5Z"/>',
    sunrise: '<path d="M3 18h18M6.3 13.5a6 6 0 0 1 11.4 0"/><path d="M12 3v5M9.5 5.5 12 3l2.5 2.5"/>',
    sunset: '<path d="M3 18h18M6.3 13.5a6 6 0 0 1 11.4 0"/><path d="M12 8V3M9.5 5.5 12 8l2.5-2.5"/>'
  };

  /**
   * アイコン SVG 文字列
   * @param {string} name
   * @param {number} [size=20]
   * @param {string} [cls]
   */
  TK.icon = function (name, size, cls) {
    size = size || 20;
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" width="' + size + '" height="' + size +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (ICON_PATHS[name] || '') + '</svg>';
  };

  /** ロゴマーク（三日月＋円） */
  TK.logoSvg = function (size) {
    size = size || 28;
    return '<svg class="brand-mark" width="' + size + '" height="' + size + '" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
      '<circle cx="16" cy="16" r="14.5" fill="none" stroke="rgba(246,211,101,.35)" stroke-width="1"/>' +
      '<path d="M21.6 6.2a10.5 10.5 0 1 0 4.3 13.6A8.6 8.6 0 0 1 21.6 6.2Z" fill="#F6D365"/>' +
      '</svg>';
  };

  /* ------------------------------------------------------------------
   * ナビゲーション定義
   * ------------------------------------------------------------------ */
  TK.NAV = [
    { id: 'home', path: '', label: 'トップ', icon: 'moon', desc: '月影ノートのはじまり' },
    { id: 'schedule', path: 'moon-schedule/', label: '都市別ムーンビュー', icon: 'globe', desc: '世界の都市の月の出・入りと月相' },
    { id: 'overlay', path: 'overlay/', label: '月オーバーレイ', icon: 'layers', desc: '月の写真にガイドを重ねる' },
    { id: 'guide', path: 'moon-guide/', label: '月の図鑑', icon: 'book', desc: '月相・海・クレーターと NASA アーカイブ' },
    { id: 'myths', path: 'myths/', label: '月の神話', icon: 'scroll', desc: '世界各地の月の物語' },
    { id: 'live', path: 'live-moon/', label: '今の月', icon: 'camera', desc: '世界中の「今の月」投稿ギャラリー' }
  ];

  /* ------------------------------------------------------------------
   * ヘッダー
   * ------------------------------------------------------------------ */
  function renderHeader() {
    var slot = doc.getElementById('site-header');
    if (!slot) return;

    var links = TK.NAV.map(function (n) {
      var cur = n.id === TK.page;
      return '<li><a href="' + TK.url(n.path) + '"' + (cur ? ' aria-current="page" class="is-current"' : '') + '>' +
        TK.esc(n.label) + '</a></li>';
    }).join('');

    var mobileLinks = TK.NAV.map(function (n) {
      var cur = n.id === TK.page;
      return '<li><a href="' + TK.url(n.path) + '"' + (cur ? ' aria-current="page" class="is-current"' : '') + '>' +
        '<span class="mnav-icon">' + TK.icon(n.icon, 20) + '</span>' +
        '<span class="mnav-text"><span class="mnav-label">' + TK.esc(n.label) + '</span>' +
        '<span class="mnav-desc">' + TK.esc(n.desc) + '</span></span>' +
        (cur ? '<span class="mnav-here">現在地</span>' : '') +
        '</a></li>';
    }).join('');

    slot.outerHTML =
      '<header class="site-header" id="site-header">' +
      '  <div class="container header-inner">' +
      '    <a class="brand" href="' + TK.url('') + '" aria-label="月影ノート トップへ">' + TK.logoSvg(28) +
      '      <span class="brand-text"><span class="brand-name">月影ノート</span><span class="brand-en">Tsukikage Note</span></span></a>' +
      '    <nav class="global-nav" aria-label="メインナビゲーション"><ul>' + links + '</ul></nav>' +
      '    <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="mobile-nav" aria-label="メニューを開く">' +
      '      <span class="nav-toggle-bar"></span><span class="nav-toggle-bar"></span><span class="nav-toggle-bar"></span></button>' +
      '  </div>' +
      '  <div class="mobile-nav" id="mobile-nav" hidden>' +
      '    <nav class="container" aria-label="モバイルナビゲーション"><ul>' + mobileLinks + '</ul></nav>' +
      '  </div>' +
      '</header>';

    var header = doc.getElementById('site-header');
    var toggle = TK.$('.nav-toggle', header);
    var panel = TK.$('#mobile-nav', header);

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      header.classList.toggle('is-menu-open', open);
      doc.documentElement.classList.toggle('is-scroll-locked', open);
      if (open) {
        panel.hidden = false;
        var first = TK.$('a', panel);
        if (first) first.focus({ preventScroll: true });
      } else {
        panel.hidden = true;
      }
    }
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    panel.addEventListener('click', function (e) {
      if (e.target === panel) setOpen(false);
    });
    window.addEventListener('resize', TK.debounce(function () {
      if (window.innerWidth > 960 && toggle.getAttribute('aria-expanded') === 'true') setOpen(false);
    }, 150));

    // スクロールで背景を濃くする
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ------------------------------------------------------------------
   * フッター
   * ------------------------------------------------------------------ */
  function renderFooter() {
    var slot = doc.getElementById('site-footer');
    if (!slot) return;
    var year = new Date().getFullYear();
    var links = TK.NAV.map(function (n) {
      return '<li><a href="' + TK.url(n.path) + '">' + TK.esc(n.label) + '</a></li>';
    }).join('');

    slot.outerHTML =
      '<footer class="site-footer">' +
      '  <div class="container footer-inner">' +
      '    <div class="footer-brand">' +
      '      <a class="brand" href="' + TK.url('') + '">' + TK.logoSvg(26) +
      '        <span class="brand-text"><span class="brand-name">月影ノート</span><span class="brand-en">Tsukikage Note</span></span></a>' +
      '      <p class="footer-lead">世界の月相・オーバーレイ・神話・今の月を巡る観測帖。<br>月の出入りや月相の計算は、すべてお使いのブラウザ内で行っています。</p>' +
      '    </div>' +
      '    <nav class="footer-nav" aria-label="フッターナビゲーション"><h2 class="footer-heading">ページ</h2><ul>' + links + '</ul></nav>' +
      '    <div class="footer-credits">' +
      '      <h2 class="footer-heading">クレジット</h2>' +
      '      <ul>' +
      '        <li>ヒーロー画像「Earthrise」: NASA / Apollo 8（William Anders, 1968）— パブリックドメイン</li>' +
      '        <li>サンプル月画像: Gregory H. Revera — <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a></li>' +
      '        <li>画像検索: <a href="https://images.nasa.gov/" target="_blank" rel="noopener">NASA Image and Video Library</a>（NASA の公認・推奨を意味するものではありません）</li>' +
      '        <li>天文計算: J. Meeus『Astronomical Algorithms』に基づく近似式</li>' +
      '      </ul>' +
      '    </div>' +
      '  </div>' +
      '  <div class="container footer-bottom">' +
      '    <small>&copy; ' + year + ' 月影ノート（Tsukikage Note）</small>' +
      '    <a class="footer-top" href="#main">ページの先頭へ</a>' +
      '  </div>' +
      '</footer>';
  }

  /* ------------------------------------------------------------------
   * 画像フォールバック（比率固定枠 .media 内の画像が読めない場合）
   * ------------------------------------------------------------------ */
  doc.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    // data-fallback があれば 1 回だけ差し替え
    var fb = img.getAttribute('data-fallback');
    if (fb && img.getAttribute('data-fallback-used') !== '1') {
      img.setAttribute('data-fallback-used', '1');
      img.src = fb;
      return;
    }
    var frame = img.closest('.media');
    if (frame) {
      frame.classList.add('is-broken');
      if (!TK.$('.media-fallback', frame)) {
        frame.insertAdjacentHTML('beforeend',
          '<span class="media-fallback" role="img" aria-label="画像を読み込めませんでした">' + TK.icon('imageOff', 28) +
          '<span>画像を読み込めませんでした</span></span>');
      }
    }
  }, true);

  /* ------------------------------------------------------------------
   * トースト
   * ------------------------------------------------------------------ */
  var toastWrap;
  TK.toast = function (message, type) {
    if (!toastWrap) {
      toastWrap = doc.createElement('div');
      toastWrap.className = 'toast-wrap';
      toastWrap.setAttribute('role', 'status');
      toastWrap.setAttribute('aria-live', 'polite');
      body.appendChild(toastWrap);
    }
    var el = doc.createElement('div');
    el.className = 'toast' + (type ? ' toast--' + type : '');
    el.innerHTML = TK.icon(type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info', 18) + '<span>' + TK.esc(message) + '</span>';
    toastWrap.appendChild(el);
    setTimeout(function () { el.classList.add('is-leaving'); }, 3600);
    setTimeout(function () { el.remove(); }, 4000);
  };

  /* ------------------------------------------------------------------
   * ダイアログ（ライトボックス等）
   * ------------------------------------------------------------------ */
  /**
   * @param {Object} opt
   * @param {string} opt.title
   * @param {string|Node} opt.content HTML 文字列または Node
   * @param {string} [opt.size] 'lg' | 'md'
   * @param {Function} [opt.onClose]
   * @returns {{el: HTMLDialogElement, close: Function, body: HTMLElement}}
   */
  TK.dialog = function (opt) {
    var dlg = doc.createElement('dialog');
    dlg.className = 'tk-dialog' + (opt.size ? ' tk-dialog--' + opt.size : '');
    dlg.setAttribute('aria-label', opt.title || 'ダイアログ');
    dlg.innerHTML =
      '<div class="tk-dialog-inner">' +
      '  <div class="tk-dialog-head"><h2 class="tk-dialog-title">' + TK.esc(opt.title || '') + '</h2>' +
      '    <button type="button" class="btn btn-icon btn-ghost tk-dialog-close" aria-label="閉じる">' + TK.icon('close', 20) + '</button></div>' +
      '  <div class="tk-dialog-body"></div>' +
      '</div>';
    var bodyEl = TK.$('.tk-dialog-body', dlg);
    if (typeof opt.content === 'string') bodyEl.innerHTML = opt.content;
    else if (opt.content) bodyEl.appendChild(opt.content);
    body.appendChild(dlg);

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      if (dlg.open) dlg.close();
      doc.documentElement.classList.remove('is-scroll-locked');
      dlg.remove();
      if (opt.onClose) opt.onClose();
    }
    TK.$('.tk-dialog-close', dlg).addEventListener('click', close);
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) close(); // 背景クリック
    });
    doc.documentElement.classList.add('is-scroll-locked');
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    return { el: dlg, body: bodyEl, close: close };
  };

  /**
   * 画像拡大ライトボックス
   * @param {Object} o {src, alt, title, meta(HTML), actions:[{label, href, icon, primary, onClick}] , fallback}
   */
  TK.lightbox = function (o) {
    var actions = (o.actions || []).map(function (a, i) {
      var cls = 'btn ' + (a.primary ? 'btn-primary' : 'btn-secondary');
      var inner = (a.icon ? TK.icon(a.icon, 18) : '') + '<span>' + TK.esc(a.label) + '</span>';
      return a.href
        ? '<a class="' + cls + '" href="' + TK.esc(a.href) + '"' + (a.external ? ' target="_blank" rel="noopener"' : '') + ' data-action="' + i + '">' + inner + '</a>'
        : '<button type="button" class="' + cls + '" data-action="' + i + '">' + inner + '</button>';
    }).join('');
    var content =
      '<figure class="lightbox">' +
      '  <div class="lightbox-media media media--contain">' +
      '    <img src="' + TK.esc(o.src) + '" alt="' + TK.esc(o.alt || '') + '"' + (o.fallback ? ' data-fallback="' + TK.esc(o.fallback) + '"' : '') + '>' +
      '  </div>' +
      '  <figcaption class="lightbox-caption">' + (o.meta || '') +
      (actions ? '<div class="lightbox-actions">' + actions + '</div>' : '') +
      '  </figcaption>' +
      '</figure>';
    var d = TK.dialog({ title: o.title || '画像', content: content, size: 'lg' });
    TK.$$('[data-action]', d.el).forEach(function (btn) {
      var a = o.actions[+btn.getAttribute('data-action')];
      if (a && a.onClick) btn.addEventListener('click', function (e) { a.onClick(e, d); });
    });
    return d;
  };

  /* ------------------------------------------------------------------
   * 画像の読み込み（CORS 対応・汚染判定）
   * ------------------------------------------------------------------ */
  /**
   * @param {string} src
   * @returns {Promise<{img: HTMLImageElement, tainted: boolean}>}
   */
  TK.loadImage = function (src) {
    function attempt(cors) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        if (cors) img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = function () { resolve(img); };
        img.onerror = function () { reject(new Error('load failed')); };
        img.src = src;
      });
    }
    var isLocal = /^(blob:|data:)/.test(src);
    if (isLocal) return attempt(false).then(function (img) { return { img: img, tainted: false }; });
    return attempt(true)
      .then(function (img) { return { img: img, tainted: TK.isFileProtocol }; })
      .catch(function () {
        return attempt(false).then(function (img) { return { img: img, tainted: true }; });
      });
  };

  /* ------------------------------------------------------------------
   * 初期化
   * ------------------------------------------------------------------ */
  renderHeader();
  renderFooter();

  // 現在年などの差し込み
  TK.$$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
