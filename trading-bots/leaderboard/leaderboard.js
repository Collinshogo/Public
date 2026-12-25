/* AFT Trading Bots: the Strategy Leaderboard. No tracking of its own and no network call beyond this site's own data files.
   - What it ranks: the strategies the Strategy Library lists (data/catalog.js: a released strategy with its TradingView
     page, and a coming-soon one that has figures), by one calendar month's return on drawdown (RoDD), for the current
     month in the records and the eleven before it: a year of months at most, the current one first. When a new month
     opens it takes the first place and, once there are twelve, the oldest drops off.
   - A month's RoDD (rank by risk, not by dollars): the month's profit over the strategy's
     max drawdown in its whole record (data/catalog.js figures, max_drawdown_usd, the drawdown its card states), as a
     whole percent like the site's other RoDD figures. The month's profit in dollars still stands on every line. A
     strategy with no stated drawdown has no RoDD and is placed after those that have one.
   - Where each figure comes from: one small file, data/months.js (window.AFT_BOTS_MONTHS, its header explains the keys),
     written from the strategies' records together with them. A month's entry there is the one its card prints in the
     Monthly P&L table: the trades closed in that month and no others. Nothing is worked out here but the RoDD, the order,
     the bar lengths, the moves, the count in profit and the line of the worst day. A record import changes this page with
     no edit to it. A strategy with no entry in that file is not on the boards.
   - The worst day (lowLine): under each month's count in profit, the lowest day any strategy on that board had in the
     month, with its name (the link opens that record) and its date, then how many strategy days closed at a loss. A
     strategy day is one strategy on one day it closed a trade. Two equal worst days: the first by name is the one named.
   - The current month is the newest month that more than half the records have reached, so one early export does not
     open a board of its own and one late record does not hold the page back. A month is a part month when at least
     half of its records stop before the month's last weekday (or start after its first): the board says so and
     states the days the records were tested to. With fewer than half it is a full month, and the board names the
     records that are not ("1 record ends Nov 26"). A line prints its record's own last day only where that differs
     from the board's latest one; the podium keeps the day on every part-month line.
   - A board's bars are drawn against that month's largest RoDD, so they compare the strategies within the month.
     A loss is red and carries its minus sign.
   - Names are lettered by the site's rule (as bots.js and calc.js have it): the level from the strategy's plan, the
     colours from its market, the sheen where the level is lit and the lightning on the top plan's names, on the
     podium as on the lines. A coming-soon strategy carries the tag "Coming soon" right after its name.
   - Under 1100 px one board shows at a time, picked with the month buttons; from 1100 px the boards stand in one row,
     the current month at the far left, and the row slides sideways to the older months (leaderboard.css): a month
     button slides its board to the left edge, the two arrows after the buttons slide the row one board, and the
     buttons of the months in view are the pressed ones. A link to #m-2026-11 opens that month.
   - Until the data files are in, the page shows the outline of the boards that index.html carries (.lb-skel), in the
     boards' own place and with the month buttons' row above it, so nothing on screen moves when the boards arrive.
   - Every board has its head from the start; its podium and lines are drawn when it is first shown (fill): the month
     picked under 1100 px, and from 1100 px the boards in the row's window and the one on each side of it. A board
     outside the row's window is inert until it is shown: out of the tab order and not read out, like the boards that
     are not picked under 1100 px. */
