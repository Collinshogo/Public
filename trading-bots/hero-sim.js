/* AFT Trading Bots: the chart replay. It stands in the hero of the bots page (index.html, figure#hero-sim), where it
   goes from strategy to strategy (those that were up in the latest week first: the list's own order), and in each strategy's own report and page (any element with data-replay="<slug>",
   filled by AFT_REPLAY_FILL), where it stays on that strategy. Styles in hero-sim.css; README.md, "Chart replay".
   One day at a time from the last calendar week of the record or the week before: the market's 5-minute candles come
   in one by one and every trade the backtest made that day is drawn on them the way the strategy draws it on a
   TradingView chart: a teal box to its target and a red one to its stop, each with its price and what it is worth in
   dollars; an arrow at the entry with the name, the side and the contracts ("... Long", "+3"); an arrow at the exit
   ("... Target", "-3") and a label with what the trade made ("W +$957", "L -$215"); and the day's result so far in
   the box at the top right ("Today"). Where the strategy moved the stop or the target the box's edge moves at that minute.
   The dollars at a stop or a target are the distance times the contracts, before commission, as on that chart; a
   trade's result is the trade list's own, after commission, and a day's trades add up to its total.
   A candle, and what happened inside it, is shown when it has closed: nothing is drawn that the data does not hold.
   Every day is shown whatever its result and no trade is left out. Everything is a hypothetical backtest result:
   data/replay.js (window.AFT_REPLAY) has the strategies and their days, data/replay-<market>.js (window.AFT_REPLAY_M) a
   market's candles and trades, loaded when first needed. An address with ?replay=<slug> starts the hero on that
   strategy.
   It starts once the page is idle and the panel is on screen, and stops while the panel is off screen, the tab is
   hidden, or (in the hero) a strategy or the cart is open. With reduced motion or Save-Data it shows the latest day whole
   and waits for Play. With no data the panel is taken away. */
