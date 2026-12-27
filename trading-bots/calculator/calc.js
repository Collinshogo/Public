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
     kept apart (STD and LOW), the mode offers only strategies that have such a record, and it draws no balance curve.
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
  // One strategy to an account: the page offers no way to add a second one. true puts back the pickers for the other
  // markets, in both account types, with their own sentences. An address that names several strategies opens with their
  // combined figures either way, under the line SHARE_ONE.
  var MULTI = false;
  var SHARE_ONE = 'These would share one account. We say one strategy per prop firm: several can accidentally hedge each other.';
  // The multiples of the tested results. The control stays (SCALES = [1] would remove it).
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
  // has been asked for and has arrived; rest: that request. The Live account always replays the standard records.
  var STD = { dir: '', low: false, recs: recs, stubs: stubs, gone: gone, pend: pend, all: false, rest: null };
  var LOW = { dir: 'lowdd/', low: true, recs: {}, stubs: {}, gone: {}, pend: {}, all: false, rest: null };
  function bk() { return st.m === 'low' ? LOW : STD; }   // the set the Prop firm account mode replays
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
  var DEF = { s: '', w: '', m: '', k: 'eod', t: 300000, l: 200000, dlOn: false, dl: null, cpOn: false, cm: 'best', cp: null, md: 0, mc: null, x: 1, v: 'one' };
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
  function perMkt(v) { var o = {}; MKTS.forEach(function (m) { o[m] = v; }); return o; }   // one value for every market
  var HAS = {};   // market -> a loaded record trades it (set in build()); a market with none shows no picker
  var lv = { on: false, s: perMkt(''), d: '', b: null, bSet: false,   // bSet: a starting balance was typed
    x: perMkt(1), m: 20000, mSet: false, oc: 0 };   // a multiplier per market; the margin per micro (mSet: typed); other monthly costs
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
    var p = ['s=' + encodeURIComponent(st.s)];
    if (st.w) p.push('w=' + encodeURIComponent(st.w));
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
    if (!raw) return reset;
    raw.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { q[kv.slice(0, i)] = '\u0000'; } }
    });
    if ('t' in q || 'l' in q) asked = true;
    if ('m' in q) { if (q.m === 'low' && LOWN) st.m = 'low'; else reset.push('low drawdown mode'); }
    // in low drawdown mode a listed strategy without such a record stays chosen, and the page says it has none
    if ('s' in q) { if (st.m === 'low' ? !!stubs[q.s] : !!recs[q.s]) st.s = q.s; else reset.push('strategy'); }
    if ('w' in q) { st.w = q.w; if (withSlugs().join(',') !== q.w) reset.push('strategies traded with it'); st.w = withSlugs().join(','); }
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
    if ('v' in q) { if (q.v === 'compare' || q.v === 'one') st.v = q.v; else reset.push('view'); }
    return reset;
  }
  function fillControls() {
    if (F.low) F.low.checked = st.m === 'low';
    fillPicks();
    F.pick.value = st.s;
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
    if (F.scale) F.scale.value = String(st.x);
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
  function ruleKey(rec, k, R) { return [rec.low ? 'low' : '', (rec.parts || [rec.s.slug]).join('+'), k, R.kind, R.t, R.l, R.dl, R.cp, R.bd, R.md].join('|'); }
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
    var b = bk(), sum = 0, miss = 0, slugs = rec.parts || [rec.s.slug];
    slugs.forEach(function (x) { var c = mcOf(b.recs[x]); if (c === null) miss++; else sum += c; });
    return { n: miss === slugs.length ? null : sum * k, one: sum, k: k, many: slugs.length > 1, miss: miss };
  }
  function microsOver(m) { return st.mc !== null && m.n !== null && m.n > st.mc; }
  function microsLine(m) {
    if (m.n === null) return '';
    return '<li id="dial-mc">' + esc((m.many ? 'Most micros open at once: up to ' + num(m.n) + ', if each held its most at the same moment' : 'Most micros open at once in the test: ' + num(m.one)) +
      (!m.many && m.k > 1 ? ' as tested, ' + num(m.n) + ' at ' + m.k + '\u00d7' : '') + (m.many && m.k > 1 ? ', at ' + m.k + '\u00d7' : '') + '.' +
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
    var ss = (rec.parts || [rec.s.slug]).map(function (x) { return stubs[x].s; });
    if (ss.length === 1 && !hasParts(ss[0])) return '';
    return ss.length === 1 ? ss[0].name + ' can hold several trades at once. This replay counts them one after another, so a real trailing limit can move further than shown here.' :
      'Together they can hold several trades at once. The records carry no trade times, so a real trailing limit can move further than shown here.';
  }

  // "Copy link to this result": the address holds every rule, so the link opens on the same result.
  function copyHtml(id, what) {
    return '<p class="cx-copy"><button type="button" class="btn btn-ghost btn-sm" data-copy="">Copy link to this ' + what + '</button> <span role="status" id="' + id + '"></span></p>';
  }
  function copyLink(btn) {
    var out = btn.parentNode.querySelector('[role="status"]'), url = location.href;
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
      copyHtml('copy-one', 'result') + '</div></div>';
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
  function atWords(k) { return 'At ' + k + '\u00d7'; }
  // The closed picker shows the strategy's name only (and its Coming soon mark) as the select's own
  // text; the open list keeps name, return on drawdown and max drawdown (optText). An earlier version laid a label over the select and hid the select's
  // text with -webkit-text-fill-color, which draws two offset copies wherever that is not honoured (forced colours, some
  // engines). A later one lengthened every option when the list opened and shortened the chosen one on
  // change or blur; a list closed without a choice (Escape, a tap on the chosen option, a tap outside) fired neither, so the
  // closed box kept the long text, cut. Now the chosen option's own text is always the name, open or closed, and every other
  // option keeps name, return on drawdown and max drawdown; nothing depends on knowing when the list opens or closes. The chosen
  // strategy's figures are in the record panel under the picker.
  function pickName(rec) { return rec.s.name + (rec.s.coming_soon === true ? ' (Coming soon)' : ''); }
  function selTexts(sel, b) {   // b: the set of records the picker chooses from (the standard one when none is given)
    var o = sel.options;
    b = b || STD;
    for (var i = 0; i < o.length; i++) {
      var v = o[i].value, r = known(v, b), off = b.gone[v] === true;
      if (!r) { if (stubs[v]) o[i].text = stubs[v].s.name + (i === sel.selectedIndex ? '' : NO_LOW); continue; }   // chosen: the line under the picker says it
      var t = off ? r.s.name + ' (no record)' : (i !== sel.selectedIndex ? optText(r) : pickName(r));
      if (o[i].text !== t) o[i].text = t;
      if (o[i].disabled !== off) o[i].disabled = off;
    }
  }
  function pickTexts() { selTexts(F.pick, bk()); }
  // The strategy picker and the other markets' pickers list the chosen set's strategies. In low drawdown mode that is
  // the ones with such a record; a chosen strategy without one stays in the list and says so.
  var NO_LOW = ' (no low drawdown record)', pickKey = null;
  function optsOf(slugs, b) { return slugs.map(function (x) { return '<option value="' + esc(x) + '">' + esc(known(x, b) ? optText(known(x, b)) : stubs[x].s.name + NO_LOW) + '</option>'; }).join(''); }
  function fillPicks() {
    var b = bk(), odd = st.s && !b.stubs[st.s] ? st.s : '', key = (b.low ? 'low|' : '|') + odd;
    if (key === pickKey) return;
    pickKey = key;
    F.pick.innerHTML = optsOf(order.filter(function (x) { return !!b.stubs[x] || x === odd; }), b);
    MKTS.forEach(function (m) {
      F['wp' + m].innerHTML = '<option value="">None</option>' + optsOf(order.filter(function (x) { return !!b.stubs[x] && mktOf(known(x)) === m; }), b);
    });
    if (st.s) F.pick.value = st.s;
    pickTexts();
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
    var own = 'Max drawdown in the test at ' + k + '\u00d7: ' + moneyFull(x) + (rec.parts ? '' : ', TradingView Strategy Tester\u2019s own figure');
    // Until the rules are someone's (asked), the loss limit in the box is an example and no replay is on screen: the line
    // gives the record's own figure and nothing about a limit, a fall or a result.
    if (!asked) return own + '.';
    return own +
      '; your loss limit: ' + (lim.err ? DASH : money(lim.c)) + '. ' + (st.dlOn || (st.cpOn && st.cm === 'stop') ? '' : fallWords(rec, k, st.k) + ' ') +
      'The replay shows how many accounts were blown.';
  }
  // Under the Loss limit box they are about (index.html #lim-line); none in the compare view.
  function drawLim() {
    var el = $('#lim-line'), ll = st.v !== 'compare' && bk().recs[st.s] ? limitLine(curRec(), st.x) : '';
    el.hidden = !ll;
    el.textContent = ll;
  }
  function drawMx(rec, k) {
    var g = recFig(rec);
    var rows = [
      ['Net profit', 'net', amt(g.net, true), amt(times(g.net, k), true), tone(g.net)],
      ['Max drawdown', 'dd', amt(g.dd), amt(times(g.dd, k)), ''],
      ['Avg per month', 'mon', amt(g.mon, true), amt(times(g.mon, k), true), tone(g.mon)],
      ['Return on drawdown', 'rod', g.rod || DASH, g.rod || DASH, '']
    ];
    $('#mx').innerHTML = '<h3 class="cx-mx-h" id="mx-h">' + (rec.low ? (rec.parts ? 'Their combined low drawdown records' : 'Its low drawdown record') : rec.parts ? 'Their combined record' : 'Its tested record') + '</h3>' +
      '<table class="cx-mxt"><caption class="bx-vh">Hypothetical backtest figures, as tested and at ' + k + '\u00d7</caption><thead><tr><td></td><th scope="col">As tested</th><th scope="col">' + atWords(k) + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr data-row="' + r[1] + '"><th scope="row">' + r[0] + '</th><td class="' + r[4] + '">' + r[2] + '</td><td class="' + r[4] + '">' + r[3] + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="cx-mxn" id="mx-n">Hypothetical backtest results. ' + atWords(k) + ': every day times ' + k +
        '. Return on drawdown is the net profit as a percentage of the max drawdown, and it is the same at any multiplier.</p>';
  }
  function mxShort(rec, k) {   // the same in one line, repeated by the result line on a phone; HTML, each figure kept whole
    var g = recFig(rec);   // each label stays with its figure (cx-nw), so a narrow line breaks only at a dot
    function nw(t) { return '<span class="cx-nw">' + esc(t) + '</span>'; }
    return nw((k === 1 ? 'As tested' : atWords(k)) + ': net profit ' + amt(times(g.net, k), true)) + ' \u00b7 ' + nw('max drawdown ' + amt(times(g.dd, k))) +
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
  // One account holds at most one strategy per market (MKTS), each at its tested size times the page's multiple
  // (st.x, the Multiplier). Every amount is in whole cents.
  // A stub (the record has not arrived) takes the catalog's market code, which every record's symbol agrees with.
  function mktOf(rec) {
    var m = /([A-Z0-9]{2,4})1!$/.exec(String((rec.d.test || {}).symbol || '')), c = rec.stub ? String(marketCode(rec.s) || '').toUpperCase() : (m ? m[1] : '');
    return c && MKTS.indexOf(c) >= 0 ? c : '';
  }
  function capC(rec) { var v = (rec.d.test || {}).start_capital_usd; return typeof v === 'number' && isFinite(v) && v > 0 ? cents(v) : null; }
  function liveSlugs() { return MKTS.map(function (m) { return lv.s[m]; }).filter(function (s) { return s && recs[s]; }); }
  // The range every picked record covers: from the latest test start to the earliest test end. The start dates are the
  // days any picked record traded in that range; a record that did not trade on a day adds $0 to it. A record's range
  // is its stated window, widened to its own first and last day where one lies outside it (a trade closed after
  // 18:00 New York on the window's last date belongs to the next session day), so no day a record holds is left out.
  function liveSpan(slugs, b) {   // b: the set of records (the standard one when none is given)
    var lo = '', hi = '', set = {}, recs = (b || STD).recs;
    slugs.forEach(function (s) {
      var r = recs[s], t = r.d.test || {}, d0 = r.dates[0], d1 = r.dates[r.dates.length - 1],
        a = /^\d{4}-\d\d-\d\d$/.test(t.window_from) && t.window_from < d0 ? t.window_from : d0,
        b = /^\d{4}-\d\d-\d\d$/.test(t.window_to) && t.window_to > d1 ? t.window_to : d1;
      if (a > lo) lo = a;
      if (!hi || b < hi) hi = b;
    });
    slugs.forEach(function (s) { recs[s].dates.forEach(function (x) { if (x >= lo && x <= hi) set[x] = 1; }); });
    return { lo: lo, hi: hi, days: Object.keys(set).sort() };
  }
  function liveDefB(slugs) {   // the picked records' tested start capital, the largest if they differ
    var b = null;
    slugs.forEach(function (s) { var c = capC(recs[s]); if (c !== null && (b === null || c > b)) b = c; });
    return b === null ? 2500000 : b;
  }
  // The combined account from a start date: each day's result is the sum of the picked records' results that day.
  // low is the lowest the balance can have stood within the day: the balance before the day plus each record's own
  // lowest point that day (never above $0), as if they all came at the same moment; the records carry no trade times.
  // fall is the largest fall from a high within the day, worst case, and a high reached inside a day counts as a high
  // (as in the prop firm replay). Each record keeps the order of its own day path, in each of the replay's two orders;
  // what the records do not say is how their moves lie against each other, so on a day more than one traded the worst
  // case takes them together: the day's low is every record's lowest point at one moment (low), the day's high every
  // record's highest point at one moment, and the largest fall inside the day every record's own largest fall of the
  // day at one time. On a day one record traded this is that record's own day path walked. The larger of the two
  // orders is kept.
  // ks is one multiplier for every record, or one per record in the order of slugs. Each record's own figures
  // from the start date are kept too: its net result, and its largest fall from a high on day closes (dd) and within the
  // day (ddL, along its own day paths, the larger of the two orders), each at its own multiplier. Where the period
  // holds every day of a record, that record's ddL is never less than its own max drawdown (the tester's figure) at
  // the multiplier, and with one record alone the account's fall is not either (rec: true marks it).
  function walkFall(w, b, p, k) {   // a day path walked from the balance b; w keeps the highest point so far and the largest fall from it
    for (var z = 0; z < p.length; z++) { var v = b + p[z] * k; if (w.pk - v > w.f) w.f = w.pk - v; if (v > w.pk) w.pk = v; }
  }
  function dayFall(p) {   // one day path alone, from 0: its lowest point (never above 0), its highest (never below 0), its largest fall from a high
    var lo = 0, hi = 0, f = 0;
    for (var z = 0; z < p.length; z++) { if (hi - p[z] > f) f = hi - p[z]; if (p[z] > hi) hi = p[z]; if (p[z] < lo) lo = p[z]; }
    return { lo: lo, hi: hi, f: f };
  }
  // One day of the account in the worst case: from the balance c, the lows together, the highs together, the falls together.
  function dayWorst(w, c, lo, hi, f) {
    if (w.pk - (c + lo) > w.f) w.f = w.pk - (c + lo);
    if (f > w.f) w.f = f;
    if (c + hi > w.pk) w.pk = c + hi;
  }
  function liveRun(slugs, ks, from) {
    var sp = liveSpan(slugs), days = sp.days.filter(function (x) { return x >= from; });
    var per = slugs.map(function (s, j) {
      var r = recs[s], at = {};
      r.dates.forEach(function (x, i) { at[x] = i; });
      return { r: r, at: at, k: Array.isArray(ks) ? ks[j] : ks, o: 0, own: [], pk: 0, dd: 0, n: 0, wa: { pk: 0, f: 0 }, wb: { pk: 0, f: 0 } };
    });
    var day = [], cum = [], low = [], c = 0, A = { pk: 0, f: 0 }, B = { pk: 0, f: 0 };
    days.forEach(function (x) {
      var tot = 0, dip = 0, a = { lo: 0, hi: 0, f: 0 }, b = { lo: 0, hi: 0, f: 0 };
      per.forEach(function (p) {
        var i = p.at[x], k = p.k;
        if (i !== undefined) {
          var da = dayFall(p.r.dp[i]), db = dayFall(p.r.dp2[i]);
          walkFall(p.wa, p.o, p.r.dp[i], k); walkFall(p.wb, p.o, p.r.dp2[i], k);
          a.lo += da.lo * k; a.hi += da.hi * k; a.f += da.f * k;
          b.lo += db.lo * k; b.hi += db.hi * k; b.f += db.f * k;
          tot += p.r.tot[i] * k; dip += da.lo * k; p.o += p.r.tot[i] * k; p.n++;
          if (p.o > p.pk) p.pk = p.o;
          if (p.pk - p.o > p.dd) p.dd = p.pk - p.o;
        }
        p.own.push(p.o);
      });
      dayWorst(A, c, a.lo, a.hi, a.f); dayWorst(B, c, b.lo, b.hi, b.f);
      low.push(c + dip); c += tot; day.push(tot); cum.push(c);
    });
    var fall = Math.max(A.f, B.f), whole = false;
    var own = per.map(function (p) {
      var f = Math.max(p.dd, p.wa.f, p.wb.f), g = times(recFig(p.r).dd, p.k), all = p.n === p.r.dates.length && g !== null;
      if (all && g > f) f = g;
      if (all && per.length === 1) { whole = true; if (g > fall) fall = g; }
      return { net: p.o, dd: p.dd, ddL: f, k: p.k, rec: all };
    });
    return { slugs: slugs, ks: per.map(function (p) { return p.k; }), span: sp, days: days, day: day, cum: cum, low: low, fall: fall, rec: whole,
      own: per.map(function (p) { return p.own; }), per: own };
  }
  // The margin the account needs: each record's most contracts open at once in its test (figures.max_contracts)
  // times its multiplier, added up as if every record held its most at the same moment, times the margin per micro.
  function mcOf(rec) { var v = ((rec.d || {}).figures || {}).max_contracts; return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null; }
  function liveMargin(slugs, ks, per) {
    var parts = slugs.map(function (s, j) {
      var c = mcOf(recs[s]), k = Array.isArray(ks) ? ks[j] : ks;
      return { mc: c, k: k, micros: c === null ? null : c * k };
    });
    var micros = 0, missing = 0;
    parts.forEach(function (p) { if (p.micros === null) missing++; else micros += p.micros; });
    return { parts: parts, micros: micros, c: micros * per, per: per, missing: missing };
  }
  // The starting balance needed not to reach $0: from the start date, the lowest the balance went below the starting
  // balance; from the worst moment, the largest fall from a high (the start counts as a high). Each on day closes and
  // within the day, worst case; within the day a high reached inside a day counts too (liveRun's fall), so the figure
  // is never below the one a high on a day close alone would give.
  function liveNeeds(res) {
    var minC = 0, minL = 0, peak = 0, dd = 0, ddL = 0;
    for (var i = 0; i < res.cum.length; i++) {
      var l = Math.min(res.low[i], res.cum[i]);
      if (l < minL) minL = l;
      if (peak - l > ddL) ddL = peak - l;
      if (res.cum[i] < minC) minC = res.cum[i];
      if (res.cum[i] > peak) peak = res.cum[i];
      if (peak - res.cum[i] > dd) dd = peak - res.cum[i];
    }
    return { start: -minC, startL: -minL, dd: dd, ddL: Math.max(dd, ddL, res.fall || 0) };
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
    var cfg = window.AFT_BOTS_CONFIG || {}, ss = slugs.map(function (x) { return stubs[x].s; });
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
  function sizeWords(k) { return k === 1 ? 'as tested' : k + '\u00d7 tested'; }
  function sizesWords(ks) {   // one size for all, or each its own
    return ks.every(function (k) { return k === ks[0]; }) ? sizeWords(ks[0]) : 'at its own multiplier';
  }
  var WDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function wday(iso) { return WDAY[new Date(iso + 'T00:00:00Z').getUTCDay()] + ', ' + day(iso); }
  function isDate(t) {
    if (!/^\d{4}-\d\d-\d\d$/.test(t)) return false;
    var d = new Date(t + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
  }
  function liveKs(slugs) { return slugs.map(function (s) { return lv.x[mktOf(recs[s])] || 1; }); }

  /* ---------- strategies on other markets traded with the chosen one, in one prop firm account ---------- */
  // The picked records over the range they all cover (liveSpan), each as tested: each day's result is the sum of
  // their results that day. The records carry no trade times, so within a day each record's turning points are spread
  // evenly over the day and the account's running result is their sum at every one of those moments (each record's line
  // runs straight between its points, as the replay walks it). The harsher order puts every record's best point of the day
  // first and their lowest points together after it. A day only one of them traded keeps that record's own two paths.
  var combos = {};
  function withSlugs() {
    var recs = bk().recs, main = recs[st.s] || stubs[st.s], mm = main ? mktOf(main) : '', got = {};
    String(st.w || '').split(',').forEach(function (s) {
      var r = recs[s], m = r ? mktOf(r) : '';
      if (r && m && m !== mm && !got[m]) got[m] = s;
    });
    return MKTS.filter(function (m) { return got[m]; }).map(function (m) { return got[m]; });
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
  function comboRec(slugs) {
    var b0 = bk(), recs = b0.recs, key = (b0.low ? 'low:' : '') + slugs.join('+');
    if (combos[key]) return combos[key];
    var sp = liveSpan(slugs, b0), parts = slugs.map(function (s) {
      var r = recs[s], at = {};
      r.dates.forEach(function (x, i) { at[x] = i; });
      return { r: r, at: at };
    });
    var tot = [], dp = [], dp2 = [];
    sp.days.forEach(function (x) {
      var on = parts.filter(function (p) { return p.at[x] !== undefined; });
      var t = 0;
      on.forEach(function (p) { t += p.r.tot[p.at[x]]; });
      tot.push(t);
      if (on.length === 1) { dp.push(on[0].r.dp[on[0].at[x]]); dp2.push(on[0].r.dp2[on[0].at[x]]); return; }
      dp.push(mergePaths(on.map(function (p) { return p.r.dp[p.at[x]]; })));
      var hi = 0, lo = 0;
      on.forEach(function (p) {
        var a = p.r.dp[p.at[x]], mx = 0, mn = 0;
        for (var z = 0; z < a.length; z++) { if (a[z] > mx) mx = a[z]; if (a[z] < mn) mn = a[z]; }
        hi += mx; lo += mn;
      });
      dp2.push([hi, lo, t]);
    });
    // its own figures: net profit, the largest drop from a high over every point of the merged paths, per month
    var b = 0, pk = 0, dd = 0, mo = {};
    dp.forEach(function (p, i) {
      for (var z = 0; z < p.length; z++) { var v = b + p[z]; if (pk - v > dd) dd = pk - v; if (v > pk) pk = v; }
      b += tot[i];
      mo[sp.days[i].slice(0, 7)] = 1;
    });
    var nm = Object.keys(mo).length, all = function (f) { return slugs.every(function (s) { return !!((recs[s].d.test || {})[f]); }); };
    var rec = {
      parts: slugs, low: b0.low,
      s: { name: slugs.map(function (s) { return recs[s].s.name; }).join(' + '),
        market_line: slugs.map(function (s) { return marketCode(recs[s].s) || mktOf(recs[s]); }).join(' + ') + ' \u00b7 one account' },
      d: { label: { text: 'Hypothetical backtests, traded together' },
        test: { window_from: sp.lo, window_to: sp.hi, commission: all('commission'), slippage: all('slippage') },
        days: sp.days.map(function (x, i) { return [x, tot[i] / 100]; }),
        figures: { net_profit_usd: b / 100, max_drawdown_usd: dd / 100, monthly_profit_usd: nm ? Math.round(b / nm) / 100 : null } },
      tot: tot, dp: dp, dp2: dp2, dates: sp.days
    };
    combos[key] = rec;
    return rec;
  }
  function curRec() { var w = withSlugs(), recs = bk().recs; return w.length && recs[st.s] ? comboRec([st.s].concat(w)) : recs[st.s]; }
  function syncWith() {
    var b = bk(), recs = b.recs, mm = stubs[st.s] ? mktOf(recs[st.s] || stubs[st.s]) : '', w = withSlugs(), by = {};
    w.forEach(function (s) { by[mktOf(recs[s])] = s; });
    MKTS.forEach(function (m) {
      var sel = F['wp' + m];
      if (!sel) return;
      sel.closest('.cx-inl').hidden = m === mm || !HAS[m];
      sel.value = by[m] || '';
      selTexts(sel, b);
    });
    st.w = w.join(',');
    if ($('#with-n')) $('#with-n').textContent = w.length ? '\u00b7 ' + w.length + ' chosen' : '';
  }
  window.AFT_CALC_LIVE = { run: function (slugs, ks, from) { return liveRun(slugs, ks, from); }, needs: liveNeeds, zero: liveZero, span: liveSpan,
    margin: liveMargin, stops: liveStops, cost: planCost, months: monthsIn };

  var liveCur = null, TEXTP = null, ldOut = '';
  var LCOL = ['#8ea0ff', '#f5c542', '#c58cff', '#19e6f7', '#8ae234', '#8ea4bd'];   // one per strategy held, in MKTS order: as many as MKTS
  // The count is the markets that have a strategy to pick, in words: three until a strategy on a fourth market is listed.
  var NUMW = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
  // The Live account's picker: one strategy and its multiplier. An address that names several shows them as the picker's
  // first line, and choosing a strategy puts it there alone.
  var oneKey = null;
  function fillOne() {
    var slugs = liveSlugs(), first = slugs.length === 1 ? '' : slugs.length ? listOf(slugs.map(function (x) { return stubs[x].s.name; })) : 'Choose a strategy';
    if (oneKey !== first) {
      oneKey = first;
      F.l1.innerHTML = (first ? '<option value="">' + esc(first) + '</option>' : '') + optsOf(order, STD);
    }
    F.l1.value = slugs.length === 1 ? slugs[0] : '';
    selTexts(F.l1);
    F.l1x.hidden = slugs.length > 1;   // several from an address keep the multipliers the address gave them
    F.l1x.value = String(slugs.length === 1 ? lv.x[mktOf(recs[slugs[0]])] : 1);
  }
  function pickWords() { var n = MKTS.filter(function (m) { return HAS[m]; }).length; return 'Choose up to ' + (NUMW[n] || String(n)) + ' strategies, one per market'; }
  function leadLive() { return !MULTI ? 'Choose a strategy, and see how one account would have gone from a start date.' : pickWords() + ', and see how one account holding them all would have gone from a start date.'; }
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
      else if (lv.d && from !== lv.d) note = (slugs.length > 1 ? 'No chosen strategy traded' : stubs[slugs[0]].s.name + ' did not trade') + ' on ' + wday(lv.d) + ', so the replay starts on the next tested day, ' + wday(from) + '.';
    }
    ldOut = '';
    var el = $('#ld-note');
    el.hidden = !note; el.textContent = note;
    sp.from = from;
    return sp;
  }
  // As the prop picker: the chosen strategy's own text is its name; the others show name, return on drawdown and max drawdown.
  function lpTexts(sel) { selTexts(sel); }
  function fillLive() {
    var grid = $('.cx-grid'), lead = $('.cx-head .bx-s-lead');
    if (TEXTP === null) TEXTP = { h2: $('#rules-h').textContent, lead: lead.textContent };
    F.acct.value = lv.on ? 'live' : 'prop';
    grid.classList.toggle('is-live', lv.on);
    $('#rules-h').textContent = lv.on ? 'Your live account' : TEXTP.h2;
    lead.textContent = lv.on ? leadLive() : TEXTP.lead;
    MKTS.forEach(function (m) { F['lp' + m].value = lv.s[m]; lpTexts(F['lp' + m]); F['lx' + m].value = String(lv.x[m]); });
    fillOne();
    var slugs = liveSlugs();
    fillLiveDates(slugs);
    F.lb.value = plain(lv.bSet && lv.b ? lv.b : liveDefB(slugs));
    F.lm.value = plain(lv.mSet && lv.m ? lv.m : MPM);
    F.oc.value = lv.oc ? plain(lv.oc) : '';
    errShow('lb', '');
    errShow('oc', '');
    errShow('lm', '');
  }
  function liveHash() {
    var p = ['a=live', 'ls=' + liveSlugs().map(encodeURIComponent).join(',')];
    if (lv.d && liveCur && liveCur.res.span.days[0] !== lv.d) p.push('ld=' + lv.d);
    if (lv.bSet && lv.b) p.push('lb=' + plain(lv.b));
    MKTS.forEach(function (m) { if (HAS[m] && lv.x[m] !== 1 && (MULTI || lv.s[m])) p.push('x' + m + '=' + lv.x[m]); });   // a multiplier per market that has a picker
    if (lv.mSet && lv.m && lv.m !== MPM) p.push('mm=' + plain(lv.m));
    if (lv.oc) p.push('oc=' + plain(lv.oc));
    var h = '#' + p.join('&');
    if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) { /* the view still works */ } }
  }
  // The address in the Live account mode: a=live, ls (the strategies), ld (the start date), lb (the starting balance),
  // x plus a market's code, such as xMNQ (each market's multiplier; an older link's one x applies to every market), mm (the
  // margin per micro contract) and oc (other monthly costs). Without a=live the page is the Prop firm account mode, exactly as before.
  function readLive() {
    var raw = location.hash.replace(/^#/, ''), q = {}, reset = [];
    lv.on = false; lv.s = perMkt(''); lv.d = ''; lv.b = null; lv.bSet = false;
    lv.x = perMkt(1); lv.m = MPM; lv.mSet = false; lv.oc = 0;
    raw.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { q[kv.slice(0, i)] = '\u0000'; } }
    });
    if (!('a' in q)) return reset;
    if (q.a !== 'live') { if (q.a !== 'prop') reset.push('account type'); return reset; }
    lv.on = true;
    if ('ls' in q) {
      var bad = false;
      q.ls.split(',').forEach(function (s) {
        var m = recs[s] ? mktOf(recs[s]) : '';
        if (m && !lv.s[m]) lv.s[m] = s; else if (s) bad = true;
      });
      if (bad) reset.push('live account strategies');
    }
    if ('ld' in q) {   // any date in the range every chosen record covers
      var sl = liveSlugs(), sd = sl.length ? liveSpan(sl).days : [];
      if (sd.length && isDate(q.ld) && q.ld >= sd[0] && q.ld <= sd[sd.length - 1]) lv.d = q.ld; else reset.push('start date');
    }
    if ('lb' in q) { var b = readMoney(q.lb); if (b.err) reset.push('starting balance'); else { lv.b = b.c; lv.bSet = true; } }
    // an older link's one multiplier applies to every market (one that is not usable is reset by readHash)
    if ('x' in q && /^\d$/.test(q.x) && SCALES.indexOf(Number(q.x)) >= 0) MKTS.forEach(function (m) { lv.x[m] = Number(q.x); });
    MKTS.forEach(function (m) {
      if (!(('x' + m) in q)) return;
      var v = q['x' + m];
      if (/^\d$/.test(v) && SCALES.indexOf(Number(v)) >= 0) lv.x[m] = Number(v); else reset.push(m + ' multiplier');
    });
    if ('mm' in q) { var mm = readMoney(q.mm); if (mm.err) reset.push('margin per micro contract'); else { lv.m = mm.c; lv.mSet = true; } }
    if ('oc' in q) { var oc = readMoney(q.oc); if (oc.err) reset.push('other monthly costs'); else lv.oc = oc.c; }
    return reset;
  }
  // The Live account opens on the strategy the Prop firm account had. It replays the standard records, so after low
  // drawdown mode that record may still have to be fetched.
  function setAcct(on) {
    var pre = on && !liveSlugs().length && stubs[st.s] ? st.s : '';
    lv.on = on;
    function go() {
      if (lv.on !== on) return;
      if (pre && recs[pre] && mktOf(recs[pre]) && !liveSlugs().length) lv.s[mktOf(recs[pre])] = pre;
      fillLive();
      if (on) render(true); else setView(st.v, false);
    }
    if (!pre || recs[pre] || gone[pre]) { go(); return; }
    fillLive(); waiting();
    fetchRec(pre, STD).then(go);
  }
  function stat(label, c, small, signed) {
    return '<div><dt>' + label + '</dt><dd class="' + (signed ? tone(c) : '') + '">' + moneyFull(c, signed) + (small ? '<small>' + esc(small) + '</small>' : '') + '</dd></div>';
  }
  function renderLive() {
    var out = $('#out'), msg = $('#live-msg'), slugs = liveSlugs(), ks = liveKs(slugs);
    $('#label').textContent = 'Hypothetical backtest';
    var sp0 = fillLiveDates(slugs);
    out.classList.remove('is-stale');
    function done() { drawn++; out.setAttribute('data-drawn', String(drawn)); }
    if (!slugs.length) {
      liveCur = null;
      $('#live-stop').hidden = true; $('#live-stop').textContent = '';
      msg.hidden = false; msg.textContent = MULTI ? 'Choose at least one strategy above.' : 'Choose a strategy above.';
      $('#live-res').hidden = true;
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
      out.classList.add('is-stale');
      msg.hidden = false; msg.textContent = 'The results wait for: ' + wait.join(', ') + '. Fix the box' + (wait.length > 1 ? 'es' : '') + ' above to see them again.';
      return;
    }
    if (lv.bSet) lv.b = b.c;
    if (lv.mSet) lv.m = mm.c;
    lv.oc = oc.c;
    msg.hidden = true; msg.textContent = '';
    $('#live-res').hidden = false;
    $('#live-share').hidden = MULTI || slugs.length < 2;
    $('#live-share').textContent = SHARE_ONE;
    Array.prototype.forEach.call(document.querySelectorAll('#view-live .cx-many'), function (x) { x.hidden = slugs.length < 2; });
    var res = liveRun(slugs, ks, sp0.from), B = b.c, n = res.days.length, mg = liveMargin(slugs, ks, mm.c);
    var net = n ? res.cum[n - 1] : 0, nd = liveNeeds(res), z = liveZero(res, B, mg.c), mo = liveParts(liveMonths(res), res);
    // The first day the balance fell to the margin needed, and whether only the worst case took it there: on a day more
    // than one strategy traded, their lowest points of the day at one moment. From that day there is no account, so no
    // ending balance, net profit or month is given, and the line of the balance ends there.
    var at = z.low || z.close, worstOnly = !!at && slugs.length > 1 && z.close !== at, iAt = at ? res.days.indexOf(at) : -1;
    liveCur = { res: res, B: B, mg: mg, stop: iAt };
    var names = listOf(slugs.map(function (x) { return stubs[x].s.name; })), need = nd.ddL + mg.c;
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
    var avg = mo.length ? (net < 0 ? -1 : 1) * halfUp(Math.abs(net), mo.length) : 0;
    $('#live-sum').innerHTML = '<h3 class="cx-h3">The account</h3>' +
      '<p class="cx-sub-l">Hypothetical backtest, ' + (n ? day(res.days[0]) + ' to ' + day(res.days[n - 1]) + ', ' + plural(n, 'trading day', 'trading days') : 'no trading days') +
      ', from a starting balance of ' + money(B) + (slugs.length > 1 ? '; each strategy ' : '; the strategy ') + sizesWords(ks) + '.</p>' +
      (at ? '<dl class="cx-stats cx-st3">' + stat('Starting balance', B, '', false) + stat('Margin needed', mg.c, 'for the most contracts open at once', false) +
          '<div><dt>Balance this test needed</dt><dd>' + moneyFull(need) + '<small>more than this: the margin plus the most the account fell</small></dd></div></dl>' +
          '<p class="cx-cost">' + esc(fromWords) + '</p>' + costP
        : (okT ? '<p class="cx-note cx-got" id="live-got">' + esc(okT) + '</p>' : '') +
          '<dl class="cx-stats cx-end">' + stat('Ending balance', B + net, '', false) +
          (paid ? stat(pc.c ? (oc.c ? 'After the plan and other costs' : 'After the plan') : 'After your other costs', B + net - paid, '', false) : '') + '</dl>' + costP +
          '<dl class="cx-stats cx-st5">' + stat('Net profit', net, '', true) +
          stat('Largest fall on day closes', nd.dd, 'from a high', false) +
          stat('Average month', avg, 'over ' + plural(mo.length, 'month', 'months') + partWords(mo), true) +
          (best ? stat('Best month', best.v, monthPart(best), true) + stat('Worst month', worst.v, monthPart(worst), true) : '') + '</dl>') +
      copyHtml('copy-live', 'result');
    function cell(c, strong) { return '<td>' + (strong ? '<b>' + moneyFull(c) + '</b>' : moneyFull(c)) + '</td>'; }
    // The most the account fell, shown large; it follows every multiplier.
    // Under the two figures: what each measures, and the record's own max drawdown beside them, so that no two
    // drawdown figures for one strategy stand on the page unexplained.
    var one = slugs.length === 1 ? times(recFig(recs[slugs[0]]).dd, ks[0]) : null;
    var ddNote = 'On day closes takes each day\u2019s closing balance only. Within the day takes every turning point of each day\u2019s replay as a possible high or low, in whichever of the replay\u2019s two orders gives the larger fall. ' +
      (slugs.length > 1 ? 'Each strategy\u2019s own record max drawdown is under its name below; record figures do not add up across strategies.' :
        one === null ? '' : 'The record\u2019s max drawdown, ' + moneyFull(one) + (ks[0] === 1 ? ' as tested' : ' at ' + ks[0] + '\u00d7') +
          ', is TradingView Strategy Tester\u2019s own figure for the whole test and is measured differently' +
          (res.rec ? '; the worst case here is never shown below it.' : '; this period starts after the test does, so a figure here can be smaller.'));
    $('#live-dd').innerHTML = '<h3 class="cx-h3">How much the account could have lost</h3>' +
      '<p class="cx-sub-l">The most the account fell from a high in this test, at the ' + (slugs.length > 1 ? 'multipliers' : 'multiplier') + ' chosen' + (at ? ', had it kept trading to the end' : '') + '.</p>' +
      '<dl class="cx-stats cx-ddc">' + stat('On day closes', nd.dd, '', false) + stat('Within the day, worst case', nd.ddL, '', false) + '</dl>' +
      '<p class="cx-hint" id="live-dd-n">' + esc(ddNote) + '</p>';
    // The balance needed is the margin plus the most the account fell (within the day, worst case); the $0 line
    // is now the margin needed. The need is the worst moment's figure: one start date can miss the worst stretch of
    // the period, so its figure is shown as what that one start took, not as a balance needed.
    var mWords = mg.parts.map(function (p) { return p.micros === null ? DASH : num(p.micros); }).join(' + ') +
      (mg.parts.length > 1 ? ' = ' + plural(mg.micros, 'micro', 'micros') : (mg.micros === 1 ? ' micro' : ' micros')) + ', times ' + money(mg.per) + ' a micro';
    var zw = 'With a starting balance of ' + money(B) + ': ' +
      (z.close ? 'on day closes the balance would have fallen to the margin needed (' + moneyFull(mg.c) + ') on ' + day(z.close)
        : 'on day closes the balance would have stayed above the margin needed (' + moneyFull(mg.c) + ')') + '; ' +
      (z.low ? (z.close ? 'within the day, in the worst case, on ' + day(z.low) + '.' : 'within the day, in the worst case, it would have fallen to it on ' + day(z.low) + '.')
        : 'within the day, in the worst case, it would have too.') +
      (at ? ' The falls above are for the whole period, as if the account had kept trading, which it could not have.' : '');
    $('#live-need').innerHTML = '<h3 class="cx-h3">Starting balance needed</h3>' +
      '<p class="cx-sub-l">For the balance never to fall to the margin the open contracts need, a starting balance has to be more than the margin plus the most the account fell. One start date can miss the worst stretch of the period, so the balance needed is taken from the worst moment; the other column shows what this one start date took.</p>' +
      '<table class="cx-need"><caption class="bx-vh">The most the account fell, the margin and their sum, from this start date and from the worst moment in the period</caption>' +
      '<thead><tr><td></td><th scope="col">From this start date</th><th scope="col">From the worst moment in the period</th></tr></thead><tbody>' +
      '<tr><th scope="row">The most it fell<small>within the day, worst case: from the start date, the lowest the balance went below the starting balance; from the worst moment, the largest fall from a high, a high inside a day included</small></th>' + cell(nd.startL) + cell(nd.ddL) + '</tr>' +
      '<tr><th scope="row">Margin<small>' + esc(mWords) + '</small></th>' + cell(mg.c) + cell(mg.c) + '</tr>' +
      '<tr class="cx-need-sum"><th scope="row">Margin plus the fall<small>the worst moment\u2019s is the starting balance needed; the start date\u2019s held for this one start only</small></th>' + cell(nd.startL + mg.c) + cell(nd.ddL + mg.c, true) + '</tr></tbody></table>' +
      (slugs.length < 2 ? '' : '<p class="cx-hint">The margin assumes every strategy holds its most micros at the same moment. The records carry no trade times. So on a day more than one strategy traded, the worst case takes their moves together: their lowest points of the day at one moment, their highest points at one moment, and each strategy\u2019s own largest fall of the day at the same time as the others\u2019. On a day one strategy traded, it follows that strategy\u2019s own replay.</p>') +
      (mg.missing ? '<p class="cx-hint">A record without its most contracts open at once adds no margin.</p>' : '') +
      '<p class="cx-zero ' + (z.close || z.low ? 'bx-neg' : '') + '">' + esc(zw) + '</p>';
    // Each strategy's own figures from the start date, at its own multiplier, in the stats style of the account.
    $('#live-picks').innerHTML = '<h3 class="cx-h3">' + (slugs.length > 1 ? 'The strategies' : 'The strategy') + ' in the account</h3>' +
      '<p class="cx-sub-l">' + (slugs.length > 1 ? 'Each strategy on its own from the start date, at its own multiplier.' : 'Its own figures from the start date, at the multiplier chosen.') + '</p><ul class="cx-lpl">' + slugs.map(function (s, i) {
      var r = recs[s], g = res.per[i], q = mg.parts[i], k = g.k;
      var mic = q.micros === null ? DASH : num(q.micros), micS = q.micros === null ? 'not in the record' : (k === 1 ? 'as in its test' : num(q.mc) + ' in its test \u00d7 ' + k);
      var rdd = times(recFig(r).dd, k);   // the record's own max drawdown, beside the figure from the start date
      return '<li><i style="background:' + LCOL[i] + '" aria-hidden="true"></i><div class="cx-lpb">' + nameSpan(r.s) + '<small>' + esc(mktOf(r)) + ' \u00b7 ' + esc(sizeWords(k)) + '</small>' +
        '<dl class="cx-stats cx-st4' + (at ? ' cx-st3' : '') + '">' + (at ? '' : stat('Net profit', g.net, '', true)) +   // no profit for an account that stopped
        stat('Largest fall from a high', g.ddL, 'from the start date on, within the day, worst case; ' + moneyFull(g.dd) + ' on day closes', false) +
        '<div><dt>Most micros open at once</dt><dd>' + mic + '<small>' + esc(micS) + '</small></dd></div>' +
        '<div><dt>Margin for those</dt><dd>' + (q.micros === null ? DASH : moneyFull(q.micros * mg.per)) + '<small>' + (q.micros === null ? '' : esc(mic + ' \u00d7 ' + money(mg.per))) + '</small></dd></div></dl>' +
        '<small>' + esc(capFor(r.d)) + '</small>' +
        (rdd === null ? '' : '<small class="cx-rdd">' + esc('Record max drawdown over the whole test: ' + moneyFull(rdd) + (k === 1 ? ' as tested' : ' at ' + k + '\u00d7') + ', TradingView Strategy Tester\u2019s own figure.') + '</small>') +
        '</div></li>';
    }).join('') + '</ul>';
    drawLiveChart();
    liveHash(); done();
  }
  function drawLiveChart() {
    if (!liveCur) return;
    // An account that would have stopped: every line ends on that day, the account's at the margin it fell to.
    var box = $('#live-lines'), cv = $('#live-c'), r = liveCur.res, B = liveCur.B, M = liveCur.mg.c, n = r.days.length, W = box.clientWidth;
    var stop = liveCur.stop, upTo = stop >= 0 ? stop + 1 : n, acct = r.cum.slice(0, upTo);
    if (stop >= 0) acct[stop] = Math.min(B, M) - B;
    var names = r.slugs.map(function (s) { return recs[s].s.name; });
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
    var el = $('#cx-next'), card = $('#next-card'), slugs = rec.parts || [rec.s.slug], key = (rec.low ? 'low:' : '') + slugs.join('+');
    if (!el || !card || key === nextKey) return;
    nextKey = key;
    var cfg = window.AFT_BOTS_CONFIG || {}, links = cfg.strategyCheckout || {};
    var td = typeof cfg.trialDays === 'number' && cfg.trialDays > 0 ? Math.floor(cfg.trialDays) : 0;
    el.innerHTML = slugs.map(function (slug) {
      var s = stubs[slug].s, soon = s.coming_soon === true, tid = tierOf(s), tier = LAD.filter(function (x) { return x.id === tid; })[0];
      var priced = typeof s.price === 'number' && s.price > 0, month = priced ? usd(s.price) + ' a month' : '';
      var sell = !soon && s.named === true && priced && /^https:\/\/whop\.com\/checkout\/plan_[A-Za-z0-9]+\/?$/.test(String(links[slug] || ''));
      var line = [s.name];
      if (tier) line.push(tier.name);
      if (soon) line.push('Coming soon, not for sale yet'); else if (priced) line.push((td ? td + ' days free, then ' : '') + month);
      return '<div class="cx-next-i"><p class="cx-next-l">' + esc(line.join(' \u00b7 ')) + '</p><div class="cx-next-b">' +
        (sell ? '<button class="crt-add crt-add-open" type="button" data-crt="add" data-crt-t="strat" data-crt-id="' + esc(slug) + '" aria-label="' +
          esc('Add to cart \u00b7 ' + month + ': ' + s.name) + '">' + esc('Add to cart \u00b7 ' + month) + '</button>' : '') +
        '<a class="btn btn-ghost btn-sm" href="../strategies/' + (rec.low ? '?mode=low' : '') + '#' + esc(slug) + '">' + esc('Open ' + s.name + '\u2019s record') + '</a></div></div>';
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
    fillPicks();
    pickTexts();
    syncWith();
    var book = bk(), one = st.v !== 'compare', miss = !book.recs[st.s];   // miss: low drawdown mode, and the chosen strategy has no such record
    if (!miss && one) drawMx(curRec(), st.x);
    $('#mx').hidden = miss || !one;
    drawLim();
    var noLowT = miss && st.s ? stubs[st.s].s.name + (book.stubs[st.s] ? '\'s low drawdown record could not be loaded.' : ' has no low drawdown record.') : '';
    $('#pick-low').hidden = !noLowT; $('#pick-low').textContent = noLowT;
    $('#no-low').hidden = !miss || !one;
    $('#no-low-h').textContent = noLowT;
    if (miss) $('#pick-cap').textContent = '';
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
      var rec = curRec(), res = run(rec, k, R, !rec.low);
      cur = { rec: rec, res: res, tal: tally(res, rec.dates), tal2: runHarsh(rec, k, R), rules: R, k: k };
      $('#one-name').innerHTML = (rec.parts ? rec.parts.map(function (s) { return nameSpan(stubs[s].s); }).join('<span class="cx-plus"> + </span>') : nameSpan(rec.s)) + '<span class="cx-name-m">' + esc(rec.s.market_line || '') + (rec.low ? ' \u00b7 low drawdown mode' : '') + '</span>';
      $('#label').textContent = rec.d.label && rec.d.label.text ? rec.d.label.text : 'Hypothetical backtest';
      $('#pick-cap').textContent = capFor(rec.d);
      $('#share-one').hidden = MULTI || !rec.parts;
      if (rec.parts) { $('#share-t').textContent = SHARE_ONE; $('#share-b').textContent = 'Show ' + stubs[st.s].s.name + ' alone'; }
      drawDial(cur.tal, cur.tal2, R.kind);
      drawTrio(rec, k, R);
      $('#lines-card').hidden = !!rec.low;   // low drawdown mode shows figures only, no balance curve
      if (!rec.low) drawLines(animate);
      drawCals();
      drawStops(cur.tal, R, rec, k);
      drawHist(cur.tal);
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
    if ($('#with-det')) $('#with-det').hidden = !one || !MULTI;
    render(one);
    if (focus) (one ? $('#tab-one') : $('#tab-cmp')).focus();
  }

  /* ---------- start ---------- */
  function build() {
    F = { pick: $('#pick'), target: $('#target'), limit: $('#limit'), dlOn: $('#dl-on'), dl: $('#dl'), cpOn: $('#cp-on'), cp: $('#cp'), md: $('#md'), mc: $('#mc'), low: $('#low'), scale: null };
    F.pick.addEventListener('change', function () { pickTexts(); });
    $('#kinds').innerHTML = KINDS.map(function (kd) {
      return '<label class="cx-sgo"><input type="radio" name="kind" value="' + kd.id + '" aria-describedby="kind-note"><span>' + esc(kd.name) + '</span></label>';
    }).join('');
    $('#examples').innerHTML = EXAMPLES.map(function (e, i) {
      return '<button type="button" class="btn btn-ghost btn-sm" data-ex="' + i + '" aria-label="Example numbers, ' + esc(e.label) + ': target ' + money(e.t) + ', loss limit ' + money(e.l) + '">' + esc(e.label.replace(' account', '')) + '<small>' + money(e.t) + ' / ' + money(e.l) + '</small></button>';
    }).join('');
    // the Account type choice and the Live account mode's boxes
    F.acct = $('#acct'); F.ld = $('#ld'); F.lb = $('#lb'); F.lm = $('#lm'); F.oc = $('#oc');
    $('#low-fld').hidden = !LOWN;   // no low drawdown record listed, no switch
    MKTS.forEach(function (m) { HAS[m] = order.some(function (s) { return mktOf(known(s)) === m; }); });
    $('#live-pick').hidden = !MULTI; $('#live-one').hidden = MULTI;
    if (MULTI) {
      $('#live-pick legend').textContent = pickWords();
      $('#live-pick-n').textContent = 'One strategy per market, all in the same account. Each trades at its tested size times the multiplier beside it.';
      $('#with-n2').textContent = 'One account trades them all at once: every day counts all of their trades together, so the target, the loss limit and the drawdown apply to the combined balance.';
    }
    F.l1 = $('#l1'); F.l1x = $('#l1x');
    F.l1x.innerHTML = SCALES.map(function (x) { return '<option value="' + x + '">' + (x === 1 ? 'As tested' : x + ' \u00d7 tested') + '</option>'; }).join('');
    F.l1x.addEventListener('change', function () { liveSlugs().forEach(function (x) { lv.x[mktOf(recs[x])] = Number(F.l1x.value); }); render(true); });
    F.l1.addEventListener('change', function () {
      var v = F.l1.value;
      function go() {
        var k = Number(F.l1x.value) || 1, m = mktOf(recs[v]);
        lv.s = perMkt(''); lv.x = perMkt(1);
        if (m) { lv.s[m] = v; lv.x[m] = k; }
        fillOne();
        if (!lv.bSet) F.lb.value = plain(liveDefB(liveSlugs()));
        render(true);
      }
      if (!v) return;
      if (recs[v]) { go(); return; }
      waiting();   // its record has not arrived yet
      fetchRec(v, STD).then(function (ok) { if (F.l1.value !== v) return; if (ok) go(); else { fillOne(); render(true); } });
    });
    MKTS.forEach(function (m) {   // the prop firm account's other markets
      var sel = F['wp' + m] = $('#wp-' + m);   // its options: fillPicks
      sel.addEventListener('change', function () {
        var v = sel.value, b = bk();
        function go() {
          var w = withSlugs().filter(function (s) { return mktOf(b.recs[s]) !== m; });
          if (sel.value) w.push(sel.value);
          st.w = w.join(','); st.w = withSlugs().join(','); render(true);
        }
        if (!v || b.recs[v]) { go(); return; }
        waiting();   // its record has not arrived yet: it is fetched now, ahead of the rest
        fetchRec(v, b).then(function (ok) { if (sel.value !== v || b !== bk()) return; if (!ok) sel.value = ''; go(); });
      });
    });
    MKTS.forEach(function (m) {
      var xs = F['lx' + m] = $('#lx-' + m);   // the market's own multiplier, the prop mode's choices
      xs.innerHTML = SCALES.map(function (x) { return '<option value="' + x + '">' + (x === 1 ? 'As tested' : x + ' \u00d7 tested') + '</option>'; }).join('');
      xs.addEventListener('change', function () { lv.x[m] = Number(xs.value); render(true); });
      var sel = F['lp' + m] = $('#lp-' + m);
      sel.innerHTML = '<option value="">None</option>' + order.filter(function (s) { return mktOf(known(s)) === m; }).map(function (s) {
        return '<option value="' + esc(s) + '">' + esc(optText(known(s))) + '</option>';
      }).join('');
      lpTexts(sel);
      sel.closest('.cx-inl').hidden = !HAS[m];
      sel.addEventListener('change', function () {
        var v = sel.value;
        function go() { lv.s[m] = sel.value; lpTexts(sel); if (!lv.bSet) F.lb.value = plain(liveDefB(liveSlugs())); render(true); }
        if (!v || recs[v]) { go(); return; }
        waiting();
        fetchRec(v, STD).then(function (ok) { if (sel.value !== v) return; if (!ok) sel.value = lv.s[m] || ''; go(); });
      });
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
    if (SCALES.length > 1) {
      F.scale = $('#scale');
      F.scale.innerHTML = SCALES.map(function (x) { return '<option value="' + x + '">' + (x === 1 ? 'As tested' : x + ' × tested') + '</option>'; }).join('');
      $('#scale-fld').hidden = false;
    }
    var form = $('#rules');
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id === 'target' || id === 'limit' || id === 'dl' || id === 'cp' || id === 'md' || id === 'mc') { asked = true; render(false); }
    });
    form.addEventListener('change', function (e) {
      var el = e.target;
      if (el === F.pick) {
        var v = el.value, b = bk();
        if (!MULTI) st.w = '';   // a strategy chosen here stands alone
        if (b.recs[v] || !b.stubs[v]) { st.s = v; render(true); return; }
        waiting();   // its record has not arrived yet: it is fetched now, ahead of the rest
        fetchRec(v, b).then(function (ok) {
          if (F.pick.value !== v || b !== bk()) return;   // another strategy or the other set was chosen meanwhile
          if (ok) st.s = v; else F.pick.value = st.s;
          render(true);
        });
        return;
      }
      if (el.name === 'kind') { asked = true; st.k = el.value; syncSwitches(); render(false); return; }
      if (el === F.dlOn) { asked = true; st.dlOn = el.checked; syncSwitches(); render(false); if (el.checked) F.dl.focus(); return; }
      if (el === F.cpOn) {
        asked = true; st.cpOn = el.checked;
        if (el.checked && String(F.cp.value).trim() === '') F.cp.value = '50';   // the share most often asked for; type your own
        syncSwitches(); render(false); if (el.checked) F.cp.focus();
        return;
      }
      if (el.name === 'cm') { asked = true; st.cm = el.value; render(false); return; }
      if (el === F.low) { setLow(el.checked); return; }
      if (el === F.scale) { st.x = Number(el.value); render(true); }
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
        if (!MULTI) st.w = '';
        F.pick.value = st.s;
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
    $('#out').addEventListener('click', function (e) { var c = e.target.closest('button[data-copy]'); if (c) copyLink(c); });
    $('#share-b').addEventListener('click', function () { st.w = ''; render(true); $('#one-name').setAttribute('tabindex', '-1'); $('#one-name').focus(); });
    $('#low-off').addEventListener('click', function () { F.low.checked = false; setLow(false); F.low.focus(); });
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
      if (b && b + 'x' + d !== rw) { rw = b + 'x' + d; if (cur && !cur.rec.low && st.v !== 'compare') drawLines(false); }
    }
    if (window.ResizeObserver) { var seenBoth = new ResizeObserver(redraw); seenBoth.observe($('#live-lines')); seenBoth.observe($('#lines')); }
    window.addEventListener('resize', function () { clearTimeout(late); late = setTimeout(redraw, 120); });
    (function screen() {
      if (!window.matchMedia) return;
      var m = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
      if (m.addEventListener) m.addEventListener('change', function () { redraw(); screen(); }, { once: true });
    })();
  }
  // Low drawdown mode on or off: the same strategies from the other set of records. A strategy traded with the chosen one
  // that has no low drawdown record comes out, and the page says so.
  function setLow(on) {
    st.m = on && LOWN ? 'low' : '';
    var b = bk(), w = st.w ? st.w.split(',') : [], out = w.filter(function (x) { return !b.stubs[x]; });
    function go() {
      if (b !== bk()) return;
      var note = $('#addr-note');
      note.hidden = !out.length;
      note.textContent = out.length ? listOf(out.map(function (x) { return stubs[x].s.name; })) + (out.length > 1 ? ' have' : ' has') + ' no low drawdown record, so ' + (out.length > 1 ? 'they' : 'it') + ' came out of the account.' : '';
      if (!b.low && !b.recs[st.s]) st.s = firstIn(b);   // its standard record did not load
      render(true);
    }
    var want = [st.s].concat(w).filter(function (x) { return b.stubs[x] && !b.recs[x]; });
    if (!want.length) { go(); return; }
    waiting();
    ensure(want, b).then(go);
  }
  // The strategies the address names (s and w from the set it asks for, and the Live account's ls), read before anything
  // is checked: their records are fetched before the address is applied, so a link opens on its own strategies.
  // Without a strategy of its own the address opens on the first listed one, so that record is asked for too.
  function wanted() {
    var h = location.hash.replace(/^#/, '').split('&'), b = LOWN && h.indexOf('m=low') >= 0 ? LOW : STD, mine = [], live = [], own = false;
    h.forEach(function (kv) {
      var i = kv.indexOf('='), k = kv.slice(0, i), v;
      if (i < 1 || (k !== 's' && k !== 'w' && k !== 'ls')) return;
      try { v = decodeURIComponent(kv.slice(i + 1)); } catch (e) { return; }
      if (k === 's' && stubs[v]) own = true;
      v.split(',').forEach(function (x) { var to = k === 'ls' ? live : mine; if (stubs[x] && to.indexOf(x) < 0) to.push(x); });
    });
    if (!own) { var f = order.filter(function (x) { return !!b.stubs[x]; })[0]; if (f && mine.indexOf(f) < 0) mine.unshift(f); }
    return Promise.all([ensure(mine, b), ensure(live, STD)]);
  }
  function firstIn(b) { for (var i = 0; i < order.length; i++) if (b.recs[order[i]]) return order[i]; return ''; }
  function applyNow(first) {
    var reset = readHash().concat(readLive());   // readLive reads the Live account keys only
    if (!st.s) st.s = firstIn(bk()) || firstIn(STD);
    if (!bk().low && !recs[st.s]) st.s = firstIn(STD);
    if (!st.s) st.s = order[0];
    fillControls();
    fillLive();
    var note = $('#addr-note');
    note.hidden = !reset.length;
    note.textContent = reset.length ? 'Some values in the address could not be used and were reset: ' + reset.join(', ') + '.' : '';
    // The other markets fold: open from 900 px wide and whenever the address names one; closed otherwise.
    var w = withSlugs().length > 0;
    if ($('#with-det')) { if (first) $('#with-det').open = w || window.innerWidth >= 900; else if (w) $('#with-det').open = true; }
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
    if (!F.pick) return;
    selTexts(F.pick, bk());
    MKTS.forEach(function (m) { selTexts(F['wp' + m], bk()); selTexts(F['lp' + m]); });
    if (F.l1) selTexts(F.l1);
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
