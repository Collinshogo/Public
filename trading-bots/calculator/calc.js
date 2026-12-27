/* AFT Trading Bots: the account rules calculator.
   No tracking of its own, no library and no network call beyond this site's own data files (../data/<slug>.json).
   - It replays one strategy's published hypothetical results through the rules a visitor types: from every day of the
     test with a closed trade an account starts at 0, takes the days in order and ends when it reaches the profit target
     or hits the loss limit; a start the test ended first did not finish and is left out of the percentage passed.
   - A daily loss limit and a consistency rule that stops the day never end an account: each stops the day it reaches.
     The other consistency rule, the best day's share of the total profit, stops nothing: the account passes on the first
     day its profit is at the target and no single day made more than that share of it, and trades on until then.
   - The data: each record's "days" ([date, total]) and "day_paths" (for the same days, each day's running result from
     its start as its turning points, ending at the day's total), written when the record is published. A record
     without them is not offered. The replay walks each day's path, so the floors and both stops are exact.
   - Low drawdown mode (the switch, m=low in the address) replays each strategy's low drawdown record instead: the list
     and its figures are ../data/lowdd.js, the records ../data/lowdd/<slug>.json, in the same shape. The two sets are
     kept apart (STD and LOW), the mode offers only strategies that have such a record. Its charts are drawn like the others.
   - Loading: the pickers are filled from the catalog at once (names, markets and figures); only the chosen strategy's
     record, and any the address names, is fetched before the first result is drawn. Another record is fetched when
     its strategy is chosen. The rest are fetched, four at a time, only when "Compare all" is opened, which waits for
     them all; one that does not load or cannot be replayed is marked "(no record)" and cannot be chosen. Every record
     is asked for with the cache token this script was loaded with (calc.js?v=N).
   - The opening state: the target and loss limit a visit starts with are example numbers, so no result is drawn for
     them until the visitor types a rule, chooses an example or a kind, or confirms the numbers ("Run the replay").
     An address that carries a target or a loss limit was set by someone, so it opens on its result as before.
   - The replay works in whole cents. The publishing tool carries the same replay and summary in Python (replay(),
     summary()); the page's results were checked against them over a grid of rules for every record. Change one, change
     both. The best-day consistency rule (bd) and the shuffled orders are this page's only.
   - What the visitor chose is kept in the address after # so a view can be reopened. A value there that is not usable is
     reset to its starting value, and the page says which. The keys: s the strategy, w the ones traded with it, m=low low
     drawdown mode, k the kind of loss limit, t the target, l the loss limit, dl the daily loss limit, c the consistency
     rule that stops the day at a share of the target, cb the best day's largest share of the total profit, md the
     required days, mc the most micros the account allows, x the multiplier, v=compare. The Live account's keys stand
     above readLive(). A key keeps its meaning for good: addresses are shared.
   - The picker names each strategy's return on drawdown and max drawdown; a panel under the picker and the size
     control shows the record as tested and at the chosen multiple (the record's amounts times n, to the cent) and its max
     drawdown against the loss limit typed; the compare view shows each max drawdown at the multiple. The form is shorter:
     example accounts first, target and loss limit side by side, the kind as one switch, the other rules under "More
     rules". Every input, its meaning and its default are as before.
   - Strategy names are lettered by the site's rule (bots.js): a grade sets the tier, and a name
     wears its tier's lettering as on the bots page (the scheme by plan): Select's names plain, Supreme's
     bold with the sheen, Ultimate's bold with the sheen and the lightning through
     the letters; each name in its market's colours, as on the bots page (bots.js palette()). */