(function () {
  'use strict';
  var me = document.currentScript, VER = me && me.src.indexOf('?') > 0 ? me.src.slice(me.src.indexOf('?')) : '';
  var DATA = me && me.src ? me.src.replace(/[^\/]*$/, '') + 'data/replay-' : 'data/replay-';
  var L = ((window.AFT_REPLAY || {}).strategies || []).filter(function (s) {
    return s && s.s && s.n && /^[A-Z0-9]{2,6}$/.test(s.m) && s.d && s.d.length && s.d.every(function (d) { return d && typeof d[1] === 'number'; });
  });
  var asked = {};          // the markets' files asked for, shared by every panel on the page

  // fig: the panel; only: the one strategy it stays on (left out: the hero, every strategy in turn)
  function panel(fig, only) {
  function away() { fig.hidden = true; if (!only) fig.parentNode.classList.add('is-solo'); }
  var el = function (id) { return fig.querySelector('[data-hs="' + id + '"]') || document.getElementById('hs-' + id); };
  var box = el('chart'), cv = document.createElement('canvas'), g = cv.getContext && cv.getContext('2d');
  if (!L.length || !g || (only && !L.some(function (s) { return s.s === only; }))) return away();
  box.style.position = 'relative';
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';     // its size never depends on the style file
  box.appendChild(cv);

  var note = el('note'), val = el('val'), slots = [].slice.call(el('week').children), playBtn = el('play'), tabs = el('weeks');
  var A = window.AFT_BOTS || {}, CAT = (window.AFT_BOTS_CATALOG || {}).strategies || [];
  var MINUS = '\u2212', DOT = ' \u00b7 ';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var LEN = 1380, OUT = 700, HOLD = 5000, SUM = 4000;   // minutes in a day; ms: the view goes out to the whole day, the day stays, the week's days together stay

  /* ---------- words ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function cents(v) { return Math.round(v * 100); }
  function group(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function sign(c) { return c < 0 ? MINUS : (c > 0 ? '+' : ''); }
  // dollars and cents, with its sign: "+$412.50", "−$51.00", "$0.00"
  function money(c) { var a = Math.abs(c), d = a % 100; return sign(c) + '$' + group((a - d) / 100) + '.' + (d < 10 ? '0' : '') + d; }
  // a slot's result where the slot is too narrow for the cents: whole dollars (cents under a dollar, thousands from 10,000)
  function whole(c) {
    var a = Math.abs(c), r = Math.round(a / 100);
    return a && !r ? money(c) : sign(c) + '$' + (r < 1e4 ? group(r) : (r < 99950 ? (Math.round(a / 1e4) / 10).toFixed(1) : Math.round(a / 1e5)) + 'K');
  }
  // whole dollars, as the labels on a TradingView chart have them: "+$1,433", "−$217"
  function round(c) { return sign(c) + '$' + group(Math.round(Math.abs(c) / 100)); }
  function tone(c) { return c > 0 ? 'is-pos' : (c < 0 ? 'is-neg' : 'is-flat'); }
  function kind(c) { return c > 0 ? 'winning' : (c < 0 ? 'losing' : 'flat'); }
  function parts(iso) { return String(iso).split('-').map(Number); }
  function day(iso) { var p = parts(iso); return MON[p[1] - 1] + ' ' + p[2] + ', ' + p[0]; }
  function weekday(iso) { var p = parts(iso); return WD[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]; }
  // the date in New York at minute m of the day named iso: its first six hours are the evening before
  function dated(iso, m) { var p = parts(iso), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] - (m < 360 ? 1 : 0))); return WD[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
  function count(n, w) { return n + ' ' + (w || 'day') + (n === 1 ? '' : 's'); }
  // the days a summary covers: "Dec 14–18, 2026"; a narrow panel leaves the year out (.hs-yr)
  function range(a, b) {
    var p = parts(a), q = parts(b), same = p[0] === q[0], yr = function (y) { return '<span class="hs-yr">, ' + y + '</span>'; };
    return a === b ? day(a) : MON[p[1] - 1] + ' ' + p[2] + (same ? '' : yr(p[0])) + '\u2013' + (same && p[1] === q[1] ? '' : MON[q[1] - 1] + ' ') + q[2] + yr(q[0]);
  }
  // some days together: [the sum's words, its tone, the count's words], from those days alone
  function total(D) {
    var sum = 0, n = [0, 0, 0];
    D.forEach(function (d) { var c = cents(d[1]); sum += c; n[c > 0 ? 0 : (c < 0 ? 1 : 2)]++; });
    return [money(sum), tone(sum), count(n[0], 'winning day') + ', ' + count(n[1], 'losing day') + (n[2] ? ', ' + count(n[2], 'flat day') : '')];
  }
  // a minute of the day (0 is 18:00 New York time) as a clock: "10:35 AM"; on the axis, on the hour, "10 AM"
  function clock(m, short) { var x = (m + 1080) % 1440, h = Math.floor(x / 60), n = x % 60; return (h % 12 || 12) + (short && !n ? '' : ':' + (n < 10 ? '0' : '') + n) + (h < 12 ? ' AM' : ' PM'); }
  function price(t) { var s = Math.abs(t * M.k).toFixed(M.f).split('.'); return (t < 0 ? MINUS : '') + group(s[0]) + (s[1] ? '.' + s[1] : ''); }
  function leg(t) { return ((M.l || {})[L[si].s] || [])[t[8] - 1] || ''; }     // the name of the book's leg that made a trade; '' on its own
  // how the chart names a trade: the book's leg that made it, or the strategy itself; a leg the site does not list stays nameless
  function who(t) { return leg(t) || (((M.l || {})[L[si].s] || []).length ? '' : L[si].n); }
  function worth(t, p) { return Math.round(t[0] * (p - t[2]) * M.v * t[9]); }          // cents a trade makes at price p, before commission
  function lot(t) { return (t[0] > 0 ? '+' : MINUS) + t[9]; }          // the contracts of a trade as the chart has them: "+4", a short "−4"
  function tally(n) {
    return count(n[0] + n[1] + n[2], 'trade') + ': ' + n[1] + ' at target, ' + n[2] + ' at stop' + (n[0] ? ', ' + n[0] + ' by rule' : '');
  }

  /* ---------- the weeks ---------- */
  function monday(iso) { var p = parts(iso), d = new Date(Date.UTC(p[0], p[1] - 1, p[2])); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); }
  // a strategy's weeks, the later one last: each as the places of its days in s.d
  function weeks(s) {
    var r = [], last = '';
    s.d.forEach(function (d, i) { var m = monday(d[0]); if (m !== last) { r.push([]); last = m; } r[r.length - 1].push(i); });
    return r;
  }
  function place(iso) { var p = parts(iso); return Math.min(4, (new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() + 6) % 7); }          // a day's place in its week: Monday 0
  function days() { return WK[wi].map(function (i) { return L[si].d[i]; }); }          // the days of the week on show

  /* ---------- a market's data ---------- */
  var M = null, C = [], T = [], MS = [0], si = 0, di = 0, WK = [[0]], wi = 0;
  // ready(ok) once the market's file is in (ok) or cannot be had
  function need(m, ready) {
    var a = asked[m] || (asked[m] = { q: [] }), s;
    if ('ok' in a) return ready(a.ok);
    a.q.push(ready);
    if (a.q.length > 1) return;
    s = document.createElement('script');
    s.src = DATA + m.toLowerCase() + '.js' + VER;
    s.onload = s.onerror = function () { var q = a.q; a.ok = !!(window.AFT_REPLAY_M || {})[m]; a.q = []; q.forEach(function (f) { f(a.ok); }); };
    document.head.appendChild(s);
  }
  // the day's candles as [slot, open, high, low, close] in ticks, its trades, and how long each candle stays: longer
  // while a trade is open than while none is
  function unpack() {
    var s = L[si], c = M.c[s.d[di][0]] || [], i, at = -1, last = 0, o, ms = 0, open;
    C = []; T = (M.t[s.s] || [])[di] || []; MS = [0];
    for (i = 0; i < c.length; i += 5) { at += c[i]; o = last + c[i + 1]; last = o + c[i + 4]; C.push([at, o, o + c[i + 2], o - c[i + 3], last]); }
    for (i = 0; i < LEN / 5; i++) {
      open = T.some(function (t) { return t[1] < i * 5 + 10 && t[3] >= i * 5 - 5; });
      MS.push(ms += open ? 1 : 0.28);
    }
    var len = Math.max(13000, Math.min(27000, ms * 105)), k = len / ms;
    MS = MS.map(function (x) { return x * k; });
  }
  function span() { return MS[MS.length - 1]; }
  function minute(ms) {          // the minute of the day after so much of its drawing
    var lo = 0, hi = MS.length - 1, mid;
    if (ms >= span()) return LEN;
    while (hi - lo > 1) { mid = (lo + hi) >> 1; if (MS[mid] <= ms) lo = mid; else hi = mid; }
    return 5 * (lo + (ms - MS[lo]) / (MS[hi] - MS[lo]));
  }

  /* ---------- the chart ---------- */
  var W = 0, H = 0, now = 0, out = 0, lo = 0, hi = 0, col = null, UP = '226,226,230', DN = '132,133,140', GR = '52,194,122', RD = '255,107,107';
  var TEAL = '0,150,136', RED = '178,40,51', WIN = '#388e3c', LOSS = '#b22833', TP = '#4caf50', SL = '#f23645', BUY = '#2962ff', SELL = '#f23645', OUTC = '#d500f9', INK = '#b8bac2';
  function rgba(c, a) { return 'rgba(' + c + ',' + a + ')'; }
  function nice(x) { var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  // the picture has exactly as many dots as the screen gives it, at every zoom of the page, on every screen and while a
  // phone is pinched larger. dots: the canvas's size in the screen's dots as the browser measured it (left out: worked out here)
  var R = 1, HAIR = 1, dots = null;          // R: the screen's dots for one CSS pixel; HAIR: the width of the thinnest even line
  function ratio() { var v = window.visualViewport; return (window.devicePixelRatio || 1) * Math.max(1, (v && v.scale) || 1); }
  function size() {
    var r = ratio(), d = window.devicePixelRatio || 1, q = cv.getBoundingClientRect(), cs = getComputedStyle(fig), v = function (n, d) { return cs.getPropertyValue(n).trim() || d; }, w, h, k;
    W = box.clientWidth; H = Math.min(box.clientHeight, 420);
    if (!W || !H) return;
    k = q.width / W || 1;          // a wide screen's page is enlarged as a whole (zoom in the style file): the picture grows with it
    w = Math.round((q.left + q.width) * d) - Math.round(q.left * d); h = Math.round((q.top + H * k) * d) - Math.round(q.top * d);
    if (dots && Math.abs(dots[0] - w) < 3 && Math.abs(dots[1] - h) < 3) { w = dots[0]; h = dots[1]; }
    k = Math.min(r / d, Math.sqrt(9e6 / (w * h)));          // a limit for very large screens: nine million dots
    w = Math.round(w * k); h = Math.round(h * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    R = w / W; HAIR = Math.max(1, Math.round(R)) / R;
    g.setTransform(w / W, 0, 0, h / H, 0, 0);
    col = { dim: v('--dim', '#9a9fb3'), text: v('--text', '#d8dbe6'), bright: v('--bright', '#fff'), bg: '#000', line: v('--line2', '#2f3349'), font: v('--sans', 'sans-serif') };
    lo = hi = 0;
  }
  function levels(t, at) { var r = [t[5], t[6]]; (t[11] || []).forEach(function (m) { if (m[0] <= at) r = [m[1], m[2]]; }); return r; }
  // the size of the chart's letters: a little larger on a page that is zoomed out, so they keep enough dots to be read
  function letters(small) { var n = small ? 10 : 11; return R < 1 ? Math.min(14, Math.round(n / R)) : n; }
  // the price scale's width: the day's prices with a little room, in the chart's lettering
  function room(fs) { g.font = '500 ' + fs + 'px ' + col.font; return Math.ceil(Math.max(fs < 11 ? 46 : 56, g.measureText(price(C.length ? C[0][2] : 0)).width + 11)); }
  // draws the day as far as minute m; z: 0 the running view, 1 the whole day, between them on the way; ease: ms since
  // the last picture, over which the price scale moves (0: at once)
  function draw(m, z, ease) {
    if (!W || !M) return;
    var small = W < 400, fs = letters(small), gut = room(fs), foot = small ? 17 : 20, pw = W - gut, ph = H - foot;
    var S = m >= LEN ? LEN : Math.floor(m / 5) * 5, win = Math.max(0.55, Math.min(1, m / 0.84 / (pw / (small ? 5 : 6) * 5))) * pw / (small ? 5 : 6) * 5, a = Math.max(0, m - win * 0.84), b = a + win, e = z * z * (3 - 2 * z), i, t, c, n, v, x, y, q;
    a += (-8 - a) * e; b += (LEN + 8 - b) * e;
    var X = function (u) { return (u - a) / (b - a) * pw; }, slot = X(5) - X(0), per = slot < 2.7 ? 3 : 1, bars = [];
    now = m; out = z;
    for (i = 0; i < C.length; i++) {
      c = C[i];
      if (c[0] * 5 + 5 > S) break;
      n = Math.floor(c[0] / per);
      if (X((n + 1) * per * 5) < 0) continue;
      q = bars[bars.length - 1];
      if (q && q[0] === n) { q[2] = Math.max(q[2], c[2]); q[3] = Math.min(q[3], c[3]); q[4] = c[4]; } else bars.push([n, c[1], c[2], c[3], c[4]]);
    }
    if (!bars.length) bars.push([-1, C.length ? C[0][1] : 0, C.length ? C[0][1] : 0, C.length ? C[0][1] : 0, C.length ? C[0][1] : 0]);
    // the price scale: the candles in view, every open trade's stop and target, and as much of the closed ones' as leaves the candles their room
    var h = -Infinity, l = Infinity, H0, L0, more, seen = T.filter(function (t) { return t[1] < S && X(Math.min(t[3] + 1, S)) > 0; });
    bars.forEach(function (q) { h = Math.max(h, q[2]); l = Math.min(l, q[3]); });
    if (h - l < 24) { v = (24 - h + l) / 2; h += v; l -= v; }
    H0 = h; L0 = l; more = (h - l) * (0.12 + 0.3 * e);
    seen.forEach(function (t) {
      var r = levels(t, S), open = t[3] >= S, up = Math.max(r[0], r[1], t[2]), dn = Math.min(r[0], r[1], t[2]);
      h = Math.max(h, open ? up : Math.min(up, H0 + more)); l = Math.min(l, open ? dn : Math.max(dn, L0 - more));
    });
    // room over and under the prices for the words: a target's stands over its box, clear of the box "Today"
    n = seen.some(function (t) { return t[3] >= S; }) && z < 0.5; v = (h - l) / Math.max(60, ph - (n ? 62 : 44)); h += v * (n ? 42 : 24); l -= v * 20;
    if (!ease || hi <= lo) { hi = h; lo = l; } else { v = 1 - Math.exp(-ease / 170); hi += (h - hi) * v; lo += (l - lo) * v; }
    var Y = function (p) { return (hi - p) / (hi - lo) * ph; }, cr = function (p) { return Math.round((p - HAIR / 2) * R) / R + HAIR / 2; }, on = function (p) { return Math.round(p * R) / R; };

    g.clearRect(0, 0, W, H);
    g.textBaseline = 'middle'; g.lineWidth = HAIR;
    // the grid and its scales
    var step = Math.max(nice((hi - lo) * M.k * (small ? 26 : 34) / ph), M.k) / M.k, hrs = [60, 120, 180, 240, 360], tm = 360;
    for (i = hrs.length - 1; i >= 0; i--) if (X(hrs[i]) - X(0) >= (small ? 42 : 50)) tm = hrs[i];
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.beginPath();
    for (v = Math.ceil(lo / step) * step; v <= hi; v += step) { y = cr(Y(v)); g.moveTo(0, y); g.lineTo(pw, y); }
    for (v = Math.ceil(Math.max(0, a) / tm) * tm; v <= Math.min(b, LEN); v += tm) { x = cr(X(v)); g.moveTo(x, 0); g.lineTo(x, ph); }
    g.stroke();
    g.fillStyle = col.dim; g.textAlign = 'center';
    for (v = Math.ceil(Math.max(0, a) / tm) * tm; v <= Math.min(b, LEN); v += tm) { x = X(v); if (x > 16 && x < pw - 12) g.fillText(clock(v, 1), x, ph + foot / 2 + 1); }

    g.save(); g.beginPath(); g.rect(0, 0, pw, ph); g.clip();
    // the trades' boxes: teal to the target, red to the stop; an open trade's box runs on a little past the last candle
    var ahead = Math.max(0, Math.min(small ? 30 : 48, pw - X(S) - 3)), side = function (x0, x1, y0, y1, c) {
      var t = Math.min(y0, y1), h = Math.abs(y1 - y0);
      g.fillStyle = rgba(c, 0.17); g.fillRect(x0, t, x1 - x0, h);
      g.strokeStyle = rgba(c, 0.8); g.strokeRect(cr(x0), cr(t), Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(h)));
    };
    seen.forEach(function (t) {
      var open = t[3] >= S, ye = Y(t[2]), end = open ? S : t[3] + 1, r = [[t[1], t[5], t[6]]].concat(t[11] || []).filter(function (s, j) { return !j || s[0] < end; });
      r.forEach(function (s, j) {
        var x0 = X(s[0]), x1 = Math.max(x0 + 2, j + 1 < r.length ? X(r[j + 1][0]) : X(end) + (open ? ahead : 0));
        if (x1 < 0) return;
        side(x0, x1, ye, Y(s[2]), TEAL);
        if (t[0] * (t[2] - s[1]) > 0) side(x0, x1, ye, Y(s[1]), RED);
        else { g.fillStyle = rgba(RED, 0.9); g.fillRect(x0, cr(Y(s[1])) - 0.5, x1 - x0, 1); }          // a stop moved past the entry: its line
      });
    });
    // the candles
    var bw = Math.max(1, Math.min(slot * per * 0.68, 9));
    bars.forEach(function (q) {
      if (q[0] < 0) return;
      var up = q[4] >= q[1], cx = X((q[0] + 0.5) * per * 5), y0 = Y(Math.max(q[1], q[4])), y1 = Y(Math.min(q[1], q[4]));
      g.fillStyle = 'rgb(' + (up ? UP : DN) + ')';
      var x0 = on(cx - bw / 2), x1 = Math.max(x0 + HAIR, on(cx + bw / 2)), xw = on((x0 + x1 - HAIR) / 2);
      y0 = on(y0); y1 = Math.max(y0 + HAIR, on(y1));
      g.fillRect(xw, on(Y(q[2])), HAIR, Math.max(HAIR, on(Y(q[3])) - on(Y(q[2]))));
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
    });
    // the last price
    var last = bars[bars.length - 1], up = last[4] >= last[1];
    if (last[0] >= 0) { g.setLineDash([2, 3]); g.strokeStyle = 'rgb(' + (up ? UP : DN) + ')'; g.beginPath(); g.moveTo(0, cr(Y(last[4]))); g.lineTo(pw, cr(Y(last[4]))); g.stroke(); g.setLineDash([]); }
    // the marks and the words of a TradingView chart. A word that finds no room beside its arrow moves away from the
    // candles, a line at a time, then is left out: the arrow and the list under the chart still have the trade
    var LH = fs + 2, bar = {}, put = [[0, 0, small ? 172 : 226, 20]], sum = 0, big = 1 - 0.3 * e;
    bars.forEach(function (q) { bar[q[0]] = q; });
    var hits = function (r) { return put.some(function (o) { return r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3]; }); };
    var wide = function (v, w) { g.font = (w || 500) + ' ' + fs + 'px ' + col.font; return g.measureText(v).width; };
    var ink = function (v, x, y, c, w) {          // a word with a dark edge, so it reads over candles
      g.font = (w || 500) + ' ' + fs + 'px ' + col.font; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(v, x, y); g.lineWidth = 1; g.fillStyle = c; g.fillText(v, x, y);
    };
    // the result so far, as the strategy's own box at the top right has it
    seen.length && T.forEach(function (t) { if (t[3] < S) sum += t[10]; });
    v = round(sum); n = wide('Today  ') + wide(v, 700) + 12; x = pw - n - 6;
    var today = [x, 5, n, 19, v]; put.push([x - 2, 3, n + 4, 23]);
    // where a candle ends: under it (dir 1) or over it (-1), at a minute of the day; never inside the trade's own price
    var tip = function (u, p, dir) { var q = bar[Math.floor(Math.floor(u / 5) / per)]; return dir > 0 ? Math.max(Y(p), q ? Y(q[3]) : 0) + 3 : Math.min(Y(p), q ? Y(q[2]) : ph) - 3; };
    var arrow = function (x, y, dir, c, foot) {
      var w = 4 * big, h = 11 * big;
      g.strokeStyle = g.fillStyle = c; g.lineWidth = 2 * big; g.beginPath(); g.moveTo(x, y + dir * h); g.lineTo(x, y + dir * 3); g.stroke();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - w, y + dir * 5 * big); g.lineTo(x + w, y + dir * 5 * big); g.closePath(); g.fill();
      if (foot) { g.beginPath(); g.moveTo(x - w, y - dir * 0.5); g.lineTo(x + w, y - dir * 0.5); g.stroke(); }
      g.lineWidth = 1;
    };
    var tick = function (x, y, dir, c) { var a = 4 * big; g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x - dir * a * 1.3, y - a); g.lineTo(x - dir * a * 1.3, y + a); g.closePath(); g.fill(); };          // the small triangle at the price: it points at the candle
    var words = function (a, x, y, dir) {          // a: the lines, the nearest to the arrow first
      a = a.filter(Boolean);
      var w = Math.max.apply(null, a.map(function (v) { return wide(v); })), h = LH * a.length, j, r;
      x = Math.max(2, Math.min(x - w / 2, pw - w - 2));
      for (j = 0; j < (e > 0.5 ? 2 : 9); j++) {
        r = [x, dir > 0 ? y + j * LH : y - h - j * LH, w, h];
        if (r[1] < 1 || r[1] + h > ph - 1) return;
        if (!hits(r)) { put.push(r); a.forEach(function (v, i) { ink(v, x + (w - wide(v)) / 2, dir > 0 ? r[1] + LH * (i + 0.5) : r[1] + h - LH * (i + 0.5), INK); }); return; }
      }
    };
    var opens = seen.filter(function (t) { return t[3] >= S; }), shut = seen.filter(function (t) { return t[3] < S && X(t[3] + 1) > 0; });
    // an open trade: what it can make at its target and lose at its stop, at the edges of its box
    if (z < 0.05) opens.slice().reverse().forEach(function (t) {
      var r = levels(t, S), up = t[0] > 0;
      [['TP ', r[1], TP, up ? -1 : 1], ['Stop ', r[0], SL, up ? 1 : -1]].forEach(function (q) {
        var a = q[0] + price(q[1]) + '  ' + round(worth(t, q[1])), w = wide(a), x = Math.max(2, Math.min(X(S) + ahead, pw - 3) - w), y = Y(q[1]) + q[3] * (LH / 2 + 3), b = [x, y - LH / 2, w, LH];
        if (b[1] < 1 || b[1] + LH > ph - 1 || hits(b)) { y = Y(q[1]) - q[3] * (LH / 2 + 3); b[1] = y - LH / 2; if (hits(b)) return; }
        put.push(b); ink(a, x, y, q[2]);
      });
    });
    // what each closed trade made: the newest first, on the whole day the largest first
    shut.sort(function (p, q) { return e > 0.5 ? Math.abs(q[10]) - Math.abs(p[10]) : q[3] - p[3]; }).forEach(function (t) {
      var a = (t[10] > 0 ? 'W ' : t[10] < 0 ? 'L ' : '') + round(t[10]), w = wide(a, 700) + 12, h = fs + 8, x0 = X(t[3] + 0.5), y0 = Y(t[4]), j, r;
      for (j = 0; j < 10; j++) {
        r = [j % 2 ? x0 - w - 6 : x0 + 6, y0 - h / 2 + (j >> 1 ? (j >> 1) % 2 ? 1 : -1 : 0) * Math.ceil((j >> 1) / 2) * (h + 1), w, h];
        if (r[0] > 1 && r[0] + w < pw - 1 && r[1] > 1 && r[1] + h < ph - 1 && !hits(r)) break;
      }
      tick(x0 + (t[0] > 0 ? 1 : -1), y0, t[0] > 0 ? -1 : 1, OUTC);
      if (j === 10) return;
      put.push(r); g.fillStyle = t[10] >= 0 ? WIN : LOSS; g.beginPath(); if (g.roundRect) g.roundRect(r[0], r[1], w, h, 3); else g.rect(r[0], r[1], w, h); g.fill();
      g.font = '700 ' + fs + 'px ' + col.font; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(a, r[0] + 6, r[1] + h / 2 + 0.5);
    });
    // the arrows: a buy under its candle, a sale over it; then their words, the newest first
    seen.forEach(function (t) {
      var c = t[0] > 0 ? BUY : SELL, x = X(t[1] + 0.5);
      tick(x - t[0], Y(t[2]), t[0], c); arrow(x, tip(t[1], t[2], t[0]), t[0], c);
      if (t[3] < S) arrow(X(t[3] + 0.5), tip(t[3], t[4], -t[0]), -t[0], OUTC, 1);
    });
    n = 13 * big;
    if (e < 0.5 || pw > 320) seen.slice().reverse().forEach(function (t) {
      var s = who(t);
      if (X(t[1]) > -4) words([(s ? s + ' ' : '') + (t[0] > 0 ? 'Long' : 'Short'), lot(t)], X(t[1] + 0.5), tip(t[1], t[2], t[0]) + t[0] * n, t[0]);
      if (t[3] < S) words([(s ? s + ' ' : '') + ['Exit', 'Target', 'Stop'][t[7]], (t[0] > 0 ? MINUS : '+') + t[9]], X(t[3] + 0.5), tip(t[3], t[4], -t[0]) - t[0] * n, -t[0]);
    });
    // the box "Today", over everything
    g.fillStyle = 'rgba(36,38,48,.92)'; g.fillRect(today[0], today[1], today[2], today[3]); g.strokeStyle = '#5d606b'; g.strokeRect(cr(today[0]), cr(today[1]), Math.round(today[2]), today[3]);
    g.textAlign = 'left'; g.font = '500 ' + fs + 'px ' + col.font; g.fillStyle = INK; g.fillText('Today', today[0] + 6, today[1] + 10); n = wide('Today  ');
    g.font = '700 ' + fs + 'px ' + col.font; g.fillStyle = sum > 0 ? '#00e676' : sum < 0 ? '#ff5252' : INK; g.fillText(today[4], today[0] + 6 + n, today[1] + 10);
    g.restore();
    g.font = '500 ' + fs + 'px ' + col.font;
    // the scales' edges, the prices and the last price's tag
    g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath(); g.moveTo(pw + 0.5, 0); g.lineTo(pw + 0.5, ph + 0.5); g.moveTo(0, ph + 0.5); g.lineTo(W, ph + 0.5); g.stroke();
    g.textAlign = 'left'; g.fillStyle = col.dim; q = last[0] >= 0 ? Math.max(8, Math.min(Y(last[4]), ph - 8)) : -99;
    for (v = Math.ceil(lo / step) * step; v <= hi; v += step) { y = Y(v); if (y > 8 && y < ph - 7 && Math.abs(q - y) >= fs + 5) g.fillText(price(Math.round(v)), pw + 6, y); }
    if (q > 0) { g.fillStyle = 'rgb(' + (up ? UP : DN) + ')'; g.fillRect(pw + 1, q - 8, gut - 1, 16); g.fillStyle = '#0b0c12'; g.fillText(price(last[4]), pw + 6, q + 0.5); }
    // what the candles are
    n = opens; v = L[si].m + DOT + (per === 1 ? '5' : '15') + (z > 0.6 && pw < 220 ? '-minute' : '-minute candles') + (n.length > 1 ? DOT + n.length + ' open' : '');
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(4, 4, g.measureText(v).width + 8, 16);
    g.fillStyle = col.dim; g.fillText(v, 8, 12.5);
  }

  // the week's days together: a bar a day from a line at zero, each over its own day's button
  function week() {
    if (!W || !col) return;
    var D = days(), c = D.map(function (d) { return d[1]; }), h = Math.max.apply(null, c.concat(0)), l = Math.min.apply(null, c.concat(0)), r = (h - l) || 1, top = 34, room = H - top - 26, fs = letters(W < 400), n = slots.length;
    var Y = function (v) { return top + (h - v) / r * room; }, z = Math.round(Y(0)) + 0.5, w = W / n;
    g.clearRect(0, 0, W, H);
    g.font = '500 ' + fs + 'px ' + col.font; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = col.dim;
    g.fillText('Each day\u2019s result', 8, 12.5);
    g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, z); g.lineTo(W, z); g.stroke();
    c.forEach(function (v, i) { i = place(D[i][0]); g.fillStyle = 'rgb(' + (v < 0 ? RD : GR) + ')'; g.fillRect(w * i + w * 0.28, Math.min(Y(v), z), w * 0.44, Math.max(1.5, Math.abs(Y(v) - z))); });
  }

  /* ---------- the words that go with it ---------- */
  var said = '', shown = '', dates = '';
  function when(d, c) { if (d + c !== dates) { dates = d + c; el('date').innerHTML = '<span class="hs-dw">' + d.slice(0, 5) + '</span>' + d.slice(5) + DOT + '<b>' + c + '</b><span class="hs-ny"> New York</span>'; } }
  function say(html) { if (html !== said) note.innerHTML = said = html; }
  function big(txt, cls) { if (txt + cls !== shown) { shown = txt + cls; val.textContent = txt; val.className = 'hs-val ' + cls; } }
  // a trade as a line of the list: who, how many contracts, in and out, and its dollars; an open one says so
  function row(t, open) {
    return '<span class="hs-li"><span class="hs-nt">' + (esc(leg(t)) || (t[0] > 0 ? 'Long' : 'Short')) + '</span><span class="hs-q">' + lot(t) + '</span><span class="hs-px">' + (open ? price(t[2]) : '<span class="hs-pe">' + price(t[2]) + '</span> \u2192 ' + price(t[4])) + '</span>' + (open ? '<b>open</b>' : '<b class="' + tone(t[10]) + '">' + money(t[10]) + '</b>') + '</span>';
  }
  // minute m: the last three trades that opened or closed, the newest first, and the day's result so far
  function tell(m) {
    var S = Math.floor(m / 5) * 5, sum = 0, at = function (t) { return t[3] < S ? t[3] : t[1]; }, on = T.filter(function (t) { return t[1] < S; });
    on.forEach(function (t) { if (t[3] < S) sum += t[10]; });
    say(on.sort(function (p, q) { return at(q) - at(p) || q[1] - p[1]; }).slice(0, 3).map(function (t) { return row(t, t[3] >= S); }).join('') || '<span class="hs-li"><span>Waiting for the first trade</span></span>');
    big(money(sum), tone(sum));
    when(dated(L[si].d[di][0], S), clock(S));
  }
  function ends(T) { var n = [0, 0, 0]; T.forEach(function (t) { n[t[7]]++; }); return n; }
  function closed() {          // the day is over: its result and its trades
    var c = cents(L[si].d[di][1]);
    big(money(c), tone(c));
    dates = ''; el('date').textContent = weekday(L[si].d[di][0]) + ', ' + day(L[si].d[di][0]);
    var by = T.slice().sort(function (p, q) { return q[10] - p[10]; }), li = function (w, t) { return '<span class="hs-li"><span class="hs-nt">' + w + (leg(t) ? ': ' + esc(leg(t)) : '') + '</span><span class="hs-q">' + lot(t) + '</span><b class="' + tone(t[10]) + '">' + money(t[10]) + '</b></span>'; };
    say('<span class="hs-li"><span class="hs-nt">' + tally(ends(T)) + '</span></span>' + (T.length > 1 ? li('Best trade', by[0]) + li('Worst trade', by[by.length - 1]) : T.length ? row(T[0]) : ''));
  }

  /* ---------- a strategy, a day ---------- */
  function mark(i, p) {
    slots.forEach(function (li) { var on = i >= 0 && li.getAttribute('data-i') === String(i); li.classList.toggle('is-cur', on); li.style.setProperty('--p', on ? p : 0); });
  }
  // the week on show: its days on their weekdays, each a button; a weekday the record has no result for stays empty
  function week_(w) {
    wi = w;
    var D = L[si].d, at = [];
    WK[wi].forEach(function (i) { at[place(D[i][0])] = i; });
    slots.forEach(function (li, j) {
      var d = D[at[j]], p = d ? parts(d[0]) : 0, c = d ? cents(d[1]) : 0;
      li.className = d ? tone(c) : 'is-none'; li.setAttribute('data-i', d ? at[j] : '');
      li.innerHTML = d ? '<button type="button" aria-label="Show ' + weekday(d[0]) + ', ' + day(d[0]) + ': ' + money(c) + '"><span class="hs-wd">' + weekday(d[0]) + ' <span class="hs-mo">' + MON[p[1] - 1] + ' </span>' + p[2] +
        '</span><b class="hs-r"><span class="hs-rx">' + money(c) + '</span><span class="hs-rw">' + whole(c) + '</span></b></button>' : '';
    });
    tabs.innerHTML = WK.map(function (k, j) {
      var a = D[k[0]][0], b = D[k[k.length - 1]][0], t = total(k.map(function (i) { return D[i]; }));
      return '<button type="button" data-w="' + j + '" aria-pressed="' + (j === wi) + '"' + (j === wi ? ' class="is-on"' : '') + '><span>' + range(a, b).replace(/<span.*?<\/span>/g, '') + '</span> <b class="' + t[1] + '">' + round(k.reduce(function (n, i) { return n + cents(D[i][1]); }, 0)) + '</b></button>';
    }).join('');
  }
  function strategy(i) {
    si = (i + L.length) % L.length;
    WK = weeks(L[si]);
    var s = L[si], D = s.d, e = null, T = total(D);
    CAT.forEach(function (x) { if (x && x.slug === s.s) e = x; });
    el('name').innerHTML = e && A.nameSpan ? A.nameSpan(e) : '<span class="bx-sname bx-wm" data-lvl="plain">' + esc(s.n) + (s.c ? ' (coming soon)' : '') + '</span>';
    el('mk').textContent = s.m;
    i = e && A.combines ? A.combines(e) : 0;
    el('in').textContent = i ? (A.combCount ? A.combCount(e) || 'several' : i) + ' in one' : '';
    el('mk').style.setProperty('--mc', 'var(--' + s.m.toLowerCase() + ',var(--dim))');
    if (!only) el('pos').innerHTML = (si + 1) + '<span class="hs-of"> of </span><span class="hs-sl">/</span>' + L.length;
    if (!only) el('rec').href = '/trading-bots/strategies/#' + encodeURIComponent(s.s);
    if (!only) el('rec').innerHTML = '<span><span class="hs-ra">Open ' + esc(s.n) + '\'s </span><span class="hs-rb">full record</span><span aria-hidden="true"> \u203a</span></span>';
    week_(WK.length - 1);
    // the text for screen readers: the strategy and its days as words; it changes only here
    el('alt').textContent = 'Hypothetical backtest replay, not live trading. ' + s.n + ', ' + s.m + (s.c ? ', coming soon' : '') + ', strategy ' + (si + 1) + ' of ' + L.length +
      ': a price chart of each of ' + count(D.length) + ' in its record with every trade the backtest made: its entry, contracts, stop, target, exit and result in dollars. ' +
      D.map(function (d) { var c = cents(d[1]); return weekday(d[0]) + ', ' + day(d[0]) + ': ' + count(d[2], 'trade') + ', closed ' + money(c) + ', a ' + kind(c) + ' day'; }).join('; ') + '. ' +
      count(D.length) + ' together: ' + T[0] + '; ' + T[2] + '.';
  }
  function openDay(i) {
    var d = L[si].d[i];
    di = i; M = window.AFT_REPLAY_M[L[si].m]; unpack(); lo = hi = 0;
    mark(i, 0);
  }
  function sum() {          // the week's days together
    var D = days(), T = total(D), all = M.t[L[si].s];
    say('<span class="hs-li"><span class="hs-nt">' + count(D.length) + ' together</span><b class="' + T[1] + '">' + T[0] + '</b></span><span class="hs-li"><span>' + T[2] + '</span></span><span class="hs-li"><span>' + tally(ends([].concat.apply([], WK[wi].map(function (i) { return all[i]; })))) + '</span></span>');
    dates = ''; el('date').innerHTML = range(D[0][0], D[D.length - 1][0]);
    big(T[0], T[1]);
    mark(-1, 0); week();
  }
  // day i (left out: the first while playing, the latest at rest) of strategy s: played, or shown whole and still
  var turn = 0, tries = 0;
  function show(s, i) {
    var my = ++turn;
    if (s !== si || !shown) strategy(s);
    if (i === undefined) i = run ? WK[wi][0] : L[si].d.length - 1;          // playing: the later week from its first day
    if (WK[wi].indexOf(i) < 0) WK.some(function (k, w) { if (k.indexOf(i) >= 0) { week_(w); return true; } });
    ph = 'load'; t = 0; mark(i, 0);
    need(L[si].m, function (ok) {
      if (my !== turn) return;
      if (!ok) { if (++tries >= L.length) return away(); shown = ''; return show(si + 1); }
      tries = 0; openDay(i);
      if (run) { ph = 'draw'; draw(0, 0, 0); tell(0); } else { ph = 'rest'; draw(LEN, 1, 0); mark(i, 1); closed(); }
      kick();
    });
  }

  /* ---------- the clock ---------- */
  var ph = 'load', t = 0, run = false, ready = false, inView = !('IntersectionObserver' in window), raf = 0, prev = 0;
  function busy() { return only ? document.documentElement.classList.contains('crt-lock') : document.body.classList.contains('noscroll') || document.documentElement.classList.contains('crt-lock'); }
  function live() { return run && ready && inView && !document.hidden && !busy() && ph !== 'load'; }
  function step(dt) {
    var K = WK[wi], end = di === K[K.length - 1], m;
    if (ph === 'draw') {
      m = minute(t); draw(m, 0, dt); mark(di, (m / LEN).toFixed(3));
      if (m < LEN) return tell(m);
      ph = 'out'; t = 0; closed();
      if (end && !only) need(L[(si + 1) % L.length].m, function () {});     // the next strategy's market, ahead of its turn
    } else if (ph === 'out') {
      draw(LEN, Math.min(1, t / OUT), dt);
      if (t >= OUT + HOLD) { t = 0; if (!end) show(si, di + 1); else { ph = 'sum'; sum(); } }
    } else if (ph === 'sum' && t >= SUM) { if (only) { run = false; button(); ph = 'rest'; } else show(si + 1); }          // in a report the replay ends with the week
  }
  function tick(at) {
    raf = 0;
    if (!live()) { prev = 0; return; }          // stopped since this frame was asked for: nothing moves
    var dt = Math.max(0, Math.min(at - prev, 100));
    t += dt; prev = at;
    step(dt);
    kick();
  }
  function kick() {
    if (!live()) prev = 0;          // stopped: the time away is not counted when it goes on
    else if (!raf) { prev = prev || performance.now(); raf = requestAnimationFrame(tick); }
  }
  function button() { playBtn.classList.toggle('is-on', run); playBtn.setAttribute('aria-label', run ? 'Pause the replay' : 'Play the replay'); }
  function go(i) { show(i); el('say').textContent = L[si].n + (L[si].c ? ', coming soon, ' : ', ') + (si + 1) + ' of ' + L.length; }     // Previous and Next
  playBtn.addEventListener('click', function () { run = !run; button(); if (run && ph === 'rest') show(si, di === WK[wi][WK[wi].length - 1] ? WK[wi][0] : di); else kick(); });
  if (!only) {
    el('prev').addEventListener('click', function () { go((si || L.length) - 1); });
    el('next').addEventListener('click', function () { go((si + 1) % L.length); });
  }
  tabs.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null, w = b ? Number(b.getAttribute('data-w')) : wi;
    if (b && WK[w]) { week_(w); show(si, WK[w][run ? 0 : WK[w].length - 1]); b = tabs.querySelector('[data-w="' + w + '"]'); if (b) b.focus({ preventScroll: true }); }
  });
  el('week').addEventListener('click', function (e) {
    var li = e.target.closest ? e.target.closest('li') : null, i = li ? li.getAttribute('data-i') : '';
    if (!i) return;
    if (only && !run) { run = true; button(); }          // in a report a day's button plays that day
    show(si, Number(i));
  });

  run = !((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection || {}).saveData === true);
  if (only) run = false;          // in a report it waits for a day or Play: the latest day stands there whole
  var want = only || (/[?&]replay=([a-z0-9-]+)/.exec(location.search) || [])[1], first = 0;
  L.forEach(function (s, i) { if (s.s === want) first = i; });
  size(); show(first); button();
  function again() { size(); if (ph === 'sum') week(); else draw(now, out, 0); }
  if ('ResizeObserver' in window) {
    new ResizeObserver(again).observe(box);
    // the canvas in the screen's own dots: this also tells when the page is zoomed and the panel keeps its width
    try { new ResizeObserver(function (es) { var d = es[es.length - 1].devicePixelContentBoxSize; if (!d) return; d = d[0] || d; dots = [d.inlineSize, d.blockSize]; if (cv.width !== dots[0] || cv.height !== dots[1]) again(); }).observe(cv, { box: 'device-pixel-content-box' }); } catch (x) { /* an older browser: the two below */ }
  }
  // a zoom, another screen, a pinch: drawn again a moment after the last of them
  var late = 0, drawnAt = ratio();
  function zoomed() { clearTimeout(late); late = setTimeout(function () { if (ratio() !== drawnAt) { drawnAt = ratio(); again(); } }, 120); }
  window.addEventListener('resize', zoomed);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', zoomed);
  (function screen() { if (!window.matchMedia) return; var m = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)'), f = function () { zoomed(); screen(); }; if (m.addEventListener) m.addEventListener('change', f, { once: true }); })();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
  if (!inView) new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; kick(); }, { threshold: 0.2 }).observe(fig);
  document.addEventListener('visibilitychange', kick);
  if ('MutationObserver' in window) [document.body, document.documentElement].forEach(function (n) { new MutationObserver(kick).observe(n, { attributes: true, attributeFilter: ['class'] }); });
  (window.requestIdleCallback || function (f) { setTimeout(f, 80); })(function () { ready = true; kick(); });
  }

  // the panel's markup in a report or on a strategy's page: the hero's, without the ways to another strategy
  var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path class="hs-i-play" d="M8.5 5.5v13l10-6.5z" fill="currentColor"/><path class="hs-i-pause" d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor"/></svg>';
  function fill(box) {
    var slug = box.getAttribute('data-replay'), f;
    if (box.firstChild || !L.some(function (s) { return s.s === slug; })) return;
    f = document.createElement('figure'); f.className = 'hs hs-one';
    f.innerHTML = '<figcaption class="bx-vh" data-hs="alt"></figcaption>' +
      '<p class="hs-bar" aria-hidden="true"><span class="hs-k">Hypothetical backtest replay<span class="hs-nl"> \u00b7 not live</span></span></p>' +
      '<div class="hs-top" aria-hidden="true"><p class="hs-id"><span class="hs-name" data-hs="name"></span><span class="hs-mk" data-hs="mk"></span><span class="hs-in" data-hs="in"></span></p><p class="hs-date" data-hs="date"></p><p class="hs-val" data-hs="val"></p></div>' +
      '<div class="hs-chart" data-hs="chart" aria-hidden="true"></div><div class="hs-note" data-hs="note" aria-hidden="true"></div>' +
      '<div class="hs-weeks" data-hs="weeks" role="group" aria-label="The week"></div><ol class="hs-week" data-hs="week" aria-label="The days"><li></li><li></li><li></li><li></li><li></li></ol>' +
      '<div class="hs-ctl"><button type="button" class="hs-b" data-hs="play" aria-label="Play the replay">' + ICON + '</button><span class="hs-hint">Pick a day, or press play</span></div><p class="bx-vh" data-hs="say" aria-live="polite"></p>';
    box.appendChild(f); panel(f, slug);
  }
  window.AFT_REPLAY_FILL = function (root) { [].forEach.call((root || document).querySelectorAll('[data-replay]'), fill); };
  var hero = document.getElementById('hero-sim');
  if (hero) panel(hero);
  window.AFT_REPLAY_FILL();
})();
