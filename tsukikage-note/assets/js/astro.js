/*!
 * 月影ノート — 天文計算エンジン（ブラウザ内完結・API キー不要）
 * ------------------------------------------------------------------
 * J. Meeus『Astronomical Algorithms』第 2 版の
 *   - 第 47 章 月の位置（主要項を採用した短縮版。黄経誤差 ~10″ 程度）
 *   - 第 25 章 太陽の位置（低精度式）
 *   - 第 48 章 月の輝面比と明るい縁の位置角
 *   - 第 13/14 章 座標変換・視差角（パララクティック角）
 * を実装しています（suncalc と同系統の手法をより高精度化したもの）。
 *
 * 角度は特記なき限り「度」、距離は km。
 */
(function () {
  'use strict';
  var TK = (window.TK = window.TK || {});

  var RAD = Math.PI / 180;
  var DEG = 180 / Math.PI;
  var J2000 = 2451545.0;
  var SYNODIC = 29.530588853;   // 朔望月（日）
  var DELTA_T = 69;             // TT − UT（秒）2020 年代の概算
  var AU = 149597870.7;
  var EARTH_R = 6378.14;

  function sin(d) { return Math.sin(d * RAD); }
  function cos(d) { return Math.cos(d * RAD); }
  function norm360(x) { x %= 360; return x < 0 ? x + 360 : x; }
  function norm180(x) { x = norm360(x); return x > 180 ? x - 360 : x; }

  function toJd(date) { return date.getTime() / 86400000 + 2440587.5; }
  function fromJd(jd) { return new Date((jd - 2440587.5) * 86400000); }
  function centuriesTT(date) { return (toJd(date) + DELTA_T / 86400 - J2000) / 36525; }

  /* ------------------------------------------------------------------
   * 月の黄道座標（Meeus 第 47 章・主要項）
   * 各行: [D, M, M', F, Σl(1e-6°), Σr(1e-3 km)]
   * ------------------------------------------------------------------ */
  var LR = [
    [0, 0, 1, 0, 6288774, -20905355],
    [2, 0, -1, 0, 1274027, -3699111],
    [2, 0, 0, 0, 658314, -2955968],
    [0, 0, 2, 0, 213618, -569925],
    [0, 1, 0, 0, -185116, 48888],
    [0, 0, 0, 2, -114332, -3149],
    [2, 0, -2, 0, 58793, 246158],
    [2, -1, -1, 0, 57066, -152138],
    [2, 0, 1, 0, 53322, -170733],
    [2, -1, 0, 0, 45758, -204586],
    [0, 1, -1, 0, -40923, -129620],
    [1, 0, 0, 0, -34720, 108743],
    [0, 1, 1, 0, -30383, 104755],
    [2, 0, 0, -2, 15327, 10321],
    [0, 0, 1, 2, -12528, 0],
    [0, 0, 1, -2, 10980, 79661],
    [4, 0, -1, 0, 10675, -34782],
    [0, 0, 3, 0, 10034, -23210],
    [4, 0, -2, 0, 8548, -21636],
    [2, 1, -1, 0, -7888, 24208],
    [2, 1, 0, 0, -6766, 30824],
    [1, 0, -1, 0, -5163, -8379],
    [1, 1, 0, 0, 4987, -16675],
    [2, -1, 1, 0, 4036, -12831],
    [2, 0, 2, 0, 3994, -10445],
    [4, 0, 0, 0, 3861, -11650],
    [2, 0, -3, 0, 3665, 14403],
    [0, 1, -2, 0, -2689, -7003],
    [2, 0, -1, 2, -2602, 0],
    [2, -1, -2, 0, 2390, 10056],
    [1, 0, 1, 0, -2348, 6322],
    [2, -2, 0, 0, 2236, -9884],
    [0, 1, 2, 0, -2120, 5751],
    [0, 2, 0, 0, -2069, 0],
    [2, -2, -1, 0, 2048, -4950],
    [2, 0, 1, -2, -1773, 4130],
    [2, 0, 0, 2, -1595, 0],
    [4, -1, -1, 0, 1215, -3958],
    [0, 0, 2, 2, -1110, 0],
    [3, 0, -1, 0, -892, 3258],
    [2, 1, 1, 0, -810, 2616],
    [4, -1, -2, 0, 759, -1897],
    [0, 2, -1, 0, -713, -2117],
    [2, 2, -1, 0, -700, 2354],
    [2, 1, -2, 0, 691, 0],
    [2, -1, 0, -2, 596, 0],
    [4, 0, 1, 0, 549, -1423],
    [0, 0, 4, 0, 537, -1117],
    [4, -1, 0, 0, 520, -1571],
    [1, 0, -2, 0, -487, -1739]
  ];
  // 各行: [D, M, M', F, Σb(1e-6°)]
  var B = [
    [0, 0, 0, 1, 5128122],
    [0, 0, 1, 1, 280602],
    [0, 0, 1, -1, 277693],
    [2, 0, 0, -1, 173237],
    [2, 0, -1, 1, 55413],
    [2, 0, -1, -1, 46271],
    [2, 0, 0, 1, 32573],
    [0, 0, 2, 1, 17198],
    [2, 0, 1, -1, 9266],
    [0, 0, 2, -1, 8822],
    [2, -1, 0, -1, 8216],
    [2, 0, -2, -1, 4324],
    [2, 0, 1, 1, 4200],
    [2, 1, 0, -1, -3359],
    [2, -1, -1, 1, 2463],
    [2, -1, 0, 1, 2211],
    [2, -1, -1, -1, 2065],
    [0, 1, -1, -1, -1870],
    [4, 0, -1, -1, 1828],
    [0, 1, 0, 1, -1794],
    [0, 0, 0, 3, -1749],
    [0, 1, -1, 1, -1565],
    [1, 0, 0, 1, -1491],
    [0, 1, 1, 1, -1475],
    [0, 1, 1, -1, -1410],
    [0, 1, 0, -1, -1344],
    [1, 0, 0, -1, -1335],
    [0, 0, 3, 1, 1107],
    [4, 0, 0, -1, 1021],
    [4, 0, -1, 1, 833]
  ];

  function moonEcliptic(T) {
    var Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
    var D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T);
    var M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
    var Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T);
    var F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T);
    var E = 1 - 0.002516 * T - 0.0000074 * T * T;
    var A1 = norm360(119.75 + 131.849 * T);
    var A2 = norm360(53.09 + 479264.290 * T);
    var A3 = norm360(313.45 + 481266.484 * T);

    var sl = 0, sr = 0, sb = 0, i, row, arg, e;
    for (i = 0; i < LR.length; i++) {
      row = LR[i];
      arg = row[0] * D + row[1] * M + row[2] * Mp + row[3] * F;
      e = Math.abs(row[1]) === 1 ? E : Math.abs(row[1]) === 2 ? E * E : 1;
      sl += row[4] * e * sin(arg);
      sr += row[5] * e * cos(arg);
    }
    for (i = 0; i < B.length; i++) {
      row = B[i];
      arg = row[0] * D + row[1] * M + row[2] * Mp + row[3] * F;
      e = Math.abs(row[1]) === 1 ? E : Math.abs(row[1]) === 2 ? E * E : 1;
      sb += row[4] * e * sin(arg);
    }
    sl += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
    sb += -2235 * sin(Lp) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lp - Mp) - 115 * sin(Lp + Mp);

    // 章動（黄経）簡易
    var omega = norm360(125.04452 - 1934.136261 * T);
    var dPsi = -0.004778 * sin(omega) - 0.0003667 * sin(2 * (280.4665 + 36000.7698 * T)) - 0.0000639 * sin(2 * Lp) + 0.0000583 * sin(2 * omega);

    return {
      lon: norm360(Lp + sl / 1e6 + dPsi),
      lat: sb / 1e6,
      dist: 385000.56 + sr / 1000
    };
  }

  /* 太陽の視黄経・距離（Meeus 第 25 章 低精度式） */
  function sunEcliptic(T) {
    var L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
    var M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
    var e = 0.016708634 - 0.000042037 * T;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
    var trueLon = L0 + C;
    var v = M + C;
    var R = (1.000001018 * (1 - e * e)) / (1 + e * cos(v));
    var omega = 125.04 - 1934.136 * T;
    var lon = norm360(trueLon - 0.00569 - 0.00478 * sin(omega));
    return { lon: lon, lat: 0, dist: R * AU };
  }

  function obliquity(T) {
    var omega = 125.04 - 1934.136 * T;
    return 23.4392911 - 0.0130042 * T + 0.00256 * cos(omega);
  }

  /* 黄道 → 赤道 */
  function eclToEq(lon, lat, eps) {
    var ra = Math.atan2(sin(lon) * cos(eps) - Math.tan(lat * RAD) * sin(eps), cos(lon)) * DEG;
    var dec = Math.asin(sin(lat) * cos(eps) + cos(lat) * sin(eps) * sin(lon)) * DEG;
    return { ra: norm360(ra), dec: dec };
  }

  /* グリニッジ平均恒星時（度） */
  function gmst(date) {
    var jd = toJd(date);
    var T = (jd - J2000) / 36525;
    return norm360(280.46061837 + 360.98564736629 * (jd - J2000) + 0.000387933 * T * T - (T * T * T) / 38710000);
  }

  /* (ra1,dec1) から見た (ra2,dec2) 方向の位置角（北から東回り） */
  function positionAngle(ra1, dec1, ra2, dec2) {
    var dRa = ra2 - ra1;
    return norm360(Math.atan2(cos(dec2) * sin(dRa), cos(dec1) * sin(dec2) - sin(dec1) * cos(dec2) * cos(dRa)) * DEG);
  }

  /* 地平座標 */
  function horizontal(ra, dec, date, lat, lon) {
    var H = norm180(gmst(date) + lon - ra);
    var alt = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H)) * DEG;
    var az = norm360(Math.atan2(sin(H), cos(H) * sin(lat) - Math.tan(dec * RAD) * cos(lat)) * DEG + 180);
    // 視差角 q（天頂方向と天の北極方向のなす角）
    var q = Math.atan2(sin(H), Math.tan(lat * RAD) * cos(dec) - sin(dec) * cos(H)) * DEG;
    return { alt: alt, az: az, H: H, q: q };
  }

  /* 大気差（度）— 見かけ高度用（Sæmundsson） */
  function refraction(h) {
    if (h < -1.5) return 0;
    return 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60;
  }

  /* ------------------------------------------------------------------
   * 公開 API
   * ------------------------------------------------------------------ */

  /** 月の赤道座標・距離 */
  function moonEquatorial(date) {
    var T = centuriesTT(date);
    var m = moonEcliptic(T);
    var eq = eclToEq(m.lon, m.lat, obliquity(T));
    return { ra: eq.ra, dec: eq.dec, dist: m.dist, lon: m.lon, lat: m.lat, T: T };
  }

  function sunEquatorial(date) {
    var T = centuriesTT(date);
    var s = sunEcliptic(T);
    var eq = eclToEq(s.lon, 0, obliquity(T));
    return { ra: eq.ra, dec: eq.dec, dist: s.dist, lon: s.lon, T: T };
  }

  /**
   * 観測地から見た月の位置
   * @returns {{alt:number, altApparent:number, altGeo:number, az:number, q:number, dist:number, parallax:number, ra:number, dec:number}}
   */
  function moonPosition(date, lat, lon) {
    var m = moonEquatorial(date);
    var h = horizontal(m.ra, m.dec, date, lat, lon);
    var parallax = Math.asin(EARTH_R / m.dist) * DEG;
    var altTopo = h.alt - parallax * cos(h.alt);
    return {
      altGeo: h.alt,
      alt: altTopo,
      altApparent: altTopo + refraction(altTopo),
      az: h.az, q: h.q, H: h.H,
      dist: m.dist, parallax: parallax, ra: m.ra, dec: m.dec
    };
  }

  function sunPosition(date, lat, lon) {
    var s = sunEquatorial(date);
    var h = horizontal(s.ra, s.dec, date, lat, lon);
    return { alt: h.alt, az: h.az, ra: s.ra, dec: s.dec };
  }

  /**
   * 月の輝面比・位相・明るい縁の位置角
   * @returns {{fraction:number, phaseAngle:number, elongation:number, phase:number, waxing:boolean, brightLimb:number, axisPA:number, dist:number, ra:number, dec:number}}
   *   fraction   輝面比 0..1
   *   elongation 太陽からの黄経差 0..360（0=新月, 180=満月）
   *   phase      elongation / 360（0..1）
   *   brightLimb 明るい縁の中点の位置角 χ（天の北から東回り）
   *   axisPA     月の自転軸（北極）方向の位置角の近似（黄道北極方向）
   */
  function moonIllumination(date) {
    var T = centuriesTT(date);
    var eps = obliquity(T);
    var m = moonEcliptic(T);
    var s = sunEcliptic(T);
    var me = eclToEq(m.lon, m.lat, eps);
    var se = eclToEq(s.lon, 0, eps);

    var cosPsi = sin(se.dec) * sin(me.dec) + cos(se.dec) * cos(me.dec) * cos(se.ra - me.ra);
    var psi = Math.acos(Math.max(-1, Math.min(1, cosPsi)));
    var i = Math.atan2(s.dist * Math.sin(psi), m.dist - s.dist * Math.cos(psi)) * DEG;
    var k = (1 + cos(i)) / 2;
    var chi = positionAngle(me.ra, me.dec, se.ra, se.dec);
    var elong = norm360(m.lon - s.lon);
    // 黄道北極（RA 270°, Dec 90°−ε）の方向 ≒ 月の北極方向
    var axis = positionAngle(me.ra, me.dec, 270, 90 - eps);

    return {
      fraction: k,
      phaseAngle: i,
      elongation: elong,
      phase: elong / 360,
      waxing: elong < 180,
      brightLimb: chi,
      axisPA: axis,
      dist: m.dist,
      ra: me.ra, dec: me.dec
    };
  }

  /** 指定の離角（0=新月, 90=上弦, 180=満月, 270=下弦）になる時刻を from 以降で探す */
  function nextPhaseTime(from, targetElong) {
    var e0 = moonIllumination(from).elongation;
    var dt = (norm360(targetElong - e0) / 360) * SYNODIC;
    if (dt < 0.01) dt += SYNODIC;
    var t = from.getTime() + dt * 86400000;
    for (var k = 0; k < 8; k++) {
      var diff = norm180(targetElong - moonIllumination(new Date(t)).elongation);
      t += (diff / 360) * SYNODIC * 86400000 * 0.98;
      if (Math.abs(diff) < 1e-5) break;
    }
    if (t < from.getTime()) return nextPhaseTime(new Date(from.getTime() + 86400000), targetElong);
    return new Date(t);
  }

  /** from 以前で最も近い新月 */
  function previousNewMoon(from) {
    var e0 = moonIllumination(from).elongation;
    var t = from.getTime() - (e0 / 360) * SYNODIC * 86400000;
    for (var k = 0; k < 8; k++) {
      var diff = norm180(moonIllumination(new Date(t)).elongation);
      t -= (diff / 360) * SYNODIC * 86400000 * 0.98;
      if (Math.abs(diff) < 1e-5) break;
    }
    if (t > from.getTime()) t -= SYNODIC * 86400000;
    return new Date(t);
  }

  /** 月齢（日） */
  function moonAge(date) {
    return (date.getTime() - previousNewMoon(date).getTime()) / 86400000;
  }

  /** 主要月相（新月・上弦・満月・下弦）の次回日時 */
  function upcomingPhases(from, count) {
    var targets = [
      { id: 'new', name: '新月', elong: 0 },
      { id: 'first', name: '上弦', elong: 90 },
      { id: 'full', name: '満月', elong: 180 },
      { id: 'last', name: '下弦', elong: 270 }
    ];
    var list = targets.map(function (t) {
      return { id: t.id, name: t.name, time: nextPhaseTime(from, t.elong) };
    });
    list.sort(function (a, b) { return a.time - b.time; });
    return list.slice(0, count || 4);
  }

  /* ------------------------------------------------------------------
   * 1 日の出没・昼夜プロファイル
   * ------------------------------------------------------------------ */
  function moonRiseFn(lat, lon) {
    // 月の出入り: 月の中心の地心高度 = 0.7275π − 34′（Meeus 15 章）
    return function (t) {
      var p = moonPosition(new Date(t), lat, lon);
      return p.altGeo - (0.7275 * p.parallax - 0.5667);
    };
  }
  function sunFn(lat, lon, h0) {
    return function (t) { return sunPosition(new Date(t), lat, lon).alt - h0; };
  }

  function bisect(fn, a, fa, b) {
    for (var i = 0; i < 14; i++) {
      var m = (a + b) / 2;
      var fm = fn(m);
      if ((fa < 0) === (fm < 0)) { a = m; fa = fm; } else { b = m; }
    }
    return (a + b) / 2;
  }

  /** 区間 [start, end] の符号変化（出・入り）を検出 */
  function crossings(fn, start, end, stepMs, samplesOut) {
    var events = [];
    var t0 = start, f0 = fn(t0);
    var first = f0;
    if (samplesOut) samplesOut.push({ t: t0, v: f0 });
    for (var t = start + stepMs; t <= end + 1; t += stepMs) {
      var t1 = Math.min(t, end);
      var f1 = fn(t1);
      if (samplesOut) samplesOut.push({ t: t1, v: f1 });
      if ((f0 < 0) !== (f1 < 0)) {
        var tc = bisect(fn, t0, f0, t1);
        events.push({ type: f1 > 0 ? 'rise' : 'set', time: new Date(tc), t: tc });
      }
      t0 = t1; f0 = f1;
      if (t1 === end) break;
    }
    return { events: events, startUp: first > 0, endUp: f0 > 0 };
  }

  function intervalsFrom(cr, start, end) {
    var out = [];
    var cur = cr.startUp ? start : null;
    cr.events.forEach(function (e) {
      if (e.type === 'rise') cur = e.t;
      else if (cur !== null) { out.push([cur, e.t]); cur = null; }
    });
    if (cur !== null) out.push([cur, end]);
    return out;
  }

  /**
   * 指定区間（通常は現地の 0 時〜翌 0 時）の月・太陽の出没と高度プロファイル
   * @param {Date} startDate
   * @param {Date} endDate
   * @param {number} lat
   * @param {number} lon
   */
  function dayProfile(startDate, endDate, lat, lon) {
    var start = startDate.getTime(), end = endDate.getTime();
    var step = 10 * 60000;

    var moonSamples = [];
    var mc = crossings(moonRiseFn(lat, lon), start, end, step, moonSamples);
    var sc = crossings(sunFn(lat, lon, -0.8333), start, end, step);

    // 南中（最高高度）: サンプルの最大値付近を三分探索
    var best = 0;
    for (var i = 1; i < moonSamples.length; i++) if (moonSamples[i].v > moonSamples[best].v) best = i;
    var lo = moonSamples[Math.max(0, best - 1)].t, hi = moonSamples[Math.min(moonSamples.length - 1, best + 1)].t;
    var altAt = function (t) { return moonPosition(new Date(t), lat, lon).alt; };
    for (var k = 0; k < 30; k++) {
      var a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
      if (altAt(a) < altAt(b)) lo = a; else hi = b;
    }
    var transitT = (lo + hi) / 2;
    var transitIsEdge = best === 0 || best === moonSamples.length - 1;

    // 薄明区分付きの太陽高度（5 分刻み）
    var sunSteps = [];
    var step5 = 5 * 60000;
    for (var t = start; t <= end; t += step5) {
      sunSteps.push({ t: t, alt: sunPosition(new Date(t), lat, lon).alt });
    }
    if (sunSteps[sunSteps.length - 1].t < end) sunSteps.push({ t: end, alt: sunPosition(new Date(end), lat, lon).alt });

    var moonRises = mc.events.filter(function (e) { return e.type === 'rise'; }).map(function (e) { return e.time; });
    var moonSets = mc.events.filter(function (e) { return e.type === 'set'; }).map(function (e) { return e.time; });

    return {
      start: startDate, end: endDate,
      moon: {
        events: mc.events,
        rises: moonRises,
        sets: moonSets,
        intervals: intervalsFrom(mc, start, end),
        alwaysUp: mc.events.length === 0 && mc.startUp,
        alwaysDown: mc.events.length === 0 && !mc.startUp,
        transit: transitIsEdge ? null : { time: new Date(transitT), alt: altAt(transitT) },
        maxAlt: Math.max.apply(null, moonSamples.map(function (s) { return s.v; }))
      },
      sun: {
        events: sc.events,
        rise: (sc.events.filter(function (e) { return e.type === 'rise'; })[0] || {}).time || null,
        set: (sc.events.filter(function (e) { return e.type === 'set'; })[0] || {}).time || null,
        intervals: intervalsFrom(sc, start, end),
        alwaysUp: sc.events.length === 0 && sc.startUp,
        alwaysDown: sc.events.length === 0 && !sc.startUp,
        samples: sunSteps
      }
    };
  }

  /* ------------------------------------------------------------------
   * 月相の分類
   * ------------------------------------------------------------------ */
  /**
   * 位相（0..1）→ 8 区分の月相 ID
   * new / waxing-crescent / first-quarter / waxing-gibbous / full / waning-gibbous / last-quarter / waning-crescent
   */
  function phaseId(phase) {
    var p = ((phase % 1) + 1) % 1;
    if (p < 0.0339 || p >= 0.9661) return 'new';
    if (p < 0.2161) return 'waxing-crescent';
    if (p < 0.2839) return 'first-quarter';
    if (p < 0.4661) return 'waxing-gibbous';
    if (p < 0.5339) return 'full';
    if (p < 0.7161) return 'waning-gibbous';
    if (p < 0.7839) return 'last-quarter';
    return 'waning-crescent';
  }

  /** 月齢（日）→ 近似の位相情報（ガイド表示用） */
  function phaseFromAge(age) {
    var phase = (((age / SYNODIC) % 1) + 1) % 1;
    var elong = phase * 360;
    return {
      phase: phase,
      elongation: elong,
      fraction: (1 - cos(elong)) / 2,
      waxing: elong < 180
    };
  }

  /** 方位角 → 16 方位（日本語） */
  var DIRS = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];
  function direction(az) { return DIRS[Math.round(norm360(az) / 22.5) % 16]; }

  TK.astro = {
    SYNODIC: SYNODIC,
    norm360: norm360,
    norm180: norm180,
    toJd: toJd,
    fromJd: fromJd,
    moonEquatorial: moonEquatorial,
    sunEquatorial: sunEquatorial,
    moonPosition: moonPosition,
    sunPosition: sunPosition,
    moonIllumination: moonIllumination,
    moonAge: moonAge,
    previousNewMoon: previousNewMoon,
    nextPhaseTime: nextPhaseTime,
    upcomingPhases: upcomingPhases,
    dayProfile: dayProfile,
    phaseId: phaseId,
    phaseFromAge: phaseFromAge,
    direction: direction,
    refraction: refraction
  };
})();