(function () {
  'use strict';

  var CAT = window.AFT_BOTS_CATALOG || {};
  var DATA = document.body.dataset.dataBase || '../data/';
  // The cache token this script was loaded with ("?v=N"), added to every record's address, so a page never pairs
  // this script with a record cached under an older token.
  var VER = (function () { var s = document.currentScript, m = s && /[?&]v=([A-Za-z0-9._-]+)/.exec(s.getAttribute('src') || ''); return m ? '?v=' + m[1] : ''; })();
  var MINUS = '−', DASH = '–';
  // The line every result stands beside, in both views.
  var MUST = 'A replay of hypothetical test results. Not a forecast, and not a chance of passing any account.';
  // The prop firm account holds one strategy of each group, each group with its own picker (index.html #pick-fld). The
  // index markets move together, so they are one group and only one of them is in the account. The Live account takes one
  // of each market.
  var GROUPS = [
    { id: 'idx', mk: ['MNQ', 'MES', 'MYM', 'M2K'] },
    { id: 'MGC', mk: ['MGC'] },
    { id: 'MBT', mk: ['MBT'] }
  ];
  function grpOf(m) { var g = GROUPS.filter(function (x) { return x.mk.indexOf(m) >= 0; })[0]; return g ? g.id : ''; }
  // The multiples of the tested results: the size control offers low drawdown mode and each of these.
  var SCALES = [1, 2, 3, 4, 5];
  // The kinds of loss limit, by name and in order. The ids are also the address keys.
  var KINDS = [
    { id: 'fixed', name: 'Static', note: 'Never moves.' },
    { id: 'intraday', name: 'Trailing drawdown', note: 'Moves up with the highest point the account reaches, open trades included.' },
    { id: 'eod', name: 'End-of-day drawdown', note: 'Moves up only at each day’s close.' }
  ];
  var EXAMPLES = [   // inputs only, in whole cents; they never set the kind of loss limit
    { label: '50K account', t: 300000, l: 200000 },
    { label: '100K account', t: 600000, l: 300000 },
    { label: '150K account', t: 900000, l: 450000 }
  ];
  var OUT = ['target', 'limit', 'open'];   // how a start ended, by code 0 to 2
  var WORDS = { target: 'Passed', limit: 'Blown', open: 'In progress' };   // a start's outcome, everywhere on the page
  var COL = { target: '#34c27a', limit: '#ff6b6b', open: '#565d78', mid: '#ffffff', none: '#e8eaf2', daily: '#f5c542', cons: '#4ea1ff' };   // daily, cons: the calendar; none: the ring when no start was blown
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  function still() { return !!(reduce && reduce.matches); }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(iso) { var p = String(iso).split('-'); return MON[Number(p[1]) - 1] + ' ' + Number(p[2]) + ', ' + p[0]; }
  // Cents to words: "$3,000" when whole, "$3,000.50" otherwise; signed when asked.
  function money(c, signed) {
    var a = Math.abs(c), whole = Math.floor(a / 100), cents = a % 100;
    var s = '$' + whole.toLocaleString('en-US') + (cents ? '.' + (cents < 10 ? '0' : '') + cents : '');
    return (c < 0 ? MINUS : (signed && c > 0 ? '+' : '')) + s;
  }
  function moneyFull(c, signed) {   // always with cents, as the daily P&L shows a day
    var a = Math.abs(c), s = '$' + Math.floor(a / 100).toLocaleString('en-US') + '.' + ((a % 100) < 10 ? '0' : '') + (a % 100);
    return (c < 0 ? MINUS : (signed && c > 0 ? '+' : '')) + s;
  }
  function plain(c) { return (c / 100).toFixed(c % 100 ? 2 : 0); }   // a number for an input box or the address
  function halfUp(num, den) { return Math.floor((2 * num + den) / (2 * den)); }   // in integers, as the reference
  function pct(a, n) { return n ? halfUp(100 * a, n) : 0; }   // whole per cent, half up
  function num(n) { return n.toLocaleString('en-US'); }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : many); }
  function listOf(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function daysWords(v) { return (v % 1 ? v.toFixed(1) : String(v)) + (v === 1 ? ' day' : ' days'); }
  function tenths(t) { return (t / 10).toFixed(1); }   // an average in tenths, "47.3"
  // The whole per cent as shown: never 100 while a start was blown, never 0 while one passed (the rounding would hide it).
  function shownRate(t) { return t.rate === 100 && t.limit > 0 ? 99 : (t.rate === 0 && t.target > 0 ? 1 : t.rate); }
  function rateText(t) { return t.rate === null ? DASH : shownRate(t) + '%'; }
  // Time to the target is counted in calendar days (start day to target day, both counted); days with trades second.
  function avgText(t) {
    return t.avgC === null ? 'Average time to the target: ' + DASH :
      'Average time to the target: about ' + plural(t.avgC, 'day', 'days') + ' (' + tenths(t.avgT) + ' days with trades)';
  }
  // The same replay on the harsher order's paths (best point first in every trade). It shows
  // always under Trailing drawdown, and under the other kinds only when its percentage passed or its hit count differs.
  var HARSH = 'If each trade’s best point came before its worst: ';
  function harshShows(t, h, kind) { return kind === 'intraday' || h.rate !== t.rate || h.limit !== t.limit; }
  function harshLine(t, h) {
    return HARSH + (h.target === t.target && h.limit === t.limit && h.open === t.open ? 'the same result.' :
      shareText(h) + ' (' + num(h.target) + ' passed, ' + num(h.limit) + ' blown, ' + num(h.open) + ' in progress).');
  }
  function harshShort(h) { return 'if each trade’s best point came first: ' + shareText(h); }   // named neutrally; in words
  function notCounted(t) {
    return t.open ? num(t.open) + ' in progress when the test ended, left out of the rate.' : '';
  }
  // The ring shows every start; its words give the three counts and why in-progress starts are not in the rate.
  var LEFT_OUT = 'The percentage passed counts passed and blown accounts; accounts still in progress when the test ended are left out.';
  // When no finished start was blown the result is given as a count, not a percentage ("250 of 250"), and its
  // ring is drawn in white, not green: the dial, the three kinds, the phone's summary line and the compare table.
  function clean(t) { return t.fin > 0 && t.limit === 0; }
  function cleanText(t) { return num(t.target) + ' of ' + num(t.fin); }
  function shareText(t) { return clean(t) ? cleanText(t) + ' finished' : rateText(t); }
  var CLEAN_L = 'finished replays reached the target';
  function segsOf(t) { return [{ v: t.target, c: clean(t) ? COL.none : COL.target }, { v: t.limit, c: COL.limit }, { v: t.open, c: COL.open }]; }
  function ringWords(t) {
    return (clean(t) ? cleanText(t) + ' ' + CLEAN_L + '.' : t.fin ? shownRate(t) + '% passed.' : 'No start finished under these rules in the tested range.') + ' Of all ' + plural(t.n, 'start', 'starts') + ': ' +
      num(t.target) + ' passed, ' + num(t.limit) + ' blown, ' + num(t.open) + ' in progress.' + (t.open ? ' ' + LEFT_OUT : '');
  }
  function oc(c, n, w) { return '<span class="cx-oc"><i style="background:' + c + '" aria-hidden="true"></i>' + num(n) + ' ' + w + '</span>'; }

  /* ---------- the lettering of a name (the site's rule, as in bots.js) ---------- */
  var LAD = (CAT.tiers || []).slice().sort(function (a, b) { return a.rank - b.rank; });
  function tierOf(s) { return ([1, 2, 3, 4].indexOf(s.grade) >= 0 && LAD[LAD.length - s.grade]) ? LAD[LAD.length - s.grade].id : s.tier; }
  function rungOf(s) { var t = tierOf(s), i = -1; LAD.forEach(function (x, k) { if (x.id === t) i = k; }); return i; }
  // The bots page's lettering by plan (bots.js LET and BOLT): the lowest plan plain, the top plan and
  // the one under it the sheen, every plan between solid colour, and the top plan's names the lightning; no plan, plain.
  function nameFinish(s) {
    var i = rungOf(s), n = LAD.length;
    return i <= 0 ? 'plain' : (i === n - 1 || (n >= 3 && i === n - 2) ? 'sheen' : 'solid');
  }
  function nameBolt(s) { var i = rungOf(s); return i >= 0 && i === LAD.length - 1; }
  function colour(c) { return /^#[0-9a-f]{3,8}$/i.test(String(c)); }
  // a name's colours are its market's, as bots.js palette() has them
  // (bots.css: --mnq, --mgc, --mes, each with its light and end stops, on .bots); only a strategy on another
  // market keeps its own three colours from the catalog. marketCode() is bots.js's as it is.
  var MKT = { MNQ: 'mnq', MGC: 'mgc', MES: 'mes', MYM: 'mym', M2K: 'm2k', MCL: 'mcl', MBT: 'mbt' };
  function marketCode(s) { return s.chip || String(s.market_line || '').split(' \u00b7 ')[0]; }
  function palette(s) {
    var g = s.lettering, out = ['--n:' + String(s.name).length], m = MKT[String(marketCode(s)).toUpperCase()];
    if (m) out.push('--c0:var(--' + m + '-0)', '--c1:var(--' + m + ')', '--c2:var(--' + m + '-2)');
    else if (g && g.length === 3 && g.every(colour)) out.push('--c0:' + g[0], '--c1:' + g[1], '--c2:' + g[2]);
    return out;
  }
  // bots.js's boltSpan() as it is (the calculator does not load bots.js), so a name gets the same bolt here.
  // The lightning (bots.css): one bolt that strikes down through the name, drawn once in a box 64 by 96 units
  // (1.6em by 2.4em, so it is never stretched) centred on the letters at a point along the name. The main channel walks
  // down in steps of uneven length, each turned off its course by a random angle, toward a foot a little to one side, so
  // its path is crisp and irregular rather than an even zigzag; one or two shorter, fainter forks leave it among the
  // letters. Everything is seeded by the name, so a name always gets the same bolt and no two names share one.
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
  function nameSpan(s) {
    var fin = nameFinish(s), st = palette(s);
    var sh = (fin === 'sheen' || fin === 'polished') ? '<span class="bx-sh" aria-hidden="true" data-t="' + esc(s.name) + '"></span>' : '';
    var bo = nameBolt(s) ? boltSpan(s.name) : '';
    var n = '<span class="bx-sname bx-wm" data-lvl="' + fin + '"' + (bo ? ' data-bolt=""' : '') + ' style="' + st.join(';') + '">' + esc(s.name) + sh + bo + '</span>';
    // A coming-soon strategy carries the tag "Coming soon" right after its name, read with it.
    return s.coming_soon === true ? '<span class="bx-nt">' + n + '<span class="bx-cs"><span class="bx-vh">, </span>Coming soon</span></span>' : n;
  }
  // As on the bots page (bots.js): a name's lightning runs only while the name is on
  // screen, and each lit name that comes on screen takes the least-used of thirteen moments 0.6 s apart in the 7.8 s
  // strike loop (bots.css), so no two names on screen strike together. A name the page has drawn again is let go.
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

  /* ---------- the replay, in whole cents ---------- */
  function capOf(R) { return R.cp === null ? null : Math.floor(R.t * R.cp / 100); }   // the consistency cap, rounded down
  // One day's path walked alone against the two stop levels (cents, already scaled; D and C null when off).
  // Returns 0 (not stopped), 1 (the daily loss limit) or 2 (the consistency rule): the first level the walk meets.
  function walkDay(p, D, C) {
    var x = 0;
    for (var j = 0; j < p.length; j++) {
      var v = p[j];
      if (v < x) { if (D !== null && v <= -D) return 1; }
      else if (v > x) { if (C !== null && v >= C) return 2; }
      x = v;
    }
    return 0;
  }
  function stopDays(dp, R) {
    var D = R.dl, C = capOf(R), stop = new Int8Array(dp.length);
    for (var i = 0; i < dp.length; i++) stop[i] = walkDay(dp[i], D, C);
    return { stop: stop };
  }
  // R: kind, t (target), l (limit), lock (always false from the page), dl (daily limit or null), cp (the share of the target
  // that stops a day, per cent, or null), bd (the best day's largest share of the total profit, per cent, or null), md (minimum days).
  // dp: each day's path of turning points (cents, already scaled), ending at the day's total. Within a day the
  // running result x moves in straight steps from 0 through each point; the balance is b + x. The floor: Static -l;
  // End-of-day drawdown the highest end-of-day balance so far minus l, fixed during the day; Trailing drawdown the highest
  // balance reached so far minus l; with lock, the two trailing floors never above 0. On a step down the account
  // ends where b + x meets the floor, and the day stops where x meets -dl: the level met first applies, the account at a
  // tie. On a step up the day stops where x meets the cap. A stopped day ends at its level; then the target is checked.
  // With bd the target is not enough: the start also needs its best day so far to be at most that share of its profit, and
  // trades on until both hold. held marks a start that stood at the target at least once with a larger best day.
  // Returns {code: Int8Array (0 target, 1 limit, 2 open), len: the days traded to that end, held, days: the days stopped by
  // each rule (each walked alone), paths when asked: each start's balance at the start (0), after each day, and at its end (the
  // floor it met)}.
  function replayC(dp, R, withPaths) {
    var n = dp.length, code = new Int8Array(n), len = new Int32Array(n), paths = withPaths ? new Array(n) : null;
    var D = R.dl, C = capOf(R), L = R.l, kind = R.kind, lock = R.lock, Q = typeof R.bd === 'number' ? R.bd : null, held = new Int8Array(n);
    for (var s = 0; s < n; s++) {
      var b = 0, eod = 0, hi = 0, top = 0, end = 2, i, path = withPaths ? [0] : null, last = 0;
      for (i = s; i < n; i++) {
        var p = dp[i], x = 0, fl = 0, ended = false, j, v, acc;
        if (kind === 'fixed') fl = -L;
        else if (kind === 'eod') { fl = eod - L; if (lock && fl > 0) fl = 0; }
        for (j = 0; j < p.length; j++) {
          v = p[j];
          if (v < x) {
            if (kind === 'intraday') { fl = hi - L; if (lock && fl > 0) fl = 0; }
            acc = fl - b;
            if (v <= acc && (D === null || acc >= -D)) { ended = true; break; }
            if (D !== null && v <= -D) { x = -D; break; }
            x = v;
          } else if (v > x) {
            if (C !== null && v >= C) { x = C; if (b + x > hi) hi = b + x; break; }
            x = v;
            if (b + x > hi) hi = b + x;
          }
        }
        if (ended) { end = 1; last = fl; break; }
        b += x;
        if (b > eod) eod = b;
        if (x > top) top = x;
        if (path) path.push(b);
        if (b >= R.t && i - s + 1 >= R.md) {
          if (Q === null || 100 * top <= Q * b) { end = 0; break; }
          held[s] = 1;
        }
      }
      code[s] = end;
      len[s] = end === 2 ? n - s : i - s + 1;
      if (path) { if (end === 1) path.push(last); paths[s] = path; }
    }
    return { code: code, len: len, held: held, days: stopDays(dp, R), paths: paths };
  }
  // The same replay on the days in random orders. Within a day only four amounts matter to a start: its lowest point,
  // its highest, its largest fall from a high inside the day, and where it ends, each with the day's own stops applied
  // (walkDay's levels). From them a start is carried through a day in one step, with the same ends as replayC, so a
  // thousand orders take a moment. The order comes from a fixed seed: the same rules always give the same answer. Only
  // the order of the tested days changes; no day is added, left out or altered.
  var SHUF_N = 1000, SHUF_SEED = 20260101;
  function dayBits(p, D, C) {
    var x = 0, lo = 0, hi = 0, f = 0;
    for (var j = 0; j < p.length; j++) {
      var v = p[j];
      if (v < x) {
        var halt = D !== null && v <= -D;
        x = halt ? -D : v;
        if (hi - x > f) f = hi - x;
        if (x < lo) lo = x;
        if (halt) break;
      } else if (v > x) {
        if (C !== null && v >= C) { x = C; if (x > hi) hi = x; break; }
        x = v;
        if (x > hi) hi = x;
      }
    }
    return [lo, hi, f, x];
  }
  function shuffler(dp, R) {
    var n = dp.length, C = capOf(R), T = R.t, L = R.l, md = R.md, Q = typeof R.bd === 'number' ? R.bd : null, kind = R.kind;
    var lo = new Float64Array(n), hi = new Float64Array(n), fa = new Float64Array(n), en = new Float64Array(n), ord = new Int32Array(n), h = SHUF_SEED, i;
    for (i = 0; i < n; i++) { var q = dayBits(dp[i], R.dl, C); lo[i] = q[0]; hi[i] = q[1]; fa[i] = q[2]; en[i] = q[3]; ord[i] = i; }
    function rnd() { h = (h + 0x6D2B79F5) | 0; var t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    function pass() {   // every start through the present order: [passed, blown]
      var ok = 0, out = 0;
      for (var s = 0; s < n; s++) {
        var b = 0, eod = 0, top = 0, pk = 0;
        for (var k = s; k < n; k++) {
          var d = ord[k];
          if (kind === 'intraday' ? (pk - b - lo[d] >= L || fa[d] >= L) : b + lo[d] <= (kind === 'eod' ? eod : 0) - L) { out++; break; }
          if (b + hi[d] > pk) pk = b + hi[d];
          b += en[d];
          if (b > eod) eod = b;
          if (en[d] > top) top = en[d];
          if (b >= T && k - s + 1 >= md && (Q === null || 100 * top <= Q * b)) { ok++; break; }
        }
      }
      return [ok, out];
    }
    return { pass: pass, next: function () {   // the next random order (Fisher-Yates, from the order before it)
      for (var a = n - 1; a > 0; a--) { var z = Math.floor(rnd() * (a + 1)), t = ord[a]; ord[a] = ord[z]; ord[z] = t; }
      return pass();
    } };
  }
  // What the shuffled orders came to: the shares passed of the finished starts, sorted, one per order in which any finished.
  function shufSum(list) {
    var r = [], blown = 0;
    list.forEach(function (e) { if (e[0] + e[1]) { r.push(e[0] / (e[0] + e[1])); if (e[1]) blown++; } });
    r.sort(function (a, b) { return a - b; });
    return { n: list.length, fin: r.length, blown: blown, min: r.length ? r[0] : null,
      low: r.length ? r[Math.max(0, Math.ceil(r.length / 20) - 1)] : null, mid: r.length ? r[(r.length - 1) >> 1] : null };
  }
  function shufPct(v) { var p = Math.floor(100 * v + 0.5); return (v < 1 && p === 100 ? 99 : v > 0 && p === 0 ? 1 : p) + '%'; }   // as shownRate
  function shufWords(z) {
    var a = 'The same days in random order, ' + num(z.n) + ' times: ';
    if (!z.fin) return a + 'no start finished under these rules.';
    if (!z.blown) return a + 'no start was blown in any of them.';
    if (z.low === 1) return a + 'a start was blown in ' + num(z.blown) + ' of them. The lowest result was ' + shufPct(z.min) + ' passed.';
    if (z.mid === 1) return a + 'the middle result had no start blown; in the worst twentieth, ' + shufPct(z.low) + ' passed or fewer.';
    return a + 'the middle result was ' + shufPct(z.mid) + ' passed; in the worst twentieth, ' + shufPct(z.low) + ' or fewer.';
  }
  var DAY_MS = 864e5;
  // The calendar days a start ran, its start day and its end day both counted (len: its trading days).
  function calDays(dates, i, len) { return dayNo(dates[i + len - 1]) - dayNo(dates[i]) + 1; }
  function dayNo(iso) { return Math.round(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS); }
  // What a view shows: counts, the percentage of the finished starts that passed, the averages, the days stopped by each rule.
  function tally(res, dates) {
    var c = [0, 0, 0], reach = [], reachC = [], sumT = 0, sumC = 0, sd = 0, sc = 0, i, cd;
    for (i = 0; i < res.code.length; i++) {
      c[res.code[i]]++;
      if (res.code[i] === 0) { cd = calDays(dates, i, res.len[i]); reach.push(res.len[i]); reachC.push(cd); sumT += res.len[i]; sumC += cd; }
    }
    for (i = 0; i < res.days.stop.length; i++) { if (res.days.stop[i] === 1) sd++; else if (res.days.stop[i] === 2) sc++; }
    reach.sort(function (a, b) { return a - b; });
    reachC.sort(function (a, b) { return a - b; });
    function mid(r) { return m ? (m % 2 ? r[(m - 1) / 2] : (r[m / 2 - 1] + r[m / 2]) / 2) : null; }
    var m = reach.length, fin = c[0] + c[1], med = mid(reach), hd = [0, 0, 0];
    if (res.held) for (i = 0; i < res.held.length; i++) if (res.held[i]) hd[res.code[i]]++;   // the starts the best-day rule held at the target, by how they ended
    return { n: res.code.length, target: c[0], limit: c[1], open: c[2], fin: fin, rate: fin ? halfUp(100 * c[0], fin) : null,
      avgT: m ? halfUp(10 * sumT, m) : null, avgC: m ? halfUp(sumC, m) : null, reach: reach, median: med, reachC: reachC, medianC: mid(reachC), sd: sd, sc: sc, held: hd };
  }
  function cents(v) { return Math.round(v * 100); }
  // The same replay with the reference's arguments (dollars), for the check against the publishing tool's replay.
  function argsC(paths, rules) {
    var k = Math.round(rules.size || 1);
    return {
      dp: paths.map(function (p) { return p.map(function (v) { return cents(v) * k; }); }),
      R: { kind: rules.kind, t: cents(rules.target), l: cents(rules.limit), lock: rules.lock === true,
        dl: rules.daily == null ? null : cents(rules.daily), cp: rules.consistency == null ? null : rules.consistency, bd: rules.best_day == null ? null : rules.best_day, md: rules.min_days || 0 }
    };
  }
  function replay(days, paths, rules) {
    var a = argsC(paths, rules), r = replayC(a.dp, a.R, false), out = [];
    for (var i = 0; i < r.code.length; i++) out.push([OUT[r.code[i]], r.len[i]]);
    return out;
  }
  function summary(days, paths, rules, alt) {   // with alt (the harsher order's paths), also .harsher
    var a = argsC(paths, rules), t = tally(replayC(a.dp, a.R, false), days.map(function (d) { return d[0]; }));
    var o = { target: t.target, limit: t.limit, open: t.open, rate: t.rate, avg_trading_tenths: t.avgT, avg_calendar: t.avgC,
      stopped_daily: t.sd, stopped_cons: t.sc, n_days: t.n };
    if (alt) o.harsher = summary(days, alt, rules);
    return o;
  }

  /* ---------- the records ---------- */
  var recs = {}, order = [];   // slug -> {s (catalog entry), d (data file), tot, dp and dp2 (cents, as tested: the main paths and the harsher order's), dates}
  // order is every listed strategy, in the catalog's order; recs holds the records that have arrived. Until its record
  // arrives a strategy is known by its stub: the catalog's own entry and figures, enough for a picker's text and its
  // market. gone marks a record that did not load or cannot be replayed; pend holds each record's request.
  var stubs = {}, gone = {}, pend = {};
  // The standard records, and the low drawdown records beside them (the same strategies' second records). all: every one
  // has been asked for and has arrived; rest: that request.
  var STD = { dir: '', low: false, recs: recs, stubs: stubs, gone: gone, pend: pend, all: false, rest: null };
  var LOW = { dir: 'lowdd/', low: true, recs: {}, stubs: {}, gone: {}, pend: {}, all: false, rest: null };
  function bk() { return st.m === 'low' ? LOW : STD; }   // the set the Prop firm account mode replays
  // A strategy in an account is named by a key: its slug, or its slug and '~low' for its low drawdown record. Its size is
  // the size control's value: 'low', or a multiple of the tested size ('1' to '5'); 'low3' only comes from an older address.
  function slugOf(key) { return key.replace(/~low$/, ''); }
  function bkOf(key) { return /~low$/.test(key) ? LOW : STD; }
  function recOf(key) { return bkOf(key).recs[slugOf(key)]; }
  function zLow(z) { return String(z).indexOf('low') === 0; }
  function zNum(z) { return Number(String(z).replace('low', '')) || 1; }
  function zKey(slug, z) { return zLow(z) ? slug + '~low' : slug; }
  function zOk(z) { return z === 'low' || (/^(low)?\d$/.test(z) && SCALES.indexOf(zNum(z)) >= 0); }
  function zFix(slug, z) { return zLow(z) && !LOW.stubs[slug] ? '1' : z; }   // no low drawdown record: its standard one, at 1x
  function zWords(z) { return zLow(z) ? 'Low drawdown' + (zNum(z) > 1 ? ' ' + zNum(z) + '\u00d7' : '') : zNum(z) + '\u00d7'; }
  // The size control beside a strategy. Low drawdown cannot be chosen for a strategy without such a record.
  function fillSize(sel, slug, z) {
    var zs = (LOWN ? ['low'] : []).concat(SCALES.map(String)), key;
    if (zs.indexOf(z) < 0) zs.splice(1, 0, z);
    key = zs.join() + '|' + (slug && !LOW.stubs[slug] ? 'n' : 'y');
    if (sel.getAttribute('data-k') !== key) {
      sel.setAttribute('data-k', key);
      sel.innerHTML = zs.map(function (x) { return '<option value="' + x + '"' + (zLow(x) && slug && !LOW.stubs[slug] ? ' disabled' : '') + '>' + zWords(x) + '</option>'; }).join('');
    }
    sel.value = z;
  }
  function curZ() { return (st.m === 'low' ? 'low' : '') + (st.m === 'low' && st.x === 1 ? '' : st.x); }   // the chosen strategy's size
  function known(slug, b) { b = b || STD; return b.recs[slug] || b.stubs[slug] || null; }
  var LOADING = 'Loading this strategy\u2019s record\u2026', LOADING_ALL = 'Loading the other records\u2026';
  function pathsOk(ps, d) {
    if (!Array.isArray(ps) || d.days.length !== ps.length) return false;
    return ps.every(function (p, i) {
      return Array.isArray(p) && p.length && p.every(function (v) { return typeof v === 'number' && isFinite(v); }) &&
        cents(p[p.length - 1]) === cents(d.days[i][1]);
    });
  }
  function usable(d) {   // both paths, the main one and the harsher order's
    if (!d || d.status !== 'figures' || !Array.isArray(d.days) || !d.days.length) return false;
    return pathsOk(d.day_paths, d) && pathsOk(d.day_paths_alt, d);
  }
  function scaled(rec, k) {
    if (rec.k === k) return rec.sc;
    rec.k = k;
    function times(p) { return p.map(function (v) { return v * k; }); }
    rec.sc = { tot: rec.tot.map(function (v) { return v * k; }), dp: rec.dp.map(times), dp2: rec.dp2.map(times) };
    return rec.sc;
  }
  function run(rec, k, R, withPaths) { var sc = scaled(rec, k); return replayC(sc.dp, R, withPaths); }
  function runHarsh(rec, k, R) { return tally(replayC(scaled(rec, k).dp2, R, false), rec.dates); }

  /* ---------- the rules: inputs, checks and the address ---------- */
  // the starting-balance switch is gone and the loss limit always trails as its kind says; a link that
  // still carries lock= reads as without it.
  // cm: which consistency rule cp belongs to ('best' the best day's share of the total profit, 'stop' the share of the
  // target that stops the day). mc: the most micros the account allows, null when none is given.
  var DEF = { s: '', w: [], m: '', k: 'eod', t: 300000, l: 200000, dlOn: false, dl: null, cpOn: false, cm: 'best', cp: null, md: 0, mc: null, x: 1, v: 'one' };
  // asked: the rules on screen were set or confirmed by someone (typed, an example or a kind chosen, "Run the replay"
  // pressed, or an address that carries a target or a loss limit). Until then the target and loss limit are the
  // page's own example numbers, and no result is drawn for them (index.html #gate): the example loss limit is above
  // every record's max drawdown, so its result would open the page on a clean sweep nobody asked about.
  var asked = false;
  var st = {};
  Object.keys(DEF).forEach(function (k) { st[k] = DEF[k]; });
  // The Live account mode keeps its own state (lv), so the Prop firm account mode and its address are exactly as
  // before; the address carries a=live and the live keys only in the Live account mode.
  var MKTS = ['MNQ', 'MES', 'MGC', 'MYM', 'M2K', 'MBT'];
  var HAS = {};   // market -> a listed strategy trades it (set in build())
  // r: one slot for each market (slots()), the strategy in it and its size ({m: market, s: slug, z: size}); s is empty for None.
  var lv = { on: false, r: [], d: '', b: null, bSet: false,   // bSet: a starting balance was typed
    m: 20000, mSet: false, oc: 0 };   // the margin per micro (mSet: typed); other monthly costs
  var MPM = 20000;   // $200 of margin per micro contract by default, based on Tradovate's margins
  var MAXC = 1000000000;   // $10,000,000
  // A box's text to whole cents: digits with at most two decimals, a $ and commas allowed. Anything else says why.
  function readMoney(text) {
    var t = String(text).trim().replace(/[$,\s]/g, '');
    if (t === '') return { err: 'Type an amount in dollars.' };
    if (/^[-−]/.test(t)) return { err: 'Type an amount above $0, without a minus sign.' };
    if (!/^\d+(\.\d{1,2})?$/.test(t) && !/^\.\d{1,2}$/.test(t)) return { err: 'Numbers only, with at most two decimals.' };
    var p = t.split('.'), c = Number(p[0] || '0') * 100 + (p[1] ? Number((p[1] + '0').slice(0, 2)) : 0);
    if (c === 0) return { err: 'Type an amount above $0.' };
    if (c > MAXC) return { err: 'Type an amount up to $10,000,000.' };
    return { c: c };
  }
  function readWhole(text, lo, hi, what) {
    var t = String(text).trim();
    if (t === '') return { err: 'Type ' + what + '.' };
    if (/^[-−]/.test(t)) return { err: 'Type a number from ' + lo + ' to ' + hi + ', without a minus sign.' };
    if (!/^\d+$/.test(t)) return { err: 'Whole numbers only.' };
    var v = Number(t);
    if (v < lo || v > hi) return { err: 'Type a number from ' + lo + ' to ' + hi + '.' };
    return { c: v };
  }
  var F = {};   // the controls
  function errShow(id, msg) {
    var el = $('#' + id + '-err'), box = $('#' + id);
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || '';
    if (box) box.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  // Reads every box into st; returns the list of boxes that block the replay (with their messages shown).
  function readAll() {
    var bad = [];
    function money1(id, key, label) {
      var r = readMoney(F[id].value);
      errShow(id, r.err);
      if (r.err) bad.push(label); else st[key] = r.c;
    }
    money1('target', 't', 'Profit target');
    money1('limit', 'l', 'Loss limit');
    if (st.dlOn) money1('dl', 'dl', 'Daily loss limit'); else errShow('dl', '');
    if (st.cpOn) {
      var r = readWhole(String(F.cp.value).trim().replace(/\s*%$/, ''), 1, 100, 'a per cent from 1 to 100');
      errShow('cp', r.err);
      if (r.err) bad.push('Consistency rule'); else st.cp = r.c;
    } else errShow('cp', '');
    var m = readWhole(F.md.value, 0, 999, 'a number of days (0 for none)');
    errShow('md', m.err);
    if (m.err) bad.push('Required days to pass'); else st.md = m.c;
    if (String(F.mc.value).trim() === '') { st.mc = null; errShow('mc', ''); }   // an empty box is no limit
    else {
      var q = readWhole(F.mc.value, 1, 9999, '');
      errShow('mc', q.err);
      if (q.err) bad.push('Most micros your account allows'); else st.mc = q.c;
    }
    return bad;
  }
  function rulesC() {
    return { kind: st.k, t: st.t, l: st.l, lock: false, dl: st.dlOn ? st.dl : null, cp: st.cpOn && st.cm === 'stop' ? st.cp : null, bd: st.cpOn && st.cm !== 'stop' ? st.cp : null, md: st.md };
  }
  function writeHash() {
    var p = st.s ? ['s=' + encodeURIComponent(st.s)] : [];
    var w = withParts();
    if (w.length) p.push('w=' + w.map(function (x) { return encodeURIComponent(x.s); }).join(','), 'wx=' + w.map(function (x) { return x.z; }).join(','));
    if (st.m === 'low') p.push('m=low');
    if (asked) {   // the rules are written once they are someone's, so a reopened address opens on its result
      p.push('k=' + st.k, 't=' + plain(st.t), 'l=' + plain(st.l));
      if (st.dlOn && st.dl) p.push('dl=' + plain(st.dl));
      if (st.cpOn && st.cp) p.push((st.cm === 'stop' ? 'c=' : 'cb=') + st.cp);
      if (st.md) p.push('md=' + st.md);
      if (st.mc) p.push('mc=' + st.mc);
    }
    if (SCALES.length > 1 && st.x !== 1) p.push('x=' + st.x);
    if (st.v === 'compare') p.push('v=compare');
    var h = '#' + p.join('&');
    if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) { /* the view still works */ } }
  }
  // The address: each value is checked as if typed; one that is not usable is reset and named in a note.
  function readHash() {
    var raw = location.hash.replace(/^#/, ''), q = {}, reset = [];
    Object.keys(DEF).forEach(function (k) { st[k] = DEF[k]; });
    st.w = [];
    if (!raw) return reset;
    raw.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { q[kv.slice(0, i)] = '\u0000'; } }
    });
    if ('t' in q || 'l' in q) asked = true;
    if ('m' in q) { if (q.m === 'low' && LOWN) st.m = 'low'; else reset.push('low drawdown mode'); }
    // in low drawdown mode a listed strategy without such a record stays chosen, and the page says it has none
    if ('s' in q) { if (st.m === 'low' ? !!stubs[q.s] : !!recs[q.s]) st.s = q.s; else reset.push('strategy'); }
    if ('k' in q) { if (KINDS.some(function (x) { return x.id === q.k; })) st.k = q.k; else reset.push('kind of loss limit'); }
    [['t', 't', 'profit target'], ['l', 'l', 'loss limit']].forEach(function (a) {
      if (!(a[0] in q)) return;
      var r = readMoney(q[a[0]]);
      if (r.err) reset.push(a[2]); else st[a[1]] = r.c;
    });
    if ('dl' in q) { var d = readMoney(q.dl); if (d.err) reset.push('daily loss limit'); else { st.dlOn = true; st.dl = d.c; } }
    if ('c' in q) { var c = readWhole(q.c, 1, 100, ''); if (c.err) reset.push('consistency rule'); else { st.cpOn = true; st.cm = 'stop'; st.cp = c.c; } }
    else if ('cb' in q) { var cb = readWhole(q.cb, 1, 100, ''); if (cb.err) reset.push('consistency rule'); else { st.cpOn = true; st.cm = 'best'; st.cp = cb.c; } }
    if ('md' in q) { var m = readWhole(q.md, 0, 999, ''); if (m.err) reset.push('required days to pass'); else st.md = m.c; }
    if ('mc' in q) { var mc = readWhole(q.mc, 1, 9999, ''); if (mc.err) reset.push('most micros your account allows'); else st.mc = mc.c; }
    if ('x' in q) { var x = Number(q.x); if (SCALES.indexOf(x) >= 0 && /^\d$/.test(q.x)) st.x = x; else reset.push('multiplier'); }
    if ('w' in q) {   // after the size: an address without wx gives them all the chosen strategy's
      st.w = partsOf(q.w, q.wx, curZ());
      if (withParts().length !== q.w.split(',').length) reset.push('strategies traded with it');
      if (lostLow(q.w, q.wx, st.w)) reset.push('low drawdown mode');
      st.w = withParts();
    }
    if ('v' in q) { if (q.v === 'compare' || q.v === 'one') st.v = q.v; else reset.push('view'); }
    return reset;
  }
  function fillControls() {
    F.target.value = plain(st.t);
    F.limit.value = plain(st.l);
    document.querySelectorAll('input[name="kind"]').forEach(function (r) { r.checked = r.value === st.k; });
    F.dlOn.checked = st.dlOn;
    F.dl.value = st.dl ? plain(st.dl) : '';
    F.cpOn.checked = st.cpOn;
    F.cp.value = st.cp ? String(st.cp) : '';
    document.querySelectorAll('input[name="cm"]').forEach(function (r) { r.checked = r.value === st.cm; });
    F.md.value = String(st.md);
    F.mc.value = st.mc ? String(st.mc) : '';
    syncSwitches();
  }
  function syncSwitches() {
    $('#dl-box').hidden = !st.dlOn;
    $('#cp-box').hidden = !st.cpOn;
    var kd = KINDS.filter(function (x) { return x.id === st.k; })[0];
    $('#kind-note').textContent = kd ? kd.name + ': ' + kd.note.charAt(0).toLowerCase() + kd.note.slice(1) : '';
    moreCount();
  }
  // The rules under "More rules" that are on, named on the closed control.
  function moreCount() {
    var on = [];
    if (st.dlOn) on.push('daily loss limit');
    if (st.cpOn) on.push('consistency');
    if (st.md) on.push('required days to pass');
    if (st.mc) on.push('most micros');
    $('#more-n').textContent = on.length ? on.length + ' on: ' + on.join(', ') : '';
  }

  /* ---------- drawing helpers ---------- */
  function arc(cx, cy, r, a0, a1) {   // an SVG arc path from angle a0 to a1 (radians, 0 at the top, clockwise)
    var x0 = cx + r * Math.sin(a0), y0 = cy - r * Math.cos(a0), x1 = cx + r * Math.sin(a1), y1 = cy - r * Math.cos(a1);
    return 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + 'A' + r + ' ' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2);
  }
  // A ring of segments [{v, c}], gaps between segments, ticks round the outside.
  function ring(size, r, w, segs, total, ticks) {
    var cx = size / 2, out = '';
    if (ticks) for (var i = 0; i < 60; i++) {
      var a = i / 60 * 2 * Math.PI, r0 = r + w / 2 + 5, r1 = r0 + (i % 5 ? 3 : 6);
      out += '<line x1="' + (cx + r0 * Math.sin(a)).toFixed(1) + '" y1="' + (cx - r0 * Math.cos(a)).toFixed(1) + '" x2="' + (cx + r1 * Math.sin(a)).toFixed(1) + '" y2="' + (cx - r1 * Math.cos(a)).toFixed(1) + '" class="cx-tick"/>';
    }
    out += '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" class="cx-track" stroke-width="' + w + '"/>';
    if (!total) return out;
    var live = segs.filter(function (s) { return s.v > 0; }), gap = live.length > 1 ? 0.035 : 0, a0 = 0;
    live.forEach(function (s) {
      var span = s.v / total * 2 * Math.PI, a1 = a0 + span;
      if (live.length === 1) out += '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="' + s.c + '" stroke-width="' + w + '" class="cx-seg"/>';
      else if (span - gap > 0.001) out += '<path d="' + arc(cx, cx, r, a0 + gap / 2, a1 - gap / 2) + '" fill="none" stroke="' + s.c + '" stroke-width="' + w + '" class="cx-seg"/>';
      a0 = a1;
    });
    return out;
  }
  function countUp(el, to, suffix) {
    if (to === null) { el.textContent = DASH; return; }
    if (still() || !window.requestAnimationFrame) { el.textContent = to + suffix; return; }
    var t0 = null, dur = 700;
    function step(t) {
      if (t0 === null) t0 = t;
      var f = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - f, 3);
      el.textContent = Math.round(to * e) + suffix;
      if (f < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- the one-strategy view ---------- */
  var cur = null;   // the last result drawn: {rec, res, tal, rules, k}
  function legendItem(c, text, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><i style="background:' + c + '" aria-hidden="true"></i>' + text + '</li>'; }
  function rateWords(t) {
    if (clean(t)) return cleanText(t) + ' ' + CLEAN_L + '.';
    return t.fin ? shownRate(t) + '% passed: of ' + plural(t.fin, 'start that finished', 'starts that finished') + ', ' + num(t.target) + ' passed and ' +
      num(t.limit) + (t.limit === 1 ? ' was' : ' were') + ' blown.' : 'No start finished under these rules in the tested range.';
  }

  // The largest fall from a high along a record's own day paths, as tested, in whole cents. hi takes every turning
  // point as a possible high, which is how a Trailing drawdown measures a fall; eod takes only the day closes and the
  // start, which is how an End-of-day drawdown measures it (the largest fall below any start's own starting balance,
  // a Static limit's measure, is the same amount: the worst start is the one at the highest close). m is the main
  // order's paths, a the harsher order's. With no daily loss limit and no consistency rule (each changes the days
  // replayed), a loss limit above the fall for its kind cannot be hit in that order: every start's own high is one
  // of these highs. The record's max drawdown is the tester's own figure and is not measured this way, so it is
  // never given as the reason a limit was or was not hit.
  function fallOf(dp, tot) {
    var b = 0, pk = 0, pkE = 0, hi = 0, eod = 0;
    for (var i = 0; i < dp.length; i++) {
      for (var p = dp[i], z = 0; z < p.length; z++) {
        var v = b + p[z];
        if (pk - v > hi) hi = pk - v;
        if (pkE - v > eod) eod = pkE - v;
        if (v > pk) pk = v;
      }
      b += tot[i];
      if (b > pkE) pkE = b;
    }
    return { hi: hi, eod: eod };
  }
  function falls(rec) { return rec.fl || (rec.fl = { m: fallOf(rec.dp, rec.tot), a: fallOf(rec.dp2, rec.tot) }); }
  function fallFor(rec, k, kind, alt) { var f = falls(rec)[alt ? 'a' : 'm']; return (kind === 'intraday' ? f.hi : f.eod) * k; }
  function fallMost(rec, k, kind) { return Math.max(fallFor(rec, k, kind, false), fallFor(rec, k, kind, true)); }   // the larger of the two orders
  // How the chosen kind of loss limit measures a fall, and the largest the replay found that way (the harsher order's
  // beside it where it differs).
  function fallWords(rec, k, kind) {
    var a = fallFor(rec, k, kind, false), b = fallFor(rec, k, kind, true);
    return (kind === 'intraday' ? 'A trailing limit follows the highest point the account reached, open trades included: measured from such a high, the largest fall in the replay is ' :
      kind === 'eod' ? 'An end-of-day limit follows the highest day close: measured from such a close, the largest fall in the replay is ' :
      'A static limit stays where it starts: the largest fall below a starting balance in the replay is ') +
      moneyFull(a) + (b !== a ? ' (' + moneyFull(b) + ' if each trade\u2019s best point came before its worst)' : '') + '.';
  }
  // Why no start was blown, in words. A reason is given only where it is one: no daily loss limit and no consistency
  // rule, and the largest fall the replay found for the chosen kind, in both orders, below the loss limit. Otherwise
  // the plain sentence.
  function whyLine(rec, k, R) {
    if (R.dl === null && R.cp === null && fallFor(rec, k, R.kind, false) < R.l && fallFor(rec, k, R.kind, true) < R.l) {
      return 'No replay hit the loss limit of ' + money(R.l) + '. ' + fallWords(rec, k, R.kind) + ' Room left under your limit: ' + moneyFull(R.l - fallMost(rec, k, R.kind)) +
        '. That describes the test, not your account.';
    }
    return 'No replay hit the loss limit in this test.';
  }
  // Starts were blown although the loss limit is above the record's max drawdown at the multiplier: said in words,
  // with what the record's figure is and the largest fall the replay found for the chosen kind. One strategy alone:
  // a combined record's max drawdown is worked out from its own day paths.
  function overLine(rec, k, R, t) {
    var dd = times(recFig(rec).dd, k);
    if (rec.parts || !t.limit || dd === null || dd >= R.l) return '';
    return plural(t.limit, 'replay', 'replays') + ' hit the loss limit of ' + money(R.l) + ', which is above the max drawdown in this test (' + moneyFull(dd) +
      '). Max drawdown is TradingView Strategy Tester\u2019s own figure. ' +
      (R.dl === null && R.cp === null ? fallWords(rec, k, R.kind) : 'The replay applies your rules to each day\u2019s ups and downs, where a fall can be larger.');
  }
  // Where a result without a blown start begins to fail: the loss limit is lowered in whole $100, the kind and every
  // other rule kept, to the first amount at which a start is blown. A lower limit is never harder to hit, so that amount
  // is found by halving the range rather than by walking it. Nothing is added to the test: the same days, the same
  // paths. The line under such a result always gives it, and "See where it fails" sets the loss limit there.
  function ruleKey(rec, k, R) { return [rec.low ? 'low' : '', rec.id || rec.s.slug, k, R.kind, R.t, R.l, R.dl, R.cp, R.bd, R.md].join('|'); }
  var failNote = null;   // {key, text, back}: what "See where it fails" set, shown with the result it belongs to, and the limit before it
  var failLast = { key: '', f: null };
  function failFor(rec, k, R) {
    var key = ruleKey(rec, k, R);
    if (failLast.key !== key) failLast = { key: key, f: failAt(rec, k, R) };
    return failLast.f;
  }
  function failAt(rec, k, R) {
    function at(u) { return tally(run(rec, k, Object.assign({}, R, { l: u * 10000 }), false), rec.dates); }
    var a = 1, b = Math.floor((R.l - 1) / 10000), best = b >= 1 ? at(1) : null;
    if (!best || !best.limit) return null;
    while (a < b) {
      var m = Math.ceil((a + b) / 2), tm = at(m);
      if (tm.limit) { a = m; best = tm; } else b = m - 1;
    }
    return { l: a * 10000, t: best };
  }
  function seeFail() {
    var f = cur ? failFor(cur.rec, cur.k, cur.rules) : null;
    if (!f) return;
    failNote = { key: ruleKey(cur.rec, cur.k, Object.assign({}, cur.rules, { l: f.l })), back: cur.rules.l,
      text: 'At a ' + money(f.l) + ' loss limit, ' + num(f.t.limit) + ' of ' + plural(f.t.fin, 'finished replay', 'finished replays') + ' hit the limit.' };
    F.limit.value = plain(f.l);
    render(false);
    var n = $('#fail-note');
    if (n) n.focus();
  }
  function failBack() {   // the loss limit as it was before "See where it fails"
    if (!failNote || !failNote.back) return;
    F.limit.value = plain(failNote.back);
    failNote = null;
    render(false);
    var n = $('#fail-btn');
    if (n) n.focus();
  }
  function failLine(rec, k, R, h) {   // h: the harsher order's result; where that one has blown starts already, the line says it is the main order's
    if (R.l <= 10000) return '';
    var f = failFor(rec, k, R);
    return '<li id="dial-fail">' + esc(f ? (h.limit ? 'In the main result it starts to fail at a ' : 'It starts to fail at a ') + money(f.l) + ' limit: ' + num(f.t.limit) + ' of ' + num(f.t.fin) + ' blown.' :
      'No replay hit the loss limit at any amount from ' + money(R.l) + ' down to $100.') +
      (f ? ' <button type="button" class="cx-jump" id="fail-btn">See where it fails</button>' : '') + '</li>';
  }

  // The same days in random order, under every result (shuffler, above). It runs in short turns after the result is
  // drawn, so typing is never held up; a result already worked out is written at once.
  var shufRun = 0, shufLast = { key: '', text: '' };
  function drawShuf(rec, k, R, tal) {
    var go = ++shufRun, key = ruleKey(rec, k, R), el = $('#dial-shuf');
    if (!el || shufLast.key === key || tal.n < 2) return;
    setTimeout(function () {
      if (go !== shufRun) return;
      var sh = shuffler(scaled(rec, k).dp, R), list = [];
      (function turn() {
        if (go !== shufRun) return;
        var t0 = Date.now();
        while (list.length < SHUF_N && Date.now() - t0 < 14) list.push(sh.next());
        if (list.length < SHUF_N) { setTimeout(turn, 0); return; }
        shufLast = { key: key, text: shufWords(shufSum(list)) };
        el = $('#dial-shuf');
        if (el) { el.textContent = shufLast.text; el.removeAttribute('data-wait'); }
      })();
    }, 60);
  }
  function shufLine(rec, k, R, tal) {
    if (tal.n < 2) return '';
    var ok = shufLast.key === ruleKey(rec, k, R);
    return '<li id="dial-shuf"' + (ok ? '' : ' data-wait=""') + '>' + esc(ok ? shufLast.text : 'The same days in random order, ' + num(SHUF_N) + ' times: one moment\u2026') + '</li>';
  }

  // The most micros a result had open at once: each record's own figure (figures.max_contracts) times the multiplier. With
  // several strategies the figures are added up, as if each held its most at the same moment. miss: a record without one.
  function microsOf(rec, k) {
    var sum = 0, miss = 0, slugs = rec.parts || [null];
    slugs.forEach(function (p) { var c = mcOf(p ? recOf(p.key) : rec); if (c === null) miss++; else sum += c * (p ? p.k : 1); });
    return { n: miss === slugs.length ? null : sum * k, one: sum, k: k, many: slugs.length > 1, miss: miss };
  }
  function microsOver(m) { return st.mc !== null && m.n !== null && m.n > st.mc; }
  function microsLine(m) {
    if (m.n === null) return '';
    return '<li id="dial-mc">' + esc((m.many ? 'Most micros open at once: up to ' + num(m.n) + ', if each held its most at the same moment' : 'Most micros open at once in the test: ' + num(m.one)) +
      (m.k > 1 ? ' at 1\u00d7, ' + num(m.n) + ' at ' + m.k + '\u00d7' : '') + '.' +
      (st.mc !== null && !microsOver(m) ? ' Your limit: ' + num(st.mc) + '. Check the cap for each market.' : '')) + '</li>';
  }
  function overWords(m) {
    return (m.many ? 'Up to ' + num(m.n) + ' micros open at once is over your limit of ' + num(st.mc) + '. Your firm can reject orders above it, so this result may not hold.' :
      'Over your limit of ' + num(st.mc) + '. Your firm can reject orders above it, so this result does not hold.') + ' Check the cap for each market.';
  }

  // A strategy made of parts can hold several trades at once; the day paths take them one after another. What that
  // means for a Trailing limit is said under a Trailing result, and under the three kinds while another is chosen.
  function hasParts(s) { return [].concat(s.contains || [], s.also_holds || []).length > 0; }
  function trailWords(rec) {
    var ss = rec.parts ? rec.parts.map(function (p) { return stubs[p.s].s; }) : [rec.s];
    if (ss.length === 1 && !hasParts(ss[0])) return '';
    return ss.length === 1 ? ss[0].name + ' can hold several trades at once. This replay counts them one after another, so a real trailing limit can move further than shown here.' :
      'Together they can hold several trades at once. The records carry no trade times, so a real trailing limit can move further than shown here.';
  }

  // "Copy link to this result": the address holds every rule, so the link opens on the same result.
  function copyHtml(id) {
    return '<p class="cx-copy"><button type="button" class="btn btn-ghost btn-sm" data-copy="">Copy short link</button> <button type="button" class="btn btn-ghost btn-sm" data-pic="">' + (canShare() ? 'Share picture and link' : 'Copy picture') +
      '</button> <span role="status" id="' + id + '"></span></p>';
  }
  // The address to share: the short one (short.js), whose preview shows this result's picture, or the page's own where it has none.
  function shareUrl() {
    var c = window.AFT_SHORT ? window.AFT_SHORT.make(location.hash) : '';
    return c ? window.AFT_SHORT.link + c : location.href;
  }
  // A phone's own share sheet takes the picture and the link together; elsewhere the picture is copied, to be pasted.
  function canShare() {
    try { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; }
  }
  // The result as a picture, 1200 by 630: what one sees when it is posted. Drawn from the result on screen, always with the
  // words "hypothetical backtest" and the risk line. pic holds what it shows, set by render() and renderLive().
  var pic = null;
  function shortK(c) { var v = c / 100; return (v < 0 ? MINUS : '') + '$' + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toFixed(2) + 'M' : (Math.abs(v) / 1e3).toFixed(1) + 'K'); }
  function drawPic() {
    var W = 1200, H = 630, cv = document.createElement('canvas'), x = cv.getContext('2d'), P = pic, logo = new Image(), F1 = 'Archivo, Arial, sans-serif', F2 = '"IBM Plex Sans", Arial, sans-serif';
    function fit(t, px, w, max, fam) { var z = px; x.font = w + ' ' + z + 'px ' + fam; while (z > 12 && x.measureText(t).width > max) { z--; x.font = w + ' ' + z + 'px ' + fam; } return z; }
    function text(t, a, b, px, w, c, max, fam, al) { fit(t, px, w, max || 2000, fam || F2); x.fillStyle = c; x.textAlign = al || 'left'; x.textBaseline = 'alphabetic'; x.fillText(t, a, b); }
    function box(a, b, w, h, fill, edge) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, 12); else x.rect(a, b, w, h); x.fillStyle = fill; x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 1.5; x.stroke(); } }
    var ready = [new Promise(function (ok) { logo.onload = logo.onerror = ok; logo.src = '/assets/aft-logo-nav.png'; })];
    if (document.fonts && document.fonts.load) ['800 40px Archivo', '600 20px "IBM Plex Sans"', '400 20px "IBM Plex Sans"'].forEach(function (f) { ready.push(document.fonts.load(f).catch(function () { })); });
    return Promise.all(ready).then(function () {
      cv.width = W; cv.height = H;
      var bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#141a33'); bg.addColorStop(0.5, '#0c0e17'); bg.addColorStop(1, '#0a0b12'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
      if (logo.naturalWidth) x.drawImage(logo, 44, 30, 52 * logo.naturalWidth / logo.naturalHeight, 52);
      box(W - 44 - 300, 34, 300, 44, 'rgba(225,25,30,.12)', '#ff5257'); text('HYPOTHETICAL BACKTEST', W - 44 - 150, 63, 20, 800, '#ffffff', 270, F1, 'center');
      text(P.title, 44, 138, 42, 800, '#ffffff', W - 88, F1); text(P.sub, 44, 172, 21, 400, '#a9afc6', W - 88);
      var n = P.legs.length, rh = Math.min(56, 330 / n), y0 = 200;
      P.legs.forEach(function (g, i) {
        var y = y0 + i * rh; box(44, y, 390, rh - 8, 'rgba(255,255,255,.045)');
        x.fillStyle = LCOL[i]; x.fillRect(44, y + 8, 5, rh - 24);
        text(g.name, 64, y + rh / 2 + 3, 23, 600, '#ffffff', 190); text(g.size, 420, y + rh / 2 + 3, 19, 600, '#c9d0ff', 160, F2, 'right');
      });
      var two = !!P.days, hb = two ? 86 : 98, y1 = 200 + hb + 8, y2 = y1 + 70, top = two ? y2 + 70 : y1 + 80, ht = 522 - top;   // a second row of small figures takes its room from the chart
      function small(g, i, y, h) { var a = 458 + i * 236; box(a, y, 224, h, 'rgba(255,255,255,.035)'); text(g[0], a + 16, y + (two ? 23 : 26), 16, 400, '#a9afc6', 194); text(g[1], a + 16, y + (two ? 49 : 55), 23, 600, g[2] || '#ffffff', 194); }
      P.big.forEach(function (g, i) { var a = 458 + i * 236; box(a, 200, 224, hb, 'rgba(255,255,255,.055)', i ? null : 'rgba(142,160,255,.55)'); text(g[0], a + 16, two ? 227 : 230, 18, 400, '#a9afc6', 194); text(g[1], a + 16, two ? 267 : 274, 34, 800, g[2] || '#ffffff', 194, F1); });
      P.small.forEach(function (g, i) { small(g, i, y1, two ? 62 : 70); });
      if (two) P.days.forEach(function (g, i) { small(g, i, y2, 62); });
      box(458, top, 696, ht, 'rgba(0,0,0,.32)');
      if (P.line) {   // the balance after each day
        var v = [0].concat(P.line), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), sp = hi - lo || 1;
        x.beginPath(); v.forEach(function (q, i) { var a = 474 + 664 * i / (v.length - 1), b = 508 - (ht - 28) * (q - lo) / sp; if (i) x.lineTo(a, b); else x.moveTo(a, b); });
        x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.lineJoin = 'round'; x.shadowColor = 'rgba(142,160,255,.9)'; x.shadowBlur = 12; x.stroke(); x.shadowBlur = 0;
        text('Balance after each trading day', 476, top + 22, 15, 400, '#8d94ad', 300);
      }
      text(P.foot || 'Hypothetical backtest, not live trading. Past results do not guarantee future results. Futures trading involves substantial risk of loss.', 44, 562, 17, 400, '#a9afc6', W - 88);
      text(shareUrl().replace(/^https?:\/\//, ''), 44, 602, 23, 600, '#8ea0ff', W - 88);
      return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('no picture')); }, 'image/png'); });
    });
  }
  function sharePic(btn) {
    var out = btn.parentNode.querySelector('[role="status"]'), name = 'aft-backtest-result.png';
    function say(t) { if (out) out.textContent = t; }
    function save(b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); say('Picture saved. Post it with the link.'); }
    if (!pic) return;
    var made = drawPic();
    if (canShare()) {
      made.then(function (b) { return navigator.share({ files: [new File([b], name, { type: 'image/png' })], text: pic.title + ' (hypothetical backtest) ' + shareUrl() }).then(function () { say('Shared.'); }, function (e) { if (!e || e.name !== 'AbortError') save(b); }); }).catch(function () { say('The picture could not be made.'); });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ 'image/png': made })]).then(function () { say('Picture copied. Paste it into your post.'); }, function () { made.then(save, function () { say('The picture could not be made.'); }); });
    else made.then(save, function () { say('The picture could not be made.'); });
  }
  function copyLink(btn) {
    var out = btn.parentNode.querySelector('[role="status"]'), url = shareUrl();
    function say(ok) { if (out) out.textContent = ok ? 'Link copied.' : 'Copy it from the address bar.'; }
    function byHand() {
      var t = document.createElement('textarea'), ok = false;
      t.value = url; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(t);
      btn.focus({ preventScroll: true });
      say(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { say(true); }, byHand);
    else byHand();
  }

  function drawDial(tal, h, kind) {
    var hs = harshShows(tal, h, kind), cl = clean(tal), none = tal.limit === 0 && tal.n > 0, rec = cur.rec, k = cur.k, R = cur.rules;
    var alt = ringWords(tal) + ' ' + avgText(tal) + '.' + (hs ? ' ' + harshLine(tal, h) : '');
    var segs = segsOf(tal), key = ruleKey(rec, k, R), over = overLine(rec, k, R, tal), mc = microsOf(rec, k), big = microsOver(mc), tw = kind === 'intraday' ? trailWords(rec) : '';
    if (failNote && failNote.key !== key) failNote = null;
    // Over the most micros the account allows: that stands first and the ring is gray. No start blown: the sentence that
    // says why leads, above the ring (on a wide card at the head of the right column), so the count is read with it. The ring stands with its three counts and the
    // time; beside it, under it on a phone, what the result does not say by itself (where it fails, the days in other
    // orders, the micros, the trades held together) and the link to it.
    $('#dial').innerHTML =
      (big ? '<p class="cx-over" id="dial-cap">' + esc(overWords(mc)) + '</p>' : '') +
      '<div class="cx-d2' + (none ? ' has-why' : '') + '">' + (none ? '<p class="cx-why cx-why-lead" id="dial-why">' + esc(whyLine(rec, k, R)) + '</p>' : '') +
      '<div class="cx-d-ring"><div class="cx-dial' + (cl ? ' is-cnt' : '') + (big ? ' is-over' : '') + '"><svg viewBox="0 0 240 240" role="img" aria-label="' + esc(alt) + '"><defs><filter id="cx-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
      '<g class="cx-glow" filter="url(#cx-glow)">' + ring(240, 92, 14, segs, tal.n, false) + '</g>' +
      ring(240, 92, 14, segs, tal.n, true) + '</svg>' +
      '<div class="cx-dial-mid" aria-hidden="true"><b class="cx-big' + (cl ? ' is-cnt' : '') + '" id="big">' + (cl ? cleanText(tal) : rateText(tal)) + '</b><span>' + (cl ? CLEAN_L : 'passed') + '</span></div></div>' +
      '<p class="cx-must cx-must-dial">' + MUST + '</p>' +
      '<ul class="cx-legend cx-dial-leg cx-out-leg" id="dial-leg" aria-hidden="true">' +
        legendItem(cl ? COL.none : COL.target, 'Passed <b data-n="target">' + num(tal.target) + '</b>') +
        legendItem(COL.limit, 'Blown <b data-n="limit">' + num(tal.limit) + '</b>') +
        legendItem(COL.open, 'In progress <b data-n="open">' + num(tal.open) + '</b>') + '</ul>' +
      '<p class="cx-avg" id="dial-avg">' + esc(avgText(tal)) + '</p>' +
      (hs ? '<p class="cx-harsh" id="dial-harsh">' + esc(harshLine(tal, h)) + '</p>' : '') + '</div><div class="cx-d-say">' +
      (failNote ? '<p class="cx-failn" id="fail-note" tabindex="-1">' + esc(failNote.text) + ' <button type="button" class="cx-jump" id="fail-back">Back to ' + money(failNote.back) + '</button></p>' : '') +
      '<ul class="cx-facts">' + (over ? '<li id="dial-over">' + esc(over) + '</li>' : '') + (none ? failLine(rec, k, R, h) : '') + shufLine(rec, k, R, tal) +
        (tal.n > 1 ? '<li id="dial-win">These ' + num(tal.n) + ' starts are ' + num(tal.n) + ' windows of the same backtest days, not ' + num(tal.n) + ' independent tests.</li>' : '') +
        microsLine(mc) + (tw ? '<li id="dial-trail">' + esc(tw) + '</li>' : '') + '</ul>' +
      copyHtml('copy-one') + '</div></div>';
    var dial = $('#dial .cx-dial');
    if (!still() && tal.fin) { dial.classList.add('is-in'); requestAnimationFrame(function () { requestAnimationFrame(function () { dial.classList.remove('is-in'); }); }); }
    if (!cl) countUp($('#big'), shownRate(tal), '%');
    drawShuf(rec, k, R, tal);
  }

  function drawTrio(rec, k, rules) {
    $('#trio').innerHTML = KINDS.map(function (kd) {
      var on = kd.id === rules.kind, r = on && cur ? cur.res : run(rec, k, Object.assign({}, rules, { kind: kd.id }), false), t = on && cur ? cur.tal : tally(r, rec.dates);
      var h = on && cur ? cur.tal2 : runHarsh(rec, k, Object.assign({}, rules, { kind: kd.id })), hs = harshShows(t, h, kd.id);
      var words = kd.name + ': ' + rateWords(t) + (t.open ? ' ' + notCounted(t) : '') + ' ' + avgText(t) + '.' + (hs ? ' ' + harshLine(t, h) : '');
      return '<button type="button" class="cx-mini' + (on ? ' is-on' : '') + '" data-kind="' + kd.id + '" aria-pressed="' + on + '" aria-label="' + esc(words) + '">' +
        '<svg viewBox="0 0 120 120" aria-hidden="true">' + ring(120, 44, 9, segsOf(t), t.n, false) +
        (clean(t) ? '<text x="60" y="65" text-anchor="middle" class="cx-mini-p is-cnt">' + cleanText(t) + '</text></svg>' :
          '<text x="60" y="66" text-anchor="middle" class="cx-mini-p">' + rateText(t) + '</text></svg>') +
        '<span class="cx-mini-k">' + esc(kd.name) + '</span>' +
        '<span class="cx-mini-n">' + (t.fin ? num(t.target) + ' passed of ' + num(t.fin) + ' finished' : 'none finished') + '</span>' +
        '<span class="cx-mini-n">' + (t.avgC === null ? 'Average ' + DASH : 'Average ' + plural(t.avgC, 'day', 'days')) + '</span>' +
        (hs ? '<span class="cx-mini-n cx-harsh-s">' + esc(harshShort(h)) + '</span>' : '') + '</button>';
    }).join('');
    $('#trio').classList.toggle('is-over', microsOver(microsOf(rec, k)));
    var tw = rules.kind === 'intraday' ? '' : trailWords(rec), tn = $('#trio-n');   // under Trailing it stands under the ring
    tn.hidden = !tw;
    tn.textContent = tw ? 'Trailing drawdown: ' + tw : '';
  }

  // Every start: one thin line per start day, balance after each trading day, coloured by how it ended.
  // the screen's dots for one CSS pixel of an element: the page's zoom, and the enlargement of the whole page on a wide screen
  function sharp(el) { return (window.devicePixelRatio || 1) * (el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1); }
  var lineAnim = 0;
  function drawLines(animate) {
    if (!cur) return;
    var box = $('#lines'), cv = $('#lines-c'), res = cur.res, R = cur.rules, n = res.code.length;
    var W = box.clientWidth, H = W < 560 ? 250 : 320, dpr = sharp(box);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var ctx = cv.getContext('2d');
    var maxLen = 1, lo = -R.l, hi = R.t, i, j;
    for (i = 0; i < n; i++) {
      var p = res.paths[i];
      if (p.length - 1 > maxLen) maxLen = p.length - 1;
      for (j = 0; j < p.length; j++) { if (p[j] < lo) lo = p[j]; if (p[j] > hi) hi = p[j]; }
    }
    var span = hi - lo || 1; lo -= span * 0.06; hi += span * 0.06; span = hi - lo;
    var padL = 54, padR = 10, padT = 12, padB = 24, w = W - padL - padR, h = H - padT - padB;
    function X(d) { return padL + w * d / maxLen; }
    function Y(v) { return padT + h * (1 - (v - lo) / span); }
    // the middle start by ending balance (the median start)
    var idx = []; for (i = 0; i < n; i++) idx.push(i);
    idx.sort(function (a, b) { var pa = res.paths[a], pb = res.paths[b]; return (pa[pa.length - 1] - pb[pb.length - 1]) || (a - b); });
    var mid = idx[(n - 1) >> 1];
    cur.mid = mid;
    var t0 = null, dur = (animate && !still()) ? 1000 : 0, go = ++lineAnim;
    function frame(t) {
      if (go !== lineAnim) return;
      if (t0 === null) t0 = t;
      var f = dur ? Math.min(1, (t - t0) / dur) : 1, upto = f * maxLen;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // the grid, the zero line, the target and the starting loss limit
      ctx.font = '12px "IBM Plex Sans", Arial, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
      for (var g = 1; g < 6; g++) { var gx = padL + w * g / 6; ctx.beginPath(); ctx.moveTo(gx + 0.5, padT); ctx.lineTo(gx + 0.5, padT + h); ctx.stroke(); }
      var said = [];   // a label too close to one already written is left out; its line stays
      function hline(v, colr, dash, label) {
        var y = Math.round(Y(v)) + 0.5;
        ctx.setLineDash(dash); ctx.strokeStyle = colr; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + w, y); ctx.stroke(); ctx.setLineDash([]);
        if (said.some(function (z) { return Math.abs(z - y) < 13; })) return;
        said.push(y);
        ctx.fillStyle = colr; ctx.textAlign = 'right'; ctx.fillText(label, padL - 6, y);
      }
      hline(R.t, COL.target, [5, 4], money(R.t));
      hline(-R.l, COL.limit, [5, 4], money(-R.l));
      hline(0, 'rgba(216,219,230,0.45)', [], '$0');
      ctx.textAlign = 'left'; ctx.fillStyle = '#9a9fb3'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('Day 0', padL, H - 6);
      ctx.textAlign = 'right'; ctx.fillText('Day ' + maxLen, padL + w, H - 6);
      // the lines: the unfinished (quiet) and the limits first, the reached on top, the middle start last
      ctx.lineWidth = n > 150 ? 1 : 1.4;
      [2, 1, 0].forEach(function (c) {
        ctx.globalAlpha = c === 2 ? (n > 150 ? 0.32 : 0.45) : (n > 150 ? 0.42 : 0.6);
        ctx.strokeStyle = COL[OUT[c]];
        ctx.beginPath();
        for (var s = 0; s < n; s++) {
          if (res.code[s] !== c || s === mid) continue;
          var q = res.paths[s];
          ctx.moveTo(X(0), Y(0));
          for (var d = 1; d < q.length && d - 1 < upto; d++) {
            var dd = Math.min(d, upto);
            ctx.lineTo(X(dd), Y(q[d - 1] + (q[d] - q[d - 1]) * (dd - (d - 1))));
          }
        }
        ctx.stroke();
      });
      ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.strokeStyle = COL.mid;
      ctx.shadowColor = 'rgba(255,255,255,0.55)'; ctx.shadowBlur = 8;
      var m = res.paths[mid]; ctx.beginPath(); ctx.moveTo(X(0), Y(0));
      for (var e = 1; e < m.length && e - 1 < upto; e++) { var ee = Math.min(e, upto); ctx.lineTo(X(ee), Y(m[e - 1] + (m[e] - m[e - 1]) * (ee - (e - 1)))); }
      ctx.stroke(); ctx.shadowBlur = 0;
      if (f < 1) requestAnimationFrame(frame);
    }
    if (dur) requestAnimationFrame(frame); else frame(0);
    var tal = cur.tal, mcode = OUT[res.code[mid]];
    var kindWord = R.kind === 'fixed' ? 'the loss limit' : 'the loss limit where it starts';
    $('#lines-sub').textContent = 'One line per start day: the balance after each trading day, to the day it ended. The dashed lines are the target and ' + kindWord + '.';
    cv.setAttribute('aria-label', 'Every start drawn: ' + plural(n, 'line', 'lines') + ', one per start day, from $0 to its end. ' +
      num(tal.target) + ' passed (reached the target line at ' + money(R.t) + '), ' + num(tal.limit) + ' blown and ' + num(tal.open) + ' in progress when the test ended. ' +
      'The longest runs ' + plural(maxLen, 'trading day', 'trading days') + '. The highlighted middle start, by ending balance, began on ' + day(cur.rec.d.days[mid][0]) + ' and ' +
      (mcode === 'target' ? 'passed after ' + plural(calDays(cur.rec.dates, mid, res.len[mid]), 'day', 'days') : mcode === 'open' ? 'was still in progress when the test ended, ' + plural(calDays(cur.rec.dates, mid, res.len[mid]), 'day', 'days') + ' later' : 'was blown after ' + plural(calDays(cur.rec.dates, mid, res.len[mid]), 'day', 'days')) + '.');
    $('#lines-legend').innerHTML = legendItem(COL.target, WORDS.target) + legendItem(COL.limit, WORDS.limit) + legendItem(COL.open, WORDS.open) +
      legendItem(COL.mid, 'The middle start, began ' + esc(day(cur.rec.d.days[mid][0])), 'is-mid');
  }

  // The trading days in calendar order: weeks as rows, Monday to Friday as columns (and a weekend column when traded).
  // One square per tested trading day, coloured by what happened that day under the chosen rules: red where
  // accounts were blown (the account loss limit breached; the count is the starts whose end, start + length - 1, is that
  // day, so the red counts add up to the Blown total), yellow where the daily loss limit stopped trading and none was
  // blown (only while one is set; red wins), green for neither; a blue dot where the consistency cap stopped trading
  // (only while the rule is on; stop code 2). Nothing here names a daily loss limit while none is set.
  function calWords(R, cap) {
    var w = 'Each colored square is one trading day in the test, colored by what happened that day: red, accounts were blown that day (the number in the square is how many); green, none was.';   // 'colored'; the plain squares are named last
    if (R.dl !== null) w += ' Yellow: the daily loss limit stopped trading that day and no account was blown.';
    if (cap !== null) w += ' A blue dot: the day\u2019s profit reached the consistency cap of ' + money(cap) + ', so trading stopped for the day.';
    return w + ' A plain square had no closed trade.';
  }
  function drawCals() {
    var d = cur.rec.d, res = cur.res, by = {}, on = {};
    var R = cur.rules, cap = capOf(R), dlOn = R.dl !== null, stop = res.days.stop, blown = new Int32Array(res.code.length), s0;
    for (s0 = 0; s0 < res.code.length; s0++) if (res.code[s0] === 1) blown[s0 + res.len[s0] - 1]++;
    var capWords = cap === null ? '' : 'Consistency cap reached: trading stopped that day at ' + money(cap);
    d.days.forEach(function (e, i) { by[e[0]] = i; on[new Date(e[0] + 'T00:00:00Z').getUTCDay()] = 1; });
    var cols = [1, 2, 3, 4, 5];
    if (on[0]) cols.unshift(0);
    if (on[6]) cols.push(6);
    var start = cols[0], DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var first = d.days[0][0], last = d.days[d.days.length - 1][0], from = (d.test || {}).window_from, to = (d.test || {}).window_to;
    var y = Number(first.slice(0, 4)), mo = Number(first.slice(5, 7)) - 1, html = '';
    function cell(dt, m) {
      if (dt.getUTCMonth() !== m) return '<td class="is-pad"></td>';
      var k = dt.toISOString().slice(0, 10);
      // a day the record holds is drawn whatever the window says: a trade closed after 18:00 New York on the window's
      // last date belongs to the next session day, which the record lists
      if (!(k in by)) {
        if ((from && k < from) || (to && k > to)) return '<td class="is-out"><span class="bx-vh">' + esc(day(k)) + ': outside the test</span></td>';
        return '<td><span class="bx-vh">' + esc(day(k)) + ': no trade closed</span></td>';
      }
      var i = by[k], b = blown[i], dly = dlOn && stop[i] === 1, cm = cap !== null && stop[i] === 2;
      var c = b ? 'blown' : dly ? 'daily' : 'clear';
      var words = day(k) + ': ' + (b ? plural(b, 'account blown', 'accounts blown') + (dly ? '; the daily loss limit also stopped trading that day' : '') :
        dly ? 'the daily loss limit stopped trading that day; no account blown' : 'no account blown');
      if (cm) words += '. ' + capWords;
      return '<td class="is-' + c + (cm ? ' has-cm' : '') + '" title="' + esc(words) + '"' + (b ? ' data-blown="' + b + '"' : '') + '><i aria-hidden="true">' + dt.getUTCDate() + '</i>' +
        (b ? '<b class="cx-bn" aria-hidden="true">' + b + '</b>' : '') +   // the count, shown without hover
        (cm ? '<b class="cx-cm" aria-hidden="true"></b>' : '') + '<span class="bx-vh">' + esc(words) + '</span></td>';
    }
    while (y * 12 + mo <= Number(last.slice(0, 4)) * 12 + Number(last.slice(5, 7)) - 1) {
      var f = new Date(Date.UTC(y, mo, 1)), l = new Date(Date.UTC(y, mo + 1, 0));
      var wk = new Date(f.getTime() - ((f.getUTCDay() - start + 7) % 7) * DAY_MS), rows = '';
      while (wk <= l) {
        var cells = '', inM = false;
        cols.forEach(function (c) { var dt = new Date(wk.getTime() + ((c - start + 7) % 7) * DAY_MS); if (dt.getUTCMonth() === mo) inM = true; cells += cell(dt, mo); });
        if (inM) rows += '<tr>' + cells + '</tr>';
        wk = new Date(wk.getTime() + 7 * DAY_MS);
      }
      html += '<table class="cx-cal"><caption>' + MONTH[mo] + ' ' + y + '</caption><thead><tr>' +
        cols.map(function (c) { return '<th scope="col" abbr="' + DOWL[c] + '"><span aria-hidden="true">' + DOW[c] + '</span><span class="bx-vh">' + DOWL[c] + '</span></th>'; }).join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table>';
      mo++; if (mo > 11) { mo = 0; y++; }
    }
    $('#cals').innerHTML = html;
    $('#cal-sub').textContent = calWords(R, cap);
    $('#cal-legend').innerHTML = legendItem(COL.target, 'No account blown') + legendItem(COL.limit, 'Accounts blown that day') +
      (dlOn ? legendItem(COL.daily, 'Daily loss limit stopped trading that day') : '') + (cap === null ? '' : legendItem(COL.cons, esc(capWords), 'is-cm'));
  }

  function bar(v, max, c) {
    var w = max ? Math.max(v ? 2 : 0, 100 * v / max) : 0;
    return '<svg class="cx-bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="0" width="100" height="10" rx="0" class="cx-bar-bg"/>' +
      '<rect x="0" y="0" width="' + w.toFixed(2) + '" height="10" fill="' + c + '"/></svg>';
  }
  // The days a daily loss limit or a consistency rule stopped, and what the best-day rule held back; shown only when one
  // of them is on.
  function drawStops(tal, R, rec, k) {
    var el = $('#stops'), pair = $('#pair'), html = '', lines = '', words = [];
    if (R.dl === null && R.cp === null && R.bd === null) { el.hidden = true; el.innerHTML = ''; pair.classList.add('is-one'); return; }
    if (R.dl !== null || R.cp !== null) {
      if (R.dl !== null) lines += '<li><span class="cx-bl">Daily loss limit</span>' + bar(tal.sd, tal.n, '#8ea0ff') + '<b data-n="sd">' + num(tal.sd) + '</b></li>';
      if (R.cp !== null) lines += '<li><span class="cx-bl">Consistency rule</span>' + bar(tal.sc, tal.n, '#8ea0ff') + '<b data-n="sc">' + num(tal.sc) + '</b></li>';
      if (R.dl !== null) words.push('The daily loss limit stopped trading on ' + num(tal.sd) + ' of ' + plural(tal.n, 'tested day', 'tested days') + '.');
      if (R.cp !== null) words.push('The consistency rule stopped trading on ' + num(tal.sc) + ' of ' + plural(tal.n, 'tested day', 'tested days') + '.');
      words.push('A stopped day ends at that amount; the account trades again the next day.');
      html += '<h3 class="cx-h3">Days stopped early</h3>' + words.map(function (s) { return '<p class="cx-sub-l">' + esc(s) + '</p>'; }).join('') +
        '<p class="cx-sub-l cx-by-hand">The replay does this by itself. The bot does not: something has to stop it, such as a <a href="../setup/copy-trading/#monitor-1">CrossTrade monitor</a> on that account (Pro plan). It may have to be started again by hand, and it can close a trade later than the exact amount.</p>' +
        '<ul class="cx-bars" aria-hidden="true">' + lines + '</ul>';
    }
    if (R.bd !== null) {
      var h = tal.held, held = h[0] + h[1] + h[2], at = tal.target + h[1] + h[2];   // at: every start that stood at the target at least once
      var off = tally(run(rec, k, Object.assign({}, R, { bd: null }), false), rec.dates), then = [];
      if (h[0]) then.push(num(h[0]) + ' passed later');
      if (h[1]) then.push(num(h[1]) + (h[1] === 1 ? ' was blown' : ' were blown'));
      if (h[2]) then.push(num(h[2]) + (h[2] === 1 ? ' was' : ' were') + ' still in progress when the test ended');
      words = !at ? ['No start reached the target, so the rule had nothing to hold back.'] :
        !held ? ['At the target, none of the ' + plural(at, 'start', 'starts') + ' had one day above ' + R.bd + '% of its total profit. The rule changed nothing.'] :
        ['At the target, ' + num(held) + ' of ' + plural(at, 'start', 'starts') + ' had one day above ' + R.bd + '% of its total profit. ' + (held === 1 ? 'It' : 'They') + ' traded on: ' + listOf(then) + '.',
          'Average with the rule: ' + (tal.avgC === null ? DASH : plural(tal.avgC, 'day', 'days')) + '; without it: ' + (off.avgC === null ? DASH : num(off.avgC)) + '.'];
      html += '<h3 class="cx-h3' + (html ? ' cx-h3-2' : '') + '">The best day and the consistency rule</h3>' + words.map(function (s, i) { return '<p class="cx-sub-l" id="bd-' + i + '">' + esc(s) + '</p>'; }).join('');
    }
    el.innerHTML = html;
    el.hidden = false;
    pair.classList.remove('is-one');
  }
  function drawHist(tal) {
    var el = $('#hist');
    if (!tal.reach.length) {
      el.innerHTML = '<h3 class="cx-h3">How long to the target</h3><p class="cx-sub-l">No start passed under these rules.</p>';
      return;
    }
    var r = tal.reachC, mx = r[r.length - 1], bw = Math.max(1, Math.ceil(mx / 30)), nb = Math.ceil(mx / bw), cnt = [], i, top = 0;
    for (i = 0; i < nb; i++) cnt.push(0);
    r.forEach(function (v) { cnt[Math.min(nb - 1, Math.floor((v - 1) / bw))]++; });
    cnt.forEach(function (c) { if (c > top) top = c; });
    var W = 300, H = 100, gw = W / nb, svg = '';
    cnt.forEach(function (c, k) {
      var hh = top ? H * c / top : 0;
      svg += '<rect x="' + (k * gw + gw * 0.12).toFixed(2) + '" y="' + (H - hh).toFixed(2) + '" width="' + (gw * 0.76).toFixed(2) + '" height="' + hh.toFixed(2) + '" fill="' + COL.target + '" fill-opacity=".8"/>';
    });
    var mxX = (tal.medianC - 0.5) / (nb * bw) * W;
    svg += '<line x1="' + mxX.toFixed(2) + '" x2="' + mxX.toFixed(2) + '" y1="0" y2="' + H + '" class="cx-med" vector-effect="non-scaling-stroke"/>';
    var alt = 'Days to the target for the ' + plural(r.length, 'start', 'starts') + ' that passed: the fastest ' + daysWords(r[0]) + ', the median ' + daysWords(tal.medianC) +
      ', the average ' + daysWords(tal.avgC) + ', the slowest ' + daysWords(mx) + '. Each bar is ' + (bw === 1 ? 'one day' : bw + ' days') + '.';
    el.innerHTML = '<h3 class="cx-h3">How long to the target</h3><p class="cx-sub-l">Days from the start day to the target, both counted, for the ' + plural(r.length, 'start', 'starts') + ' that passed.</p>' +
      '<svg class="cx-hist" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(alt) + '">' + svg + '</svg>' +
      '<div class="cx-hax" aria-hidden="true"><span>1</span><span>' + (nb * bw) + ' days</span></div>' +
      '<dl class="cx-stats cx-st4"><div><dt>Fastest</dt><dd>' + daysWords(r[0]) + '</dd></div><div><dt>Median</dt><dd>' + daysWords(tal.medianC) + '</dd></div>' +
      '<div><dt>Average</dt><dd id="hist-avg">' + daysWords(tal.avgC) + '</dd></div><div><dt>Slowest</dt><dd>' + daysWords(mx) + '</dd></div></dl>';
  }
  function drawWL(rec, k) {
    var sc = scaled(rec, k), w = 0, l = 0, z = 0, bi = 0, wi = 0;
    sc.tot.forEach(function (v, i) { if (v > 0) w++; else if (v < 0) l++; else z++; if (v > sc.tot[bi]) bi = i; if (v < sc.tot[wi]) wi = i; });
    var n = sc.tot.length, alt = plural(w, 'winning day', 'winning days') + ' and ' + plural(l, 'losing day', 'losing days') + (z ? ' and ' + plural(z, 'day', 'days') + ' at $0' : '') + ' in the tested range.';
    $('#wl').innerHTML = '<h3 class="cx-h3">Winning and losing days</h3>' +
      '<p class="cx-sub-l">In the tested range' + (k > 1 ? ', every day multiplied by ' + k : ', as tested') + '.</p>' +
      '<svg class="cx-split" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="' + esc(alt) + '">' +
      '<rect x="0" y="0" width="' + (100 * w / n).toFixed(3) + '" height="10" fill="' + COL.target + '"/>' +
      '<rect x="' + (100 * (w + z) / n).toFixed(3) + '" y="0" width="' + (100 * l / n).toFixed(3) + '" height="10" fill="' + COL.limit + '"/></svg>' +
      '<dl class="cx-stats cx-wl"><div><dt>Winning days</dt><dd class="bx-pos">' + w + '</dd></div><div><dt>Losing days</dt><dd class="bx-neg">' + l + '</dd></div>' +
      '<div><dt>Best day</dt><dd><span class="bx-pos">' + moneyFull(sc.tot[bi], true) + '</span><small>' + esc(day(rec.d.days[bi][0])) + '</small></dd></div>' +
      '<div><dt>Worst day</dt><dd><span class="' + (sc.tot[wi] < 0 ? 'bx-neg' : '') + '">' + moneyFull(sc.tot[wi], true) + '</span><small>' + esc(day(rec.d.days[wi][0])) + '</small></dd></div></dl>';
  }

  function capFor(d) {
    var t = d.test || {}, cap = [d.label && d.label.text ? d.label.text : 'Hypothetical backtest'];
    if (t.window_from && t.window_to) cap.push(day(t.window_from) + ' to ' + day(t.window_to));
    if (t.commission && t.slippage) cap.push('after commission and slippage'); else if (t.commission) cap.push('after commission');
    return cap.join(' · ');
  }

  /* ---------- the record as tested and at the chosen multiple ---------- */
  // half() and retPct() are copied verbatim from bots.js, which this page does not load, so the return
  // on drawdown here is the same whole percentage the plan cards and the Strategy Library show ("5,319%"). Change both together.
  function half(n, d) { var k = Math.pow(10, d); return (Math.round((n + Number.EPSILON * Math.abs(n)) * k) / k).toFixed(d); }
  function retPct(net, cap) {
    if (typeof net !== 'number' || typeof cap !== 'number' || !(cap > 0)) return null;
    var v = net / cap * 100, r = Number(half(Math.abs(v), 0));
    return { v: v, t: (v < 0 && r > 0 ? '-' : '') + r.toLocaleString('en-US') + '%' };
  }
  function recFig(rec) {   // the record's own figures in whole cents; return on drawdown as the site's whole percentage
    var f = (rec.d && rec.d.figures) || {}, r = retPct(f.net_profit_usd, f.max_drawdown_usd);
    function c(v) { return typeof v === 'number' && isFinite(v) ? cents(v) : null; }
    return { net: c(f.net_profit_usd), dd: c(f.max_drawdown_usd), mon: c(f.monthly_profit_usd), rod: r ? r.t : null };
  }
  function times(c, k) { return c === null ? null : c * k; }
  function amt(c, signed) { return c === null ? DASH : moneyFull(c, signed); }
  function tone(c) { return c === null || c === 0 ? '' : (c > 0 ? 'bx-pos' : 'bx-neg'); }
  // The closed picker shows the strategy's name only (and its Coming soon mark) as the select's own
  // text; the open list keeps name, return on drawdown and max drawdown (optText). An earlier version laid a label over the select and hid the select's
  // text with -webkit-text-fill-color, which draws two offset copies wherever that is not honoured (forced colours, some
  // engines). A later one lengthened every option when the list opened and shortened the chosen one on
  // change or blur; a list closed without a choice (Escape, a tap on the chosen option, a tap outside) fired neither, so the
  // closed box kept the long text, cut. Now the chosen option's own text is always the name, open or closed, and every other
  // option keeps name, return on drawdown and max drawdown; nothing depends on knowing when the list opens or closes. The chosen
  // strategy's figures are in the record panel under the picker.
  function pickName(rec) { return rec.s.name + (rec.s.coming_soon === true ? ' (Coming soon)' : ''); }
  // Every picker lists every strategy. At low drawdown each shows the figures of its low drawdown record, and one without
  // such a record says so; choosing it puts the size back to 1x.
  var NO_LOW = ' (no low drawdown record)';
  // A picker's strategies, under each market's heading while it holds several markets.
  function groupOpts(slugs, z, chosen) {
    return MKTS.map(function (m) {
      var a = slugs.filter(function (x) { return mktOf(known(x)) === m; });
      return !a.length ? '' : (a.length === slugs.length ? '' : '<optgroup label="' + m + '">') + a.map(function (x) {
        var no = STD.gone[x] === true, r = known(x, zLow(z) ? LOW : STD), t = no ? stubs[x].s.name + ' (no record)' : x === chosen ? pickName(stubs[x]) : r ? optText(r) : stubs[x].s.name + NO_LOW;
        return '<option value="' + esc(x) + '"' + (x !== chosen && no ? ' disabled' : '') + '>' + esc(t) + '</option>';
      }).join('') + (a.length === slugs.length ? '' : '</optgroup>');
    }).join('');
  }
  function optText(rec) {
    var g = recFig(rec), s = rec.s;
    return s.name + (s.coming_soon === true ? ' (Coming soon)' : '') + (g.rod ? ' \u00b7 Return on drawdown ' + g.rod : '') + (g.dd !== null ? ' \u00b7 Max drawdown ' + moneyFull(g.dd) : '');
  }
  // The two amounts, and what each measures. The record's max drawdown is the tester's own figure and is not measured
  // the way the replay applies the chosen kind of loss limit, so no verdict is drawn from it: beside it stands the
  // largest fall the replay found for that kind (fallWords; left out while a daily loss limit or a consistency rule
  // changes the days replayed), and the replay says how many accounts were blown.
  function limitLine(rec, k) {
    var x = times(recFig(rec).dd, k), lim = readMoney(F.limit.value);
    if (x === null) return '';
    var own = (rec.parts ? 'Their max drawdown together' : 'Max drawdown in the test ' + (rec.low ? 'in low drawdown mode' : '') + (rec.low && k === 1 ? '' : (rec.low ? ', ' : '') + 'at ' + k + '\u00d7')) + ': ' + moneyFull(x) + (rec.parts ? '' : ', TradingView Strategy Tester\u2019s own figure');
    // Until the rules are someone's (asked), the loss limit in the box is an example and no replay is on screen: the line
    // gives the record's own figure and nothing about a limit, a fall or a result.
    if (!asked) return own + '.';
    return own +
      '; your loss limit: ' + (lim.err ? DASH : money(lim.c)) + '. ' + (st.dlOn || (st.cpOn && st.cm === 'stop') ? '' : fallWords(rec, k, st.k) + ' ') +
      'The replay shows how many accounts were blown.';
  }
  // Under the Loss limit box they are about (index.html #lim-line); none in the compare view.
  function drawLim() {
    var el = $('#lim-line'), ll = st.v !== 'compare' && bk().recs[st.s] ? limitLine(curRec(), kOf(curRec())) : '';
    el.hidden = !ll;
    el.textContent = ll;
  }
  // One column at the size chosen, and beside a larger multiple the same figures at 1x.
  function atSize(rec, k) { return rec.parts ? 'Together' : rec.low ? zWords('low' + k) : 'At ' + k + '\u00d7'; }
  function drawMx(rec, k) {
    var g = recFig(rec), two = k > 1;
    function row(name, id, a, b, c) { return '<tr data-row="' + id + '"><th scope="row">' + name + '</th>' + (two ? '<td class="' + c + '">' + a + '</td>' : '') + '<td class="' + c + '">' + b + '</td></tr>'; }
    $('#mx').innerHTML = '<h3 class="cx-mx-h" id="mx-h">' + (rec.parts ? 'Their combined record' : rec.low ? 'Its low drawdown record' : 'Its tested record') + '</h3>' +
      '<table class="cx-mxt"><caption class="bx-vh">Hypothetical backtest figures at the size chosen</caption><thead><tr><td></td>' + (two ? '<th scope="col">' + atSize(rec, 1) + '</th>' : '') + '<th scope="col">' + atSize(rec, k) + '</th></tr></thead><tbody>' +
      row('Net profit', 'net', amt(g.net, true), amt(times(g.net, k), true), tone(g.net)) +
      row('Max drawdown', 'dd', amt(g.dd), amt(times(g.dd, k)), '') +
      row('Avg per month', 'mon', amt(g.mon, true), amt(times(g.mon, k), true), tone(g.mon)) +
      row('Return on drawdown', 'rod', g.rod || DASH, g.rod || DASH, '') + '</tbody></table>' +
      '<p class="cx-mxn" id="mx-n">Hypothetical backtest results. ' + (rec.parts ? 'Their days added together, each at its own size. The max drawdown takes their lowest points of a day at one moment.' :
        '1\u00d7 is the size in the test. Return on drawdown is the net profit as a percentage of the max drawdown.') + '</p>';
  }
  function mxShort(rec, k) {   // the same in one line, repeated by the result line on a phone; HTML, each figure kept whole
    var g = recFig(rec);   // each label stays with its figure (cx-nw), so a narrow line breaks only at a dot
    function nw(t) { return '<span class="cx-nw">' + esc(t) + '</span>'; }
    return nw(atSize(rec, k) + ': net profit ' + amt(times(g.net, k), true)) + ' \u00b7 ' + nw('max drawdown ' + amt(times(g.dd, k))) +
      ' \u00b7 ' + nw('return on drawdown ' + (g.rod || DASH));
  }

  /* ---------- the compare view ---------- */
  // The percentage passed (of finished starts, headed Passed), accounts blown, did not finish, average days, and the
  // largest fall measured the way the chosen kind of loss limit measures it (fallMost: the larger of the replay's two
  // orders) with the room left under the limit typed. A daily loss limit or a consistency rule that stops the day changes
  // the days replayed, so while one is on the fall stands without the room. The table opens on the smallest fall first:
  // under a loss limit most strategies pass, the room left is what tells them apart.
  // As it opens, the released strategies come first and the coming-soon ones stand after them under a heading of their
  // own (split); a sort by any heading takes them together.
  var sortBy = { key: 'fall', dir: 1, split: true };
  var COLS = [
    { key: 'rate', label: 'Passed' },
    { key: 'limit', label: 'Blown' },
    { key: 'open', label: 'In progress' },
    { key: 'avg', label: 'Average days' },
    { key: 'fall', label: 'Largest fall', sub: 'the way your limit counts it' }   // at the chosen multiple
  ];
  function nullLast(x, y, dir) { return x === null && y === null ? 0 : x === null ? 1 : y === null ? -1 : dir * (x - y); }
  function drawCompare(R, k) {
    var b = bk(), noStops = R.dl === null && R.cp === null;
    $('#cmp-h').textContent = b.low ? 'Every low drawdown record under these rules' : 'Every strategy under these rules';
    $('#cmp-low').hidden = !b.low;
    $('#cmp-room').textContent = noStops ? 'Room left is your loss limit less that fall.' : 'Your daily loss limit or consistency rule changes the days, so the room left under your limit is not given.';
    var rows = order.filter(function (slug) { return !!b.recs[slug]; }).map(function (slug) {
      var rec = b.recs[slug], t = tally(run(rec, k, R, false), rec.dates), h = runHarsh(rec, k, R);
      return { slug: slug, rec: rec, t: t, h: h, rate: t.rate, limit: t.fin ? t.limit / t.fin : null, open: t.open, avg: t.avgC, fall: fallMost(rec, k, R.kind), over: microsOver(microsOf(rec, k)) };
    });
    function soon(r) { return r.rec.s.coming_soon === true; }
    rows.sort(function (a, b) {
      if (sortBy.split && soon(a) !== soon(b)) return soon(a) ? 1 : -1;
      if (sortBy.key === 'name') return sortBy.dir * a.rec.s.name.localeCompare(b.rec.s.name);
      return nullLast(a[sortBy.key], b[sortBy.key], sortBy.dir) ||
        (sortBy.key === 'rate' ? nullLast(a.avg, b.avg, 1) : 0) || a.rec.s.name.localeCompare(b.rec.s.name);
    });
    $('#cmp-head').innerHTML = COLS.map(function (c) {
      var on = sortBy.key === c.key;
      return '<th scope="col"' + (on ? ' aria-sort="' + (sortBy.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" data-sort="' + c.key + '">' + c.label +
        '<span class="cx-arr" aria-hidden="true">' + (on ? (sortBy.dir > 0 ? '▲' : '▼') : '') + '</span>' + (c.sub ? '<small>' + c.sub + '</small>' : '') + '</button></th>';
    }).join('');
    $('#cmp-sort').innerHTML = '<button type="button" class="cx-sortname" data-sort="name" aria-pressed="' + (sortBy.key === 'name') + '">Sort by name' +
      (sortBy.key === 'name' ? (sortBy.dir > 0 ? ', A to Z' : ', Z to A') : '') + '</button>';
    var tb = document.querySelectorAll('#cmp tbody');
    Array.prototype.forEach.call(tb, function (x) { x.parentNode.removeChild(x); });
    var html = rows.map(function (r, i) {
      var head = sortBy.split && soon(r) && i && !soon(rows[i - 1]) ? '<tbody class="cx-cmp-soon"><tr><th scope="colgroup" colspan="5">Coming soon, not for sale yet</th></tr></tbody>' : '';
      var t = r.t, hs = harshShows(t, r.h, R.kind), cl = clean(t);   // none blown: the count, in white, as on the ring
      return head + '<tbody data-slug="' + esc(r.slug) + '"><tr class="cx-cn"><th scope="rowgroup" colspan="5"><button type="button" class="cx-open" data-open="' + esc(r.slug) + '">' + nameSpan(r.rec.s) +
        '<span class="cx-cn-m">' + esc(r.rec.s.market_line || '') + ' · ' + plural(t.n, 'start day', 'start days') + '</span>' + (r.over ? '<span class="cx-cn-over">Over the most micros your account allows</span>' : '') + '<span class="bx-vh">, open it in the one-strategy view</span></button></th></tr>' +
        '<tr class="cx-cv">' +
        '<td class="is-t' + (cl ? ' is-cnt' : '') + '"><b>' + (cl ? cleanText(t) : rateText(t)) + '</b><small>' + (cl ? 'finished' : t.fin ? num(t.target) + ' passed of ' + num(t.fin) + ' finished' : 'none finished') + '</small>' + bar(t.target, t.fin, cl ? COL.none : COL.target) +
          (hs ? '<small class="cx-harsh-s">' + esc(harshShort(r.h)) + '</small>' : '') + '</td>' +
        '<td class="is-l"><b>' + num(t.limit) + '</b><small>' + (t.fin ? pct(t.limit, t.fin) + '% of finished' : 'none finished') + '</small>' + bar(t.limit, t.fin, COL.limit) + '</td>' +
        '<td class="is-o"><b>' + num(t.open) + '</b></td>' +
        '<td class="is-m"><b>' + (t.avgC === null ? DASH : num(t.avgC)) + '</b><small>' + (t.avgC === null ? 'none passed' : (t.avgC === 1 ? 'day' : 'days')) + '</small></td>' +
        '<td class="is-d"><b>' + amt(r.fall) + '</b>' + (!noStops ? '' : r.fall < R.l ? '<small>room left: ' + moneyFull(R.l - r.fall) + '</small>' : '<small class="is-none">no room left</small>') + '</td></tr></tbody>';
    }).join('');
    $('#cmp').insertAdjacentHTML('beforeend', html);
  }

  /* ---------- the Live account mode ---------- */
  // One account holds at most one strategy per market (MKTS; two on one market can close each other's trades), each at
  // its own size: low drawdown mode or a multiple of the tested size. Every amount is in whole cents.
  // A stub (the record has not arrived) takes the catalog's market code, which every record's symbol agrees with.
  function mktOf(rec) {
    var m = /([A-Z0-9]{2,4})1!$/.exec(String((rec.d.test || {}).symbol || '')), c = rec.stub ? String(marketCode(rec.s) || '').toUpperCase() : (m ? m[1] : '');
    return c && MKTS.indexOf(c) >= 0 ? c : '';
  }
  function capC(rec) { var v = (rec.d.test || {}).start_capital_usd; return typeof v === 'number' && isFinite(v) && v > 0 ? cents(v) : null; }
  function liveLegs() { return lv.r.filter(function (p) { return p.s && recOf(zKey(p.s, p.z)); }); }   // the strategies whose records have arrived
  function liveKeys() { return liveLegs().map(function (p) { return zKey(p.s, p.z); }); }
  // The range every picked record covers: from the latest test start to the earliest test end. The start dates are the
  // days any picked record traded in that range; a record that did not trade on a day adds $0 to it. A record's range
  // is its stated window, widened to its own first and last day where one lies outside it (a trade closed after
  // 18:00 New York on the window's last date belongs to the next session day), so no day a record holds is left out.
  function liveSpan(slugs) {   // slugs, here and below: the strategies' keys (recOf)
    var lo = '', hi = '', set = {};
    slugs.forEach(function (s) {
      var r = recOf(s), t = r.d.test || {}, d0 = r.dates[0], d1 = r.dates[r.dates.length - 1],
        a = /^\d{4}-\d\d-\d\d$/.test(t.window_from) && t.window_from < d0 ? t.window_from : d0,
        b = /^\d{4}-\d\d-\d\d$/.test(t.window_to) && t.window_to > d1 ? t.window_to : d1;
      if (a > lo) lo = a;
      if (!hi || b < hi) hi = b;
    });
    slugs.forEach(function (s) { recOf(s).dates.forEach(function (x) { if (x >= lo && x <= hi) set[x] = 1; }); });
    return { lo: lo, hi: hi, days: Object.keys(set).sort() };
  }
  function liveDefB(slugs) {   // the picked records' tested start capital, the largest if they differ
    var b = null;
    slugs.forEach(function (s) { var c = capC(recOf(s)); if (c !== null && (b === null || c > b)) b = c; });
    return b === null ? 2500000 : b;
  }
  // The combined account from a start date: each day's result is the sum of the picked records' results that day.
  // low is the lowest the balance can have stood within the day: the balance before the day plus each record's own
  // lowest point that day (never above $0), as if they all came at the same moment; the records carry no trade times.
  // ks is one multiplier for every record, or one per record in the order of slugs. Each record's own figures from the
  // start date are kept too, at its own multiplier: its net result and its max drawdown (dd). A max drawdown is the
  // largest fall from the highest day close (the start counts as one) to a later lowest point, open trades included.
  // That is never above the tester's own figure, which also takes a high after a trade closed within a day, so where the
  // period holds every day of a record its dd is the tester's figure (rec: true).
  function dayLow(p) { var lo = 0; for (var z = 0; z < p.length; z++) if (p[z] < lo) lo = p[z]; return lo; }   // a day path's lowest point, never above 0
  function liveRun(slugs, ks, from) {
    var sp = liveSpan(slugs), days = sp.days.filter(function (x) { return x >= from; });
    var per = slugs.map(function (s, j) {
      var r = recOf(s), at = {};
      r.dates.forEach(function (x, i) { at[x] = i; });
      return { r: r, at: at, k: Array.isArray(ks) ? ks[j] : ks, o: 0, own: [], pk: 0, dd: 0, n: 0 };
    });
    var day = [], cum = [], low = [], c = 0;
    days.forEach(function (x) {
      var tot = 0, dip = 0;
      per.forEach(function (p) {
        var i = p.at[x], k = p.k;
        if (i !== undefined) {
          var lo = dayLow(p.r.dp[i]) * k;
          p.dd = Math.max(p.dd, p.pk - (p.o + lo));
          tot += p.r.tot[i] * k; dip += lo; p.o += p.r.tot[i] * k; p.n++;
          p.dd = Math.max(p.dd, p.pk - p.o);
          if (p.o > p.pk) p.pk = p.o;
        }
        p.own.push(p.o);
      });
      low.push(c + dip); c += tot; day.push(tot); cum.push(c);
    });
    var own = per.map(function (p) {
      var g = times(recFig(p.r).dd, p.k), all = p.n === p.r.dates.length && g !== null;
      return { net: p.o, dd: all ? Math.max(p.dd, g) : p.dd, k: p.k, rec: all };
    });
    return { slugs: slugs, ks: per.map(function (p) { return p.k; }), span: sp, days: days, day: day, cum: cum, low: low,
      own: per.map(function (p) { return p.own; }), per: own };
  }
  // The account's max drawdown, measured the same way; one strategy alone has its own.
  function liveDD(res) {
    if (res.per.length === 1) return res.per[0].dd;
    var pk = 0, dd = 0;
    for (var i = 0; i < res.cum.length; i++) {
      dd = Math.max(dd, pk - Math.min(res.low[i], res.cum[i]));
      if (res.cum[i] > pk) pk = res.cum[i];
    }
    return dd;
  }
  // The margin the account needs: each record's most contracts open at once in its test (figures.max_contracts)
  // times its multiplier, added up as if every record held its most at the same moment, times the margin per micro.
  function mcOf(rec) { var v = ((rec.d || {}).figures || {}).max_contracts; return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null; }
  function liveMargin(slugs, ks, per) {
    var parts = slugs.map(function (s, j) {
      var c = mcOf(recOf(s)), k = Array.isArray(ks) ? ks[j] : ks;
      return { mc: c, k: k, micros: c === null ? null : c * k };
    });
    var micros = 0, missing = 0;
    parts.forEach(function (p) { if (p.micros === null) missing++; else micros += p.micros; });
    return { parts: parts, micros: micros, c: micros * per, per: per, missing: missing };
  }
  // The first day the balance reached the floor M (the margin needed; $0 when none is given): on a day close,
  // and within the day in the worst case.
  function liveZero(res, B, M) {
    var z = { close: null, low: null }, f = M || 0;
    for (var i = 0; i < res.cum.length; i++) {
      if (z.low === null && B + Math.min(res.low[i], res.cum[i]) <= f) z.low = res.days[i];
      if (z.close === null && B + res.cum[i] <= f) z.close = res.days[i];
    }
    return z;
  }
  // Every start day in the range against one balance: how many would have stopped, their balance falling to the floor M (the
  // margin needed) on that day or a later one, on a day close or within the day in the worst case.
  function liveStops(res, B, M) {
    var n = res.days.length, low = Infinity, c = 0;
    for (var i = n - 1; i >= 0; i--) {   // low: the lowest the running result went from day i to the end
      low = Math.min(low, res.low[i], res.cum[i]);
      if (B + low - (i ? res.cum[i - 1] : 0) <= M) c++;
    }
    return { n: n, stop: c };
  }
  // What the strategies in the account cost a month: the cheaper of their prices together and the smallest open plan that
  // holds them all (the cart's own rule), from the catalog. A strategy that is not for sale yet has no price here.
  function planCost(slugs) {
    var cfg = window.AFT_BOTS_CONFIG || {}, ss = slugs.map(function (x) { return stubs[slugOf(x)].s; });
    var sale = ss.filter(function (x) { return x.coming_soon !== true && typeof x.price === 'number' && x.price > 0; });
    var o = { c: 0, words: '', sum: false, soon: ss.filter(function (x) { return sale.indexOf(x) < 0; }).map(function (x) { return x.name; }) };
    if (!sale.length) return o;
    var need = 0, plan = null;
    sale.forEach(function (x) { var g = rungOf(x); o.c += cents(x.price); need = Math.max(need, g < 0 ? Infinity : g); });
    LAD.forEach(function (t, i) {
      if (plan || i < need || typeof t.price !== 'number') return;
      if (cfg.sellUnreleasedTiers !== false || (CAT.strategies || []).some(function (x) { var g = rungOf(x); return x.coming_soon !== true && g >= 0 && g <= i; })) plan = t;
    });
    if (plan && cents(plan.price) <= o.c) { o.c = cents(plan.price); o.words = 'the ' + plan.name + ' plan, which holds ' + (sale.length > 1 ? 'them all' : 'it') + ','; }
    else { o.words = listOf(sale.map(function (x) { return x.name; })); o.sum = sale.length > 1; }
    return o;
  }
  // The months a period is billed for: one from its first day, and one more each time that day of the month comes again.
  function monthsIn(a, z) {
    var y = Number(a.slice(0, 4)), m = Number(a.slice(5, 7)) - 1, d = Number(a.slice(8, 10)), n = 0;
    for (;;) {
      n++;
      var last = new Date(Date.UTC(y, m + n + 1, 0)).getUTCDate();
      if (new Date(Date.UTC(y, m + n, Math.min(d, last))).toISOString().slice(0, 10) > z) return n;
    }
  }
  function liveMonths(res) {
    var m = {}, keys = [];
    res.days.forEach(function (x, i) { var k = x.slice(0, 7); if (!(k in m)) { m[k] = 0; keys.push(k); } m[k] += res.day[i]; });
    return keys.map(function (k) { return { k: k, v: m[k] }; });
  }
  function monthWords(k) { return MONTH[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4); }
  // A month is a part month when the period leaves out some of its weekdays: the first month when the
  // start date leaves out an earlier tested day of that month or the test window starts after its first weekday; the last
  // month when the test window ends before its last weekday. The figures are unchanged; only the words mark it.
  function wkEdge(k, last) {
    var y = Number(k.slice(0, 4)), m = Number(k.slice(5, 7)) - 1, d = last ? new Date(Date.UTC(y, m + 1, 0)) : new Date(Date.UTC(y, m, 1));
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() + (last ? -DAY_MS : DAY_MS));
    return d.toISOString().slice(0, 10);
  }
  function liveParts(mo, res) {
    if (!mo.length) return mo;
    var sp = res.span, f = mo[0], l = mo[mo.length - 1], from = res.days[0];
    f.p = sp.lo > wkEdge(f.k, false) || sp.days.some(function (x) { return x.slice(0, 7) === f.k && x < from; });
    if (sp.hi < wkEdge(l.k, true)) l.p = true;
    return mo;
  }
  function partWords(mo) {
    var f = mo.length && mo[0].p, l = mo.length > 1 && mo[mo.length - 1].p;
    if (mo.length === 1) return f ? ', a part month' : '';
    return f && l ? ', the first and last part months' : f ? ', the first a part month' : l ? ', the last a part month' : '';
  }
  function monthPart(x) { return monthWords(x.k) + (x.p ? ' (part month)' : ''); }
  var WDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function wday(iso) { return WDAY[new Date(iso + 'T00:00:00Z').getUTCDay()] + ', ' + day(iso); }
  function isDate(t) {
    if (!/^\d{4}-\d\d-\d\d$/.test(t)) return false;
    var d = new Date(t + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
  }
  /* ---------- strategies of other groups traded with the chosen one, in one prop firm account ---------- */
  // At most one strategy of each group (GROUPS), each at its own size. The picked records over the range they all cover
  // (liveSpan): each day's result is the sum of their results that day. The records carry no trade times, so within a day
  // each record's turning points are spread evenly over the day and the account's running result is their sum at every one
  // of those moments (each record's line runs straight between its points, as the replay walks it). The harsher order puts
  // every record's best point of the day first and their lowest points together after it. A day only one of them traded
  // keeps that record's own two paths.
  var combos = {};
  function partsOf(slugs, sizes, z0) {   // an address's strategies and sizes ({s, z}); one without a usable size takes z0
    var zs = sizes ? sizes.split(',') : [], got = {}, out = [];
    String(slugs || '').split(',').forEach(function (x, i) {
      if (!stubs[x] || got[x]) return;
      got[x] = 1;
      out.push({ s: x, z: zFix(x, zOk(zs[i]) ? zs[i] : z0) });
    });
    return out;
  }
  function lostLow(slugs, sizes, got) {   // an address asked for low drawdown mode, and that strategy has or loaded no such record
    var zs = String(sizes || '').split(','), ss = String(slugs || '').split(',');
    return got.some(function (p) { return zLow(zs[ss.indexOf(p.s)] || '') && !zLow(p.z); });
  }
  function withParts() {   // the others in the account, in the order of GROUPS: none of the chosen strategy's own group
    var mine = stubs[st.s] ? grpOf(mktOf(stubs[st.s])) : '', got = {};
    st.w.forEach(function (p) { var g = grpOf(mktOf(stubs[p.s])); if (g && g !== mine && !got[g] && recOf(zKey(p.s, p.z))) got[g] = p; });
    return GROUPS.filter(function (g) { return got[g.id]; }).map(function (g) { return got[g.id]; });
  }
  function pathAt(p, t) {   // a record's running result at moment t (0 to 1) of the day: 0 at 0, point j at (j + 1) / n
    var n = p.length, u = t * n, j = Math.floor(u), a = j === 0 ? 0 : p[j - 1];
    if (j >= n) return p[n - 1];
    return a + (p[j] - a) * (u - j);
  }
  function mergePaths(ps) {
    var ts = {}, out = [];
    ps.forEach(function (p) { for (var j = 1; j <= p.length; j++) ts[(j / p.length).toFixed(12)] = j / p.length; });
    Object.keys(ts).map(function (k) { return ts[k]; }).sort(function (a, b) { return a - b; }).forEach(function (t) {
      var v = 0;
      ps.forEach(function (p) { v += pathAt(p, t); });
      out.push(Math.round(v));
    });
    out[out.length - 1] = ps.reduce(function (a, p) { return a + p[p.length - 1]; }, 0);   // the day's total, exact
    return out;
  }
  function comboRec(ps) {
    var parts = ps.map(function (p) { var k = zKey(p.s, p.z); return { s: p.s, z: p.z, key: k, k: zNum(p.z), low: zLow(p.z), r: recOf(k) }; });
    var id = parts.map(function (p) { return p.key + '*' + p.k; }).join('+'), keys = parts.map(function (p) { return p.key; });
    if (combos[id]) return combos[id];
    var sp = liveSpan(keys);
    parts.forEach(function (p) { p.at = {}; p.r.dates.forEach(function (x, i) { p.at[x] = i; }); });
    function path(p, x, alt) { var a = p.r[alt ? 'dp2' : 'dp'][p.at[x]]; return p.k === 1 ? a : a.map(function (v) { return v * p.k; }); }
    var tot = [], dp = [], dp2 = [];
    sp.days.forEach(function (x) {
      var on = parts.filter(function (p) { return p.at[x] !== undefined; });
      var t = 0;
      on.forEach(function (p) { t += p.r.tot[p.at[x]] * p.k; });
      tot.push(t);
      if (on.length === 1) { dp.push(path(on[0], x)); dp2.push(path(on[0], x, true)); return; }
      dp.push(mergePaths(on.map(function (p) { return path(p, x); })));
      var hi = 0, lo = 0;
      on.forEach(function (p) {
        var a = path(p, x), mx = 0, mn = 0;
        for (var z = 0; z < a.length; z++) { if (a[z] > mx) mx = a[z]; if (a[z] < mn) mn = a[z]; }
        hi += mx; lo += mn;
      });
      dp2.push([hi, lo, t]);
    });
    // its own figures: net profit, the Live account's max drawdown for the same strategies and sizes, per month
    var b = tot.reduce(function (a, v) { return a + v; }, 0), mo = {};
    sp.days.forEach(function (x) { mo[x.slice(0, 7)] = 1; });
    var dd = liveDD(liveRun(keys, parts.map(function (p) { return p.k; }), ''));
    var nm = Object.keys(mo).length, all = function (f) { return parts.every(function (p) { return !!((p.r.d.test || {})[f]); }); };
    var rec = {
      parts: parts, id: id, low: parts.some(function (p) { return p.low; }),
      s: { name: parts.map(function (p) { return p.r.s.name; }).join(' + '),
        market_line: parts.map(function (p) { return mktOf(p.r) + ' ' + zWords(p.z); }).join(' + ') + ' \u00b7 one account' },
      d: { label: { text: 'Hypothetical backtests, traded together' },
        test: { window_from: sp.lo, window_to: sp.hi, commission: all('commission'), slippage: all('slippage') },
        days: sp.days.map(function (x, i) { return [x, tot[i] / 100]; }),
        figures: { net_profit_usd: b / 100, max_drawdown_usd: dd / 100, monthly_profit_usd: nm ? Math.round(b / nm) / 100 : null } },
      tot: tot, dp: dp, dp2: dp2, dates: sp.days
    };
    combos[id] = rec;
    return rec;
  }
  function curRec() { var w = withParts(); return w.length && bk().recs[st.s] ? comboRec([{ s: st.s, z: curZ() }].concat(w)) : bk().recs[st.s]; }
  function kOf(rec) { return rec.parts ? 1 : st.x; }   // a combined record already holds each strategy at its own size
  // The three pickers show the account's strategies: the first of them, in the order of GROUPS, is st.s with st.m and st.x,
  // the others are st.w. A picker at None leaves its group out.
  function propAll() { return (st.s ? [{ s: st.s, z: curZ() }] : []).concat(st.w); }
  function propSet(ps) {
    var a = GROUPS.map(function (g) { return ps.filter(function (p) { return grpOf(mktOf(stubs[p.s])) === g.id; })[0]; }).filter(Boolean), f = a.shift();
    st.s = f ? f.s : ''; st.m = f && zLow(f.z) ? 'low' : ''; st.x = f ? zNum(f.z) : 1; st.w = a;
  }
  function syncWith() {
    var all = propAll();
    GROUPS.forEach(function (g) {
      var hit = all.filter(function (p) { return grpOf(mktOf(stubs[p.s])) === g.id; })[0], sel = F['w' + g.id], sz = F['wz' + g.id];
      var slugs = order.filter(function (x) { return grpOf(mktOf(stubs[x])) === g.id; });
      sel.closest('.cx-wg').hidden = !slugs.length;
      sel.innerHTML = '<option value="">None</option>' + groupOpts(slugs, hit ? hit.z : '1', hit ? hit.s : '');
      sel.value = hit ? hit.s : '';
      sz.hidden = !hit;
      fillSize(sz, hit ? hit.s : '', hit ? hit.z : '1');
    });
    fillSize(F.scale, '', curZ());
  }
  function setWith(id) {   // a group's strategy or its size was chosen
    var v = F['w' + id].value, ps = propAll().filter(function (p) { return grpOf(mktOf(stubs[p.s])) !== id; });
    if (v) ps.push({ s: v, z: zFix(v, F['wz' + id].value || '1') });
    propSet(ps);
    var now = propAll(), late = now.filter(function (p) { return !recOf(zKey(p.s, p.z)); }), key = JSON.stringify(now);
    if (!late.length) { render(true); return; }
    waiting();   // records that have not arrived yet are fetched now, ahead of the rest
    Promise.all(late.map(function (p) { return fetchRec(p.s, bkOf(zKey(p.s, p.z))); })).then(function () {
      if (JSON.stringify(propAll()) !== key) return;   // another choice was made meanwhile
      propSet(now.filter(function (p) { return recOf(zKey(p.s, p.z)); }));   // one that did not load comes out
      render(true);
    });
  }
  window.AFT_CALC_LIVE = { run: function (slugs, ks, from) { return liveRun(slugs, ks, from); }, dd: liveDD, zero: liveZero, span: liveSpan,
    margin: liveMargin, picture: function () { return drawPic(); }, stops: liveStops, cost: planCost, months: monthsIn };

  var liveCur = null, TEXTP = null, ldOut = '';
  var LCOL = ['#8ea0ff', '#f5c542', '#c58cff', '#19e6f7', '#8ae234', '#8ea4bd'];   // one per strategy held: as many as there are markets
  var LEAD_LIVE = 'Choose a strategy for each market you want to trade, and see how one account holding them all would have gone from a start date.';
  // One row for each market (index.html #legs), the index markets first: its picker, which starts at None, and the size
  // beside it once a strategy is chosen.
  var MNAME = { MNQ: 'Micro Nasdaq', MES: 'Micro S&P 500', MYM: 'Micro Dow', M2K: 'Micro Russell 2000', MGC: 'Micro Gold', MBT: 'Micro Bitcoin' };
  function slots(ps) {   // ps: strategies with their sizes; the first of each market takes that market's slot
    return GROUPS.reduce(function (a, g) { return a.concat(g.mk); }, []).filter(function (m) { return HAS[m]; }).map(function (m) {
      var p = ps.filter(function (x) { return mktOf(stubs[x.s]) === m; })[0];
      return { m: m, s: p ? p.s : '', z: p ? p.z : '1' };
    });
  }
  function drawLegs() {
    var box = $('#legs');
    if (box.children.length !== lv.r.length) {
      box.innerHTML = lv.r.map(function (p) {
        return '<div class="cx-fld cx-leg"><label for="lg-' + p.m + '">' + esc(MNAME[p.m] || p.m) + ' <span>(' + p.m + ')</span></label><div class="cx-lpr"><select id="lg-' + p.m + '" class="cx-leg-s"></select>' +
          '<select class="cx-lx cx-leg-z" aria-label="Size of the ' + p.m + ' strategy"></select></div></div>';
      }).join('');
    }
    lv.r.forEach(function (p, i) {
      var sel = $('.cx-leg-s', box.children[i]), sz = $('.cx-leg-z', box.children[i]);
      sel.innerHTML = '<option value="">None</option>' + groupOpts(order.filter(function (x) { return mktOf(stubs[x]) === p.m; }), p.z, p.s);
      sel.value = p.s;
      sz.hidden = !p.s;
      fillSize(sz, p.s, p.z);
    });
    $('#leg-all').hidden = lv.r.filter(function (p) { return p.s; }).length < 2;
  }
  // The start date is the browser's calendar, limited to the first and last tested days every chosen record
  // covers. lv.d keeps the date as chosen (the address carries it); a date on which no chosen strategy
  // traded starts on the next tested day, and the note under the box says so.
  function fillLiveDates(slugs) {
    var sp = slugs.length ? liveSpan(slugs) : { lo: '', hi: '', days: [] }, n = sp.days.length;
    var a = n ? sp.days[0] : '', z = n ? sp.days[n - 1] : '';
    if (lv.d && (!n || lv.d < a || lv.d > z)) lv.d = '';
    F.ld.min = a; F.ld.max = z;
    F.ld.value = lv.d || a;
    F.ld.disabled = !n;
    $('#ld-cap').textContent = n ? 'Any date from ' + day(a) + ' to ' + day(z) + ', the range ' + (slugs.length > 1 ? 'every chosen record covers' : 'of its record') + '. A date with no trading starts on the next tested day.' : '';
    var from = '', note = '';
    if (n) {
      from = a;
      for (var i = 0; i < n; i++) if (sp.days[i] >= (lv.d || a)) { from = sp.days[i]; break; }
      if (ldOut) note = day(ldOut) + ' is outside that range, so the start date is set to ' + wday(lv.d || a) + '.';
      else if (lv.d && from !== lv.d) note = (slugs.length > 1 ? 'No chosen strategy traded' : stubs[slugOf(slugs[0])].s.name + ' did not trade') + ' on ' + wday(lv.d) + ', so the replay starts on the next tested day, ' + wday(from) + '.';
    }
    ldOut = '';
    var el = $('#ld-note');
    el.hidden = !note; el.textContent = note;
    sp.from = from;
    return sp;
  }
  function fillLive() {
    var grid = $('.cx-grid'), lead = $('.cx-head .bx-s-lead');
    if (TEXTP === null) TEXTP = { h2: $('#rules-h').textContent, lead: lead.textContent };
    F.acct.value = lv.on ? 'live' : 'prop';
    grid.classList.toggle('is-live', lv.on);
    $('#rules-h').textContent = lv.on ? 'Your live account' : TEXTP.h2;
    lead.textContent = lv.on ? LEAD_LIVE : TEXTP.lead;
    drawLegs();
    var slugs = liveKeys();
    fillLiveDates(slugs);
    F.lb.value = plain(lv.bSet && lv.b ? lv.b : liveDefB(slugs));
    F.lm.value = plain(lv.mSet && lv.m ? lv.m : MPM);
    F.oc.value = lv.oc ? plain(lv.oc) : '';
    errShow('lb', '');
    errShow('oc', '');
    errShow('lm', '');
  }
  function liveHash() {
    var a = lv.r.filter(function (p) { return p.s; }), p = ['a=live', 'ls=' + a.map(function (x) { return encodeURIComponent(x.s); }).join(',')];
    if (a.some(function (x) { return x.z !== '1'; })) p.push('lx=' + a.map(function (x) { return x.z; }).join(','));
    if (lv.d && liveCur && liveCur.res.span.days[0] !== lv.d) p.push('ld=' + lv.d);
    if (lv.bSet && lv.b) p.push('lb=' + plain(lv.b));
    if (lv.mSet && lv.m && lv.m !== MPM) p.push('mm=' + plain(lv.m));
    if (lv.oc) p.push('oc=' + plain(lv.oc));
    var h = '#' + p.join('&');
    if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) { /* the view still works */ } }
  }
  // The address in the Live account mode: a=live, ls (the strategies), lx (their sizes in the same order; left out while all
  // are at 1x), ld (the start date), lb (the starting balance), mm (the margin per micro contract) and oc (other monthly
  // costs). An older link carries x plus a market's code, such as xMNQ (that market's multiplier), or one x for every
  // strategy. Without a=live the page is the Prop firm account mode.
  function readLive() {
    var raw = location.hash.replace(/^#/, ''), q = {}, reset = [];
    lv.on = false; lv.r = slots([]); lv.d = ''; lv.b = null; lv.bSet = false;
    lv.m = MPM; lv.mSet = false; lv.oc = 0;
    raw.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { q[kv.slice(0, i)] = '\u0000'; } }
    });
    if (!('a' in q)) return reset;
    if (q.a !== 'live') { if (q.a !== 'prop') reset.push('account type'); return reset; }
    lv.on = true;
    if ('ls' in q && q.ls) {
      var got = partsOf(q.ls, q.lx, zOk(q.x) ? q.x : '1');
      if (!('lx' in q)) got.forEach(function (p) { var v = q['x' + mktOf(stubs[p.s])]; if (zOk(v) && !zLow(v)) p.z = v; });
      got.forEach(function (p) { if (!recOf(zKey(p.s, p.z)) && recOf(p.s)) p.z = '1'; });
      var ms = {};   // one per market
      got = got.filter(function (p) { var m = mktOf(stubs[p.s]); if (ms[m] || !recOf(zKey(p.s, p.z))) return false; ms[m] = 1; return true; });
      if (got.length !== q.ls.split(',').length) reset.push('live account strategies');
      if (lostLow(q.ls, q.lx, got)) reset.push('low drawdown mode');
      lv.r = slots(got);
    }
    if ('ld' in q) {   // any date in the range every chosen record covers
      var sl = liveKeys(), sd = sl.length ? liveSpan(sl).days : [];
      if (sd.length && isDate(q.ld) && q.ld >= sd[0] && q.ld <= sd[sd.length - 1]) lv.d = q.ld; else reset.push('start date');
    }
    if ('lb' in q) { var b = readMoney(q.lb); if (b.err) reset.push('starting balance'); else { lv.b = b.c; lv.bSet = true; } }
    if ('mm' in q) { var mm = readMoney(q.mm); if (mm.err) reset.push('margin per micro contract'); else { lv.m = mm.c; lv.mSet = true; } }
    if ('oc' in q) { var oc = readMoney(q.oc); if (oc.err) reset.push('other monthly costs'); else lv.oc = oc.c; }
    return reset;
  }
  // The Live account opens on the strategies the Prop firm account had, at their sizes.
  function setAcct(on) {
    if (on && !lv.r.some(function (p) { return p.s; })) lv.r = slots(propAll().map(function (p) { return { s: p.s, z: zFix(p.s, p.z) }; }));
    lv.on = on;
    fillLive();
    if (on) render(true); else setView(st.v, false);
  }
  function stat(label, c, small, signed) {
    return '<div><dt>' + label + '</dt><dd class="' + (signed ? tone(c) : '') + '">' + moneyFull(c, signed) + (small ? '<small>' + esc(small) + '</small>' : '') + '</dd></div>';
  }
  // Return on drawdown, the net result as a percentage of the max drawdown (retPct, as in the pickers). For several
  // strategies: whether together it is above or below the best of them alone, all from the same start date and at their sizes.
  function rodd(net, dd) { return retPct(net, dd); }
  function roddStat(res, net, dd) {
    var r = rodd(net, dd), best = null, up, words = '';
    if (res.per.length > 1 && r) {
      res.per.forEach(function (p, i) { var q = rodd(p.net, p.dd); if (q && (best === null || q.v > best.v)) best = { v: q.v, t: q.t, name: recOf(res.slugs[i]).s.name }; });
      if (best) { up = r.v > best.v; words = r.t === best.t ? 'the same as ' + best.name + ' alone' : (up ? '\u25b2 up from ' : '\u25bc down from ') + best.t + ', the best one alone (' + best.name + ')'; }
    }
    return '<div id="live-rodd"><dt>Return on drawdown</dt><dd>' + (r ? esc(r.t) : DASH) + (words ? '<small class="' + (r.t === best.t ? '' : up ? 'bx-pos' : 'bx-neg') + '">' + esc(words) + '</small>' : '') + '</dd></div>';
  }
  function renderLive() {
    var late = lv.r.filter(function (p) { return p.s && !recOf(zKey(p.s, p.z)); });
    if (late.length) {   // records that have not arrived yet: the result waits for them all
      waiting();
      Promise.all(late.map(function (p) { return fetchRec(p.s, bkOf(zKey(p.s, p.z))); })).then(function () {
        lv.r.forEach(function (p) { if (p.s && bkOf(zKey(p.s, p.z)).gone[p.s]) { if (zLow(p.z)) p.z = '1'; else p.s = ''; } });   // one that did not load
        if (lv.on) { drawLegs(); render(true); }
      });
      return;
    }
    var out = $('#out'), msg = $('#live-msg'), slugs = liveKeys(), ks = liveLegs().map(function (p) { return zNum(p.z); });
    if (!lv.bSet) F.lb.value = plain(liveDefB(slugs));
    $('#label').textContent = 'Hypothetical backtest';
    var sp0 = fillLiveDates(slugs);
    out.classList.remove('is-stale');
    function done() { drawn++; out.setAttribute('data-drawn', String(drawn)); }
    if (!slugs.length) {
      liveCur = null;
      $('#live-stop').hidden = true; $('#live-stop').textContent = '';
      msg.hidden = false; msg.textContent = 'Choose a strategy above.';
      $('#live-res').hidden = true;
      drawYear(null);
      liveHash(); done();
      return;
    }
    var b = readMoney(F.lb.value), mm = readMoney(F.lm.value), oc = /^[\s$]*(0+(\.0{0,2})?)?\s*$/.test(F.oc.value) ? { c: 0 } : readMoney(F.oc.value), wait = [];
    errShow('lb', b.err);
    errShow('lm', mm.err);
    errShow('oc', oc.err);
    if (b.err) wait.push('Starting balance');
    if (mm.err) wait.push('Margin per micro contract');
    if (oc.err) wait.push('Other monthly costs');
    if (wait.length) {
      drawYear(null);
      out.classList.add('is-stale');
      msg.hidden = false; msg.textContent = 'The results wait for: ' + wait.join(', ') + '. Fix the box' + (wait.length > 1 ? 'es' : '') + ' above to see them again.';
      return;
    }
    if (lv.bSet) lv.b = b.c;
    if (lv.mSet) lv.m = mm.c;
    lv.oc = oc.c;
    msg.hidden = true; msg.textContent = '';
    $('#live-res').hidden = false;
    Array.prototype.forEach.call(document.querySelectorAll('#view-live .cx-many'), function (x) { x.hidden = slugs.length < 2; });
    var res = liveRun(slugs, ks, sp0.from), B = b.c, n = res.days.length, mg = liveMargin(slugs, ks, mm.c);
    var net = n ? res.cum[n - 1] : 0, dd = liveDD(res), z = liveZero(res, B, mg.c), mo = liveParts(liveMonths(res), res);
    // The first day the balance fell to the margin needed, and whether only the worst case took it there: on a day more
    // than one strategy traded, their lowest points of the day at one moment. From that day there is no account, so no
    // ending balance, net profit or month is given, and the line of the balance ends there.
    var at = z.low || z.close, worstOnly = !!at && slugs.length > 1 && z.close !== at, iAt = at ? res.days.indexOf(at) : -1;
    liveCur = { res: res, B: B, mg: mg, stop: iAt };
    var names = listOf(slugs.map(function (x) { return stubs[slugOf(x)].s.name; })), need = dd + mg.c;
    var all = liveStops(res.days[0] === sp0.days[0] ? res : liveRun(slugs, ks, ''), B, mg.c), stopEl = $('#live-stop');
    var fromWords = 'From ' + (all.stop === all.n ? 'every one of the ' + num(all.n) : num(all.stop) + ' of the ' + num(all.n)) + ' start days, ' + money(B) + ' would have stopped' + (slugs.length > 1 ? ' in the worst case' : '') + '.';
    var stopT = '', okT = '';
    if (at) stopT = money(B) + ' would not have been enough for ' + names + '. In this test' + (worstOnly ? ', in the worst case,' : '') + ' the account would have stopped on ' + day(at) +
      (B <= mg.c ? ': the balance was not above the margin the contracts needed, ' + moneyFull(mg.c) : '') + '. The balance this test needed: more than ' + moneyFull(need) + '.';
    else if (all.stop) okT = 'This start got through. ' + fromWords;
    else if (B <= need) okT = 'This start got through. In the worst case this test needed a balance of more than ' + moneyFull(need) + '.';
    if (stopEl.textContent !== stopT) stopEl.textContent = stopT;
    stopEl.hidden = !stopT;
    // What the plan costs beside the balance: the period's months at the catalog's price, and the other costs typed.
    var pc = planCost(slugs), months = n ? monthsIn(res.days[0], res.days[n - 1]) : 0, paid = (pc.c + oc.c) * months;
    var mw = plural(months, 'month', 'months');
    var costT = (pc.c ? pc.words + ' at ' + money(pc.c) + ' a month' + (pc.sum ? ' together' : '') + ', ' + money(pc.c * months) + ' over ' + mw + (months === 12 ? '' : ' (' + money(pc.c * 12) + ' a year)') : '') +
      (pc.c && oc.c ? ', and ' : '') + (oc.c ? 'your other costs of ' + money(oc.c) + ' a month, ' + money(oc.c * months) + (pc.c ? '' : ' over ' + mw) : '');
    var soonT = pc.soon.length ? listOf(pc.soon) + (pc.soon.length > 1 ? ' are' : ' is') + ' not for sale yet, so no price for ' + (pc.soon.length > 1 ? 'them' : 'it') + ' is counted.' : '';
    var costP = '<p class="cx-cost" id="live-cost">' + (costT ? (at ? 'On top of the balance: ' : 'The difference: ') + esc(costT) + '. ' : '') + (soonT ? esc(soonT) + ' ' : '') + '<a href="../costs/">What it really costs</a></p>';
    var best = null, worst = null;
    mo.forEach(function (x) { if (best === null || x.v > best.v) best = x; if (worst === null || x.v < worst.v) worst = x; });
    // The averages are the net result over the months, the weeks (Monday to Friday) and the days with a closed trade.
    function mean(k) { return k ? (net < 0 ? -1 : 1) * halfUp(Math.abs(net), k) : 0; }
    var avg = mean(mo.length), wk = {}, hiD = -1, loD = -1;
    res.days.forEach(function (x, i) {
      var d = new Date(x + 'T00:00:00Z');
      wk[new Date(d.getTime() - (d.getUTCDay() + 6) % 7 * DAY_MS).toISOString().slice(0, 10)] = 1;
      if (hiD < 0 || res.day[i] > res.day[hiD]) hiD = i;
      if (loD < 0 || res.day[i] < res.day[loD]) loD = i;
    });
    var weeks = Object.keys(wk).length;
    // How even the months are, from the full months only: how far the weakest of them is below the typical (middle) one.
    // Measured downward from the middle month, so one very large month does not count against an account.
    var fm = mo.filter(function (q) { return !q.p; }).map(function (q) { return q.v; }).sort(function (a, b) { return a - b; }), even = null;
    if (fm.length > 2) {
      var h2 = fm.length >> 1, md = fm.length % 2 ? fm[h2] : (fm[h2 - 1] + fm[h2]) / 2;
      if (md > 0) even = { off: (1 - fm[0] / md) * 100, mid: md, lo: fm[0], hi: fm[fm.length - 1], n: fm.length };
    }
    $('#live-sum').innerHTML = '<h3 class="cx-h3">The account</h3>' +
      '<p class="cx-sub-l">Hypothetical backtest, ' + (n ? day(res.days[0]) + ' to ' + day(res.days[n - 1]) + ', ' + plural(n, 'trading day', 'trading days') : 'no trading days') +
      ', from a starting balance of ' + money(B) + '.</p>' +
      (at ? '<dl class="cx-stats cx-st3">' + stat('Starting balance', B, '', false) + stat('Margin needed', mg.c, 'for the most contracts open at once', false) +
          '<div><dt>Balance this test needed</dt><dd>' + moneyFull(need) + '<small>more than this: the margin plus the max drawdown</small></dd></div></dl>' +
          '<p class="cx-cost">' + esc(fromWords) + '</p>' + costP
        : (okT ? '<p class="cx-note cx-got" id="live-got">' + esc(okT) + '</p>' : '') +
          '<dl class="cx-stats cx-end">' + stat('Ending balance', B + net, '', false) +
          (paid ? stat(pc.c ? (oc.c ? 'After the plan and other costs' : 'After the plan') : 'After your other costs', B + net - paid, '', false) : '') + '</dl>' + costP +
          '<dl class="cx-stats cx-st5">' + stat('Net profit', net, '', true) +
          stat('Max drawdown', dd, '', false) + roddStat(res, net, dd) +
          stat('Average day', mean(n), 'over ' + plural(n, 'trading day', 'trading days'), true) +
          stat('Average week', mean(weeks), 'over ' + plural(weeks, 'week', 'weeks'), true) +
          stat('Average month', avg, 'over ' + plural(mo.length, 'month', 'months') + partWords(mo), true) +
          (n ? stat('Best day', res.day[hiD], day(res.days[hiD]), true) + stat('Worst day', res.day[loD], day(res.days[loD]), true) : '') +
          (best ? stat('Best month', best.v, monthPart(best), true) + stat('Worst month', worst.v, monthPart(worst), true) : '') +
          (even ? '<div id="live-even"><dt>Weakest vs typical month</dt><dd>' + even.off.toFixed(1) + '% lower<small>' + esc(money(Math.round(even.lo / 100) * 100)) + ' against ' + esc(money(Math.round(even.mid / 100) * 100)) + ', the middle of ' + even.n + ' full months. One very large month does not count against it.</small></dd></div>' : '') + '</dl>') +
      copyHtml('copy-live');
    // Margin plus the max drawdown: the balance that no start day of the period would have brought down to the margin.
    var mWords = mg.parts.map(function (p) { return p.micros === null ? DASH : num(p.micros); }).join(' + ') +
      (mg.parts.length > 1 ? ' = ' + plural(mg.micros, 'micro', 'micros') : (mg.micros === 1 ? ' micro' : ' micros')) + ', times ' + money(mg.per) + ' a micro';
    var zw = 'With a starting balance of ' + money(B) + ', the balance would ' + (at ? 'have fallen to the margin needed on ' + day(at) + '.' : 'have stayed above the margin needed.');
    var ddT = slugs.length > 1 ? 'the largest fall from the highest day close to a later lowest point, open trades included, with every strategy\u2019s lowest point of a day taken at one moment' :
      res.per[0].rec ? 'TradingView\u2019s own figure for this test, open trades included' : 'from this start date: the largest fall from the highest day close to a later lowest point, open trades included';
    $('#live-need').innerHTML = '<h3 class="cx-h3">Starting balance needed</h3>' +
      '<p class="cx-sub-l">With more than this, the account could have started on any day of the period without falling to the margin its open contracts need.</p>' +
      '<table class="cx-need"><caption class="bx-vh">The max drawdown, the margin and their sum</caption><tbody>' +
      '<tr><th scope="row">Max drawdown<small>' + esc(ddT) + '</small></th><td>' + moneyFull(dd) + '</td></tr>' +
      '<tr><th scope="row">Margin<small>' + esc(mWords) + '</small></th><td>' + moneyFull(mg.c) + '</td></tr>' +
      '<tr class="cx-need-sum"><th scope="row">Starting balance needed<small>more than this</small></th><td><b>' + moneyFull(need) + '</b></td></tr></tbody></table>' +
      (slugs.length < 2 ? '' : '<p class="cx-hint">The margin counts every strategy\u2019s most contracts as if all were open at the same moment.</p>') +
      (mg.missing ? '<p class="cx-hint">A record without its most contracts open at once adds no margin.</p>' : '') +
      '<p class="cx-zero ' + (at ? 'bx-neg' : '') + '">' + esc(zw) + '</p>';
    // Each strategy's own figures from the start date, at its own size, in the stats style of the account.
    $('#live-picks').innerHTML = '<h3 class="cx-h3">' + (slugs.length > 1 ? 'The strategies' : 'The strategy') + ' in the account</h3>' +
      '<p class="cx-sub-l">' + (slugs.length > 1 ? 'Each strategy on its own from the start date, at its own size.' : 'Its own figures from the start date, at the size chosen.') + '</p><ul class="cx-lpl">' + slugs.map(function (s, i) {
      var r = recOf(s), g = res.per[i], q = mg.parts[i], k = g.k;
      var mic = q.micros === null ? DASH : num(q.micros), micS = q.micros === null ? 'not in the record' : (k === 1 ? 'as in its test' : num(q.mc) + ' in its test \u00d7 ' + k);
      return '<li><i style="background:' + LCOL[i] + '" aria-hidden="true"></i><div class="cx-lpb">' + nameSpan(r.s) + '<small>' + esc(mktOf(r) + ' \u00b7 ' + zWords((r.low ? 'low' : '') + k)) + '</small>' +
        '<dl class="cx-stats cx-st4' + (at ? ' cx-st3' : '') + '">' + (at ? '' : stat('Net profit', g.net, '', true)) +   // no profit for an account that stopped
        stat('Max drawdown', g.dd, g.rec ? '' : 'from the start date on', false) +
        (at ? '' : '<div><dt>Return on drawdown</dt><dd>' + ((rodd(g.net, g.dd) || {}).t || DASH) + '</dd></div>') +
        '<div><dt>Most micros open at once</dt><dd>' + mic + '<small>' + esc(micS) + '</small></dd></div>' +
        '<div><dt>Margin for those</dt><dd>' + (q.micros === null ? DASH : moneyFull(q.micros * mg.per)) + '<small>' + (q.micros === null ? '' : esc(mic + ' \u00d7 ' + money(mg.per))) + '</small></dd></div></dl>' +
        '<small>' + esc(capFor(r.d)) + '</small></div></li>';
    }).join('') + '</ul>';
    pic = at || !n ? null : { title: slugs.length > 1 ? slugs.length + ' strategies, one live account' : recOf(slugs[0]).s.name + ', live account', sub: day(res.days[0]) + ' to ' + day(res.days[n - 1]) + ', starting with ' + money(B) + ', after commission and slippage',
      legs: slugs.map(function (s, i) { return { name: recOf(s).s.name, size: zWords((recOf(s).low ? 'low' : '') + ks[i]) }; }), line: res.cum,
      big: [['Return on drawdown', (rodd(net, dd) || {}).t || DASH, '#5fd99a'], ['Net profit', amt(net, true), net < 0 ? '#ff6b6b' : '#5fd99a'], ['Max drawdown', moneyFull(dd)]],
      small: [['Average day', amt(mean(n), true)], ['Average week', amt(mean(weeks), true)], ['Average month', amt(avg, true)]],
      days: [['Best day', amt(res.day[hiD], true), '#5fd99a'], ['Worst day', amt(res.day[loD], true), res.day[loD] < 0 ? '#ff6b6b' : ''], even ? ['Full months, low to high', shortK(even.lo) + ' to ' + shortK(even.hi)] : ['Starting balance needed', moneyFull(need)]] };
    Array.prototype.forEach.call(document.querySelectorAll('#live-sum [data-pic]'), function (b) { b.hidden = !pic; });
    drawYear(at ? null : res, mo, slugs.length);
    drawLiveChart();
    liveHash(); done();
  }
  // The trading year of the account: a tile for each month and, under it, every day with its dollars, all strategies added
  // up, with each week's total. Beside the results, under the form, on a wide screen; after the account's figures on a
  // narrow one. No calendar for an account that stopped.
  var yearWide = window.matchMedia ? matchMedia('(min-width: 1000px)') : { matches: true };
  function placeYear() {
    var y = $('#live-year');
    if (yearWide.matches) { if (y.previousElementSibling !== $('#rules')) $('#rules').after(y); } else if (y.previousElementSibling !== $('#live-sum')) $('#live-sum').after(y);
  }
  if (yearWide.addEventListener) yearWide.addEventListener('change', placeYear);
  function tiny(c) {   // a day's dollars in a small square: $850, $4.5K, $104K
    var v = Math.abs(c) / 100, t = v < 999.5 ? String(Math.round(v)) : v < 99950 ? (Math.round(v / 100) / 10).toFixed(1) + 'K' : Math.round(v / 1e3) + 'K';
    return (c < 0 ? MINUS : '') + '$' + t;
  }
  function drawYear(res, mo, many) {
    var box = $('#live-year'), n = res ? res.days.length : 0, by = {}, wkend = {}, was = $('#year-days');
    placeYear();
    box.hidden = !n;
    if (!n) { box.innerHTML = ''; return; }
    var open = was ? was.open : yearWide.matches;
    res.days.forEach(function (x, i) { by[x] = res.day[i]; wkend[new Date(x + 'T00:00:00Z').getUTCDay()] = 1; });
    var cols = [1, 2, 3, 4, 5], first = res.days[0], last = res.days[n - 1], net = res.cum[n - 1];
    if (wkend[0]) cols.unshift(0);
    if (wkend[6]) cols.push(6);
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], start = cols[0];
    var y0 = first.slice(0, 4), y1 = last.slice(0, 4), tiles = '', html = '';
    mo.forEach(function (q) {
      var m = Number(q.k.slice(5, 7)) - 1, y = Number(q.k.slice(0, 4)), f = new Date(Date.UTC(y, m, 1)), l = new Date(Date.UTC(y, m + 1, 0));
      var wk = new Date(f.getTime() - ((f.getUTCDay() - start + 7) % 7) * DAY_MS), rows = '';
      tiles += '<li class="' + (q.v < 0 ? 'is-dn' : 'is-up') + '"><span>' + MON[m] + (y0 !== y1 ? ' ' + String(y).slice(2) : '') + (q.p ? '*' : '') + '</span><b title="' + esc(monthPart(q) + ': ' + moneyFull(q.v, true)) + '">' + tiny(q.v) + '</b></li>';
      while (wk <= l) {
        var cells = '', sum = 0, any = false, inM = false;
        cols.forEach(function (c) {
          var dt = new Date(wk.getTime() + ((c - start + 7) % 7) * DAY_MS), k = dt.toISOString().slice(0, 10);
          if (dt.getUTCMonth() !== m) { cells += '<td class="is-pad"></td>'; return; }
          inM = true;
          if (!(k in by)) { cells += '<td class="is-none"><i>' + dt.getUTCDate() + '</i><span class="bx-vh">no trade closed</span></td>'; return; }
          sum += by[k]; any = true;
          cells += '<td class="' + (by[k] < 0 ? 'is-dn' : 'is-up') + '" title="' + esc(day(k) + ': ' + moneyFull(by[k], true)) + '"><i>' + dt.getUTCDate() + '</i><b>' + tiny(by[k]) + '</b></td>';
        });
        if (inM) rows += '<tr>' + cells + '<td class="cx-yw">' + (any ? '<b class="' + (sum < 0 ? 'bx-neg' : 'bx-pos') + '">' + tiny(sum) + '</b>' : '') + '</td></tr>';
        wk = new Date(wk.getTime() + 7 * DAY_MS);
      }
      html += '<table class="cx-ym"><caption><span>' + esc(monthPart(q)) + '</span> <b class="' + (q.v < 0 ? 'bx-neg' : 'bx-pos') + '">' + moneyFull(q.v, true) + '</b></caption><thead><tr>' +
        cols.map(function (c) { return '<th scope="col">' + DOW[c] + '</th>'; }).join('') + '<th scope="col" class="cx-yw">Week</th></tr></thead><tbody>' + rows + '</tbody></table>';
    });
    box.innerHTML = '<h3 class="cx-h3" id="year-h">The trading year</h3><p class="cx-sub-l">Hypothetical backtest. ' + (many > 1 ? 'All ' + many + ' strategies added together' : 'What the strategy made') + ', ' + day(first) + ' to ' + day(last) + '.</p>' +
      '<p class="cx-yt"><b class="' + (net < 0 ? 'bx-neg' : 'bx-pos') + '">' + moneyFull(net, true) + '</b></p><ul class="cx-yms">' + tiles + '</ul>' +
      (mo.some(function (q) { return q.p; }) ? '<p class="cx-hint">* A part month. K is thousands.</p>' : '<p class="cx-hint">K is thousands.</p>') +
      '<details id="year-days"' + (open ? ' open' : '') + '><summary>Every trading day</summary>' + html + '</details>';
  }
  function drawLiveChart() {
    if (!liveCur) return;
    // An account that would have stopped: every line ends on that day, the account's at the margin it fell to.
    var box = $('#live-lines'), cv = $('#live-c'), r = liveCur.res, B = liveCur.B, M = liveCur.mg.c, n = r.days.length, W = box.clientWidth;
    var stop = liveCur.stop, upTo = stop >= 0 ? stop + 1 : n, acct = r.cum.slice(0, upTo);
    if (stop >= 0) acct[stop] = Math.min(B, M) - B;
    var names = r.slugs.map(function (s) { return recOf(s).s.name; });
    $('#live-legend').innerHTML = legendItem('#ffffff', 'The account', 'is-mid') + (names.length < 2 ? [] : names).map(function (nm, i) { return legendItem(LCOL[i], esc(nm) + ' on its own'); }).join('') +
      legendItem('rgba(216,219,230,0.6)', 'Starting balance') + (stop >= 0 ? legendItem(COL.limit, 'Margin needed') : '');
    $('#live-chart-sub').textContent = (stop >= 0 ? 'The balance after each trading day, to the day the account would have stopped, ' + day(r.days[stop]) + '.' : 'The balance after each trading day.') +
      (names.length < 2 ? '' : ' The faint lines are each strategy on its own from the same starting balance.');
    if (!W || !n) return;
    var H = W < 560 ? 250 : 320, dpr = sharp(box), i, j;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var lo = B, hi = B;
    function seen(v) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (stop >= 0) seen(M);
    for (i = 0; i < upTo; i++) { seen(B + acct[i]); if (r.own.length > 1) for (j = 0; j < r.own.length; j++) seen(B + r.own[j][i]); }
    var span = hi - lo || 1; lo -= span * 0.06; hi += span * 0.06; span = hi - lo;
    var padL = 76, padR = 10, padT = 12, padB = 24, w = W - padL - padR, h = H - padT - padB;
    function X(d) { return padL + w * d / n; }
    function Y(v) { return padT + h * (1 - (v - lo) / span); }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px "IBM Plex Sans", Arial, sans-serif';
    ctx.lineWidth = 1;
    var said = [];
    function hline(v, colr, dash, label) {
      if (v < lo || v > hi) return;
      var y = Math.round(Y(v)) + 0.5;
      ctx.setLineDash(dash); ctx.strokeStyle = colr; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + w, y); ctx.stroke(); ctx.setLineDash([]);
      if (said.some(function (q) { return Math.abs(q - y) < 13; })) return;
      said.push(y);
      ctx.fillStyle = colr; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(label, padL - 6, y);
    }
    hline(B, 'rgba(216,219,230,0.6)', [5, 4], money(B));
    if (stop >= 0) hline(M, COL.limit, [5, 4], money(M));
    hline(0, COL.limit, [5, 4], '$0');
    hline(hi - span * 0.06, '#9a9fb3', [1, 5], money(Math.round((hi - span * 0.06) / 100) * 100));   // whole dollars
    hline(lo + span * 0.06, '#9a9fb3', [1, 5], money(Math.round((lo + span * 0.06) / 100) * 100));
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#9a9fb3';
    ctx.textAlign = 'left'; ctx.fillText(day(r.days[0]), padL, H - 6);
    ctx.textAlign = 'right'; ctx.fillText(day(r.days[n - 1]), padL + w, H - 6);
    function line(vals, colr, width, alpha) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = colr; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(X(0), Y(B));
      for (var d = 0; d < upTo; d++) ctx.lineTo(X(d + 1), Y(B + vals[d]));
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (r.own.length > 1) r.own.forEach(function (o, q) { line(o, LCOL[q], 1.3, 0.5); });
    ctx.shadowColor = 'rgba(255,255,255,0.55)'; ctx.shadowBlur = 8;
    line(acct, '#ffffff', 2.5, 1);
    ctx.shadowBlur = 0;
    if (stop >= 0) {   // the day it stopped: a red dot and its date, on whichever side has the room
      var sx = X(stop + 1), sy = Y(B + acct[stop]), right = sx < padL + w * 0.6;
      ctx.fillStyle = COL.limit; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, 2 * Math.PI); ctx.fill();
      ctx.font = '600 13px "IBM Plex Sans", Arial, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = right ? 'left' : 'right';
      ctx.fillText('Stopped ' + day(r.days[stop]), sx + (right ? 10 : -10), Math.max(padT + 8, sy - 12));
      cv.setAttribute('aria-label', 'The account\u2019s balance from ' + day(r.days[0]) + ': it starts at ' + money(B) + ' and would have stopped on ' + day(r.days[stop]) +
        ', when it was no longer above the margin needed, ' + moneyFull(M) + '.');
      return;
    }
    var mn = r.cum.reduce(function (a, v) { return Math.min(a, v); }, 0);
    cv.setAttribute('aria-label', 'The account\u2019s balance from ' + day(r.days[0]) + ' to ' + day(r.days[n - 1]) + ': it starts at ' + money(B) +
      ', ends at ' + moneyFull(B + r.cum[n - 1]) + ', and its lowest day close is ' + moneyFull(B + mn) + '.');
  }

  /* ---------- the next step for the strategy just tested ---------- */
  // Under the result block (index.html #cx-next), rewritten when the strategy changes: its name, its plan and its price
  // from the catalog, the trial's length from bots-config.js (no trial words when it is 0), an Add to cart button that
  // cart.js owns (data-crt) and a link to its record in the Strategy Library. A coming-soon strategy has no button. With
  // other markets combined, one line and one button per strategy. cart.js labels its buttons when it redraws; the words
  // written here are the same as its own for a strategy not in the cart, and AFT_CART.refresh, when cart.js offers it,
  // sets them from the cart at once.
  var nextKey = null;
  function usd(n) { return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function drawNext(rec) {
    var el = $('#cx-next'), card = $('#next-card'), parts = rec.parts || [{ s: rec.s.slug, low: rec.low }], key = (rec.low ? 'low:' : '') + (rec.id || rec.s.slug);
    if (!el || !card || key === nextKey) return;
    nextKey = key;
    var cfg = window.AFT_BOTS_CONFIG || {}, links = cfg.strategyCheckout || {};
    var td = typeof cfg.trialDays === 'number' && cfg.trialDays > 0 ? Math.floor(cfg.trialDays) : 0;
    el.innerHTML = parts.map(function (p) {
      var slug = p.s, s = stubs[slug].s, soon = s.coming_soon === true, tid = tierOf(s), tier = LAD.filter(function (x) { return x.id === tid; })[0];
      var priced = typeof s.price === 'number' && s.price > 0, month = priced ? usd(s.price) + ' a month' : '';
      var sell = !soon && s.named === true && priced && /^https:\/\/whop\.com\/checkout\/plan_[A-Za-z0-9]+\/?$/.test(String(links[slug] || ''));
      var line = [s.name];
      if (tier) line.push(tier.name);
      if (soon) line.push('Coming soon, not for sale yet'); else if (priced) line.push((td ? td + ' days free, then ' : '') + month);
      return '<div class="cx-next-i"><p class="cx-next-l">' + esc(line.join(' \u00b7 ')) + '</p><div class="cx-next-b">' +
        (sell ? '<button class="crt-add crt-add-open" type="button" data-crt="add" data-crt-t="strat" data-crt-id="' + esc(slug) + '" aria-label="' +
          esc('Add to cart \u00b7 ' + month + ': ' + s.name) + '">' + esc('Add to cart \u00b7 ' + month) + '</button>' : '') +
        '<a class="btn btn-ghost btn-sm" href="../strategies/' + (p.low ? '?mode=low' : '') + '#' + esc(slug) + '">' + esc('Open ' + s.name + '\u2019s record') + '</a></div></div>';
    }).join('');
    card.hidden = false;
    if (window.AFT_CART && typeof window.AFT_CART.refresh === 'function') window.AFT_CART.refresh();
  }

  // The method note names the
  // daily loss limit only while one is set, and the consistency rule only while it is on; with both on it reads as before.
  function howRules(R) {
    var w = 'The loss limit is Static, a Trailing drawdown or an End-of-day drawdown, as chosen above.' +
      (R.bd === null ? '' : ' With the consistency rule on, a start passes on the first day its profit is at the target and no single day made more than ' + R.bd + '% of that profit. Until then it trades on, and it can still be blown.');
    if (R.dl !== null && R.cp !== null) return w + ' A daily loss limit stops that day at the limit, and a consistency rule stops a day at its share of the target; the account trades again the next day.';
    if (R.dl !== null) return w + ' A daily loss limit stops that day at the limit; the account trades again the next day.';
    if (R.cp !== null) return w + ' A consistency rule stops a day at its share of the target; the account trades again the next day.';
    return w;
  }

  /* ---------- drawing everything ---------- */
  var drawn = 0;
  function render(animate) {
    if (lv.on) { renderLive(); return; }   // the Live account mode
    var t0 = (window.performance && performance.now) ? performance.now() : 0;
    var bad = readAll();
    var out = $('#out');
    moreCount();
    if (bad.some(function (b) { return /^(Daily|Consistency|Required|Most)/.test(b); })) $('#more').open = true;
    syncWith();
    var book = bk(), one = st.v !== 'compare', miss = !book.recs[st.s];   // miss: low drawdown mode, and the chosen strategy has no such record
    if (!miss && one) drawMx(curRec(), kOf(curRec()));
    $('#mx').hidden = miss || !one;
    drawLim();
    var noLowT = miss && st.s ? stubs[st.s].s.name + (book.stubs[st.s] ? '\'s low drawdown record could not be loaded.' : ' has no low drawdown record.') : '';
    $('#pick-low').hidden = !noLowT; $('#pick-low').textContent = noLowT;
    $('#no-low').hidden = !miss || !one || !st.s;
    $('#no-low-h').textContent = noLowT;
    if (miss) $('#pick-cap').textContent = '';
    if (one && !st.s) {   // every picker at None
      ['#gate', '#view-one', '#view-cmp', '#msum'].forEach(function (x) { $(x).hidden = true; });
      $('.cx-tabs').hidden = !asked;
      out.classList.remove('is-stale');
      $('#status').textContent = 'Choose a strategy above.';
      writeHash();
      drawn++;
      out.setAttribute('data-drawn', String(drawn));
      return;
    }
    // Until the rules are someone's, the result's place holds the gate: no ring, no compare table, no next step.
    $('#gate').hidden = asked || (miss && one);
    $('.cx-tabs').hidden = !asked;
    $('#view-one').hidden = !asked || !one || miss;
    $('#view-cmp').hidden = !asked || st.v !== 'compare';
    if (!asked) {
      var gt = readMoney(F.target.value), gl = readMoney(F.limit.value);
      $('#gate-nums').textContent = 'The profit target' + (gt.err ? '' : ' (' + money(gt.c) + ')') + ' and the loss limit' + (gl.err ? '' : ' (' + money(gl.c) + ')') +
        ' in the form are example numbers, not your account\u2019s rules.';
      out.classList.remove('is-stale');
      $('#status').textContent = '';
      $('#msum').hidden = true;
      $('#pick-cap').textContent = '';
      writeHash();
      drawn++;
      out.setAttribute('data-drawn', String(drawn));
      return;
    }
    if (bad.length) {
      out.classList.add('is-stale');
      $('#msum').classList.add('is-stale');
      $('#status').textContent = 'The replay waits for: ' + bad.join(', ') + '. Fix the box above to see it again.';
      return;
    }
    out.classList.remove('is-stale');
    $('#msum').classList.remove('is-stale');
    $('#status').textContent = '';
    var R = rulesC(), k = st.x;
    writeHash();
    if (st.v === 'compare') {
      if (book.all) drawCompare(R, k); else { $('#status').textContent = LOADING_ALL; loadAll(book); }   // drawn when the last record arrives (loadAll)
    } else if (!miss) {
      var rec = curRec(), res;
      k = kOf(rec);
      res = run(rec, k, R, true);
      cur = { rec: rec, res: res, tal: tally(res, rec.dates), tal2: runHarsh(rec, k, R), rules: R, k: k };
      $('#one-name').innerHTML = (rec.parts ? rec.parts.map(function (p) { return nameSpan(p.r.s); }).join('<span class="cx-plus"> + </span>') : nameSpan(rec.s)) + '<span class="cx-name-m">' + esc(rec.s.market_line || '') + (rec.low && !rec.parts ? ' \u00b7 low drawdown mode' : '') + '</span>';
      $('#label').textContent = rec.d.label && rec.d.label.text ? rec.d.label.text : 'Hypothetical backtest';
      $('#pick-cap').textContent = capFor(rec.d);
      drawDial(cur.tal, cur.tal2, R.kind);
      drawTrio(rec, k, R);
      drawLines(animate);
      drawCals();
      drawStops(cur.tal, R, rec, k);
      drawHist(cur.tal);
      var sum = 0, tl = cur.tal, kd = KINDS.filter(function (x) { return x.id === R.kind; })[0], sc = scaled(rec, k);
      pic = { title: rec.parts ? rec.parts.length + ' strategies, one prop firm account' : rec.s.name + ', prop firm account', sub: money(R.t) + ' target, ' + money(R.l) + ' ' + (kd ? kd.name : '') + (R.dl !== null || R.cp !== null || R.bd !== null || R.md ? ', with more rules' : '') + '. Replayed from every start day, ' + day(rec.dates[0]) + ' to ' + day(rec.dates[rec.dates.length - 1]),
        legs: rec.parts ? rec.parts.map(function (p) { return { name: p.r.s.name, size: zWords(p.z) }; }) : [{ name: rec.s.name, size: zWords(curZ()) }], line: sc.tot.map(function (v) { sum += v; return sum; }),
        big: [['Passed', num(tl.target) + ' of ' + num(tl.fin), '#5fd99a'], ['Blown', num(tl.limit), tl.limit ? '#ff6b6b' : ''], ['In progress', num(tl.open)]],
        small: [['Average time to the target', tl.avgC === null ? DASH : plural(tl.avgC, 'day', 'days')], ['Net profit in the test', amt(times(recFig(rec).net, k), true)], ['Max drawdown in the test', amt(times(recFig(rec).dd, k))]],
        foot: 'A replay of hypothetical test results. Not a forecast, and not a chance of passing any account. Futures trading involves substantial risk of loss.' };
      drawWL(rec, k);
      drawNext(rec);
      $('#how-rules').textContent = howRules(R);
      var t = cur.tal, cl = clean(t), mcs = microsOf(rec, k), ff = cl && !cur.tal2.limit && R.l > 10000 ? failFor(rec, k, R) : null;
      $('#msum').classList.toggle('is-cnt', cl);
      $('#msum').classList.toggle('is-over', microsOver(mcs));
      $('#msum').innerHTML = (microsOver(mcs) ? '<span class="cx-msum-over">' + esc(overWords(mcs)) + '</span>' : '') + '<span class="cx-msum-mx">' + mxShort(rec, k) + '</span><b>' + (cl ? cleanText(t) : rateText(t)) + '</b> ' + (cl ? CLEAN_L : 'passed') + ' · ' + oc(cl ? COL.none : COL.target, t.target, 'passed') + ' · ' + oc(COL.limit, t.limit, 'blown') + ' · ' +
        oc(COL.open, t.open, 'in progress') + ' · ' + (t.avgC === null ? 'no average time' : 'average ' + plural(t.avgC, 'day', 'days')) +
        (harshShows(t, cur.tal2, R.kind) ? ' · <span class="cx-harsh-s">' + esc(harshShort(cur.tal2)) + '</span>' : '') + (ff ? ' · starts to fail at a ' + money(ff.l) + ' limit' : '') + '. <button type="button" class="cx-jump">See full results <span aria-hidden="true">\u2193</span></button>' +
        '<span class="cx-must cx-must-s">' + MUST + '</span>';
    }
    $('#msum').hidden = !one || miss;
    drawn++;
    out.setAttribute('data-drawn', String(drawn));
    if (t0) out.setAttribute('data-ms', (performance.now() - t0).toFixed(1));
  }
  function setView(v, focus) {
    st.v = v;
    var one = v !== 'compare';
    $('#tab-one').setAttribute('aria-selected', String(one)); $('#tab-one').tabIndex = one ? 0 : -1;
    $('#tab-cmp').setAttribute('aria-selected', String(!one)); $('#tab-cmp').tabIndex = one ? -1 : 0;
    $('#view-one').hidden = !one; $('#view-cmp').hidden = one;
    $('#pick-fld').hidden = !one;
    $('#scale-fld').hidden = one;
    render(one);
    if (focus) (one ? $('#tab-one') : $('#tab-cmp')).focus();
  }

  /* ---------- start ---------- */
  function build() {
    F = { scale: $('#scale'), target: $('#target'), limit: $('#limit'), dlOn: $('#dl-on'), dl: $('#dl'), cpOn: $('#cp-on'), cp: $('#cp'), md: $('#md'), mc: $('#mc') };
    $('#kinds').innerHTML = KINDS.map(function (kd) {
      return '<label class="cx-sgo"><input type="radio" name="kind" value="' + kd.id + '" aria-describedby="kind-note"><span>' + esc(kd.name) + '</span></label>';
    }).join('');
    $('#examples').innerHTML = EXAMPLES.map(function (e, i) {
      return '<button type="button" class="btn btn-ghost btn-sm" data-ex="' + i + '" aria-label="Example numbers, ' + esc(e.label) + ': target ' + money(e.t) + ', loss limit ' + money(e.l) + '">' + esc(e.label.replace(' account', '')) + '<small>' + money(e.t) + ' / ' + money(e.l) + '</small></button>';
    }).join('');
    // the Account type choice and the Live account mode's boxes
    F.acct = $('#acct'); F.ld = $('#ld'); F.lb = $('#lb'); F.lm = $('#lm'); F.oc = $('#oc');
    MKTS.forEach(function (m) { HAS[m] = order.some(function (s) { return mktOf(known(s)) === m; }); });
    GROUPS.forEach(function (g) {   // the prop firm account's other groups
      F['w' + g.id] = $('#w-' + g.id); F['wz' + g.id] = $('#wz-' + g.id);
      F['w' + g.id].addEventListener('change', function () { setWith(g.id); });
      F['wz' + g.id].addEventListener('change', function () { setWith(g.id); });
    });
    // the Live account's rows
    function legAt(el) { return Array.prototype.indexOf.call($('#legs').children, el.closest('.cx-leg')); }
    $('#legs').addEventListener('change', function (e) {
      var p = lv.r[legAt(e.target)];
      if (!p) return;
      if (e.target.classList.contains('cx-leg-s')) { p.s = e.target.value; p.z = p.s ? zFix(p.s, p.z) : '1'; } else p.z = e.target.value;
      drawLegs(); render(true);
    });
    $('#leg-all').innerHTML = '<option value="">Set all to\u2026</option>' + (LOWN ? ['low'] : []).concat(SCALES.map(String)).map(function (z) { return '<option value="' + z + '">' + zWords(z) + '</option>'; }).join('');
    $('#leg-all').addEventListener('change', function () {
      var z = this.value;
      this.value = '';
      if (z) { lv.r.forEach(function (p) { if (p.s) p.z = zFix(p.s, z); }); drawLegs(); render(true); }
    });
    F.acct.addEventListener('change', function () { setAcct(F.acct.value === 'live'); });
    F.ld.addEventListener('change', function () {   // a date outside the range is set to its nearer end
      var v = F.ld.value, a = F.ld.min, z = F.ld.max;
      if (v && a && v < a) { ldOut = v; v = a; } else if (v && z && v > z) { ldOut = v; v = z; }
      lv.d = v; render(true);
    });
    F.lb.addEventListener('input', function () { lv.bSet = true; render(false); });
    F.lm.addEventListener('input', function () { lv.mSet = true; render(false); });
    F.oc.addEventListener('input', function () { render(false); });
    var form = $('#rules');
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id === 'target' || id === 'limit' || id === 'dl' || id === 'cp' || id === 'md' || id === 'mc') { asked = true; render(false); }
    });
    form.addEventListener('change', function (e) {
      var el = e.target;
      if (el.name === 'kind') { asked = true; st.k = el.value; syncSwitches(); render(false); return; }
      if (el === F.dlOn) { asked = true; st.dlOn = el.checked; syncSwitches(); render(false); if (el.checked) F.dl.focus(); return; }
      if (el === F.cpOn) {
        asked = true; st.cpOn = el.checked;
        if (el.checked && String(F.cp.value).trim() === '') F.cp.value = '50';   // the share most often asked for; type your own
        syncSwitches(); render(false); if (el.checked) F.cp.focus();
        return;
      }
      if (el.name === 'cm') { asked = true; st.cm = el.value; render(false); return; }
      if (el === F.scale) setSize(el.value);
    });
    $('#examples').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-ex]');
      if (!b) return;
      var x = EXAMPLES[Number(b.dataset.ex)];
      F.target.value = plain(x.t); F.limit.value = plain(x.l);
      asked = true;
      render(false);
    });
    // "Run the replay with these numbers": the visitor confirms the numbers in the form; the result takes the gate's place.
    $('#gate-go').addEventListener('click', function () {
      asked = true;
      render(true);
      var v = st.v === 'compare' ? $('#view-cmp') : $('#view-one');
      if (!v.hidden) v.focus({ preventScroll: true });
    });
    $('#trio').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-kind]');
      if (!b || b.dataset.kind === st.k) return;
      st.k = b.dataset.kind;
      document.querySelectorAll('input[name="kind"]').forEach(function (r) { r.checked = r.value === st.k; });
      syncSwitches();
      render(false);
      var nb = $('#trio button[data-kind="' + st.k + '"]');
      if (nb) nb.focus();
    });
    $('#view-cmp').addEventListener('click', function (e) {
      var s = e.target.closest('button[data-sort]'), o = e.target.closest('button[data-open]');
      if (s) {
        var key = s.dataset.sort;
        sortBy = sortBy.key === key ? { key: key, dir: -sortBy.dir } : { key: key, dir: key === 'name' || key === 'avg' || key === 'limit' || key === 'open' || key === 'fall' ? 1 : -1 };
        render(false);
        var again = $('#view-cmp button[data-sort="' + key + '"]');
        if (again) again.focus();
      } else if (o) {
        st.s = o.dataset.open;
        st.w = [];
        setView('one', false);
        $('#one-name').setAttribute('tabindex', '-1');
        $('#one-name').focus();
      }
    });
    $('.cx-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[role="tab"]');
      if (b) setView(b.id === 'tab-cmp' ? 'compare' : 'one', false);
    });
    $('.cx-tabs').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        var toCmp = e.key === 'End' || ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && st.v !== 'compare');
        setView(toCmp ? 'compare' : 'one', true);
      }
    });
    $('#dial').addEventListener('click', function (e) { if (e.target.closest('#fail-btn')) seeFail(); else if (e.target.closest('#fail-back')) failBack(); });
    $('#out').addEventListener('click', function (e) { var c = e.target.closest('button[data-copy]'), q = e.target.closest('button[data-pic]'); if (c) copyLink(c); if (q) sharePic(q); });
    $('#low-off').addEventListener('click', function () { setSize('1'); $('#one-name').setAttribute('tabindex', '-1'); $('#one-name').focus(); });
    $('#msum').addEventListener('click', function (e) {
      if (!e.target.closest('.cx-jump')) return;
      var v = $('#view-one');
      v.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
      v.focus({ preventScroll: true });
    });
    // The skip link's #main is not an address of the calculator: the rules stay as they are and the address they wrote
    // is put back (the page has already moved to the content).
    window.addEventListener('hashchange', function (e) {
      if (location.hash === '#main') {
        var old = String(e.oldURL || ''), i = old.indexOf('#');
        try { history.replaceState(null, '', i >= 0 ? old.slice(i) : location.pathname + location.search); } catch (err) { /* the view still works */ }
        return;
      }
      applyHash();
    });
    // both charts are drawn in the screen's own dots, so a new width, another zoom of the page or another screen draws them again
    var lw = 0, rw = 0, late = 0;   // lw: the Live account mode's chart
    function redraw() {
      var a = $('#live-lines').clientWidth, b = $('#lines').clientWidth, d = sharp(a ? $('#live-lines') : $('#lines')).toFixed(3);
      if (a && a + 'x' + d !== lw) { lw = a + 'x' + d; if (lv.on) drawLiveChart(); }
      if (b && b + 'x' + d !== rw) { rw = b + 'x' + d; if (cur && st.v !== 'compare') drawLines(false); }
    }
    if (window.ResizeObserver) { var seenBoth = new ResizeObserver(redraw); seenBoth.observe($('#live-lines')); seenBoth.observe($('#lines')); }
    window.addEventListener('resize', function () { clearTimeout(late); late = setTimeout(redraw, 120); });
    (function screen() {
      if (!window.matchMedia) return;
      var m = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
      if (m.addEventListener) m.addEventListener('change', function () { redraw(); screen(); }, { once: true });
    })();
  }
  // The chosen strategy's size (and, in the compare view, every strategy's): low drawdown mode or a multiple.
  function setSize(z) {
    st.m = zLow(z) ? 'low' : ''; st.x = zNum(z);
    var b = bk();
    function go() {
      if (b !== bk()) return;
      if (st.s && !b.low && !b.recs[st.s]) st.s = firstIn(b);   // its standard record did not load
      render(true);
    }
    if (b.recs[st.s] || !b.stubs[st.s]) { go(); return; }
    waiting();
    fetchRec(st.s, b).then(go);
  }
  // The strategies the address names, each from the set its size asks for (s and m, w and wx, the Live account's ls and
  // lx), read before anything is checked: their records are fetched before the address is applied, so a link opens on its
  // own strategies. Without a strategy of its own the address opens on the first listed one, so that record is asked for too.
  function wanted() {
    var q = {}, b, own;
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* readHash names it */ } }
    });
    b = LOWN && q.m === 'low' ? LOW : STD;
    own = stubs[q.s] ? q.s : order.filter(function (x) { return !!b.stubs[x]; })[0];
    var more = partsOf(q.w, q.wx, b.low ? 'low' : '1').concat(partsOf(q.ls, q.lx, '1'));
    return Promise.all([ensure(own ? [own] : [], b)].concat(more.map(function (p) { return ensure([p.s], bkOf(zKey(p.s, p.z))); })));
  }
  function firstIn(b) { for (var i = 0; i < order.length; i++) if (b.recs[order[i]]) return order[i]; return ''; }
  function applyNow(first) {
    var reset = readHash().concat(readLive());   // readLive reads the Live account keys only
    if (!st.s) st.s = firstIn(bk()) || firstIn(STD);
    if (!bk().low && !recs[st.s]) st.s = firstIn(STD);
    if (!st.s) st.s = order[0];
    if (st.w.length) propSet(propAll());   // in the order of the pickers
    fillControls();
    fillLive();
    var note = $('#addr-note');
    note.hidden = !reset.length;
    note.textContent = reset.length ? 'Some values in the address could not be used and were reset: ' + reset.join(', ') + '.' : '';
    setView(st.v, false);
  }
  function applyHash() { wanted().then(function () { applyNow(false); }); }

  /* ---------- loading the records ---------- */
  function take(s, d, b) {
    if (!usable(d)) { b.gone[s.slug] = true; return false; }
    b.recs[s.slug] = { s: s, d: d, low: b.low, tot: d.days.map(function (e) { return cents(e[1]); }), dates: d.days.map(function (e) { return e[0]; }),
      dp: d.day_paths.map(function (p) { return p.map(cents); }), dp2: d.day_paths_alt.map(function (p) { return p.map(cents); }), k: null, sc: null };
    return true;
  }
  // A record that did not load or cannot be replayed: its option reads "<name> (no record)" and cannot be chosen.
  function markGone() {
    if (!F.scale) return;
    syncWith();
    drawLegs();
  }
  function fetchRec(slug, b) {   // one request per record; resolves true when the record can be replayed
    if (!b.pend[slug]) {
      b.pend[slug] = fetch(DATA + b.dir + slug + '.json' + VER, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { return take(stubs[slug].s, d, b); }, function () { b.gone[slug] = true; return false; })
        .then(function (ok) { if (!ok) markGone(); return ok; });
    }
    return b.pend[slug];
  }
  function ensure(slugs, b) { return Promise.all(slugs.filter(function (s) { return !!b.stubs[s]; }).map(function (s) { return fetchRec(s, b); })); }
  function firstRec(i) {   // the first listed record that loads, tried in order
    if (i >= order.length) return Promise.resolve(false);
    return fetchRec(order[i], STD).then(function (ok) { return ok || firstRec(i + 1); });
  }
  // Every record of a set, asked for once: when "Compare all" is opened (render), which is drawn when the last one arrives.
  function loadAll(b) {
    if (!b.rest) b.rest = loadRest(b).then(function () {
      b.all = true;
      document.body.setAttribute(b.low ? 'data-all-low' : 'data-all', '1');
      if (!lv.on && asked && st.v === 'compare' && b === bk()) render(false);
    });
    return b.rest;
  }
  function loadRest(b) {   // every other record, four at a time, in the catalog's order
    var q = order.filter(function (s) { return !!b.stubs[s] && !b.pend[s]; }), live = 0;
    return Promise.all(Object.keys(b.pend).map(function (s) { return b.pend[s]; }).concat(new Promise(function (done) {
      function next() {
        if (!q.length) { if (!live) done(); return; }
        live++;
        fetchRec(q.shift(), b).then(function () { live--; next(); });
      }
      for (var i = 0; i < 4; i++) next();
    })));
  }
  // A strategy was chosen whose record has not arrived: the results on screen wait, and the page says why.
  function waiting() {
    $('#out').classList.add('is-stale');
    $('#msum').classList.add('is-stale');
    if (lv.on) { var m = $('#live-msg'); m.hidden = false; m.textContent = LOADING; } else $('#status').textContent = LOADING;
  }

  window.AFT_CALC = { replay: replay, summary: summary, version: 2, loadAll: function (low) { return loadAll(low ? LOW : STD); },
    shuffled: function (paths, rules, n) {   // the shuffled orders' own figures, for a check: the tested order through the same steps, then n random ones
      var a = argsC(paths, rules), sh = shuffler(a.dp, a.R), first = sh.pass(), list = [];
      while (list.length < n) list.push(sh.next());
      return { first: first, sum: shufSum(list), words: shufWords(shufSum(list)) };
    } };
  // A coming-soon strategy is listed like the others once it has figures (its data file); without them none is fetched.
  var FIGS = CAT.figures || {};
  var list = (CAT.strategies || []).filter(function (s) {
    return s && (s.coming_soon === true ? Object.prototype.hasOwnProperty.call(FIGS, s.slug) : s.named === true) && /^[a-z0-9-]+$/.test(String(s.slug)) && s.name;
  });
  list.forEach(function (s) {
    if (stubs[s.slug]) return;
    stubs[s.slug] = { stub: true, s: s, d: { figures: FIGS[s.slug] || {} } };
    order.push(s.slug);
  });
  // The strategies with a low drawdown record: the generated list (data/lowdd.js), its own figures. None listed, no mode.
  var LFIGS = (window.AFT_BOTS_LOWDD || {}).figures || {}, LOWN = 0;
  order.forEach(function (slug) {
    if (!Object.prototype.hasOwnProperty.call(LFIGS, slug)) return;
    LOW.stubs[slug] = { stub: true, s: stubs[slug].s, d: { figures: LFIGS[slug] || {} } };
    LOWN++;
  });
  function noRecord() { $('#status').textContent = 'No strategy record could be loaded. Try again later.'; }
  if (!order.length) { noRecord(); return; }
  // First the strategy the page opens on (the address's, or the first listed) and any other the address names.
  wanted().then(function () {
    return firstIn(STD) || firstIn(LOW) ? true : firstRec(0);
  }).then(function (ok) {
    if (!ok) { noRecord(); return; }
    build();
    markGone();
    applyNow(true);
    document.body.setAttribute('data-ready', '1');   // the other records are fetched when chosen, or all of them when "Compare all" is opened
  });
})();