(function () {
  'use strict';

  var CAT = window.AFT_BOTS_CATALOG || {};
  var FIGS = CAT.figures || {};
  var RECS = (window.AFT_BOTS_MONTHS || {}).std || {};        // the standard records' months, by strategy
  var LIB = '../strategies/';
  var SHOWN = 12;         // boards on the page: a year of months, the current one first
  var MINUS = '−';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var boardsEl = $('#lb-boards'), pickEl = $('#lb-pick'), statusEl = $('#lb-status');
  if (!boardsEl || !pickEl || !statusEl) return;

  /* ---------- formatting ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cents(n) { return Math.round(n * 100); }
  function usd(n) {
    var abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (cents(n) < 0 ? MINUS : (cents(n) > 0 ? '+' : '')) + '$' + abs;
  }
  function tone(n) { return cents(n) < 0 ? 'bx-neg' : (cents(n) > 0 ? 'bx-pos' : ''); }
  // A month's RoDD: its profit over the record's max drawdown, unrounded (for the order and the bars), or null.
  function roddOf(v, dd) { return typeof dd === 'number' && isFinite(dd) && dd > 0 ? v / dd * 100 : null; }
  // Printed as a whole percent, rounded half away from zero, with a thousands separator: "312%", "−8%".
  function pct(p) {
    if (p === null) return '<span aria-hidden="true">—</span><span class="bx-vh">no drawdown stated</span>';
    var r = Math.round(Math.abs(p));
    return (p < 0 && r > 0 ? MINUS : '') + r.toLocaleString('en-US') + '%';
  }
  function roddHtml(p, cls) {
    return '<b class="' + cls + (p === null ? '' : ' ' + tone(p)) + '"><span class="bx-vh">Return on drawdown </span>' + pct(p) +
      '<small class="lb-u" aria-hidden="true">RoDD</small></b>';
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function isYm(v) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v)); }
  function isDay(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v)); }
  function monthName(ym) { return MONTH[Number(ym.slice(5)) - 1]; }
  function monthLong(ym) { return monthName(ym) + ' ' + ym.slice(0, 4); }
  function dayShort(iso) { var p = iso.split('-'); return MON[Number(p[1]) - 1] + ' ' + Number(p[2]); }
  function dayFull(iso) { return dayShort(iso) + ', ' + iso.slice(0, 4); }
  function ymPrev(ym) {
    var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5)) - 1;
    if (m < 1) { m = 12; y -= 1; }
    return y + '-' + (m < 10 ? '0' : '') + m;
  }
  function iso(dt) { return dt.toISOString().slice(0, 10); }
  // The first and the last Monday-to-Friday date of a month. Holidays are not removed, as on the rest of the site.
  function edgeWeekday(ym, last) {
    var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5));
    var dt = new Date(Date.UTC(y, last ? m : m - 1, last ? 0 : 1));
    while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) dt.setUTCDate(dt.getUTCDate() + (last ? -1 : 1));
    return iso(dt);
  }
  function plural(n, one, many) { return n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many); }
  // One day, or a range of days: "Nov 20", "Nov 18–20", "Oct 30 – Nov 3"; the year is added by the caller.
  function daySpan(a, b) {
    if (a === b) return dayShort(a);
    if (a.slice(0, 7) === b.slice(0, 7)) return dayShort(a) + '–' + Number(b.slice(8));
    return dayShort(a) + ' – ' + dayShort(b);
  }

  /* ---------- the strategies, their plans and their lettering (the site's rule, as in bots.js and calc.js) ---------- */
  var TV = /^https:\/\/www\.tradingview\.com\/script\//;
  function isSoon(s) { return !!s && s.coming_soon === true; }
  var list = (CAT.strategies || []).filter(function (s) {
    if (!s || !s.name || !/^[a-z0-9-]+$/.test(String(s.slug))) return false;
    return isSoon(s) ? Object.prototype.hasOwnProperty.call(FIGS, s.slug) : (s.named === true && TV.test(String(s.tv_url)));
  });
  var LAD = (CAT.tiers || []).slice().sort(function (a, b) { return a.rank - b.rank; });
  function tierOf(s) { return ([1, 2, 3, 4].indexOf(s.grade) >= 0 && LAD[LAD.length - s.grade]) ? LAD[LAD.length - s.grade].id : s.tier; }
  function rungOf(s) { var t = tierOf(s), i = -1; LAD.forEach(function (x, k) { if (x.id === t) i = k; }); return i; }
  // A name: the lowest plan plain, the top plan and the one under it the sheen, every plan between solid colour.
  function nameFinish(s) {
    var i = rungOf(s), n = LAD.length;
    return i <= 0 ? 'plain' : (i === n - 1 || (n >= 3 && i === n - 2) ? 'sheen' : 'solid');
  }
  // The top plan's names carry the lightning as well (bots.js BOLT).
  function nameBolt(s) { var i = rungOf(s); return i >= 0 && i === LAD.length - 1; }
  // A plan's badge: the lowest plain, the top the sheen, with four or more the one under it polished, the rest the gradient.
  function badgeFinish(i) {
    var n = LAD.length;
    return i === 0 ? 'plain' : (i === n - 1 ? 'sheen' : (n >= 4 && i === n - 2 ? 'polished' : 'gradient'));
  }
  function planBadge(s) {
    var i = rungOf(s);
    return i < 0 ? '' : '<span class="bx-tier" data-lvl="' + badgeFinish(i) + '">' + esc(LAD[i].name) + '</span>';
  }
  function colour(c) { return /^#[0-9a-f]{3,8}$/i.test(String(c)); }
  var MKT = { MNQ: 'mnq', MGC: 'mgc', MES: 'mes', MYM: 'mym', M2K: 'm2k', MCL: 'mcl', MBT: 'mbt' };
  function marketCode(s) { return s.chip || String(s.market_line || '').split(' · ')[0]; }
  function palette(s) {
    var g = s.lettering, out = ['--n:' + String(s.name).length], m = MKT[String(marketCode(s)).toUpperCase()];
    if (m) out.push('--c0:var(--' + m + '-0)', '--c1:var(--' + m + ')', '--c2:var(--' + m + '-2)');
    else if (g && g.length === 3 && g.every(colour)) out.push('--c0:' + g[0], '--c1:' + g[1], '--c2:' + g[2]);
    return out;
  }
  function soonTag(s) { return isSoon(s) ? '<span class="bx-cs"><span class="bx-vh">, </span>Coming soon</span>' : ''; }
  // bots.js's boltSpan() as it is (this page does not load bots.js), so a name gets the same bolt here.
  // The lightning (bots.css): one bolt that strikes down through the name, seeded by the name.
  function boltSpan(text) {
    var t = String(text), h = 2166136261, k, W = 120, H = 96;
    for (k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619) >>> 0;
    function rnd() { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return (h >>> 8) / 16777216; }
    function jit() { return rnd() + rnd() + rnd() - 1.5; }               // -1.5 to 1.5, most often near 0
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function walk(x, y, a0, steps, l0, l1, turn, aim) {   // a channel of segments from (x, y), heading a0 (radians, down = pi/2)
      var p = [[x, y]];
      for (var i = 0; i < steps && y < H; i++) {
        var a = clamp((aim ? Math.atan2(H - y, aim - x) : a0) + jit() * turn, 0.42, Math.PI - 0.42), l = l0 + rnd() * (l1 - l0);
        x = clamp(x + Math.cos(a) * l, 3, W - 3); y = Math.min(H, y + Math.sin(a) * l); p.push([x, y]);
      }
      return p;
    }
    function fine(p, amp) {                               // a smaller kink in each longer step, off to one side of it
      var o = [p[0]];
      for (var i = 1; i < p.length; i++) {
        var a = p[i - 1], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
        if (l > 8) { var f = 0.3 + rnd() * 0.4, s = jit() * amp / 1.5; o.push([clamp(a[0] + dx * f - dy / l * s, 3, W - 3), a[1] + dy * f + dx / l * s]); }
        o.push(b);
      }
      return o;
    }
    function d(p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(''); }
    var side = rnd() < 0.5 ? -1 : 1, x0 = W / 2 - side * (26 + rnd() * 10);
    var main = fine(walk(x0, 0, 0, 40, 7, 16, 0.7, W / 2 + side * (24 + rnd() * 14)), 4), forks = [];
    var nf = rnd() < 0.55 ? 2 : 1, used = {};
    for (k = 0; k < nf; k++) {
      var cand = [];
      main.forEach(function (q, i) { if (q[1] > 26 && q[1] < 60 && !used[i] && !used[i - 1] && !used[i + 1]) cand.push(i); });
      if (!cand.length) break;
      var at = cand[Math.floor(rnd() * cand.length)], q = main[at], nx = main[Math.min(at + 1, main.length - 1)];
      var dir = Math.atan2(nx[1] - q[1], nx[0] - q[0]) + (k ? -1 : 1) * side * (0.5 + rnd() * 0.35);
      used[at] = 1;
      forks.push(fine(walk(q[0], q[1], dir, k ? 2 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 2), 6, 12, 0.45), 2));
    }
    var fd = forks.map(d).join(''), md = d(main);
    return '<span class="bx-bolt" aria-hidden="true" data-t="' + esc(t) + '" style="--bd:-' + (rnd() * 7.8).toFixed(2) + 's"><svg viewBox="0 0 ' + W + ' ' + H + '" focusable="false" style="left:' + (30 + rnd() * 40).toFixed(1) + '%">'
      + (fd ? '<path class="g fg" d="' + fd + '"/><path class="c fc" d="' + fd + '"/>' : '') + '<path class="g" d="' + md + '"/><path class="c" d="' + md + '"/></svg></span>';
  }
  // What lies over a name: the sheen where its level is lit, and the lightning on the top plan's names.
  function lights(s) {
    var fin = nameFinish(s);
    return (fin === 'sheen' || fin === 'polished' ? '<span class="bx-sh" aria-hidden="true" data-t="' + esc(s.name) + '"></span>' : '') +
      (nameBolt(s) ? boltSpan(s.name) : '');
  }
  function level(s) { return ' data-lvl="' + nameFinish(s) + '"' + (nameBolt(s) ? ' data-bolt=""' : ''); }
  // A line's name: one row of letters.
  function nameSpan(s) {
    var n = '<span class="bx-sname bx-wm"' + level(s) + ' style="' + palette(s).join(';') + '">' + esc(s.name) + lights(s) + '</span>';
    return isSoon(s) ? '<span class="bx-nt">' + n + soonTag(s) + '</span>' : n;
  }
  // A podium name: the same level, colours, sheen and lightning as on a line. It may break between its words; what
  // lies over it repeats the name in the name's own box, so it breaks at the same place (leaderboard.css). --w is its
  // longest word, which sets its size in a narrow place.
  function podName(s) {
    var w = String(s.name).split(/\s+/).reduce(function (a, b) { return Math.max(a, b.length); }, 1);
    return '<span class="lb-pname bx-wm"' + level(s) + ' style="' + palette(s).concat('--w:' + w).join(';') + '">' + esc(s.name) + lights(s) + '</span>';
  }
  // As on the bots page (bots.js): a name's lightning runs only while the name is on screen, and
  // each lit name that comes on screen takes the least-used of thirteen moments 0.6 s apart in the 7.8 s strike loop
  // (bots.css), so no two names on screen strike together. A board that is not shown never strikes.
  if ('IntersectionObserver' in window && 'MutationObserver' in window) {
    var BOLT_AT = [0, 5, 10, 2, 7, 12, 4, 9, 1, 6, 11, 3, 8], boltUse = {};
    var boltIO = new IntersectionObserver(function (es) { es.forEach(function (e) {
      var b = e.target, s = b.getAttribute('data-s');
      if (e.isIntersecting && s === null) {
        s = BOLT_AT[0]; BOLT_AT.forEach(function (m) { if ((boltUse[m] || 0) < (boltUse[s] || 0)) s = m; });
        boltUse[s] = (boltUse[s] || 0) + 1; b.setAttribute('data-s', s);
        b.style.setProperty('--bd', (((s * 0.6 - performance.now() / 1000) % 7.8 + 7.8) % 7.8 - 7.8).toFixed(3) + 's');
      } else if (!e.isIntersecting && s !== null) { boltUse[s]--; b.removeAttribute('data-s'); }
      b.classList.toggle('is-off', !e.isIntersecting);
      if (!b.isConnected) boltIO.unobserve(b);
    }); });
    // The sheen over a lit name (bots.css) also runs only while the name is on screen: a name starts still (is-still
    // pauses the sheen's two animations) and runs while it intersects. Names drawn later are taken up by watchBolts too.
    var sheenIO = new IntersectionObserver(function (es) { es.forEach(function (e) {
      var n = e.target;
      n.classList.toggle('is-still', !e.isIntersecting);
      if (!n.isConnected) sheenIO.unobserve(n);
    }); });
    var watchBolts = function () {
      Array.prototype.forEach.call(document.querySelectorAll('.bx-bolt:not([data-w])'), function (b) { b.setAttribute('data-w', ''); b.classList.add('is-off'); boltIO.observe(b); });
      Array.prototype.forEach.call(document.querySelectorAll('.bx-wm[data-lvl="polished"]:not([data-sw]),.bx-wm[data-lvl="sheen"]:not([data-sw])'), function (n) { n.setAttribute('data-sw', ''); n.classList.add('is-still'); sheenIO.observe(n); });
    };
    watchBolts();
    new MutationObserver(watchBolts).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- the boards ---------- */
  var recs = [];          // { s, months: { ym: { pnl_usd, trades, low, on, down, days } }, from, to, run, dd }

  // One strategy's entry of data/months.js as this page reads it, or null when it cannot be ranked: its dates, and each
  // month's profit and trades with the worst day (low, on), the losing days (down) and the days with a closed trade.
  function record(s) {
    var e = Object.prototype.hasOwnProperty.call(RECS, s.slug) ? RECS[s.slug] : null, t = (e && e.t) || [], months = {}, n = 0;
    if (!e || !e.m || !isDay(t[0]) || !isDay(t[1])) return null;
    Object.keys(e.m).forEach(function (ym) {
      var v = e.m[ym];
      if (!isYm(ym) || !v || typeof v[0] !== 'number' || !isFinite(v[0])) return;
      var hasLow = typeof v[2] === 'number' && isFinite(v[2]) && isDay(v[3]);
      months[ym] = { pnl_usd: v[0], trades: v[1], low: hasLow ? v[2] : null, on: hasLow ? v[3] : '', down: v[4] > 0 ? v[4] : 0, days: v[5] > 0 ? v[5] : 0 };
      n++;
    });
    if (!n) return null;
    var f = FIGS[s.slug];        // the record's max drawdown: the catalog's figure, the one its card states
    return { s: s, months: months, from: t[0], to: t[1], run: t[2], dd: f && typeof f.max_drawdown_usd === 'number' ? f.max_drawdown_usd : null };
  }
  function board(ym) {
    var rows = [], none = [], fw = edgeWeekday(ym, false), lw = edgeWeekday(ym, true);
    recs.forEach(function (r) {
      var e = r.months[ym];
      if (!e && r.from <= lw && r.to >= fw) e = { pnl_usd: 0, trades: 0 };        // inside its dates with no entry: no trade closed in it
      if (!e) { none.push(r); return; }
      rows.push({ r: r, e: e, v: e.pnl_usd, p: roddOf(e.pnl_usd, r.dd), n: e.trades, late: r.from > fw ? r.from : '', early: r.to < lw ? r.to : '', end: r.to < lw ? r.to : lw });
    });
    // by RoDD, highest first; a line with no RoDD after those with one; then by profit, then by name
    rows.sort(function (a, b) {
      if ((a.p === null) !== (b.p === null)) return a.p === null ? 1 : -1;
      return (a.p !== null ? b.p - a.p : 0) || cents(b.v) - cents(a.v) || (a.r.s.name < b.r.s.name ? -1 : 1);
    });
    rows.forEach(function (x, i) { x.rank = i + 1; });
    var ends = rows.map(function (x) { return x.end; }).sort();
    var short = rows.filter(function (x) { return x.early || x.late; }).length;        // the records that do not cover the whole month
    return {
      ym: ym, rows: rows, none: none,
      part: short > 0 && short * 2 >= rows.length,        // a part month: at least half of its records are short of it
      short: short,
      ends: ends.length ? [ends[0], ends[ends.length - 1]] : null,
      up: rows.filter(function (x) { return cents(x.v) > 0; }).length
    };
  }
  // How far a line moved from the month before: places up (+), down (-), 0, or null when it was not on that board.
  function moves(b, before) {
    var was = {};
    before.rows.forEach(function (x) { was[x.r.s.slug] = x.rank; });
    b.rows.forEach(function (x) {
      x.mv = before.rows.length ? (Object.prototype.hasOwnProperty.call(was, x.r.s.slug) ? was[x.r.s.slug] - x.rank : null) : undefined;
    });
    b.before = before.rows.length ? before.ym : '';
  }
  function moveMark(x, b) {
    if (x.mv === undefined) return '';
    var from = ' from ' + monthName(b.before);
    if (x.mv === null) return '<span class="lb-mv is-new">new<span class="bx-vh">: not on the board in ' + monthName(b.before) + '</span></span>';
    if (x.mv === 0) return '<span class="lb-mv"><span aria-hidden="true">–</span><span class="bx-vh">, same place as in ' + monthName(b.before) + '</span></span>';
    var n = Math.abs(x.mv), up = x.mv > 0;
    return '<span class="lb-mv ' + (up ? 'is-up' : 'is-down') + '"><span aria-hidden="true">' + (up ? '▲' : '▼') + n + '</span><span class="bx-vh">, ' +
      (up ? 'up ' : 'down ') + plural(n, 'place', 'places') + from + '</span></span>';
  }
  function trades(n) { return typeof n === 'number' && isFinite(n) ? plural(n, 'trade', 'trades') : ''; }
  // What stands under a name: on a line the month's profit in dollars first, then its market, its plan and the month's trades.
  function meta(x, withPlan) {
    var bits = [], mk = marketCode(x.r.s), pl = withPlan ? planBadge(x.r.s) : '', tr = trades(x.n);
    if (withPlan) bits.push('<span class="lb-usd ' + tone(x.v) + '"><span class="bx-vh">Profit </span>' + usd(x.v) + '</span>');
    if (mk) bits.push('<span>' + esc(mk) + '</span>');
    if (pl) bits.push(pl);
    if (tr) bits.push('<span>' + tr + '</span>');
    return bits.join(withPlan ? ' ' : ' <span class="lb-dot" aria-hidden="true">·</span> ');        // the spaces stand outside the hidden dot, so the link's name reads as separate words
  }
  // In a part month, the days of the month the record covers: "to Nov 20" (or "from Nov 3", or both).
  function partDays(x) {
    if (x.late && x.early) return dayShort(x.late) + ' to ' + dayShort(x.early);
    return x.late ? 'from ' + dayShort(x.late) : (x.early ? 'to ' + dayShort(x.early) : '');
  }
  // On a line: its record's own days, only where they differ from the board's (the latest day tested to, stated over the board).
  function ownDays(x, b) { return x.late || (x.early && !(b.ends && x.early === b.ends[1])) ? partDays(x) : ''; }
  // Over a full month that a few records do not cover: which ones, by count and day. "1 record ends Nov 26".
  function shortNote(b) {
    var e = [], l = [], out = [];
    b.rows.forEach(function (x) { if (x.early) e.push(x.early); if (x.late) l.push(x.late); });
    e.sort(); l.sort();
    if (e.length) out.push(plural(e.length, 'record ends', 'records end') + ' ' + daySpan(e[0], e[e.length - 1]));
    if (l.length) out.push(plural(l.length, 'record starts', 'records start') + ' ' + daySpan(l[0], l[l.length - 1]));
    return out;
  }
  var CROWN = '<svg class="lb-crown" viewBox="0 0 24 18" width="24" height="18" aria-hidden="true" focusable="false"><path d="M2 5.2l5 4.3L12 1.6l5 7.9 5-4.3-2 10.6H4z"/><path d="M4.2 17h15.6" fill="none" stroke-width="1.6" stroke-linecap="round"/></svg>';
  function podCell(x) {
    var s = x.r.s;
    return '<li class="lb-p" data-r="' + x.rank + '"><a class="lb-plink" href="' + LIB + '#' + esc(s.slug) + '">' +
      '<span class="bx-vh">Place ' + x.rank + ': </span>' +
      (x.rank === 1 ? CROWN : '') +
      podName(s) + soonTag(s) +
      roddHtml(x.p, 'lb-pv') +
      '<span class="lb-pusd ' + tone(x.v) + '"><span class="bx-vh">Profit </span>' + usd(x.v) + '</span>' +
      '<span class="lb-pmeta"><span>' + meta(x, false) + '</span>' + (partDays(x) ? ' <span class="lb-dot lb-pdot" aria-hidden="true" hidden>·</span> <span>' + partDays(x) + '</span>' : '') + '</span>' +
      '<span class="lb-ped" aria-hidden="true">' + x.rank + '</span>' +
      '</a></li>';
  }
  function rowLine(x, b, top) {
    var s = x.r.s, w = top > 0 && x.p !== null ? Math.abs(x.p) / top * 100 : 0;
    if (x.p !== null && Math.round(x.p * 100) !== 0 && w < 1.2) w = 1.2;
    var pd = ownDays(x, b);
    return '<li class="lb-row"><a class="lb-link" href="' + LIB + '#' + esc(s.slug) + '">' +
      '<span class="lb-rk"><b><span class="bx-vh">Place </span>' + x.rank + '</b>' + moveMark(x, b) + '</span>' +
      '<span class="lb-nm">' + nameSpan(s) + '</span>' +
      roddHtml(x.p, 'lb-v') +
      '<span class="lb-meta">' + meta(x, true) + (pd ? ' <span class="lb-end">' + pd + '</span>' : '') + '</span>' +
      '<span class="lb-bar" aria-hidden="true"><i class="' + (x.p !== null && x.p < 0 ? 'is-neg' : 'is-pos') + '" style="width:' + w.toFixed(2) + '%"></i></span>' +
      '</a></li>';
  }
  // Under the count in profit: the month's worst day of any strategy on the board, and how many strategy days lost.
  function lowLine(b) {
    var w = null, down = 0, days = 0;
    b.rows.forEach(function (x) {
      down += x.e.down || 0;
      days += x.e.days || 0;
      if (typeof x.e.low !== 'number') return;
      var c = cents(x.e.low), k = w ? cents(w.e.low) : 0;
      if (!w || c < k || (c === k && x.r.s.name < w.r.s.name)) w = x;
    });
    if (!w || !days) return '';
    return '<p class="lb-sub lb-low">Worst day: <a href="' + LIB + '#' + esc(w.r.s.slug) + '">' + esc(w.r.s.name) + '</a>, <b class="' + tone(w.e.low) + '">' + usd(w.e.low) + '</b> on ' + dayShort(w.e.on).replace(' ', '\u00a0') + '. ' +
      (down ? down.toLocaleString('en-US') + ' of ' + days.toLocaleString('en-US') + ' strategy days closed at a loss.' : 'None of ' + plural(days, 'strategy day', 'strategy days') + ' closed at a loss.') + '</p>';
  }
  // A board's shell: its section and head. Its podium and lines (boardBody) are drawn when it is first shown (fill).
  function boardHtml(b, i) {
    var id = 'm-' + b.ym, live = i === 0 && b.part;
    var state = live ? 'Month to date' : (b.part ? 'Part month' : 'Full month');
    var sub = [];
    if (b.part && b.ends) sub.push('Tested to ' + daySpan(b.ends[0], b.ends[1]) + ', ' + b.ends[1].slice(0, 4));
    else if (b.short) sub = shortNote(b);
    sub.push(b.up + ' of ' + b.rows.length + ' in profit in the backtest');
    sub.push('Not a live feed');
    return '<section class="lb-board' + (i === 0 ? ' is-on' : '') + '" id="' + id + '" aria-labelledby="' + id + '-h" data-m="' + b.ym + '"' + (i === 0 ? ' data-main=""' : '') + '>' +
      '<header class="lb-bh"><h2 id="' + id + '-h">' + esc(monthLong(b.ym)) + '</h2>' +
      '<p class="lb-state"' + (live ? ' data-live=""' : '') + '>' + state + '</p>' +
      '<p class="lb-sub">' + sub.map(esc).join(' <span class="lb-dot" aria-hidden="true">·</span> ') + '</p>' + lowLine(b) + '</header>' +
      '</section>';
  }
  function boardBody(b) {
    var pod = b.rows.length >= 3 ? b.rows.slice(0, 3) : [], rest = b.rows.slice(pod.length);
    return (pod.length ? '<ol class="lb-pod">' + pod.map(podCell).join('') + '</ol>' : '') +
      (rest.length ? '<ol class="lb-rows" start="' + (pod.length + 1) + '">' + rest.map(function (x) { return rowLine(x, b, b.top); }).join('') + '</ol>' : '') +
      (b.none.length ? '<p class="lb-none">No record for this month: ' + b.none.map(function (r) { return esc(r.s.name); }).join(', ') + '.</p>' : '');
  }
  var byYm = {}, built = false;        // the boards on the page by month; built: the boards have taken the outline's place
  function fill(el) {
    var b = el ? byYm[el.getAttribute('data-m')] : null;
    if (!b || el.hasAttribute('data-built')) return;
    el.insertAdjacentHTML('beforeend', boardBody(b));
    el.setAttribute('data-built', '');
  }
  // A board outside the row's window is inert: its links are out of the tab order and it is not read out, until shown.
  function setOff(el, off) { if (!!el.inert !== off) el.inert = off; }

  /* ---------- the month buttons and the row of boards ---------- */
  var WIDE = window.matchMedia ? window.matchMedia('(min-width:1100px)') : { matches: false };        // the boards stand in one row
  function still() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function slideTo(box, x, jump) {
    if (box.scrollTo && !jump && !still()) { try { box.scrollTo({ left: x, behavior: 'smooth' }); return; } catch (err) { /* an older browser */ } }
    box.scrollLeft = x;
  }
  // The pressed buttons; under 1100 px the pressed one is kept in view in its own row.
  function press(list) {
    $$('button[data-m]', pickEl).forEach(function (bt) {
      var on = list.indexOf(bt.getAttribute('data-m')) >= 0;
      bt.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (!on || WIDE.matches || pickEl.scrollWidth <= pickEl.clientWidth + 1) return;
      var a = bt.offsetLeft, b = a + bt.offsetWidth, pad = 20;
      if (a - pad < pickEl.scrollLeft) slideTo(pickEl, Math.max(0, a - pad), true);
      else if (b + pad > pickEl.scrollLeft + pickEl.clientWidth) slideTo(pickEl, b + pad - pickEl.clientWidth, true);
    });
  }
  // In the row: the months standing in its window.
  function inView() {
    var x0 = boardsEl.scrollLeft, x1 = x0 + boardsEl.clientWidth, out = [];
    $$('.lb-board', boardsEl).forEach(function (el) {
      var a = el.offsetLeft, b = a + el.offsetWidth;
      if (Math.min(b, x1) - Math.max(a, x0) > el.offsetWidth * 0.6) out.push(el.getAttribute('data-m'));
    });
    return out;
  }
  // The row's two ends: at-start and at-end take the fade off that side (leaderboard.css), and the arrow that has
  // nowhere left to go is marked so. Under 1100 px nothing slides, so both hold.
  function edges() {
    var max = boardsEl.scrollWidth - boardsEl.clientWidth, x = boardsEl.scrollLeft, start = x <= 2, end = x >= max - 2;
    boardsEl.classList.toggle('at-start', start);
    boardsEl.classList.toggle('at-end', end);
    $$('button[data-step]', pickEl).forEach(function (bt) {
      bt.setAttribute('aria-disabled', (Number(bt.getAttribute('data-step')) > 0 ? end : start) ? 'true' : 'false');
    });
  }
  // An arrow slides the row one board: to the older months (1) or back to the newer ones (-1). A second press
  // made while the row is still sliding counts on from where it is going.
  var aim = null, aimAt = 0;
  function step(dir) {
    if (!WIDE.matches) return;
    var max = boardsEl.scrollWidth - boardsEl.clientWidth, to = null;
    var from = aim !== null && Date.now() - aimAt < 700 ? aim : boardsEl.scrollLeft;
    $$('.lb-board', boardsEl).forEach(function (el) {
      var a = el.offsetLeft;
      if (dir > 0 ? (to === null && a > from + 8) : a < from - 8) to = a;
    });
    if (to === null) to = dir > 0 ? max : 0;
    aim = Math.max(0, Math.min(max, to));
    aimAt = Date.now();
    slideTo(boardsEl, aim);
    later();
  }
  // The buttons follow the boards: in the row, every month in view; under 1100 px, the one board shown.
  var wasWide = WIDE.matches;        // the layout the buttons were last set for
  function sync() {
    if (!built) return;        // the outline of the boards is still on the page
    var on = $('.lb-board.is-on', boardsEl), els = $$('.lb-board', boardsEl), list, flip = WIDE.matches !== wasWide;
    wasWide = WIDE.matches;
    edges();
    if (!wasWide) {        // one board shows: it is drawn, and none is inert (the others are not displayed)
      els.forEach(function (el) { setOff(el, false); });
      if (on) { fill(on); press([on.getAttribute('data-m')]); }
      return;
    }
    if (flip && on) { boardsEl.scrollLeft = on.offsetLeft; edges(); }        // the window grew past 1100 px (a tablet turned on its side): the row opens on the board that was showing
    // the boards that stand in the row's window, in part or whole: drawn and live, with the one on each side drawn too
    var x0 = boardsEl.scrollLeft, x1 = x0 + boardsEl.clientWidth, first = -1, last = -1;
    els.forEach(function (el, i) {
      var seen = Math.min(el.offsetLeft + el.offsetWidth, x1) - Math.max(el.offsetLeft, x0) > 8;
      if (seen) { if (first < 0) first = i; last = i; }
      setOff(el, !seen);
    });
    if (first >= 0) for (var i = Math.max(0, first - 1); i <= Math.min(els.length - 1, last + 1); i++) fill(els[i]);
    list = inView();
    if (!list.length) return;
    els.forEach(function (el) { el.classList.toggle('is-on', el.getAttribute('data-m') === list[0]); });
    press(list);
  }
  var waiting = false;
  function later() {
    if (waiting) return;
    waiting = true;
    window.setTimeout(function () { waiting = false; sync(); }, 60);        // a timer, not a frame: it also runs in a tab that is not drawn
  }
  boardsEl.addEventListener('scroll', later, { passive: true });
  window.addEventListener('resize', later);
  if (WIDE.addEventListener) WIDE.addEventListener('change', later); else if (WIDE.addListener) WIDE.addListener(later);
  function show(ym, scroll, jump) {
    var hit = null;
    $$('.lb-board', boardsEl).forEach(function (el) { if (el.getAttribute('data-m') === ym) hit = el; });
    if (!hit) return false;
    if (WIDE.matches) {        // the row slides this month to its left edge; the buttons follow
      wasWide = true;
      // the boards the row will stop on, and on a slide those it passes on the way, are drawn first, so none comes into view empty
      var els = $$('.lb-board', boardsEl), at = els.indexOf(hit), from = at, fit = Math.ceil(boardsEl.clientWidth / (hit.offsetWidth || 1)) + 1;
      if (!jump) els.some(function (el, i) { if (el.offsetLeft + el.offsetWidth > boardsEl.scrollLeft) { from = i; return true; } return false; });
      els.slice(Math.max(0, Math.min(from, at) - 1), Math.max(from, at) + fit).forEach(fill);
      slideTo(boardsEl, hit.offsetLeft, jump);
      later();
      return true;
    }
    fill(hit);
    $$('.lb-board', boardsEl).forEach(function (el) { el.classList.toggle('is-on', el === hit); });
    press([ym]);
    if (scroll) {
      // a pick made far down a long board: back to the top of the boards, clear of the bar and the buttons
      var y = boardsEl.getBoundingClientRect().top, clear = pickEl.getBoundingClientRect().bottom + 10;
      if (y < clear - 1) window.scrollBy(0, y - clear);
    }
    return true;
  }
  pickEl.addEventListener('click', function (e) {
    var ar = e.target.closest ? e.target.closest('button[data-step]') : null;
    if (ar) { if (ar.getAttribute('aria-disabled') !== 'true') step(Number(ar.getAttribute('data-step'))); return; }
    var bt = e.target.closest ? e.target.closest('button[data-m]') : null;
    if (!bt) return;
    var ym = bt.getAttribute('data-m');
    if (show(ym, true)) { try { history.replaceState(null, '', '#m-' + ym); } catch (err) { /* ignore */ } }
  });
  function fromHash(first) {
    var m = /^#m-(\d{4}-\d{2})$/.exec(location.hash || '');
    if (!m || !show(m[1], false, true)) return;
    var el = document.getElementById('m-' + m[1]);
    if (el && first) el.scrollIntoView();
  }
  window.addEventListener('hashchange', function () { fromHash(false); });

  // The two arrows after the month buttons (shown from 1100 px, where the boards stand in a row): the newer months
  // lie to the left, the older ones to the right.
  function arrow(dir, label, d) {
    return '<button type="button" class="lb-ar" hidden data-step="' + dir + '" aria-label="' + label + '" aria-controls="lb-boards" aria-disabled="false">' +
      '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
  }
  var ARROWS = arrow(-1, 'Later months', 'M10 3L5 8l5 5') + arrow(1, 'Earlier months', 'M6 3l5 5-5 5');

  /* ---------- load ---------- */
  // The outline of the boards goes, and the line that says why is shown (it is off screen while the outline shows).
  function fail() {
    boardsEl.innerHTML = '';
    pickEl.innerHTML = '';
    pickEl.hidden = true;
    statusEl.classList.remove('bx-vh');
    statusEl.textContent = 'The leaderboard could not be loaded. Try again later.';
  }
  function build() {
    // the current month: the newest month that more than half the records have reached
    var reached = recs.map(function (r) { return r.to.slice(0, 7); }).sort();
    var latest = reached[Math.floor((reached.length - 1) / 2)];
    if (!isYm(latest)) { fail(); return; }
    var yms = [latest], k;
    for (k = 1; k <= SHOWN; k++) yms.push(ymPrev(yms[k - 1]));        // one more than shown: the moves of the oldest board
    var all = yms.map(board), shown = all.slice(0, SHOWN).filter(function (b) { return b.rows.length; });
    if (!shown.length) { fail(); return; }
    shown.forEach(function (b) { moves(b, all[all.indexOf(b) + 1]); });
    // each board's bars are drawn against that month's largest RoDD
    shown.forEach(function (b) { b.top = b.rows.reduce(function (t, x) { return x.p === null ? t : Math.max(t, Math.abs(x.p)); }, 0); });

    byYm = {};
    shown.forEach(function (b) { byYm[b.ym] = b; });
    boardsEl.setAttribute('data-n', String(shown.length));
    boardsEl.innerHTML = shown.map(boardHtml).join('');        // the outline's place is taken by the boards' heads
    fill(boardsEl.firstElementChild);        // the current month's board; the others are drawn when shown (sync, show)
    built = true;
    pickEl.innerHTML = shown.map(function (b, i) {
      return '<button type="button" class="lb-pb" data-m="' + b.ym + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '" aria-controls="m-' + b.ym + '">' +
        '<span aria-hidden="true">' + MON[Number(b.ym.slice(5)) - 1] + '</span><span class="bx-vh">' + esc(monthLong(b.ym)) + '</span></button>';
    }).join('') + ARROWS;
    pickEl.setAttribute('data-n', String(shown.length));
    pickEl.hidden = shown.length < 2;
    sync();

    var runs = recs.map(function (r) { return r.run; }).filter(isDay).sort(), asof = $('#lb-asof'), part = $('#lb-n-part');
    if (asof) asof.textContent = 'Hypothetical backtests from TradingView’s Strategy Tester.' + (runs.length ? ' Last test run ' + dayFull(runs[runs.length - 1]) + '.' : '');
    if (part) part.hidden = !shown[0].part;
    statusEl.hidden = true;
    statusEl.textContent = '';
    fromHash(true);
    document.body.setAttribute('data-ready', '1');
  }

  recs = list.map(record).filter(Boolean);
  if (recs.length) build(); else fail();
})();
