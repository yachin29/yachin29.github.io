/*!
 * 月影ノート — 都市プリセット（緯度・経度・IANA タイムゾーン）
 */
(function () {
  'use strict';
  var TK = (window.TK = window.TK || {});

  TK.REGIONS = [
    { id: 'asia', name: 'アジア' },
    { id: 'mideast-africa', name: '中東・アフリカ' },
    { id: 'europe', name: 'ヨーロッパ' },
    { id: 'americas', name: '南北アメリカ' },
    { id: 'oceania', name: 'オセアニア' },
    { id: 'arctic', name: '北極圏' }
  ];

  /* eslint-disable */
  TK.CITIES = [
    { id: 'tokyo',      name: '東京',           country: '日本',            en: 'Tokyo',        lat: 35.6812,  lon: 139.7671,  tz: 'Asia/Tokyo',          region: 'asia' },
    { id: 'kyoto',      name: '京都',           country: '日本',            en: 'Kyoto',        lat: 35.0116,  lon: 135.7681,  tz: 'Asia/Tokyo',          region: 'asia' },
    { id: 'beijing',    name: '北京',           country: '中国',            en: 'Beijing',      lat: 39.9042,  lon: 116.4074,  tz: 'Asia/Shanghai',       region: 'asia' },
    { id: 'seoul',      name: 'ソウル',         country: '韓国',            en: 'Seoul',        lat: 37.5665,  lon: 126.9780,  tz: 'Asia/Seoul',          region: 'asia' },
    { id: 'delhi',      name: 'ニューデリー',   country: 'インド',          en: 'New Delhi',    lat: 28.6139,  lon: 77.2090,   tz: 'Asia/Kolkata',        region: 'asia' },
    { id: 'baghdad',    name: 'バグダッド',     country: 'イラク',          en: 'Baghdad',      lat: 33.3152,  lon: 44.3661,   tz: 'Asia/Baghdad',        region: 'mideast-africa' },
    { id: 'cairo',      name: 'カイロ',         country: 'エジプト',        en: 'Cairo',        lat: 30.0444,  lon: 31.2357,   tz: 'Africa/Cairo',        region: 'mideast-africa' },
    { id: 'capetown',   name: 'ケープタウン',   country: '南アフリカ',      en: 'Cape Town',    lat: -33.9249, lon: 18.4241,   tz: 'Africa/Johannesburg', region: 'mideast-africa' },
    { id: 'athens',     name: 'アテネ',         country: 'ギリシャ',        en: 'Athens',       lat: 37.9838,  lon: 23.7275,   tz: 'Europe/Athens',       region: 'europe' },
    { id: 'london',     name: 'ロンドン',       country: 'イギリス',        en: 'London',       lat: 51.5074,  lon: -0.1278,   tz: 'Europe/London',       region: 'europe' },
    { id: 'paris',      name: 'パリ',           country: 'フランス',        en: 'Paris',        lat: 48.8566,  lon: 2.3522,    tz: 'Europe/Paris',        region: 'europe' },
    { id: 'oslo',       name: 'オスロ',         country: 'ノルウェー',      en: 'Oslo',         lat: 59.9139,  lon: 10.7522,   tz: 'Europe/Oslo',         region: 'europe' },
    { id: 'newyork',    name: 'ニューヨーク',   country: 'アメリカ',        en: 'New York',     lat: 40.7128,  lon: -74.0060,  tz: 'America/New_York',    region: 'americas' },
    { id: 'mexicocity', name: 'メキシコシティ', country: 'メキシコ',        en: 'Mexico City',  lat: 19.4326,  lon: -99.1332,  tz: 'America/Mexico_City', region: 'americas' },
    { id: 'cusco',      name: 'クスコ',         country: 'ペルー',          en: 'Cusco',        lat: -13.5320, lon: -71.9675,  tz: 'America/Lima',        region: 'americas' },
    { id: 'santiago',   name: 'サンティアゴ',   country: 'チリ',            en: 'Santiago',     lat: -33.4489, lon: -70.6693,  tz: 'America/Santiago',    region: 'americas' },
    { id: 'honolulu',   name: 'ホノルル',       country: 'アメリカ（ハワイ）', en: 'Honolulu',  lat: 21.3069,  lon: -157.8583, tz: 'Pacific/Honolulu',    region: 'oceania' },
    { id: 'sydney',     name: 'シドニー',       country: 'オーストラリア',  en: 'Sydney',       lat: -33.8688, lon: 151.2093,  tz: 'Australia/Sydney',    region: 'oceania' },
    { id: 'auckland',   name: 'オークランド',   country: 'ニュージーランド', en: 'Auckland',    lat: -36.8485, lon: 174.7633,  tz: 'Pacific/Auckland',    region: 'oceania' },
    { id: 'nuuk',       name: 'ヌーク',         country: 'グリーンランド',  en: 'Nuuk',         lat: 64.1814,  lon: -51.6941,  tz: 'America/Nuuk', tzAlt: 'America/Godthab', region: 'arctic' },
    { id: 'tromso',     name: 'トロムソ',       country: 'ノルウェー',      en: 'Tromsø',       lat: 69.6492,  lon: 18.9553,   tz: 'Europe/Oslo',         region: 'arctic' }
  ];
  /* eslint-enable */

  // 古いブラウザで未対応のタイムゾーン名をフォールバック
  TK.CITIES.forEach(function (c) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: c.tz }); }
    catch (e) { c.tz = c.tzAlt || 'UTC'; }
  });

  TK.cityById = function (id) {
    for (var i = 0; i < TK.CITIES.length; i++) if (TK.CITIES[i].id === id) return TK.CITIES[i];
    return null;
  };
  TK.regionName = function (id) {
    for (var i = 0; i < TK.REGIONS.length; i++) if (TK.REGIONS[i].id === id) return TK.REGIONS[i].name;
    return '';
  };

  /** 地域ごとにグループ化した <option> HTML */
  TK.cityOptionsHtml = function (selectedId) {
    return TK.REGIONS.map(function (r) {
      var opts = TK.CITIES.filter(function (c) { return c.region === r.id; }).map(function (c) {
        return '<option value="' + c.id + '"' + (c.id === selectedId ? ' selected' : '') + '>' +
          TK.esc(c.name) + '（' + TK.esc(c.country) + '）</option>';
      }).join('');
      return '<optgroup label="' + TK.esc(r.name) + '">' + opts + '</optgroup>';
    }).join('');
  };

  /** 緯度・経度の表記 */
  TK.formatLatLon = function (lat, lon) {
    return Math.abs(lat).toFixed(2) + '°' + (lat >= 0 ? 'N' : 'S') + ' / ' + Math.abs(lon).toFixed(2) + '°' + (lon >= 0 ? 'E' : 'W');
  };
})();
