/* ===== enp piggy — 550만원 저금통 ===== */
(function () {
  'use strict';

  var KEY = 'enp-piggy.v1';
  var SKEY = 'enp-piggy.sync.v1';
  var CELLS = 176;            /* 플랜 기간(시작일~목표일)에 맞춰 자동 재계산 */
  var CELLS_MIN = 20, CELLS_MAX = 1200;
  var PLAN_VERSION = 8;       /* v8: 첫날 500,000원 스타트 + 하루 30,000원 · 매달 보너스 없음 (2027-01-10 ~ 2027-07-04) */
  var PLAN_GOAL = 5500000;    /* v8 목표 550만원 */
  var PLAN_DAILY = 30000;     /* v8 하루 목표 (2일차부터) */
  var PLAN_FIRST_DAY = 500000; /* v8 첫날(시작일) 스타트 금액 — 첫날은 하루 목표 대신 이 금액 */
  var PLAN_START = '2027-01-10'; /* v8 시작일 */
  var PLAN_BONUS = 0;         /* v8 매달 보너스 없음 */
  var LEGACY_DAILY = 72500;   /* v1 기본값 — 이 값만 새 플랜으로 옮긴다 */
  var V1_DAILY = 100000;      /* v1 첫 기본값 — v8에서 30,000원으로 옮긴다 */
  var V1_GOAL = 20000000;     /* v1 첫 목표 — v8에서 550만원으로 옮긴다 */
  var V2_DAILY = 65000;       /* v2 하루 목표 — v8에서 30,000원으로 옮긴다 */
  var V2_GOAL = 15000000;     /* v2 목표 — v8에서 550만원으로 옮긴다 */
  var V3_DAILY = 44000;       /* v3 하루 목표 — v8에서 30,000원으로 옮긴다 */
  var V3_GOAL = 10000000;     /* v3 목표 — v8에서 550만원으로 옮긴다 */
  var V4_DAILY = 32000;       /* v4 하루 목표 — v8에서 30,000원으로 옮긴다 */
  var V4_GOAL = 8000000;      /* v4 목표 — v8에서 550만원으로 옮긴다 */
  var V5_DAILY = 40000;       /* v5 하루 목표 — v8에서 30,000원으로 옮긴다 */
  var V5_GOAL = 7000000;      /* v5 목표 — v8에서 550만원으로 옮긴다 */
  var V5_START = '2027-01-10'; /* v5·v7·v8 기본 시작일 — v6 기기(2026-12-18)를 v8에서 2027-01-10으로 옮긴다 */
  var V6_DAILY = 35000;       /* v6 하루 목표 — v8에서 30,000원으로 옮긴다 */
  var V6_GOAL = 7000000;      /* v6 목표 — v8에서 550만원으로 옮긴다 */
  var V6_START = '2026-12-18'; /* v6 기본 시작일 — v8에서 2027-01-10으로 옮긴다 */
  var V7_DAILY = 32000;       /* v7 하루 목표 — v8에서 30,000원으로 옮긴다 (V4_DAILY와 같다) */
  var V7_GOAL = 6000000;      /* v7 목표 — v8에서 550만원으로 옮긴다 */
  var V4_BONUS = 400000;      /* v4 매달 10일 보너스 — v8에서도 0원(제거)으로 옮긴다 */
  var BONUS_FROM = '2027-01-10'; /* 설정에서 매달 보너스를 다시 넣으면 이 날부터 적용한다 */
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var nf = new Intl.NumberFormat('ko-KR');

  /* ---------- GitHub 영구 저장 상수 ---------- */
  var DEFAULT_PIN = '6160';
  var REPO = { owner: 'e0ruv', name: 'enp-piggy', path: 'data/piggy.enc.json', branch: 'main' };
  var KDF_ITER = 310000;
  var PUSH_DELAY = 1400;

  /* ---------- date helpers ---------- */
  function iso(d) {
    var m = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (dd.length < 2 ? '0' + dd : dd);
  }
  function parseISO(s) {
    var p = String(s || '').split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    var d = new Date(p[0], p[1] - 1, p[2]);
    if (isNaN(d.getTime())) return null;
    return d;
  }
  function todayISO() { return iso(new Date()); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function diffDays(aISO, bISO) {
    var a = parseISO(aISO), b = parseISO(bISO);
    if (!a || !b) return 0;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }
  function fmtDateLong(s) {
    var d = parseISO(s);
    if (!d) return '—';
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function fmtDateShort(s) {
    var d = parseISO(s);
    if (!d) return '—';
    return String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + ' (' + WD[d.getDay()] + ')';
  }
  function fmtDateFull(s) {
    var d = parseISO(s);
    if (!d) return '—';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }
  function shortStamp(isoStr) {
    var t = Date.parse(isoStr);
    if (!t) return '없음';
    var d = new Date(t);
    return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function timeAgo(ts) {
    var sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (sec < 10) return '방금';
    if (sec < 60) return sec + '초 전';
    if (sec < 3600) return Math.floor(sec / 60) + '분 전';
    if (sec < 86400) return Math.floor(sec / 3600) + '시간 전';
    return Math.floor(sec / 86400) + '일 전';
  }

  /* ---------- number helpers ---------- */
  function fmt(n) { return nf.format(Math.round(n)); }
  function won(n) { return fmt(n) + '원'; }
  function compact(n) {
    if (n >= 100000000) {
      var eok = Math.round((n / 100000000) * 10) / 10;
      return nf.format(eok) + '억';
    }
    if (n >= 10000) {
      var man = Math.round((n / 10000) * 10) / 10;
      return nf.format(man) + '만';
    }
    return fmt(n);
  }
  function signed(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)); }
  /* 한 덩어리로 붙여 두기 (줄바꿈은 ' · ' 자리에서만) */
  function noBreak(s) { return String(s).replace(/ /g, '\u00a0'); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* ---------- IndexedDB (localStorage 이중 백업) ---------- */
  var idb = (function () {
    var dbPromise = null;
    function open() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function (resolve) {
        var req;
        try { req = window.indexedDB.open('enp-piggy', 1); } catch (e) { resolve(null); return; }
        req.onupgradeneeded = function () {
          try {
            var db = req.result;
            if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          } catch (e) { /* ignore */ }
        };
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      });
      return dbPromise;
    }
    function get(k) {
      return open().then(function (db) {
        if (!db) return null;
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction('kv', 'readonly');
            var r = tx.objectStore('kv').get(k);
            r.onsuccess = function () { resolve(r.result === undefined ? null : r.result); };
            r.onerror = function () { resolve(null); };
          } catch (e) { resolve(null); }
        });
      }).catch(function () { return null; });
    }
    function set(k, v) {
      return open().then(function (db) {
        if (!db) return false;
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').put(v, k);
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () { resolve(false); };
            tx.onabort = function () { resolve(false); };
          } catch (e) { resolve(false); }
        });
      }).catch(function () { return false; });
    }
    return { get: get, set: set };
  })();

  /* ---------- crypto: PBKDF2 + AES-GCM ---------- */
  var encU = new TextEncoder(), decU = new TextDecoder();
  function subtle() { return (window.crypto && window.crypto.subtle) ? window.crypto.subtle : null; }
  function b64e(buf) {
    var u = (buf instanceof Uint8Array) ? buf : new Uint8Array(buf);
    var s = '';
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s);
  }
  function b64d(str) {
    var t = atob(String(str || '').replace(/\s+/g, ''));
    var u = new Uint8Array(t.length);
    for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
    return u;
  }
  function rndBytes(n) { var b = new Uint8Array(n); (window.crypto || {}).getRandomValues(b); return b; }

  function deriveKey(pin, saltBytes, iter) {
    var st = subtle();
    if (!st) return Promise.reject(new Error('이 브라우저에서는 암호화를 쓸 수 없어요 (https 필요)'));
    return st.importKey('raw', encU.encode(String(pin)), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return st.deriveKey(
        { name: 'PBKDF2', salt: saltBytes, iterations: iter || KDF_ITER, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
      );
    });
  }

  function encryptWithKey(obj, key, saltB64) {
    var st = subtle();
    if (!st) return Promise.reject(new Error('이 브라우저에서는 암호화를 쓸 수 없어요 (https 필요)'));
    var iv = rndBytes(12);
    return st.encrypt({ name: 'AES-GCM', iv: iv }, key, encU.encode(JSON.stringify(obj))).then(function (ct) {
      return {
        v: 1, app: 'enp-piggy', kdf: 'PBKDF2-SHA256', iter: KDF_ITER,
        salt: saltB64, iv: b64e(iv), ct: b64e(ct), updatedAt: new Date().toISOString()
      };
    });
  }

  function decryptWithKey(file, key) {
    if (!file || Number(file.v) !== 1 || !file.ct || !file.salt || !file.iv || !key) return Promise.resolve(null);
    var st = subtle();
    if (!st) return Promise.resolve(null);
    return st.decrypt({ name: 'AES-GCM', iv: b64d(file.iv) }, key, b64d(file.ct)).then(function (pt) {
      var obj = JSON.parse(decU.decode(pt));
      return (obj && typeof obj === 'object') ? obj : null;
    }).catch(function () { return null; });
  }

  /* ---------- state ---------- */
  function defaultState() {
    return {
      planVersion: PLAN_VERSION,
      goal: PLAN_GOAL,
      firstDayGoal: PLAN_FIRST_DAY,
      dailyGoal: PLAN_DAILY,
      monthlyBonusDay: 10,
      monthlyBonusAmount: PLAN_BONUS,
      startDate: PLAN_START,
      targetDate: '2027-07-04',
      entries: [],
      del: {},
      savedAt: 0
    };
  }

  /* 플랜 기간 = 보드 칸 수 (시작일 ~ 목표일, 둘 다 포함) */
  function planDayCount() {
    var n = diffDays(state.startDate, state.targetDate) + 1;
    if (!isFinite(n) || n < 1) n = CELLS_MIN;
    return clamp(Math.round(n), CELLS_MIN, CELLS_MAX);
  }

  /* i번째 칸의 날짜 */
  function cellDate(i) {
    var s = parseISO(state.startDate);
    if (!s) s = new Date();
    return iso(addDays(s, i));
  }

  function bonusConfigured() {
    return Number(state.monthlyBonusAmount) > 0 && Number(state.monthlyBonusDay) >= 1;
  }

  /* 매달 보너스 저금 날인지 (BONUS_FROM 이후, 플랜 기간 안에서만) */
  function isBonusDay(dISO) {
    if (!bonusConfigured()) return false;
    var d = parseISO(dISO);
    if (!d) return false;
    if (dISO < state.startDate || dISO > state.targetDate) return false;
    if (dISO < BONUS_FROM) return false;   /* 첫 보너스는 2027-01-10 */
    return d.getDate() === Number(state.monthlyBonusDay);
  }

  /* 그 날 플랜이 부르는 금액 (첫날은 스타트 금액, 그 밖의 날은 하루 목표 + 보너스) */
  function dayPlanAmount(dISO) {
    var bonus = isBonusDay(dISO) ? (Number(state.monthlyBonusAmount) || 0) : 0;
    var first = Number(state.firstDayGoal) || 0;
    if (first > 0 && dISO === state.startDate) return first + bonus;
    return (Number(state.dailyGoal) || 0) + bonus;
  }

  /* 오늘/기준일과 가장 가까운 보너스 날짜 */
  function nearestBonusDate(refISO) {
    if (!bonusConfigured()) return null;
    var ref = refISO || todayISO();
    var d = parseISO(ref);
    if (!d) return null;
    var day = Number(state.monthlyBonusDay) || 10;
    var best = null;
    for (var k = -2; k <= 2; k++) {
      var s = iso(new Date(d.getFullYear(), d.getMonth() + k, day));
      if (s < state.startDate || s > state.targetDate) continue;
      if (s < BONUS_FROM) continue;
      if (!best || Math.abs(diffDays(s, ref)) < Math.abs(diffDays(best, ref))) best = s;
    }
    return best;
  }

  /* 플랜 시뮬레이션: 첫날 스타트 금액 + (2일차부터) 하루 목표 + 매달 보너스로 며칠 만에 목표에 닿는지 */
  function simulatePlan(cfg) {
    var c = cfg || {};
    var out = { days: 0, total: 0, endDate: null, hitDays: 0, bonusCount: 0, bonusLeft: 0, short: 0, lastDay: null };
    var start = parseISO(c.startDate), end = parseISO(c.targetDate);
    if (!start || !end) return out;
    var goal = Math.max(1, Math.round(Number(c.goal) || 0));
    var daily = Math.max(0, Math.round(Number(c.daily) || 0));
    var first = Math.max(0, Math.round(Number(c.firstDayGoal) || 0));
    var bDay = Math.round(Number(c.bonusDay) || 0);
    var bAmt = Math.max(0, Math.round(Number(c.bonusAmt) || 0));
    var bFrom = c.bonusFrom === undefined ? BONUS_FROM : c.bonusFrom;
    if (!daily && !bAmt && !first) return out;
    var today = todayISO();
    var d = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    var guard = 0;
    while (d <= end && guard < 1200) {
      guard++;
      var ds = iso(d);
      var amt = (out.days === 0 && first > 0) ? first : daily;   /* 첫날은 스타트 금액, 다음 날부터 하루 목표 */
      var isB = bAmt > 0 && bDay >= 1 && d.getDate() === bDay && (!bFrom || ds >= bFrom);
      if (isB) { amt += bAmt; out.bonusCount++; if (ds >= today) out.bonusLeft++; }
      if (!amt) break;
      out.total += amt;
      out.days++;
      out.lastDay = ds;
      if (!out.endDate && out.total >= goal) { out.endDate = ds; out.hitDays = out.days; }
      d = addDays(d, 1);
    }
    out.short = Math.max(0, goal - out.total);
    return out;
  }

  function planProjection() {
    return simulatePlan({
      goal: state.goal, daily: state.dailyGoal, firstDayGoal: state.firstDayGoal,
      bonusDay: state.monthlyBonusDay, bonusAmt: state.monthlyBonusAmount,
      bonusFrom: BONUS_FROM,
      startDate: state.startDate, targetDate: state.targetDate
    });
  }

  /* 실제 페이스: 지금 남은 금액을 플랜(첫날 스타트 금액 + 하루 목표 + 매달 보너스)대로 모을 때 며칠 뒤에 닿는지.
     내일을 1일로 세므로 오늘 저금을 이미 했는지와 관계없이 같은 값이 나온다.
     목표일에 걸리지 않고, 닿을 때까지 계속 더한다. */
  function paceProjection(remaining, cfg) {
    var c = cfg || state;
    var daily = Math.max(0, Math.round(Number(c.dailyGoal) || 0));
    var first = Math.max(0, Math.round(Number(c.firstDayGoal) || 0));
    var bAmt = Math.max(0, Math.round(Number(c.monthlyBonusAmount) || 0));
    var bDay = Math.round(Number(c.monthlyBonusDay) || 0);
    var bFrom = c.bonusFrom === undefined ? BONUS_FROM : c.bonusFrom;
    var startDate = c.startDate || state.startDate;
    var left = Math.max(0, Math.round(Number(remaining) || 0));
    var out = { remaining: left, days: 0, endDate: null, added: 0, bonusCount: 0, reachable: left <= 0 };
    if (left <= 0) return out;
    if (!daily && !bAmt && !first) return out;
    var guard = 0, d = new Date();
    while (out.added < left && guard < 4000) {
      guard++;
      d = addDays(d, 1);
      var ds = iso(d);
      var amt = 0;
      if (ds >= startDate) {
        amt = (first > 0 && ds === startDate) ? first : daily;
        if (bAmt > 0 && bDay >= 1 && d.getDate() === bDay && (!bFrom || ds >= bFrom)) {
          amt += bAmt;
          out.bonusCount++;
        }
      }
      out.added += amt;   /* 시작일 전·저금 없는 날은 날짜만 넘어간다 */
      out.days++;
      out.endDate = ds;
    }
    out.reachable = out.added >= left;
    if (!out.reachable) { out.days = 0; out.endDate = null; }
    return out;
  }

  /* 완주시 예상 총액: 지금 모은 금액 + 내일부터 목표일(목표일 포함)까지 플랜(첫날 스타트 금액 + 하루 목표 + 매달 보너스)대로
     계속 모았을 때의 총액. 목표일이 지났거나 더할 날이 없으면 지금 금액 그대로다. */
  function finishProjection(currentTotal, cfg) {
    var c = cfg || state;
    var daily = Math.max(0, Math.round(Number(c.dailyGoal) || 0));
    var first = Math.max(0, Math.round(Number(c.firstDayGoal) || 0));
    var bAmt = Math.max(0, Math.round(Number(c.monthlyBonusAmount) || 0));
    var bDay = Math.round(Number(c.monthlyBonusDay) || 0);
    var bFrom = c.bonusFrom === undefined ? BONUS_FROM : c.bonusFrom;
    var startDate = c.startDate || state.startDate;
    var target = c.targetDate || state.targetDate;
    var base = Math.max(0, Math.round(Number(currentTotal) || 0));
    var out = { base: base, total: base, added: 0, days: 0, bonusCount: 0 };
    if ((!daily && !bAmt && !first) || !parseISO(target)) return out;
    var d = new Date();
    var guard = 0;
    while (guard < 1200) {
      guard++;
      d = addDays(d, 1);
      var ds = iso(d);
      if (ds > target) break;          /* 목표일까지 (목표일 포함) */
      var amt = 0;
      if (ds >= startDate) {
        amt = (first > 0 && ds === startDate) ? first : daily;
        if (bAmt > 0 && bDay >= 1 && d.getDate() === bDay && (!bFrom || ds >= bFrom)) {
          amt += bAmt;
          out.bonusCount++;
        }
      }
      out.added += amt;
      out.days++;
    }
    out.total = base + out.added;
    return out;
  }

  var state = defaultState();
  var bootPending = true;
  var planMigrated = false;   /* 예전 기본값(72,500원·65,000원·44,000원·32,000원·40,000원·35,000원)을 새 플랜으로 옮겼는지 */

  function uid() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function normalizeEntry(e, fallbackDate) {
    if (!e || typeof e !== 'object') return null;
    return {
      id: String(e.id || uid()),
      date: parseISO(e.date) ? e.date : (fallbackDate || todayISO()),
      amount: Math.round(Number(e.amount) || 0),
      memo: String(e.memo || '').slice(0, 60),
      ts: Number(e.ts) || Date.now()
    };
  }

  function pruneDels(m) {
    var keys = Object.keys(m || {});
    if (keys.length <= 1500) return m || {};
    keys.sort(function (a, b) { return (m[b] || 0) - (m[a] || 0); });
    var out = {};
    keys.slice(0, 1500).forEach(function (k) { out[k] = m[k]; });
    return out;
  }

  /* 예전 플랜(v1·v2·v3·v4·v5·v6·v7)의 기본값만 새 플랜(v8) 값으로 옮긴다. 직접 바꿔 쓴 값은 그대로 둔다. */
  function migratePlanValue(pv, goal, daily, startDate) {
    var out = { goal: goal, daily: daily, startDate: startDate };
    if (Math.round(Number(pv) || 0) >= PLAN_VERSION) return out;
    if (daily === V1_DAILY || daily === LEGACY_DAILY || daily === V2_DAILY || daily === V3_DAILY || daily === V4_DAILY || daily === V5_DAILY || daily === V6_DAILY || daily === V7_DAILY) out.daily = PLAN_DAILY;
    if (goal === V1_GOAL || goal === V2_GOAL || goal === V3_GOAL || goal === V4_GOAL || goal === V5_GOAL || goal === V6_GOAL || goal === V7_GOAL) out.goal = PLAN_GOAL;
    /* 새 플랜 기간(2027-01-10 ~ 2027-07-04)으로 기간도 옮긴다. 예전 기본 시작일(2026-12-18·2027-01-10)만 옮기고, 그 뒤로 직접 정한 날짜는 둔다. 예전 기간의 기록은 entries로 남는다. */
    if (!parseISO(startDate) || startDate <= V5_START || startDate <= V6_START) out.startDate = PLAN_START;
    return out;
  }

  /* 예전 플랜(v1~v7)의 매달 보너스 기본값(400,000원·0원)은 v8에서도 0원으로 옮긴다. 직접 바꿔 쓴 값은 그대로 둔다. */
  function migrateBonusValue(pv, bAmt) {
    if (Math.round(Number(pv) || 0) >= PLAN_VERSION) return Math.max(0, Math.round(Number(bAmt) || 0));
    var n = Number(bAmt);
    if (!isFinite(n) || n <= 0 || n === V4_BONUS) return PLAN_BONUS;
    return Math.round(n);
  }

  function normalizeState(p) {
    var base = defaultState();
    if (!p || typeof p !== 'object') return base;

    /* --- 플랜 마이그레이션 (기록·동기화 설정은 건드리지 않는다) --- */
    var pv = Math.round(Number(p.planVersion) || 0);
    var legacy = pv < PLAN_VERSION;
    var daily = Number(p.dailyGoal) > 0 ? Math.round(Number(p.dailyGoal)) : base.dailyGoal;
    var goal = Number(p.goal) > 0 ? Math.round(Number(p.goal)) : base.goal;
    /* 첫날 스타트 금액 — v8에서 새로 생긴 값이라 예전 저장분에는 없다(0원도 허용) */
    var firstDay = (p.firstDayGoal !== undefined && p.firstDayGoal !== null && isFinite(Number(p.firstDayGoal)) && Number(p.firstDayGoal) >= 0)
      ? Math.round(Number(p.firstDayGoal)) : base.firstDayGoal;
    var startDate = parseISO(p.startDate) ? p.startDate : base.startDate;
    var targetDate = parseISO(p.targetDate) ? p.targetDate : base.targetDate;
    var bDay = Math.round(Number(p.monthlyBonusDay) || 0);
    var bAmt = Number(p.monthlyBonusAmount);
    if (!(bDay >= 1 && bDay <= 31)) bDay = base.monthlyBonusDay;
    if (bAmt === null || !isFinite(bAmt) || bAmt < 0) bAmt = 0;
    if (legacy) {
      /* v1(72,500원)·v2(65,000원·1,500만원·2026-12-10 시작)·v3(44,000원·1,000만원)·v4(32,000원·800만원·보너스 400,000원)·
         v5(40,000원·700만원·2027-01-10 시작)·v6(35,000원·700만원·2026-12-18 시작)·v7(32,000원·600만원·2027-01-10 시작) 기본값을 쓰던 기기/암호화 파일만 새 플랜(v8)으로 옮긴다. */
      var mig = migratePlanValue(pv, goal, daily, startDate);
      daily = mig.daily;
      goal = mig.goal;
      startDate = mig.startDate;
      firstDay = PLAN_FIRST_DAY;
      bAmt = migrateBonusValue(pv, bAmt);
      if (targetDate < startDate) targetDate = base.targetDate;
      planMigrated = true;
    }

    var s = {
      planVersion: PLAN_VERSION,
      goal: goal,
      firstDayGoal: firstDay,
      dailyGoal: daily,
      monthlyBonusDay: bDay,
      monthlyBonusAmount: Math.round(bAmt),
      startDate: startDate,
      targetDate: targetDate,
      entries: [],
      del: {},
      savedAt: Number(p.savedAt) || 0
    };
    if (Array.isArray(p.entries)) {
      s.entries = p.entries.map(function (e) { return normalizeEntry(e, s.startDate); })
        .filter(function (e) { return e && e.amount !== 0; });
    }
    if (p.del && typeof p.del === 'object') {
      Object.keys(p.del).slice(0, 5000).forEach(function (id) {
        var t = Number(p.del[id]) || 0;
        if (t > 0) s.del[String(id)] = t;
      });
    }
    return s;
  }

  function readLS() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return null;
      return normalizeState(p);
    } catch (err) {
      return null;
    }
  }

  function writeLS(s) {
    try {
      // 날짜는 ISO 문자열, 금액은 정수로만 저장한다 (직렬화 오류 방지)
      localStorage.setItem(KEY, JSON.stringify(s));
      return true;
    } catch (err) {
      return false; /* 저장 공간 부족 / 사생활 보호 모드 */
    }
  }

  function save(opts) {
    opts = opts || {};
    state.savedAt = Date.now();
    var plain;
    try { plain = JSON.parse(JSON.stringify(state)); } catch (e) { plain = null; }
    var lsOk = writeLS(state);
    if (plain) idb.set(KEY, plain);   /* IndexedDB 이중 백업 */
    if (!opts.silent) markDirty();
    if (!lsOk && !opts.quiet) { /* localStorage를 못 쓰면 IndexedDB만으로 유지 */ }
  }

  /* ---------- sync config ---------- */
  function defaultSync() {
    return { token: '', salt: '', sha: '', lastSyncAt: 0, remoteUpdatedAt: '', lastKey: '', lastError: null, pinCache: '' };
  }

  function loadSync() {
    var s = defaultSync();
    try {
      var raw = localStorage.getItem(SKEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          Object.keys(s).forEach(function (k) { if (p[k] !== undefined) s[k] = p[k]; });
        }
      }
    } catch (e) { /* ignore */ }
    return s;
  }

  var sync = loadSync();
  function saveSync() {
    try { localStorage.setItem(SKEY, JSON.stringify(sync)); } catch (e) { /* ignore */ }
  }

  /* ---------- crypto key cache (this device) ---------- */
  var aesKey = null;      /* CryptoKey in memory */
  var keySalt = null;     /* aesKey를 만든 salt — 키와 salt는 항상 짝으로 다닌다 */
  var pinInUse = null;    /* PIN used for the cached key — never rendered */

  function ensureKey() {
    if (aesKey) return Promise.resolve(aesKey);
    return idb.get('aeskey').then(function (rec) {
      if (!rec || !rec.key) return null;
      aesKey = rec.key;
      keySalt = rec.salt || keySalt;
      if (keySalt && keySalt !== sync.salt) { sync.salt = keySalt; saveSync(); }
      if (rec.pin) pinInUse = String(rec.pin);
      return aesKey;
    });
  }

  function rememberKey(key, salt, pin) {
    if (pin) pinInUse = String(pin);
    if (salt) { keySalt = salt; sync.salt = salt; saveSync(); }
    return idb.set('aeskey', { key: key, salt: salt || keySalt || '', pin: pinInUse || null, at: Date.now() }).then(function (ok) {
      if (!ok && pinInUse) { sync.pinCache = pinInUse; saveSync(); }
      return ok;
    });
  }

  /* ---------- GitHub API ---------- */
  function ghHeaders() {
    var h = { 'Accept': 'application/vnd.github+json' };
    if (sync.token) h['Authorization'] = 'Bearer ' + sync.token;
    return h;
  }
  function ghUrl() { return 'https://api.github.com/repos/' + REPO.owner + '/' + REPO.name + '/contents/' + REPO.path; }

  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(null); }, ms); })]);
  }

  function ghRepoOk() {
    return fetch('https://api.github.com/repos/' + REPO.owner + '/' + REPO.name, { headers: ghHeaders(), cache: 'no-store' })
      .then(function (r) { return !!r.ok; })
      .catch(function () { return false; });
  }

  function ghGet() {
    return fetch(ghUrl() + '?ref=' + REPO.branch + '&t=' + Date.now(), { headers: ghHeaders(), cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404) return { file: null, sha: null };
        if (!r.ok) throw new Error('GitHub ' + r.status + (r.status === 401 || r.status === 403 ? ' · 토큰 권한을 확인해 주세요' : ''));
        return r.json().then(function (j) {
          var file = null;
          try { file = JSON.parse(decU.decode(b64d(j.content))); } catch (e) { file = null; }
          return { file: file, sha: j.sha };
        });
      });
  }

  function ghPut(file, sha) {
    var body = {
      message: 'piggy sync · ' + new Date().toISOString(),
      content: b64e(encU.encode(JSON.stringify(file, null, 2))),
      branch: REPO.branch
    };
    if (sha) body.sha = sha;
    return fetch(ghUrl(), {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()),
      body: JSON.stringify(body)
    }).then(function (r) {
      if (r.status === 409 || r.status === 422) return { conflict: true, status: r.status };
      if (!r.ok) {
        return r.text().then(function (t) {
          var m = '';
          try { m = JSON.parse(t).message || ''; } catch (e) { m = ''; }
          throw new Error('GitHub ' + r.status + (m ? ' · ' + m : ''));
        });
      }
      return r.json().then(function (j) {
        return { ok: true, sha: (j.content && j.content.sha) || null };
      });
    });
  }

  function readStatic() {
    var proto = location.protocol;
    if (proto !== 'http:' && proto !== 'https:') return Promise.resolve(null);
    return fetch('./' + REPO.path + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return { absent: true };
      if (!r.ok) return null;
      return r.json().then(function (j) {
        return (j && j.ct && j.salt) ? { file: j } : { absent: true };
      }).catch(function () { return { absent: true }; });
    }).catch(function () { return null; });
  }

  function readRaw() {
    return fetch('https://raw.githubusercontent.com/' + REPO.owner + '/' + REPO.name + '/' + REPO.branch + '/' + REPO.path + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) return null;
        return r.json().then(function (j) { return (j && j.ct && j.salt) ? j : null; });
      }).catch(function () { return null; });
  }

  function fetchRemote(ms) {
    var limit = ms || 6500;
    /* 1) 저장소의 정적 파일(Pages) — 같은 저장소 트리라 가장 빠르고 확실하다 */
    return withTimeout(readStatic(), limit).then(function (st) {
      if (st && st.file) return { file: st.file, sha: null };
      var absent = !!(st && st.absent);
      /* 2) GitHub API — 토큰이 있고 원격 SHA를 아는 기기에서만(없는 파일 404 로그를 만들지 않음) */
      var api = (sync.token && sync.sha)
        ? withTimeout(ghGet(), limit).then(function (g) {
            return (g && g.file) ? { file: g.file, sha: g.sha || null } : null;
          }).catch(function () { return null; })
        : Promise.resolve(null);
      return api.then(function (hit) {
        if (hit) return hit;
        if (absent) return null;   /* 정적으로 확실히 없으면 raw까지 재조회하지 않는다 */
        return withTimeout(readRaw(), limit).then(function (b) {
          return b ? { file: b, sha: null } : null;
        });
      });
    }).catch(function () { return null; });
  }

  /* ---------- snapshot / merge ---------- */
  function snapshot() {
    return {
      v: 1,
      planVersion: state.planVersion || PLAN_VERSION,
      goal: state.goal,
      firstDayGoal: state.firstDayGoal,
      dailyGoal: state.dailyGoal,
      monthlyBonusDay: state.monthlyBonusDay,
      monthlyBonusAmount: state.monthlyBonusAmount,
      startDate: state.startDate,
      targetDate: state.targetDate,
      entries: state.entries,
      del: state.del || {},
      updatedAt: new Date().toISOString()
    };
  }

  function canonical(o) {
    var es = (o.entries || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; })
      .map(function (e) { return [e.id, e.date, e.amount, e.memo, e.ts]; });
    var dl = Object.keys(o.del || {}).sort().map(function (k) { return [k, o.del[k]]; });
    return JSON.stringify([
      Number(o.planVersion) || 0, o.goal, Number(o.firstDayGoal) || 0, o.dailyGoal,
      Number(o.monthlyBonusDay) || 0, Number(o.monthlyBonusAmount) || 0,
      o.startDate, o.targetDate, es, dl
    ]);
  }

  function snapKey(o) { return canonical(o); }

  function normalizeRemoteSnapshot(p) {
    var s = normalizeState(p);
    var entries = s.entries.filter(function (e) {
      var t = s.del[e.id];
      return !(t && t >= (e.ts || 0));
    });
    return {
      planVersion: s.planVersion, goal: s.goal, firstDayGoal: s.firstDayGoal, dailyGoal: s.dailyGoal,
      monthlyBonusDay: s.monthlyBonusDay, monthlyBonusAmount: s.monthlyBonusAmount,
      startDate: s.startDate, targetDate: s.targetDate, entries: entries, del: s.del
    };
  }

  function mergeRemote(remote) {
    var r = normalizeState(remote);
    var localSaved = state.savedAt || 0;
    var remoteSaved = Date.parse(remote.updatedAt || '') || 0;
    var map = {}, i, e;
    for (i = 0; i < state.entries.length; i++) { e = state.entries[i]; map[e.id] = e; }
    for (i = 0; i < r.entries.length; i++) { e = r.entries[i]; if (!map[e.id]) map[e.id] = e; }
    var dels = {};
    [state.del || {}, r.del || {}].forEach(function (m) {
      Object.keys(m).forEach(function (id) { dels[id] = Math.max(dels[id] || 0, Number(m[id]) || 0); });
    });
    state.del = pruneDels(dels);
    state.entries = Object.keys(map).map(function (k) { return map[k]; }).filter(function (x) {
      var t = state.del[x.id];
      return !(t && t >= (x.ts || 0));
    });
    if (remoteSaved > localSaved) {
      state.planVersion = r.planVersion;
      state.goal = r.goal;
      state.firstDayGoal = r.firstDayGoal;
      state.dailyGoal = r.dailyGoal;
      state.monthlyBonusDay = r.monthlyBonusDay;
      state.monthlyBonusAmount = r.monthlyBonusAmount;
      state.startDate = r.startDate;
      state.targetDate = r.targetDate;
      state.savedAt = remoteSaved;
    }
    return { added: r.entries.length, remoteSaved: remoteSaved };
  }

  /* ---------- derived ---------- */
  function total() {
    return state.entries.reduce(function (s, e) { return s + e.amount; }, 0);
  }
  function dayNet() {
    var map = {};
    state.entries.forEach(function (e) {
      map[e.date] = (map[e.date] || 0) + e.amount;
    });
    return map;
  }
  function streak() {
    var map = dayNet();
    var d = new Date();
    var cur = iso(d);
    if (!(map[cur] > 0)) {
      d = addDays(d, -1);
      cur = iso(d);
    }
    var n = 0;
    while (map[cur] > 0 && n < 4000) {
      n++;
      d = addDays(d, -1);
      cur = iso(d);
    }
    return n;
  }
  function achievedDays() {
    var map = dayNet();
    return Object.keys(map).filter(function (k) { return map[k] >= dayPlanAmount(k); }).length;
  }
  function metrics() {
    var goal = state.goal;
    var t = total();
    var saved = Math.max(0, t);
    var pct = goal > 0 ? clamp((saved / goal) * 100, 0, 100) : 0;
    var remaining = Math.max(0, goal - t);
    var cells = planDayCount();
    var cellValue = Number(state.dailyGoal) > 0 ? Number(state.dailyGoal) : (cells > 0 ? goal / cells : 0);
    var filled = cellValue > 0 ? saved / cellValue : 0;
    if (goal > 0 && saved >= goal) filled = cells;
    filled = Math.min(filled, cells);
    var today = todayISO();
    var todayNet = dayNet()[today] || 0;

    var elapsed = diffDays(state.startDate, today) + 1;
    var started = elapsed >= 1;     /* 아직 시작일 전이면 페이스는 0으로 둔다 */
    if (elapsed < 1) elapsed = 1;
    var pace = started ? t / elapsed : 0;

    var daysToTarget = diffDays(today, state.targetDate);

    /* 플랜(하루 목표 + 매달 보너스)대로 모으면 목표에 닿는 날 */
    var plan = planProjection();
    var planReach = !!plan.endDate;
    var planEnd = plan.endDate;

    /* 실제 페이스 — 남은 금액을 지금 플랜(하루 목표 + 매달 보너스)대로 모을 때 며칠 더 모으면 되는지 */
    var real = paceProjection(remaining);
    var realEnd = real.endDate, realDays = real.days;

    /* 완주시 — 목표일까지 계속 모았을 때의 예상 총액 */
    var fin = finishProjection(t);

    var needPerDayForTarget = daysToTarget > 0 ? Math.ceil(remaining / daysToTarget) : null;

    /* 목표일까지 남은 보너스 날을 빼고 필요한 하루 금액 */
    var bonusLeftAmt = Math.max(0, (plan.bonusLeft || 0) * (Number(state.monthlyBonusAmount) || 0));
    var needDailyExBonus = null;
    if (daysToTarget > 0) {
      needDailyExBonus = Math.max(0, Math.ceil((remaining - bonusLeftAmt) / Math.max(1, daysToTarget)));
    }

    return {
      goal: goal, total: t, saved: saved, pct: pct, remaining: remaining,
      cellValue: cellValue, filled: filled, cells: cells,
      todayNet: todayNet, elapsed: elapsed, pace: pace,
      planDays: plan.days, planEnd: planEnd, planReach: planReach, planHitDays: plan.hitDays,
      planTotal: plan.total, planShort: plan.short, planBonusCount: plan.bonusCount,
      bonusLeft: plan.bonusLeft || 0, bonusLeftAmt: bonusLeftAmt,
      realEnd: realEnd, realDays: realDays, realReachable: real.reachable, realBonusCount: real.bonusCount,
      finishTotal: fin.total, finishAdd: fin.added, finishDays: fin.days, finishBonusCount: fin.bonusCount,
      daysToTarget: daysToTarget, needPerDayForTarget: needPerDayForTarget, needDailyExBonus: needDailyExBonus,
      streak: streak()
    };
  }

  /* ---------- dom ---------- */
  function $(id) { return document.getElementById(id); }

  var el = {
    totalMain: $('totalMain'),
    goalSmall: $('goalSmall'),
    pctLine: $('pctLine'),
    todayLine: $('todayLine'),
    jar: $('jar'),
    jarLiquid: $('jarLiquid'),
    jarWave: $('jarWave'),
    jarCoins: $('jarCoins'),
    jarBadge: $('jarBadge'),
    jarCaption: $('jarCaption'),
    progressFill: $('progressFill'),
    progressBar: $('progressBar'),
    statRemain: $('statRemain'),
    statStreak: $('statStreak'),
    statPace: $('statPace'),
    etaPlan: $('etaPlan'),
    etaReal: $('etaReal'),
    etaRealSub: $('etaRealSub'),
    etaFinish: $('etaFinish'),
    etaTarget: $('etaTarget'),
    ppFirst: $('ppFirst'),
    ppFirstAmt: $('ppFirstAmt'),
    ppDaily: $('ppDaily'),
    ppBonus: $('ppBonus'),
    ppBonusAmt: $('ppBonusAmt'),
    bonusQuick: $('bonusQuick'),
    bonusDayNum: $('bonusDayNum'),
    bonusBtnAmt: $('bonusBtnAmt'),
    bonusBtnSub: $('bonusBtnSub'),
    bonusNote: $('bonusNote'),
    bonusNoteAmt: $('bonusNoteAmt'),
    seg: document.querySelector('.actions .seg'),
    quickMain: $('quickMain'),
    qmLabel: $('qmLabel'),
    qmAmount: $('qmAmount'),
    halfLabel: $('halfLabel'),
    tenthLabel: $('tenthLabel'),
    board: $('board'),
    boardCount: $('boardCount'),
    boardTitle: $('boardTitle'),
    boardCells: $('boardCells'),
    milestones: $('milestones'),
    cellLabel: $('cellLabel'),
    cellFirstWrap: $('cellFirstWrap'),
    cellFirstLabel: $('cellFirstLabel'),
    monthlyList: $('monthlyList'),
    monthCount: $('monthCount'),
    historyList: $('historyList'),
    historyCount: $('historyCount'),
    historyEmpty: $('historyEmpty'),
    actionsCard: $('actionsCard'),
    balPanel: $('balPanel'),
    balNow: $('balNow'),
    balInput: $('balInput'),
    balClear: $('balClear'),
    balDate: $('balDate'),
    balMemo: $('balMemo'),
    balPreview: $('balPreview'),
    balSubmit: $('balSubmit'),
    toast: $('toast'),
    fx: $('fx')
  };

  var mode = 'in';              // quick action mode
  var lastFilled = -1;          // for pop animation
  var lastTotal = null;         // for count-up

  /* ---------- render ---------- */
  function render(opts) {
    opts = opts || {};
    var nc = planDayCount();
    if (nc !== CELLS) { CELLS = nc; buildBoard(); }
    var m = metrics();
    var today = todayISO();
    var bonusToday = isBonusDay(today);
    var planToday = dayPlanAmount(today) || state.dailyGoal;
    var firstGoal = Number(state.firstDayGoal) || 0;   /* 첫날(시작일) 스타트 금액 */

    // numbers
    animateNumber(el.totalMain, lastTotal === null ? 0 : lastTotal, m.total);
    lastTotal = m.total;
    el.goalSmall.textContent = won(state.goal);
    el.pctLine.textContent = (m.pct >= 100 ? 100 : m.pct.toFixed(m.pct < 10 ? 1 : 0)) + '%';
    el.jarBadge.textContent = Math.round(m.pct) + '%';
    el.jarCaption.innerHTML = bonusConfigured()
      ? (firstGoal > 0 ? '첫날 <b>' + won(firstGoal) + '</b> · ' : '') + '하루 <b>' + won(state.dailyGoal) + '</b> · 1월부터 ' + state.monthlyBonusDay + '일 <b>+' + compact(state.monthlyBonusAmount) + '</b>'
      : (firstGoal > 0 ? '첫날 <b>' + won(firstGoal) + '</b> · ' : '') + '하루 <b>' + won(state.dailyGoal) + '</b>씩 ' + m.cells + '일';

    // 플랜 요약 (첫날 스타트 + 하루 + 매달 10일 보너스)
    if (el.ppFirst) {
      el.ppFirst.hidden = !(firstGoal > 0);
      if (el.ppFirstAmt) el.ppFirstAmt.textContent = won(firstGoal);
    }
    if (el.ppDaily) el.ppDaily.textContent = won(state.dailyGoal);
    if (el.ppBonus) {
      el.ppBonus.hidden = !bonusConfigured();
      el.ppBonus.classList.toggle('is-today', bonusToday);
      if (el.ppBonusAmt) el.ppBonusAmt.textContent = '+' + won(state.monthlyBonusAmount);
      var ppLabel = el.ppBonus.querySelector('i');
      if (ppLabel) ppLabel.textContent = '1월부터 ' + state.monthlyBonusDay + '일';
    }

    // today line
    var doneToday = m.todayNet >= planToday;
    var todayTxt = m.todayNet === 0
      ? '오늘 0원 · 목표 ' + won(planToday)
      : (doneToday ? '오늘 완료 ✓ ' + signed(m.todayNet) + '원' : '오늘 ' + signed(m.todayNet) + '원 · 목표 ' + won(planToday));
    /* 10일에는 목표 금액 자체가 하루치+보너스라 금색 칩과 버튼으로 따로 알린다 */
    el.todayLine.classList.toggle('done', doneToday && m.todayNet !== 0);
    el.todayLine.classList.toggle('bonus', bonusToday);
    el.todayLine.textContent = todayTxt;

    // jar
    var h = 102 * (m.pct / 100);
    var y = 142 - h;
    el.jarLiquid.setAttribute('height', h.toFixed(2));
    el.jarLiquid.setAttribute('y', y.toFixed(2));
    el.jarWave.setAttribute('cy', y.toFixed(2));
    el.jarCoins.setAttribute('opacity', m.pct > 0 ? '.9' : '0');

    // progress
    el.progressFill.style.width = m.pct + '%';
    el.progressBar.setAttribute('aria-valuenow', Math.round(m.pct));

    // stats
    el.statRemain.innerHTML = m.remaining <= 0 ? '완주 🎉' : compact(m.remaining) + '<em>원</em>';
    el.statStreak.innerHTML = m.streak + '<em>일</em>';
    el.statPace.innerHTML = (m.pace > 0 ? compact(m.pace) : '0') + '<em>원</em>';

    // eta
    if (m.planReach) {
      var targetOk = m.planEnd <= state.targetDate;
      el.etaPlan.innerHTML = fmtDateFull(m.planEnd) + ' <small>' + m.planHitDays + '일차' + (targetOk ? ' · 목표일 전' : '') + '</small>';
    } else {
      el.etaPlan.innerHTML = '<small>' + compact(m.planShort) + ' 부족</small>';
    }
    if (m.remaining <= 0) {
      el.etaReal.innerHTML = '목표 달성 <span class="dday">🎉</span>';
      if (el.etaRealSub) el.etaRealSub.textContent = '남은 0원 · 이제 그만 모아도 돼요';
    } else if (m.realDays > 0) {
      el.etaReal.innerHTML = '앞으로 ' + m.realDays + '일';
      var realSub = [
        '남은 ' + compact(m.remaining) + '원',
        bonusConfigured()
          ? (firstGoal > 0 ? '첫날 ' + compact(firstGoal) + ' + ' : '') + '하루 ' + compact(state.dailyGoal) + ' + ' + state.monthlyBonusDay + '일 ' + compact(state.monthlyBonusAmount) + ' 기준'
          : (firstGoal > 0 ? '첫날 ' + compact(firstGoal) + ' + 하루 ' + compact(state.dailyGoal) : '하루 ' + compact(state.dailyGoal) + ' 기준'),
        fmtDateFull(m.realEnd) + ' 예정' + (state.targetDate && m.realEnd > state.targetDate ? ' · 전역 후' : '')
      ].map(noBreak).join(' · ');
      if (el.etaRealSub) el.etaRealSub.textContent = realSub;
    } else {
      el.etaReal.innerHTML = '계산할 수 없어요';
      if (el.etaRealSub) el.etaRealSub.textContent = '남은 ' + compact(m.remaining) + '원 · 하루 목표액을 넣어 주세요';
    }
    /* 완주시 — 목표일까지 계속 모으면 목표일 기준 이만큼 */
    if (el.etaFinish) {
      if (m.finishAdd > 0) {
        el.etaFinish.innerHTML = '완주시 <b>' + compact(m.finishTotal) + '원</b>';
        el.etaFinish.title = won(m.finishTotal) + ' = 지금 ' + won(m.total) + ' + 앞으로 ' + won(m.finishAdd) + ' (' + m.finishDays + '일)';
        el.etaFinish.hidden = false;
      } else {
        el.etaFinish.innerHTML = '완주시 —';
        el.etaFinish.removeAttribute('title');
        el.etaFinish.hidden = true;
      }
    }
    if (m.daysToTarget > 0) {
      var need = m.needPerDayForTarget;
      el.etaTarget.innerHTML = '<span class="dday">D-' + m.daysToTarget + '</span> <small>' + fmtDateFull(state.targetDate) + '</small>';
      if (m.needDailyExBonus !== null && m.needDailyExBonus > state.dailyGoal) {
        el.etaTarget.innerHTML = '<span class="dday">D-' + m.daysToTarget + '</span> <small>하루 ' + won(m.needDailyExBonus) + ' 필요</small>';
      } else if (bonusConfigured()) {
        el.etaTarget.innerHTML = '<span class="dday">D-' + m.daysToTarget + '</span> <small>플랜대로면 OK</small>';
      }
    } else if (m.daysToTarget === 0) {
      el.etaTarget.innerHTML = '<span class="dday">D-DAY</span> <small>' + fmtDateFull(state.targetDate) + '</small>';
    } else {
      el.etaTarget.innerHTML = fmtDateFull(state.targetDate) + ' <small>' + Math.abs(m.daysToTarget) + '일 지남</small>';
    }

    // quick buttons (시작일에는 첫날 스타트 금액으로)
    var half = Math.round(state.dailyGoal / 2);
    var tenth = Math.round(state.dailyGoal / 10);
    var firstToday = mode === 'in' && today === state.startDate && firstGoal > 0;
    var quickAmt = firstToday ? firstGoal : Number(state.dailyGoal);
    el.qmLabel.textContent = mode === 'out' ? '오늘 출금' : (firstToday ? '첫날 스타트' : '오늘 저금');
    el.qmAmount.textContent = (mode === 'out' ? '−' : '+') + won(quickAmt);
    el.halfLabel.textContent = (mode === 'out' ? '−' : '+') + fmt(half);
    el.tenthLabel.textContent = (mode === 'out' ? '−' : '+') + fmt(tenth);
    el.quickMain.classList.toggle('out', mode === 'out');

    // 매달 보너스 빠른 저금 버튼
    if (el.bonusQuick) {
      el.bonusQuick.hidden = mode !== 'in' || !bonusConfigured();
      el.bonusQuick.classList.toggle('is-today', bonusToday);
      if (el.bonusDayNum) el.bonusDayNum.textContent = state.monthlyBonusDay;
      if (el.bonusBtnAmt) el.bonusBtnAmt.textContent = '+' + won(state.monthlyBonusAmount);
      if (el.bonusBtnSub) {
        el.bonusBtnSub.textContent = bonusToday
          ? '오늘은 ' + state.monthlyBonusDay + '일 · 눌러서 바로 저금'
          : '매달 ' + state.monthlyBonusDay + '일 추가 저금 · 1월 10일부터';
      }
    }

    renderBoard(m);
    renderMilestones(m);
    renderHistory();
    renderMonthly();
    if (mode === 'bal') updateBalancePreview();

    if (el.boardTitle) el.boardTitle.textContent = m.cells + '일 챌린지';
    if (el.boardCells) el.boardCells.textContent = m.cells;

    if (opts.pop) {
      var amt = document.querySelector('.amount');
      amt.classList.remove('bump');
      void amt.offsetWidth;
      amt.classList.add('bump');
    }
  }

  function animateNumber(node, from, to) {
    /* 여러 애니메이션이 겹치면 뒤에 시작한 것만 살아남도록 세기를 매긴다 */
    node._animSeq = (node._animSeq || 0) + 1;
    var seq = node._animSeq;
    if (node._raf) { cancelAnimationFrame(node._raf); node._raf = null; }
    if (from === to) { node.textContent = fmt(to); return; }
    var start = performance.now();
    var dur = 620;
    function step(t) {
      if (seq !== node._animSeq) return;   /* 그 사이 새 숫자가 들어왔으면 멈춘다 */
      var p = clamp((t - start) / dur, 0, 1);
      var e = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (to - from) * e);
      if (p < 1) node._raf = requestAnimationFrame(step);
      else { node.textContent = fmt(to); node._raf = null; }
    }
    node._raf = requestAnimationFrame(step);
  }

  /* ---------- board (1칸 = 하루, 칸마다 날짜가 있다) ---------- */
  var cellNodes = [];
  var cellFills = [];

  function buildBoard() {
    el.board.innerHTML = '';
    cellNodes = [];
    cellFills = [];
    var n = CELLS;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < n; i++) {
      var c = document.createElement('div');
      c.className = 'cell';
      c.dataset.i = String(i);
      var fill = document.createElement('i');
      fill.style.height = '0%';
      c.appendChild(fill);
      var dot = document.createElement('span');
      dot.className = 'bmark';
      dot.setAttribute('aria-hidden', 'true');
      c.appendChild(dot);
      frag.appendChild(c);
      cellNodes.push(c);
      cellFills.push(fill);
    }
    el.board.appendChild(frag);
    updateCellTitles();
  }

  function updateCellTitles() {
    var cv = Number(state.dailyGoal) > 0 ? Number(state.dailyGoal) : state.goal / CELLS;
    var first = Number(state.firstDayGoal) || 0;
    cellNodes.forEach(function (c, i) {
      var cd = cellDate(i);
      var isB = isBonusDay(cd);
      var amt = dayPlanAmount(cd) || cv;
      var tag = (i === 0 && first > 0) ? ' (첫날 스타트)' : (isB ? ' (보너스 날)' : '');
      var label = fmtDateShort(cd) + ' · ' + won(amt) + tag + ' · ' + (i + 1) + '일차';
      c.title = label;
      c.setAttribute('aria-label', label);
      c.classList.toggle('bonus', isB);
    });
    if (el.cellLabel) el.cellLabel.textContent = won(Math.round(cv));
    if (el.cellFirstWrap) el.cellFirstWrap.hidden = !(first > 0);
    if (el.cellFirstLabel) el.cellFirstLabel.textContent = won(first);
    if (el.bonusNote) {
      el.bonusNote.hidden = !bonusConfigured();
      if (bonusConfigured() && el.bonusNoteAmt) el.bonusNoteAmt.textContent = '+' + compact(state.monthlyBonusAmount);
    }
  }

  function renderBoard(m) {
    var n = CELLS;
    var netMap = dayNet();
    var dates = Object.keys(netMap).sort();
    var acc = 0, ptr = 0;
    var planCum = 0;
    var full = 0;
    var partialShown = false;
    var today = todayISO();
    var marks = {};
    [0.25, 0.5, 0.75, 1].forEach(function (r) { marks[Math.round(n * r) - 1] = 1; });

    for (var i = 0; i < n; i++) {
      var c = cellNodes[i];
      var cd = cellDate(i);
      while (ptr < dates.length && dates[ptr] <= cd) { acc += netMap[dates[ptr++]]; }
      var prevCum = planCum;
      planCum += dayPlanAmount(cd);
      var need = planCum - prevCum;

      var on = need > 0 && acc >= planCum;
      var partial = false, frac = 0;
      if (!on && !partialShown && need > 0 && acc > prevCum) {
        frac = clamp((acc - prevCum) / need, 0, 0.999);
        partial = frac > 0.02;
        partialShown = true;
      }
      if (on) full++;

      var isTop = on && i === n - 1;
      c.classList.toggle('on', on && !isTop);
      c.classList.toggle('top', isTop);
      c.classList.toggle('mark', !!marks[i]);
      c.classList.toggle('part', partial);
      c.classList.toggle('today', cd === today);
      cellFills[i].style.height = partial ? (frac * 100).toFixed(1) + '%' : '0%';
      if (on && lastFilled >= 0 && i >= lastFilled && i < full) {
        c.classList.add('new');
        (function (node) { setTimeout(function () { node.classList.remove('new'); }, 700); })(c);
      }
    }
    lastFilled = full;
    el.boardCount.textContent = Math.min(full, n) + ' / ' + n + '칸';
  }

  function renderMilestones(m) {
    var marks = [0.25, 0.5, 0.75, 1];
    var html = '';
    marks.forEach(function (r, idx) {
      var amt = state.goal * r;
      var done = m.saved >= amt - 0.5;
      html += '<div class="ms' + (done ? ' done' : '') + (idx === 3 ? ' gold' : '') + '">' +
        '<span>' + Math.round(r * 100) + '%</span>' +
        '<b>' + compact(amt) + '</b></div>';
    });
    el.milestones.innerHTML = html;
  }

  function buildCoins() {
    var positions = [
      [38, 118], [70, 128], [52, 100], [82, 112], [30, 96], [60, 84]
    ];
    var html = '';
    positions.forEach(function (p) {
      html += '<g class="float-coin" transform="translate(' + p[0] + ',' + p[1] + ')">' +
        '<ellipse rx="7.2" ry="7.2" fill="#f5c451" opacity=".92"/>' +
        '<ellipse rx="7.2" ry="7.2" fill="none" stroke="#c9922a" stroke-width=".8"/>' +
        '<ellipse cx="-1.6" cy="-1.8" rx="3.6" ry="3.2" fill="#fff2c9" opacity=".65"/>' +
        '</g>';
    });
    el.jarCoins.innerHTML = html;
  }

  /* ---------- history ---------- */
  function renderHistory() {
    var list = state.entries.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.ts || 0) - (a.ts || 0);
    });
    el.historyCount.textContent = list.length + '건';
    el.historyEmpty.hidden = list.length > 0;

    var html = '';
    list.slice(0, 300).forEach(function (e) {
      var out = e.amount < 0;
      var label = e.memo || (out ? '출금' : '저금');
      html += '<li data-id="' + e.id + '">' +
        '<div class="h-badge' + (out ? ' out' : '') + '">' + (out ? '−' : '+') + '</div>' +
        '<div class="h-body">' +
          '<div class="h-memo' + (e.memo ? '' : ' sub') + '">' + esc(label) + '</div>' +
          '<div class="h-date">' + fmtDateFull(e.date) + ' ' + WD[(parseISO(e.date) || new Date()).getDay()] + '요일</div>' +
        '</div>' +
        '<div class="h-amt' + (out ? ' minus' : '') + '">' + signed(e.amount) + '원</div>' +
        '<button class="h-del" data-del="' + e.id + '" aria-label="이 기록 삭제">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        '</button>' +
      '</li>';
    });
    el.historyList.innerHTML = html;
    markScrollable(el.historyList);
  }

  function markScrollable(node) {
    requestAnimationFrame(function () {
      node.classList.toggle('scrollable', node.scrollHeight > node.clientHeight + 4);
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- monthly ---------- */
  function renderMonthly() {
    var map = {};
    state.entries.forEach(function (e) {
      var k = e.date.slice(0, 7);
      if (!map[k]) map[k] = { net: 0, dep: 0, out: 0, n: 0 };
      map[k].net += e.amount;
      map[k].n++;
      if (e.amount >= 0) map[k].dep += e.amount;
      else map[k].out += -e.amount;
    });
    var keys = Object.keys(map).sort().reverse();
    el.monthCount.textContent = keys.length + '개월';
    if (!keys.length) {
      el.monthlyList.innerHTML = '<li style="display:block;text-align:center;color:#616c78;font-size:12px;font-weight:650;padding:16px">아직 요약할 기록이 없어요</li>';
      return;
    }
    el.monthlyList.innerHTML = keys.map(function (k) {
      var v = map[k];
      var parts = k.split('-');
      var label = Number(parts[0]) + '년 ' + Number(parts[1]) + '월';
      var sub = '저금 ' + compact(v.dep) + ' · 출금 ' + compact(v.out) + ' · ' + v.n + '건';
      return '<li><div><div class="m-name">' + label + '</div><div class="m-sub">' + sub + '</div></div>' +
        '<div class="m-amt' + (v.net < 0 ? ' minus' : '') + '">' + signed(v.net) + '</div></li>';
    }).join('');
    markScrollable(el.monthlyList);
  }

  /* ---------- entry actions ---------- */
  function addEntry(rawAmount, dateISO, memo, type, opts) {
    var o = opts || {};
    if (bootPending) { if (!o.quiet) toast('기록을 불러오는 중이에요'); return false; }
    var amount = Math.abs(Math.round(Number(rawAmount) || 0));
    if (!amount) return false;
    if (!parseISO(dateISO)) dateISO = todayISO();
    var before = total();
    var beforePct = state.goal > 0 ? before / state.goal : 0;

    state.entries.push({
      id: uid(),
      date: dateISO,
      amount: type === 'out' ? -amount : amount,
      memo: String(memo || '').slice(0, 60),
      ts: Date.now()
    });
    save();

    var after = total();
    var afterPct = state.goal > 0 ? after / state.goal : 0;

    render({ pop: true });

    // milestone crossing
    var marks = [0.25, 0.5, 0.75, 1];
    if (type !== 'out') {
      for (var i = 0; i < marks.length; i++) {
        if (beforePct < marks[i] && afterPct >= marks[i]) {
          celebrate(Math.round(marks[i] * 100));
          if (!o.quiet) toast('🎉 ' + Math.round(marks[i] * 100) + '% 달성 · ' + won(state.goal * marks[i]) + ' 돌파!');
          return true;
        }
      }
      var goalDone = before < state.goal && after >= state.goal;
      if (goalDone) return true;
      if (!o.quiet) toast(won(amount) + ' 저금했어요 · ' + won(Math.max(0, state.goal - after)) + ' 남았어요');
    } else {
      if (!o.quiet) toast(won(amount) + ' 출금했어요');
    }
    return true;
  }

  function deleteEntry(id) {
    var idx = state.entries.findIndex(function (e) { return e.id === id; });
    if (idx < 0) return;
    var removed = state.entries[idx];
    state.entries.splice(idx, 1);
    state.del[id] = Date.now();          /* 삭제도 다른 기기에 반영되도록 표시 */
    save();
    render();
    toast('기록을 삭제했어요', { label: '되돌리기', fn: function () {
      delete state.del[removed.id];
      state.entries.push(removed);
      save();
      render();
      toast('되돌렸어요');
    } });
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg, action) {
    clearTimeout(toastTimer);
    el.toast.innerHTML = '';
    var span = document.createElement('span');
    span.textContent = msg;
    el.toast.appendChild(span);
    if (action) {
      var b = document.createElement('button');
      b.className = 't-btn';
      b.textContent = action.label;
      b.addEventListener('click', function () {
        hideToast();
        action.fn();
      });
      el.toast.appendChild(b);
    }
    el.toast.classList.add('show');
    toastTimer = setTimeout(hideToast, action ? 5200 : 2600);
  }
  function hideToast() {
    el.toast.classList.remove('show');
    clearTimeout(toastTimer);
  }

  /* ---------- confetti ---------- */
  function celebrate() {
    var colors = ['#34e0b0', '#f5c451', '#22d3ee', '#ffffff', '#10b981', '#ffd976'];
    for (var i = 0; i < 48; i++) {
      var s = document.createElement('i');
      var ang = Math.random() * Math.PI * 2;
      var dist = 90 + Math.random() * 240;
      s.style.left = (44 + Math.random() * 12) + '%';
      s.style.top = (30 + Math.random() * 16) + '%';
      s.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.abs(Math.sin(ang)) * dist + 160).toFixed(0) + 'px');
      s.style.setProperty('--rot', ((Math.random() * 900) | 0) - 450 + 'deg');
      s.style.background = colors[i % colors.length];
      s.style.width = (5 + Math.random() * 5).toFixed(1) + 'px';
      s.style.height = (8 + Math.random() * 9).toFixed(1) + 'px';
      s.style.animationDelay = (Math.random() * 0.18).toFixed(2) + 's';
      el.fx.appendChild(s);
      (function (node) { setTimeout(function () { node.remove(); }, 2000); })(s);
    }
  }

  /* ---------- sheets ---------- */
  var openSheetId = null;
  function openSheet(id) {
    var sheet = $(id);
    if (!sheet) return;
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
    openSheetId = id;
    var focusable = sheet.querySelector('input:not([type=file])');
    if (focusable && window.innerWidth >= 720) setTimeout(function () { focusable.focus(); }, 260);
  }
  function closeSheet(id) {
    var sheet = $(id);
    if (!sheet) return;
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('locked');
    if (openSheetId === id) openSheetId = null;
    if (!document.querySelector('.sheet-backdrop.open')) document.body.classList.remove('locked');
    if (id === 'pinSheet' && pinWaiter) {
      var w = pinWaiter;
      pinWaiter = null;
      w(null);
    }
  }

  /* ---------- PIN pad ---------- */
  var pinBuf = '';
  var pinWaiter = null;

  function paintPinDots() {
    var dots = $('pinDots');
    if (!dots) return;
    var html = '';
    for (var i = 0; i < 4; i++) html += '<i class="' + (i < pinBuf.length ? 'on' : '') + '"></i>';
    dots.innerHTML = html;
  }

  function pinMsg(text) {
    var n = $('pinMsg');
    if (!n) return;
    n.textContent = text || '';
    n.classList.toggle('err', !!text);
  }

  function buildPad() {
    var pad = $('pinPad');
    if (!pad) return;
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    pad.innerHTML = keys.map(function (k) {
      if (k === '') return '<span></span>';
      if (k === 'del') return '<button type="button" data-pin="del" aria-label="지우기">⌫</button>';
      return '<button type="button" data-pin="' + k + '">' + k + '</button>';
    }).join('');
  }

  function askPin(opts) {
    opts = opts || {};
    if (pinWaiter) { var prev = pinWaiter; pinWaiter = null; prev(null); }
    $('pinTitle').textContent = opts.title || 'PIN 입력';
    $('pinSub').textContent = opts.sub || 'PIN 4자리를 입력해 주세요.';
    pinBuf = '';
    paintPinDots();
    pinMsg('');
    openSheet('pinSheet');
    return new Promise(function (resolve) { pinWaiter = resolve; });
  }

  function finishPin(value) {
    var w = pinWaiter;
    pinWaiter = null;
    closeSheet('pinSheet');
    if (w) w(value);
  }

  /* ---------- sync status / UI ---------- */
  var syncState = 'local';   /* local | ready | busy | ok | error | locked */
  var suppress = false, pushTimer = null, retryCount = 0;
  var remoteCache = null;
  var pullInFlight = null;
  var bootPinAsked = false;

  function syncBadgeInfo() {
    if (!sync.token) return { txt: '로컬만 저장 중', cls: 'off' };
    if (syncState === 'busy') return { txt: '동기화 중…', cls: 'busy' };
    if (sync.lastError) return { txt: '동기화 오류', cls: 'err' };
    if (syncState === 'locked') return { txt: 'PIN 입력 필요', cls: 'warn' };
    if (!sync.lastSyncAt) return { txt: '연결됨 · 첫 저장 전', cls: 'on' };
    return { txt: 'GitHub 동기화됨', cls: 'on' };
  }

  function updateSyncUI() {
    var info = syncBadgeInfo();
    var badge = $('syncBadge');
    if (badge) { badge.textContent = info.txt; badge.className = 'sync-badge ' + info.cls; }
    var dot = $('syncDot');
    if (dot) dot.className = 'sync-dot ' + (!sync.token ? 'off' : (sync.lastError ? 'err' : 'on'));
    var on = !!sync.token;
    var offBox = $('syncOffBox'), onBox = $('syncOnBox');
    if (offBox) offBox.hidden = on;
    if (onBox) onBox.hidden = !on;
    var desc = $('syncDesc');
    if (desc) {
      desc.innerHTML = on
        ? '바뀐 기록을 PIN으로 암호화해 <b>e0ruv/enp-piggy</b>에 자동으로 올려요. 다른 기기에서 같은 PIN을 넣으면 똑같이 열려요.'
        : '기록은 이 기기에 먼저 저장돼요. GitHub 토큰을 넣으면 암호화해서 저장소에 올려 두고, 다른 기기·브라우저에서도 같은 저금통을 열 수 있어요.';
    }
    var last = $('syncLast');
    if (last) last.textContent = sync.lastSyncAt ? timeAgo(sync.lastSyncAt) : '아직 없음';
    var rem = $('syncRemote');
    if (rem) rem.textContent = sync.remoteUpdatedAt ? shortStamp(sync.remoteUpdatedAt) : '없음';
    var errRow = $('syncErrRow');
    if (errRow) errRow.hidden = !sync.lastError;
    var errTxt = $('syncErr');
    if (errTxt) errTxt.textContent = sync.lastError ? String(sync.lastError).slice(0, 90) : '';
    var pinBtn = $('ghPin');
    if (pinBtn) pinBtn.hidden = !!aesKey;
    var offErr = $('offErr');
    if (offErr) {
      offErr.hidden = !(!sync.token && sync.lastError);
      offErr.textContent = (!sync.token && sync.lastError) ? String(sync.lastError).slice(0, 120) : '';
    }
  }

  function setSync(st, err) {
    syncState = st;
    if (err !== undefined) { sync.lastError = err || null; saveSync(); }
    updateSyncUI();
  }

  function refreshAll() {
    updateCellTitles();
    lastFilled = -1;
    lastTotal = null;
    render();
  }

  function persistLocal() { save({ silent: true }); }

  /* ---------- push / pull ---------- */
  function markDirty() {
    if (suppress) return;
    updateSyncUI();
    if (!sync.token) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushRemote(false); }, PUSH_DELAY);
  }

  function pushRemote(force) {
    if (!sync.token) return Promise.resolve({ ok: false, error: '동기화가 꺼져 있어요' });
    if (!subtle()) { setSync('error', '이 브라우저에서는 암호화를 쓸 수 없어요'); return Promise.resolve({ ok: false, error: '암호화를 쓸 수 없어요' }); }
    return ensureKey().then(function (key) {
      if (!key) { setSync('locked'); return { ok: false, error: 'PIN을 한 번 입력해 주세요' }; }
      var snap = snapshot();
      var sk = snapKey(snap);
      if (!force && sk === sync.lastKey && sync.sha) return { ok: true, skipped: true };
      setSync('busy');
      var salt = keySalt || sync.salt || b64e(rndBytes(16));
      if (sync.salt !== salt) { sync.salt = salt; saveSync(); }
      return encryptWithKey(snap, key, salt).then(function (file) {
        var shaP = sync.sha ? Promise.resolve(sync.sha) : ghGet().then(function (g) { return g ? (g.sha || null) : null; });
        return shaP.then(function (sha) {
          return ghPut(file, sha).then(function (res) {
            if (res && res.conflict) {
              return ghGet().then(function (g2) { return ghPut(file, (g2 && g2.sha) || null); });
            }
            return res;
          });
        }).then(function (res) {
          if (res && res.conflict) throw new Error('원격에 더 새로운 파일이 있어요');
          sync.sha = (res && res.sha) || sync.sha;
          sync.lastSyncAt = Date.now();
          sync.remoteUpdatedAt = file.updatedAt;
          sync.lastKey = sk;
          sync.lastError = null;
          retryCount = 0;
          saveSync();
          setSync('ok');
          return { ok: true, file: file };
        });
      });
    }).catch(function (e) {
      var m = String((e && e.message) || e);
      sync.lastError = m; saveSync(); setSync('error', m);
      if (retryCount < 2) {
        retryCount++;
        clearTimeout(pushTimer);
        pushTimer = setTimeout(function () { pushRemote(false); }, 6000);
      }
      return { ok: false, error: m };
    });
  }

  function tryPinUnlock(pin) {
    var run = remoteCache ? Promise.resolve(remoteCache) : fetchRemote(6500);
    return run.then(function (r) {
      if (!r || !r.file) return false;
      remoteCache = r;
      return deriveKey(pin, b64d(r.file.salt), Number(r.file.iter) || KDF_ITER).then(function (key) {
        return decryptWithKey(r.file, key).then(function (d) {
          if (!d) return false;
          aesKey = key;
          keySalt = r.file.salt;
          pinInUse = String(pin);
          sync.salt = r.file.salt;
          if (r.sha) sync.sha = r.sha;
          saveSync();
          rememberKey(key, sync.salt, pinInUse);
          mergeRemote(d);
          sync.lastKey = snapKey(normalizeRemoteSnapshot(d));
          persistLocal();
          refreshAll();
          if (snapKey(snapshot()) !== sync.lastKey) markDirty();
          updateSyncUI();
          return true;
        });
      });
    }).catch(function () { return false; });
  }

  function pullAndMerge() {
    if (pullInFlight) return pullInFlight;
    pullInFlight = fetchRemote(6500).then(function (rem) {
      if (!rem || !rem.file) {
        if (rem === null && sync.token && sync.lastError) { /* keep existing error */ }
        return { ok: true, empty: true };
      }
      remoteCache = rem;
      return ensureKey().then(function (cachedKey) {
        return cachedKey ? decryptWithKey(rem.file, cachedKey) : Promise.resolve(null);
      }).then(function (d) {
        if (d) return { key: aesKey, data: d, pin: pinInUse };
        var pin = pinInUse || sync.pinCache;
        if (!pin) return { data: null };
        return deriveKey(pin, b64d(rem.file.salt), Number(rem.file.iter) || KDF_ITER).then(function (k) {
          return decryptWithKey(rem.file, k).then(function (dd) { return { key: k, data: dd, pin: pin }; });
        });
      }).then(function (res) {
        if (!res || !res.data) return { ok: true, locked: true };
        aesKey = res.key;
        keySalt = rem.file.salt || keySalt;
        if (res.pin) pinInUse = String(res.pin);
        sync.salt = keySalt || sync.salt;
        if (rem.sha) sync.sha = rem.sha;
        saveSync();
        rememberKey(aesKey, sync.salt, pinInUse);
        mergeRemote(res.data);
        sync.lastKey = snapKey(normalizeRemoteSnapshot(res.data));
        persistLocal();
        refreshAll();
        /* 원격이 예전 플랜(v1)이면 마이그레이션된 플랜을 한 번 올려 둔다 */
        var remoteLegacy = (Number(res.data.planVersion) || 0) < PLAN_VERSION;
        return { ok: true, adopted: true, changed: remoteLegacy || snapKey(snapshot()) !== sync.lastKey };
      });
    }).catch(function () { return { ok: false }; }).then(function (r) {
      pullInFlight = null;
      return r;
    });
    return pullInFlight;
  }

  function showBootPin() {
    if (bootPinAsked || aesKey) return;
    bootPinAsked = true;
    askPin({
      title: 'PIN 입력',
      sub: '다른 기기에서 저장한 저금통이 있어요. PIN 4자리를 입력하면 그대로 불러와요. (기본 6160)'
    }).then(function (code) {
      if (!code) {
        toast('나중에 설정에서 PIN을 입력하면 불러올 수 있어요');
        return;
      }
      pinMsg('확인 중…');
      tryPinUnlock(code).then(function (ok) {
        if (ok) { setSync('ok'); toast('다른 기기 기록을 불러왔어요'); }
        else {
          pinMsg('PIN이 맞지 않아요');
          toast('PIN이 맞지 않아요');
        }
      });
    });
  }

  /* ---------- connect / disconnect ---------- */
  var PAT_RE = /^(github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,})$/;

  function connectSync(tok) {
    setSync('busy');
    sync.token = tok;
    sync.lastError = null;
    saveSync();
    updateSyncUI();
    return ghRepoOk().then(function (ok) {
      if (!ok) {
        sync.token = ''; saveSync(); setSync('error', '저장소에 접근하지 못했어요 (토큰 권한 확인)');
        toast('저장소에 접근하지 못했어요. Contents: Read and write 권한을 확인해 주세요.');
        return;
      }
      return ensureKey().then(function (key) {
        if (key) return { key: key, pin: pinInUse };
        return askPin({
          title: 'PIN 정하기',
          sub: '기록을 암호화할 4자리 PIN이에요. enp wallet처럼 6160을 그대로 써도 돼요.'
        }).then(function (pin) {
          return pin ? { key: null, pin: String(pin) } : null;
        });
      }).then(function (res) {
        if (!res) {
          sync.token = ''; saveSync(); setSync('local');
          toast('연결을 취소했어요');
          return;
        }
        return ghGet().then(function (g) {
          var readFile = g && g.file && g.file.ct
            ? (res.key
                ? decryptWithKey(g.file, res.key).then(function (d) { return d ? { key: res.key, data: d } : null; })
                : Promise.resolve(null))
            : Promise.resolve(null);
          return readFile.then(function (hit) {
            if (hit) return hit;
            if (!g || !g.file || !g.file.ct) return { key: res.key, data: null };
            var pin = res.pin || pinInUse || sync.pinCache;
            if (!pin) return { locked: true };
            return deriveKey(pin, b64d(g.file.salt), Number(g.file.iter) || KDF_ITER).then(function (k) {
              return decryptWithKey(g.file, k).then(function (d) {
                return d ? { key: k, data: d, pin: pin } : { wrong: true };
              });
            });
          }).then(function (out) {
            if (out.locked || out.wrong) {
              sync.token = ''; saveSync();
              setSync('error', out.wrong ? 'PIN이 맞지 않아요' : 'PIN을 한 번 입력한 뒤 다시 시도해 주세요');
              toast(out.wrong ? '원격 데이터를 이 PIN으로 열 수 없어요. 폰에서 쓰는 PIN을 입력해 주세요.' : '이미 다른 PIN으로 잠긴 파일이 있어요');
              return;
            }
            var key = out.key || res.key || aesKey;
            var pin = out.pin || res.pin || pinInUse;
            if (out.data) {
              sync.salt = g.file.salt;
              if (g.sha) sync.sha = g.sha;
              mergeRemote(out.data);
              sync.lastKey = snapKey(normalizeRemoteSnapshot(out.data));
              persistLocal();
              refreshAll();
            }
            if (!key) {
              if (!pin) { sync.token = ''; saveSync(); setSync('error', 'PIN이 필요해요'); return; }
              if (!sync.salt) { sync.salt = b64e(rndBytes(16)); }
              return deriveKey(pin, b64d(sync.salt), KDF_ITER).then(function (k) {
                aesKey = k;
                keySalt = sync.salt;
                pinInUse = String(pin);
                return rememberKey(k, keySalt, pin);
              }).then(pushNow);
            }
            aesKey = key;
            keySalt = (out.data && g.file.salt) || keySalt || sync.salt || null;
            if (pin) pinInUse = String(pin);
            if (!keySalt) { keySalt = b64e(rndBytes(16)); }
            sync.salt = keySalt;
            saveSync();
            return rememberKey(key, keySalt, pinInUse).then(pushNow);
          });
        });
      });
    }).catch(function (e) {
      var m = String((e && e.message) || e);
      setSync('error', m);
      toast('연결하지 못했어요: ' + m);
    });

    function pushNow() {
      return pushRemote(true).then(function (r) {
        setSync(r.ok ? 'ok' : 'error', r.ok ? null : r.error);
        toast(r.ok ? 'GitHub에 연결했어요 · 다른 기기에서도 열려요' : '연결했지만 첫 저장에 실패했어요');
        return r;
      });
    }
  }

  function disconnectSync() {
    if (!window.confirm('이 기기에서 GitHub 동기화를 끊을까요? 이미 올린 암호화 파일은 그대로 남아 있어요.')) return;
    clearTimeout(pushTimer);
    sync.token = '';
    sync.sha = '';
    sync.lastSyncAt = 0;
    sync.remoteUpdatedAt = '';
    sync.lastKey = '';
    sync.lastError = null;
    saveSync();
    setSync('local', null);
    toast('동기화를 끊었어요 · 이 기기에는 계속 저장돼요');
  }

  function pullThenPush() {
    if (!sync.token) { toast('먼저 GitHub 토큰을 연결해 주세요'); return Promise.resolve(); }
    setSync('busy');
    return pullAndMerge().then(function (r) {
      if (r && r.locked) { toast('PIN을 입력하면 원격 기록을 열 수 있어요'); showBootPin(); return; }
      return pushRemote(true).then(function (p) {
        toast(p.ok ? '모든 기기에 반영했어요' : '동기화에 실패했어요: ' + (p.error || ''));
      });
    });
  }

  function askDevicePin() {
    askPin({ title: 'PIN 입력', sub: '이 기기에서 자동으로 동기화하려면 PIN을 한 번 입력해 주세요.' }).then(function (code) {
      if (!code) return;
      pinMsg('확인 중…');
      var run = remoteCache ? Promise.resolve(remoteCache) : fetchRemote(5000);
      run.then(function (r) {
        if (r && r.file) {
          return deriveKey(code, b64d(r.file.salt), Number(r.file.iter) || KDF_ITER).then(function (k) {
            return decryptWithKey(r.file, k).then(function (d) {
              if (!d) { pinMsg('PIN이 맞지 않아요'); toast('PIN이 맞지 않아요'); return false; }
              aesKey = k; keySalt = r.file.salt; pinInUse = String(code);
              sync.salt = r.file.salt;
              if (r.sha) sync.sha = r.sha;
              saveSync();
              return rememberKey(k, sync.salt, code).then(function () {
                mergeRemote(d);
                sync.lastKey = snapKey(normalizeRemoteSnapshot(d));
                persistLocal(); refreshAll();
                return pushRemote(true).then(function () { return true; });
              });
            });
          });
        }
        if (!sync.salt) { sync.salt = b64e(rndBytes(16)); saveSync(); }
        return deriveKey(code, b64d(sync.salt), KDF_ITER).then(function (k) {
          aesKey = k; keySalt = sync.salt; pinInUse = String(code);
          return rememberKey(k, sync.salt, code).then(function () { return pushRemote(true).then(function () { return true; }); });
        });
      }).then(function (ok) {
        updateSyncUI();
        if (ok === false) return;
        toast('PIN을 기억했어요 · 이제 자동으로 동기화돼요');
      }).catch(function () { toast('PIN을 저장하지 못했어요'); });
    });
  }

  /* ---------- boot data (localStorage + IndexedDB) ---------- */
  function bootStore() {
    var ls = readLS();
    var fromLS = !!ls;
    if (ls) state = ls;
    return idb.get(KEY).then(function (rec) {
      if (!rec || typeof rec !== 'object') return;
      var s = normalizeState(rec);
      var lsAt = fromLS ? (state.savedAt || 0) : -1;
      var idbAt = s.savedAt || 0;
      if (!fromLS || idbAt > lsAt + 800 || (state.entries.length === 0 && s.entries.length > 0)) {
        state = s;
      }
      if (!fromLS && s.entries.length) toast('기기에 저장된 기록을 되살렸어요');
    });
  }

  function bootSync() {
    return pullAndMerge().then(function (r) {
      if (r && r.locked) {
        if (!aesKey) { showBootPin(); }
        setSync('locked');
        return;
      }
      setSync(sync.token ? (sync.lastError ? 'error' : 'ok') : 'local');
      if (sync.token && aesKey && r && r.changed) markDirty();
    }).catch(function () {
      setSync(sync.token ? 'error' : 'local');
    });
  }

  /* ---------- entry sheet wiring ---------- */
  var entryType = 'in';

  function setEntryType(t) {
    entryType = t;
    Array.prototype.forEach.call(document.querySelectorAll('#entrySeg .seg-btn'), function (b) {
      var on = b.dataset.type === t;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.getElementById('entrySeg').dataset.mode = t;
    $('entryTitle').textContent = t === 'in' ? '저금하기' : '출금하기';
    var submit = $('entrySubmit');
    submit.textContent = t === 'in' ? '저금하기' : '출금하기';
    submit.classList.toggle('out', t === 'out');
  }

  function openEntrySheet(type, preset) {
    setEntryType(type === 'out' ? 'out' : 'in');
    $('entryDate').value = todayISO();
    $('entryMemo').value = '';
    var inp = $('entryAmount');
    inp.value = preset ? fmt(preset) : '';
    $('clearAmount').hidden = !inp.value;
    updateSubmitState();
    openSheet('entrySheet');
  }

  function digitsOf(str) { return String(str || '').replace(/[^\d]/g, ''); }

  function bindAmount(input, onchange) {
    input.addEventListener('input', function () {
      var d = digitsOf(input.value).slice(0, 12);
      input.value = d ? fmt(Number(d)) : '';
      if (onchange) onchange();
    });
  }

  function updateSubmitState() {
    var amt = Number(digitsOf($('entryAmount').value));
    $('entrySubmit').disabled = !(amt > 0);
    $('clearAmount').hidden = !$('entryAmount').value;
  }

  bindAmount($('entryAmount'), updateSubmitState);

  $('clearAmount').addEventListener('click', function () {
    $('entryAmount').value = '';
    updateSubmitState();
    $('entryAmount').focus();
  });

  Array.prototype.forEach.call(document.querySelectorAll('#amountChips button'), function (b) {
    b.addEventListener('click', function () {
      var cur = Number(digitsOf($('entryAmount').value)) || 0;
      var add = Number(b.dataset.amt);
      $('entryAmount').value = fmt(cur + add);
      updateSubmitState();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('#entrySeg .seg-btn'), function (b) {
    b.addEventListener('click', function () { setEntryType(b.dataset.type); });
  });

  $('entrySubmit').addEventListener('click', function () {
    var amt = Number(digitsOf($('entryAmount').value));
    if (!(amt > 0)) return;
    var date = $('entryDate').value || todayISO();
    var memo = $('entryMemo').value.trim();
    closeSheet('entrySheet');
    addEntry(amt, date, memo, entryType);
  });

  /* ---------- quick actions ---------- */
  function setQuickMode(t) {
    mode = (t === 'out' || t === 'bal') ? t : 'in';
    Array.prototype.forEach.call(document.querySelectorAll('.actions .seg .seg-btn'), function (x) {
      var on = x.dataset.type === mode;
      x.classList.toggle('is-on', on);
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    el.seg.dataset.mode = mode;
    el.actionsCard.classList.toggle('bal', mode === 'bal');
    el.balPanel.hidden = mode !== 'bal';
    if (mode === 'bal') {
      if (!el.balDate.value) el.balDate.value = todayISO();
      updateBalancePreview();
      if (window.innerWidth >= 720) setTimeout(function () { el.balInput.focus(); }, 140);
    }
    render();
  }

  Array.prototype.forEach.call(document.querySelectorAll('.actions .seg .seg-btn'), function (b) {
    b.addEventListener('click', function () { setQuickMode(b.dataset.type); });
  });

  /* ---------- 잔액 입력 (차액 자동 기입) ---------- */
  function balanceTarget() {
    if (!el.balInput || !el.balInput.value) return null;
    return Number(digitsOf(el.balInput.value));
  }

  function updateBalancePreview() {
    if (!el.balInput) return;
    var now = total();
    var target = balanceTarget();
    el.balNow.textContent = won(now);
    el.balClear.hidden = !el.balInput.value;

    if (target === null) {
      el.balPreview.className = 'bal-preview';
      el.balPreview.textContent = '잔액을 입력하면 차액을 자동으로 계산해요';
      el.balSubmit.disabled = true;
      return;
    }

    var diff = target - now;
    if (!diff) {
      el.balPreview.className = 'bal-preview same';
      el.balPreview.textContent = '변동 없음 · 이미 같은 잔액이에요';
      el.balSubmit.disabled = true;
      return;
    }
    if (diff > 0) {
      el.balPreview.className = 'bal-preview up';
      el.balPreview.innerHTML = '<b>' + signed(diff) + '원</b> 증가 · 저금으로 자동 기입';
    } else {
      el.balPreview.className = 'bal-preview down';
      el.balPreview.innerHTML = '<b>' + signed(diff) + '원</b> 감소 · 출금으로 자동 기입';
    }
    el.balSubmit.disabled = bootPending;
  }

  function submitBalance() {
    var target = balanceTarget();
    if (target === null) return;
    var now = total();
    var diff = target - now;
    if (!diff) { toast('이미 같은 잔액이에요'); return; }
    var date = el.balDate.value || todayISO();
    var memo = el.balMemo.value.trim();
    if (!memo) memo = state.entries.length ? '잔액 반영' : '초기 잔액';
    var ok = addEntry(Math.abs(diff), date, memo, diff > 0 ? 'in' : 'out', { quiet: true });
    if (!ok) return;
    el.balInput.value = '';
    el.balMemo.value = '';
    el.balDate.value = todayISO();
    updateBalancePreview();
    toast('현재 잔액 ' + won(total()) + '으로 맞췄어요');
  }

  bindAmount(el.balInput, updateBalancePreview);
  el.balClear.addEventListener('click', function () {
    el.balInput.value = '';
    updateBalancePreview();
    el.balInput.focus();
  });
  el.balSubmit.addEventListener('click', submitBalance);
  el.balDate.value = todayISO();

  $('quickMain').addEventListener('click', function () {
    var today = todayISO();
    var firstToday = mode === 'in' && today === state.startDate && Number(state.firstDayGoal) > 0;
    var amt = firstToday ? Number(state.firstDayGoal) : Number(state.dailyGoal);
    addEntry(amt, today, firstToday ? '첫날 스타트' : '', mode);
  });

  Array.prototype.forEach.call(document.querySelectorAll('.quick-sub'), function (b) {
    b.addEventListener('click', function () {
      var amt = b.dataset.quick === 'half' ? Math.round(state.dailyGoal / 2) : Math.round(state.dailyGoal / 10);
      addEntry(amt, todayISO(), '', mode);
    });
  });

  /* 매달 N일 +보너스: 그 날이면 바로 한 번에, 아니면 그 날짜로 채워 둔 입력 시트를 연다 */
  if (el.bonusQuick) el.bonusQuick.addEventListener('click', function () {
    if (!bonusConfigured()) return;
    if (mode !== 'in') setQuickMode('in');
    var amt = Number(state.monthlyBonusAmount) || 0;
    var today = todayISO();
    var memo = state.monthlyBonusDay + '일 추가 저금';
    if (isBonusDay(today)) {
      addEntry(amt, today, memo, 'in');
      return;
    }
    var d = nearestBonusDate(today) || today;
    openEntrySheet('in', amt);
    $('entryDate').value = d;
    $('entryMemo').value = memo;
    updateSubmitState();
  });

  $('customBtn').addEventListener('click', function () { openEntrySheet(mode); });

  /* ---------- history delete ---------- */
  el.historyList.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-del]');
    if (!btn) return;
    deleteEntry(btn.dataset.del);
  });

  /* ---------- settings ---------- */
  function openSettings() {
    $('setGoal').value = fmt(state.goal);
    $('setFirstDay').value = state.firstDayGoal ? fmt(state.firstDayGoal) : '';
    $('setDaily').value = fmt(state.dailyGoal);
    $('setBonusDay').value = String(state.monthlyBonusDay || '');
    $('setBonusAmt').value = state.monthlyBonusAmount ? fmt(state.monthlyBonusAmount) : '';
    $('setStart').value = state.startDate;
    $('setTarget').value = state.targetDate;
    updatePaceHint();
    updateSyncUI();
    openSheet('settingsSheet');
  }

  function updatePaceHint() {
    var goal = Number(digitsOf($('setGoal').value)) || 0;
    var firstDay = Number(digitsOf($('setFirstDay').value)) || 0;
    var daily = Number(digitsOf($('setDaily').value)) || 0;
    var bDay = Number(digitsOf($('setBonusDay').value)) || 0;
    var bAmt = Number(digitsOf($('setBonusAmt').value)) || 0;
    var start = $('setStart').value;
    var target = $('setTarget').value;
    var bits = [];
    var sim = simulatePlan({ goal: goal, daily: daily, firstDayGoal: firstDay, bonusDay: bDay, bonusAmt: bAmt, bonusFrom: BONUS_FROM, startDate: start, targetDate: target });
    if (goal > 0 && (daily > 0 || bAmt > 0 || firstDay > 0) && sim.days > 0) {
      var planLine = (firstDay > 0 ? '첫날 ' + won(firstDay) + ' + ' : '') + '하루 ' + won(daily);
      if (bAmt > 0 && bDay >= 1) planLine += ' + 1월 ' + bDay + '일부터 매달 ' + won(bAmt);
      planLine += ' · ' + sim.days + '일';
      bits.push(planLine);
      if (sim.endDate) {
        bits.push(fmtDateLong(sim.endDate) + ' 목표 도달 (' + sim.hitDays + '일차) · 총 ' + won(sim.total));
      } else {
        bits.push('이 플랜으로는 ' + won(sim.short) + ' 부족해요');
      }
    }
    if (goal > 0 && parseISO(target)) {
      var left = diffDays(todayISO(), target);
      var leftBonus = Math.max(0, (sim.bonusLeft || 0) * bAmt);
      var need = Math.ceil(Math.max(0, goal - Math.max(0, total()) - leftBonus) / Math.max(1, left));
      if (left > 0) bits.push('목표일까지 ' + left + '일 · ' + (bAmt > 0 ? '남은 보너스 빼고 ' : '') + '하루 ' + won(need) + ' 필요');
      else if (left === 0) bits.push('오늘이 목표일');
      else bits.push('목표일이 ' + Math.abs(left) + '일 지났어요');
    }
    $('paceHint').innerHTML = bits.join('<br>') || '목표 금액과 하루 목표액을 입력해 주세요';
  }

  ['setGoal', 'setFirstDay', 'setDaily', 'setBonusAmt'].forEach(function (id) {
    var node = $(id);
    node.addEventListener('input', function () {
      var d = digitsOf(node.value).slice(0, 12);
      node.value = d ? fmt(Number(d)) : '';
      updatePaceHint();
    });
  });
  $('setBonusDay').addEventListener('input', function () {
    var d = digitsOf($('setBonusDay').value).slice(0, 2);
    $('setBonusDay').value = d;
    updatePaceHint();
  });
  ['setStart', 'setTarget'].forEach(function (id) {
    $(id).addEventListener('change', updatePaceHint);
  });

  $('settingsBtn').addEventListener('click', openSettings);

  $('saveSettings').addEventListener('click', function () {
    var goal = Number(digitsOf($('setGoal').value));
    var firstDay = Number(digitsOf($('setFirstDay').value)) || 0;
    var daily = Number(digitsOf($('setDaily').value));
    var bDay = Number(digitsOf($('setBonusDay').value)) || 0;
    var bAmt = Number(digitsOf($('setBonusAmt').value)) || 0;
    var start = $('setStart').value;
    var target = $('setTarget').value;
    if (!(goal > 0)) { toast('목표 금액을 확인해 주세요'); return; }
    if (!(daily > 0)) { toast('하루 목표액을 확인해 주세요'); return; }
    if (!parseISO(start)) { toast('시작일을 확인해 주세요'); return; }
    if (!parseISO(target)) { toast('목표일을 확인해 주세요'); return; }
    if (bAmt > 0 && !(bDay >= 1 && bDay <= 31)) { toast('매달 추가 저금일은 1~31일 사이로 넣어 주세요'); return; }
    state.goal = Math.round(goal);
    state.firstDayGoal = Math.round(firstDay);
    state.dailyGoal = Math.round(daily);
    state.monthlyBonusDay = bAmt > 0 ? bDay : (bDay >= 1 ? bDay : 10);
    state.monthlyBonusAmount = Math.round(bAmt);
    state.startDate = start;
    state.targetDate = target;
    save();
    updateCellTitles();
    lastFilled = -1;
    render();
    closeSheet('settingsSheet');
    toast('설정을 저장했어요');
  });

  $('exportBtn').addEventListener('click', function () {
    var payload = {
      app: 'enp-piggy',
      version: 2,
      planVersion: state.planVersion || PLAN_VERSION,
      exportedAt: new Date().toISOString(),
      goal: state.goal,
      firstDayGoal: state.firstDayGoal,
      dailyGoal: state.dailyGoal,
      monthlyBonusDay: state.monthlyBonusDay,
      monthlyBonusAmount: state.monthlyBonusAmount,
      startDate: state.startDate,
      targetDate: state.targetDate,
      entries: state.entries
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'enp-piggy-backup-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    toast('JSON 파일로 내보냈어요');
  });

  $('importBtn').addEventListener('click', function () { $('importFile').click(); });

  $('importFile').addEventListener('change', function (ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var p = JSON.parse(String(reader.result));
        if (!p || !Array.isArray(p.entries)) throw new Error('entries');
        var ok = window.confirm('현재 기록을 불러온 파일로 바꿀까요? (' + p.entries.length + '건)');
        if (!ok) return;
        var now = Date.now();
        var next = p.entries.map(function (e) { return normalizeEntry(e, todayISO()); })
          .filter(function (e) { return e && e.amount !== 0; });
        var keep = {};
        next.forEach(function (e) { keep[e.id] = 1; });
        var dels = state.del || {};
        state.entries.forEach(function (e) { if (!keep[e.id]) dels[e.id] = now; });
        state.del = pruneDels(dels);
        var impGoal = Number(p.goal) > 0 ? Math.round(p.goal) : state.goal;
        var impDaily = Number(p.dailyGoal) > 0 ? Math.round(p.dailyGoal) : state.dailyGoal;
        var impStart = parseISO(p.startDate) ? p.startDate : state.startDate;
        var impMig = migratePlanValue(p.planVersion, impGoal, impDaily, impStart);
        state.goal = impMig.goal;
        state.dailyGoal = impMig.daily;
        /* 첫날 스타트 금액 — v8부터 생긴 값이라 예전 백업 파일에는 없으니 새 기본값으로 */
        var impFirst = (p.firstDayGoal !== undefined && p.firstDayGoal !== null && isFinite(Number(p.firstDayGoal)) && Number(p.firstDayGoal) >= 0)
          ? Math.round(Number(p.firstDayGoal)) : PLAN_FIRST_DAY;
        if ((Number(p.planVersion) || 0) < PLAN_VERSION) impFirst = PLAN_FIRST_DAY;
        state.firstDayGoal = impFirst;
        if (p.monthlyBonusAmount !== undefined) {
          state.monthlyBonusAmount = migrateBonusValue(p.planVersion, p.monthlyBonusAmount);
          var bd = Math.round(Number(p.monthlyBonusDay) || 0);
          state.monthlyBonusDay = (bd >= 1 && bd <= 31) ? bd : state.monthlyBonusDay;
        }
        state.planVersion = PLAN_VERSION;
        state.startDate = impMig.startDate;
        state.targetDate = parseISO(p.targetDate) ? p.targetDate : state.targetDate;
        if (state.targetDate < state.startDate) state.targetDate = '2027-07-04';
        state.entries = next;
        save();
        updateCellTitles();
        lastFilled = -1;
        lastTotal = null;
        render();
        closeSheet('settingsSheet');
        toast('기록을 불러왔어요 · ' + state.entries.length + '건');
      } catch (err) {
        window.alert('이 파일은 저금통 백업 파일이 아니에요.');
      } finally {
        ev.target.value = '';
      }
    };
    reader.readAsText(file);
  });

  $('resetBtn').addEventListener('click', function () {
    if (!window.confirm('모든 기록과 설정을 지울까요? 되돌릴 수 없어요.')) return;
    var keepStart = state.startDate;
    var now = Date.now();
    var dels = state.del || {};
    state.entries.forEach(function (e) { dels[e.id] = now; });
    var del = pruneDels(dels);
    state = defaultState();
    state.del = del;
    state.startDate = parseISO(keepStart) ? keepStart : todayISO();
    save();
    updateCellTitles();
    lastFilled = -1;
    lastTotal = null;
    render();
    closeSheet('settingsSheet');
    toast('초기화했어요');
  });

  /* ---------- sync wiring ---------- */
  (function wireSync() {
    var btn = $('ghConnect');
    if (btn) btn.addEventListener('click', function () {
      var tok = ($('ghToken').value || '').trim();
      if (!PAT_RE.test(tok)) { toast('GitHub 토큰 형식이 아니에요 (github_pat_…)'); return; }
      connectSync(tok);
    });
    var now = $('ghNow');
    if (now) now.addEventListener('click', function () { pullThenPush(); });
    var off = $('ghOff');
    if (off) off.addEventListener('click', disconnectSync);
    var pinBtn = $('ghPin');
    if (pinBtn) pinBtn.addEventListener('click', askDevicePin);

    var pad = $('pinPad');
    if (pad) pad.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-pin]');
      if (!b) return;
      var v = b.dataset.pin;
      if (v === 'del') { pinBuf = pinBuf.slice(0, -1); paintPinDots(); pinMsg(''); return; }
      if (pinBuf.length >= 4) return;
      pinBuf += v;
      paintPinDots();
      pinMsg('');
      if (pinBuf.length === 4) {
        var code = pinBuf;
        pinBuf = '';
        setTimeout(function () { paintPinDots(); finishPin(code); }, 110);
      }
    });
  })();

  /* ---------- sheet close ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
    b.addEventListener('click', function () { closeSheet(b.dataset.close); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.sheet-backdrop'), function (bd) {
    bd.addEventListener('click', function (ev) {
      if (ev.target === bd) closeSheet(bd.id);
    });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && openSheetId) closeSheet(openSheetId);
  });

  /* ---------- storage sync (other tabs) ---------- */
  window.addEventListener('storage', function (ev) {
    if (ev.key === KEY) {
      var s = readLS();
      if (!s) return;
      state = s;
      refreshAll();
    } else if (ev.key === SKEY) {
      sync = loadSync();
      updateSyncUI();
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !sync.token || !aesKey) return;
    if (Date.now() - (sync.lastSyncAt || 0) < 60000) return;
    pullAndMerge();
  });

  /* ---------- boot ---------- */
  buildBoard();
  buildCoins();
  buildPad();
  paintPinDots();
  updateCellTitles();
  render();

  var bootReady = bootStore().then(function () {
    bootPending = false;
    refreshAll();
    return bootSync();
  }).then(function (r) {
    /* 이 기기에 예전 기본값(72,500원·65,000원·44,000원·32,000원·40,000원·35,000원)이 저장돼 있었다면 새 플랜으로 옮기고 알려 준다. */
    if (planMigrated) {
      save({ silent: true });
      updateCellTitles();
      refreshAll();
      toast('새 플랜 반영 · ' + (Number(state.firstDayGoal) > 0 ? '첫날 ' + won(state.firstDayGoal) + ' · ' : '') + '하루 ' + won(state.dailyGoal) + (bonusConfigured() ? ' + 매달 ' + state.monthlyBonusDay + '일 ' + won(state.monthlyBonusAmount) : ' · ' + planDayCount() + '일'));
    }
    return r;
  }).catch(function () {
    bootPending = false;
    setSync('local');
  });

  // expose a tiny debug hook for automated verification (no UI surface)
  window.__piggy = {
    ready: function () { return bootReady; },
    state: function () { return JSON.parse(JSON.stringify(state)); },
    metrics: metrics,
    add: addEntry,
    save: function () { save(); },
    refresh: refreshAll,
    plan: {
      simulate: simulatePlan,
      projection: planProjection,
      pace: paceProjection,
      finish: finishProjection,
      days: planDayCount,
      cellDate: cellDate,
      isBonusDay: isBonusDay,
      bonusFrom: function () { return BONUS_FROM; },
      dayAmount: dayPlanAmount,
      nearestBonus: nearestBonusDate,
      migrated: function () { return planMigrated; },
      version: function () { return state.planVersion; }
    },
    openSettings: openSettings,
    openEntry: openEntrySheet,
    setQuickMode: setQuickMode,
    sync: {
      connect: connectSync,
      pull: pullAndMerge,
      push: function () { return pushRemote(true); },
      status: function () {
        return { token: !!sync.token, state: syncState, lastSyncAt: sync.lastSyncAt, lastError: sync.lastError, sha: sync.sha, salt: sync.salt, hasKey: !!aesKey };
      },
      pin: function (v) { return tryPinUnlock(v); }
    },
    crypto: { derive: deriveKey, encrypt: encryptWithKey, decrypt: decryptWithKey, b64e: b64e, b64d: b64d },
    store: {
      idb: function (k) { return idb.get(k); },
      ls: function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
      lsSync: function () { try { return localStorage.getItem(SKEY); } catch (e) { return null; } }
    }
  };
})();
