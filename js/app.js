/* ===== enp piggy — 2000만원 저금통 ===== */
(function () {
  'use strict';

  var KEY = 'enp-piggy.v1';
  var CELLS = 200;
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var nf = new Intl.NumberFormat('ko-KR');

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
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* ---------- state ---------- */
  function defaultState() {
    return {
      goal: 20000000,
      dailyGoal: 100000,
      startDate: todayISO(),
      targetDate: '2027-07-05',
      entries: []
    };
  }

  var state = load();

  function load() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return base;
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return base;
      var s = {
        goal: Number(p.goal) > 0 ? Math.round(Number(p.goal)) : base.goal,
        dailyGoal: Number(p.dailyGoal) > 0 ? Math.round(Number(p.dailyGoal)) : base.dailyGoal,
        startDate: parseISO(p.startDate) ? p.startDate : base.startDate,
        targetDate: parseISO(p.targetDate) ? p.targetDate : base.targetDate,
        entries: []
      };
      if (Array.isArray(p.entries)) {
        s.entries = p.entries.map(function (e) {
          return {
            id: String(e.id || uid()),
            date: parseISO(e.date) ? e.date : base.startDate,
            amount: Math.round(Number(e.amount) || 0),
            memo: String(e.memo || '').slice(0, 60),
            ts: Number(e.ts) || Date.now()
          };
        }).filter(function (e) { return e.amount !== 0; });
      }
      return s;
    } catch (err) {
      return base;
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* storage full / private mode */ }
  }

  function uid() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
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
    return Object.keys(map).filter(function (k) { return map[k] >= state.dailyGoal; }).length;
  }
  function metrics() {
    var goal = state.goal;
    var t = total();
    var saved = Math.max(0, t);
    var pct = goal > 0 ? clamp((saved / goal) * 100, 0, 100) : 0;
    var remaining = Math.max(0, goal - t);
    var cellValue = goal / CELLS;
    var today = todayISO();
    var todayNet = dayNet()[today] || 0;

    var elapsed = diffDays(state.startDate, today) + 1;
    if (elapsed < 1) elapsed = 1;
    var pace = t / elapsed;

    var daysToTarget = diffDays(today, state.targetDate);

    // 계획 페이스: 하루 목표액으로 채우면 며칠
    var planDays = Math.max(1, Math.ceil(goal / state.dailyGoal));
    var planEnd = addDays(parseISO(state.startDate) || new Date(), planDays - 1);

    // 실제 페이스 예상
    var realEnd = null, realNeeded = null;
    if (remaining <= 0) {
      realEnd = today;
    } else if (pace > 0) {
      var needDays = Math.ceil(remaining / pace);
      realEnd = iso(addDays(new Date(), needDays));
      realNeeded = needDays;
    }

    var needPerDayForTarget = daysToTarget > 0 ? Math.ceil(remaining / daysToTarget) : null;

    return {
      goal: goal, total: t, saved: saved, pct: pct, remaining: remaining,
      cellValue: cellValue, filled: saved / cellValue,
      todayNet: todayNet, elapsed: elapsed, pace: pace,
      planDays: planDays, planEnd: iso(planEnd),
      realEnd: realEnd, realNeeded: realNeeded,
      daysToTarget: daysToTarget, needPerDayForTarget: needPerDayForTarget,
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
    etaTarget: $('etaTarget'),
    seg: document.querySelector('.actions .seg'),
    quickMain: $('quickMain'),
    qmLabel: $('qmLabel'),
    qmAmount: $('qmAmount'),
    halfLabel: $('halfLabel'),
    tenthLabel: $('tenthLabel'),
    board: $('board'),
    boardCount: $('boardCount'),
    milestones: $('milestones'),
    cellLabel: $('cellLabel'),
    monthlyList: $('monthlyList'),
    monthCount: $('monthCount'),
    historyList: $('historyList'),
    historyCount: $('historyCount'),
    historyEmpty: $('historyEmpty'),
    toast: $('toast'),
    fx: $('fx')
  };

  var mode = 'in';              // quick action mode
  var lastFilled = -1;          // for pop animation
  var lastTotal = null;         // for count-up

  /* ---------- render ---------- */
  function render(opts) {
    opts = opts || {};
    var m = metrics();

    // numbers
    animateNumber(el.totalMain, lastTotal === null ? 0 : lastTotal, m.total);
    lastTotal = m.total;
    el.goalSmall.textContent = won(state.goal);
    el.pctLine.textContent = (m.pct >= 100 ? 100 : m.pct.toFixed(m.pct < 10 ? 1 : 0)) + '%';
    el.jarBadge.textContent = Math.round(m.pct) + '%';
    el.jarCaption.innerHTML = '하루 <b>' + compact(state.dailyGoal) + '원</b>씩 ' + Math.ceil(state.goal / state.dailyGoal) + '일';

    // today line
    var doneToday = m.todayNet >= state.dailyGoal;
    el.todayLine.classList.toggle('done', doneToday && m.todayNet !== 0);
    el.todayLine.textContent = m.todayNet === 0
      ? '오늘 0원 · 목표 ' + won(state.dailyGoal)
      : (doneToday ? '오늘 완료 ✓ ' + signed(m.todayNet) + '원' : '오늘 ' + signed(m.todayNet) + '원 · 목표 ' + won(state.dailyGoal));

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
    el.etaPlan.innerHTML = fmtDateFull(m.planEnd) + ' <small>' + m.planDays + '일</small>';
    if (m.remaining <= 0) {
      el.etaReal.innerHTML = '목표 달성 <span class="dday">🎉</span>';
    } else if (m.realEnd) {
      el.etaReal.innerHTML = fmtDateFull(m.realEnd) + ' <small>' + (m.realNeeded || 0) + '일 뒤</small>';
    } else {
      el.etaReal.innerHTML = '첫 저금을 기다리는 중';
    }
    if (m.daysToTarget > 0) {
      var need = m.needPerDayForTarget;
      el.etaTarget.innerHTML = '<span class="dday">D-' + m.daysToTarget + '</span> <small>' + fmtDateFull(state.targetDate) + '</small>';
      if (need && need > state.dailyGoal) {
        el.etaTarget.innerHTML = '<span class="dday">D-' + m.daysToTarget + '</span> <small>하루 ' + won(need) + ' 필요</small>';
      }
    } else if (m.daysToTarget === 0) {
      el.etaTarget.innerHTML = '<span class="dday">D-DAY</span> <small>' + fmtDateFull(state.targetDate) + '</small>';
    } else {
      el.etaTarget.innerHTML = fmtDateFull(state.targetDate) + ' <small>' + Math.abs(m.daysToTarget) + '일 지남</small>';
    }

    // quick buttons
    var half = Math.round(state.dailyGoal / 2);
    var tenth = Math.round(state.dailyGoal / 10);
    el.qmLabel.textContent = mode === 'in' ? '오늘 저금' : '오늘 출금';
    el.qmAmount.textContent = (mode === 'in' ? '+' : '−') + won(state.dailyGoal);
    el.halfLabel.textContent = (mode === 'in' ? '+' : '−') + compact(half);
    el.tenthLabel.textContent = (mode === 'in' ? '+' : '−') + compact(tenth);
    el.quickMain.classList.toggle('out', mode === 'out');

    renderBoard(m);
    renderMilestones(m);
    renderHistory();
    renderMonthly();

    if (opts.pop) {
      var amt = document.querySelector('.amount');
      amt.classList.remove('bump');
      void amt.offsetWidth;
      amt.classList.add('bump');
    }
  }

  function animateNumber(node, from, to) {
    if (from === to) { node.textContent = fmt(to); return; }
    var start = performance.now();
    var dur = 620;
    if (node._raf) cancelAnimationFrame(node._raf);
    function step(t) {
      var p = clamp((t - start) / dur, 0, 1);
      var e = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (to - from) * e);
      if (p < 1) node._raf = requestAnimationFrame(step);
      else node.textContent = fmt(to);
    }
    node._raf = requestAnimationFrame(step);
  }

  /* ---------- board ---------- */
  var cellNodes = [];

  function buildBoard() {
    el.board.innerHTML = '';
    cellNodes = [];
    var frag = document.createDocumentFragment();
    for (var i = 0; i < CELLS; i++) {
      var c = document.createElement('div');
      c.className = 'cell';
      c.dataset.i = String(i);
      var fill = document.createElement('i');
      fill.style.height = '0%';
      c.appendChild(fill);
      frag.appendChild(c);
      cellNodes.push(c);
    }
    el.board.appendChild(frag);
    updateCellTitles();
  }

  function updateCellTitles() {
    var cv = state.goal / CELLS;
    cellNodes.forEach(function (c, i) {
      var amt = Math.round(cv * (i + 1));
      c.title = (i + 1) + '칸 · ' + won(amt);
      c.setAttribute('aria-label', (i + 1) + '칸, 누적 ' + won(amt));
    });
    el.cellLabel.textContent = won(Math.round(cv));
  }

  function renderBoard(m) {
    var full = Math.floor(m.filled);
    var frac = m.filled - full;
    for (var i = 0; i < CELLS; i++) {
      var c = cellNodes[i];
      var on = i < full;
      var isTop = on && (i + 1) % CELLS === 0;
      c.classList.toggle('on', on && !isTop);
      c.classList.toggle('top', isTop);
      c.classList.toggle('mark', (i + 1) % 50 === 0);
      var partial = i === full && frac > 0.02;
      c.classList.toggle('part', partial);
      c.firstChild.style.height = partial ? (frac * 100).toFixed(1) + '%' : '0%';
      if (on && lastFilled >= 0 && i >= lastFilled && i < full) {
        c.classList.add('new');
        (function (node) { setTimeout(function () { node.classList.remove('new'); }, 700); })(c);
      }
    }
    lastFilled = full;
    el.boardCount.textContent = Math.min(full, CELLS) + ' / ' + CELLS + '칸';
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
  function addEntry(rawAmount, dateISO, memo, type) {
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
          toast('🎉 ' + Math.round(marks[i] * 100) + '% 달성 · ' + won(state.goal * marks[i]) + ' 돌파!');
          return true;
        }
      }
      var goalDone = before < state.goal && after >= state.goal;
      if (goalDone) return true;
      toast(won(amount) + ' 저금했어요 · ' + won(Math.max(0, state.goal - after)) + ' 남았어요');
    } else {
      toast(won(amount) + ' 출금했어요');
    }
    return true;
  }

  function deleteEntry(id) {
    var idx = state.entries.findIndex(function (e) { return e.id === id; });
    if (idx < 0) return;
    var removed = state.entries[idx];
    state.entries.splice(idx, 1);
    save();
    render();
    toast('기록을 삭제했어요', { label: '되돌리기', fn: function () {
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
    setEntryType(type);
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
  Array.prototype.forEach.call(document.querySelectorAll('.actions .seg .seg-btn'), function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.type;
      Array.prototype.forEach.call(document.querySelectorAll('.actions .seg .seg-btn'), function (x) {
        var on = x.dataset.type === mode;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      el.seg.dataset.mode = mode;
      render();
    });
  });

  $('quickMain').addEventListener('click', function () {
    addEntry(state.dailyGoal, todayISO(), '', mode);
  });

  Array.prototype.forEach.call(document.querySelectorAll('.quick-sub'), function (b) {
    b.addEventListener('click', function () {
      var amt = b.dataset.quick === 'half' ? Math.round(state.dailyGoal / 2) : Math.round(state.dailyGoal / 10);
      addEntry(amt, todayISO(), '', mode);
    });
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
    $('setDaily').value = fmt(state.dailyGoal);
    $('setStart').value = state.startDate;
    $('setTarget').value = state.targetDate;
    updatePaceHint();
    openSheet('settingsSheet');
  }

  function updatePaceHint() {
    var goal = Number(digitsOf($('setGoal').value)) || 0;
    var daily = Number(digitsOf($('setDaily').value)) || 0;
    var start = $('setStart').value;
    var target = $('setTarget').value;
    var bits = [];
    if (goal > 0 && daily > 0) {
      var days = Math.ceil(goal / daily);
      var end = addDays(parseISO(start) || new Date(), days - 1);
      bits.push('하루 ' + won(daily) + '씩 ' + days + '일 · ' + fmtDateLong(iso(end)) + ' 완주');
    }
    if (goal > 0 && parseISO(target)) {
      var left = diffDays(todayISO(), target);
      if (left > 0) bits.push('목표일까지 ' + left + '일 · 하루 ' + won(Math.ceil(Math.max(0, goal - Math.max(0, total())) / left)) + ' 필요');
      else if (left === 0) bits.push('오늘이 목표일');
      else bits.push('목표일이 ' + Math.abs(left) + '일 지났어요');
    }
    $('paceHint').innerHTML = bits.join('<br>') || '목표 금액과 하루 목표액을 입력해 주세요';
  }

  ['setGoal', 'setDaily'].forEach(function (id) {
    var node = $(id);
    node.addEventListener('input', function () {
      var d = digitsOf(node.value).slice(0, 12);
      node.value = d ? fmt(Number(d)) : '';
      updatePaceHint();
    });
  });
  ['setStart', 'setTarget'].forEach(function (id) {
    $(id).addEventListener('change', updatePaceHint);
  });

  $('settingsBtn').addEventListener('click', openSettings);

  $('saveSettings').addEventListener('click', function () {
    var goal = Number(digitsOf($('setGoal').value));
    var daily = Number(digitsOf($('setDaily').value));
    var start = $('setStart').value;
    var target = $('setTarget').value;
    if (!(goal > 0)) { toast('목표 금액을 확인해 주세요'); return; }
    if (!(daily > 0)) { toast('하루 목표액을 확인해 주세요'); return; }
    if (!parseISO(start)) { toast('시작일을 확인해 주세요'); return; }
    if (!parseISO(target)) { toast('목표일을 확인해 주세요'); return; }
    state.goal = Math.round(goal);
    state.dailyGoal = Math.round(daily);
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
      version: 1,
      exportedAt: new Date().toISOString(),
      goal: state.goal,
      dailyGoal: state.dailyGoal,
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
        state = load();
        state.goal = Number(p.goal) > 0 ? Math.round(p.goal) : state.goal;
        state.dailyGoal = Number(p.dailyGoal) > 0 ? Math.round(p.dailyGoal) : state.dailyGoal;
        state.startDate = parseISO(p.startDate) ? p.startDate : state.startDate;
        state.targetDate = parseISO(p.targetDate) ? p.targetDate : state.targetDate;
        state.entries = p.entries.map(function (e) {
          return {
            id: String(e.id || uid()),
            date: parseISO(e.date) ? e.date : todayISO(),
            amount: Math.round(Number(e.amount) || 0),
            memo: String(e.memo || '').slice(0, 60),
            ts: Number(e.ts) || Date.now()
          };
        }).filter(function (e) { return e.amount !== 0; });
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
    state = defaultState();
    state.startDate = parseISO(keepStart) ? keepStart : todayISO();
    save();
    updateCellTitles();
    lastFilled = -1;
    lastTotal = null;
    render();
    closeSheet('settingsSheet');
    toast('초기화했어요');
  });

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

  /* ---------- storage sync ---------- */
  window.addEventListener('storage', function (ev) {
    if (ev.key !== KEY) return;
    state = load();
    updateCellTitles();
    lastFilled = -1;
    lastTotal = null;
    render();
  });

  /* ---------- boot ---------- */
  buildBoard();
  buildCoins();
  updateCellTitles();
  render();

  // expose a tiny debug hook for automated verification (no UI surface)
  window.__piggy = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    metrics: metrics,
    add: addEntry
  };
})();
