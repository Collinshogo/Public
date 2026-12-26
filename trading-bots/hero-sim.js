/* AFT Trading Bots: the hero's chart replay (index.html, figure#hero-sim; styles in hero-sim.css; README.md, "Hero
   replay"). One released strategy at a time, one of five recent days in its record at a time: the market's
   5-minute candles come in one by one with the price at the right and New York time along the foot, and every trade
   the backtest made that day is drawn on them. A trade is a line at its entry price, a green box from there to its
   target and a red box to its stop, as wide as the time it was open, with a triangle where it was entered, a dot at
   its exit and the words a TradingView chart gives a trade: the entry, in a book with the name of the leg that made
   it, how many contracts at what price ("+4", a short "−4"), and at the exit how many were sold or bought back at what
   price and what the trade made in dollars. Where the strategy moved the stop or the target the box's edge moves at
   that minute. The large figure is the day's result so far, from the closed trades; the last trades stand under the
   chart. When the day is over the chart shows the whole of it, on 15-minute candles, with the day's result; then
   comes the next day, and after the fifth the next strategy.
   A candle, and what happened inside it, is shown when it has closed: nothing is drawn that the data does not hold.
   Every day is shown whatever its result and no trade is left out. A trade's dollars are the trade list's own, after
   commission, and add up to the day's. Everything is a hypothetical backtest result: data/replay.js (window.AFT_REPLAY) has the strategies and
   their days, data/replay-<market>.js (window.AFT_REPLAY_M) a market's candles and trades, loaded when first
   needed. An address with ?replay=<slug> starts it on that strategy.
   It starts once the page is idle and the panel is on screen, and stops while the panel is off screen, the tab is
   hidden, or a strategy or the cart is open. With reduced motion or Save-Data it shows the first strategy's latest
   day whole and waits for Play. With no data the panel is taken away. */
(function () {
  'use strict';
  var fig = document.getElementById('hero-sim');
  if (!fig) return;
  var me = document.currentScript, VER = me && me.src.indexOf('?') > 0 ? me.src.slice(me.src.indexOf('?')) : '';
  var DATA = me && me.src ? me.src.replace(/[^\/]*$/, '') + 'data/replay-' : 'data/replay-';
  var L = ((window.AFT_REPLAY || {}).strategies || []).filter(function (s) {
    return s && s.s && s.n && /^[A-Z0-9]{2,6}$/.test(s.m) && s.d && s.d.length && s.d.every(function (d) { return d && typeof d[1] === 'number'; });
  });
  function away() { fig.hidden = true; fig.parentNode.classList.add('is-solo'); }
  var el = function (id) { return document.getElementById('hs-' + id); };
  var box = el('chart'), cv = document.createElement('canvas'), g = cv.getContext && cv.getContext('2d');
  if (!L.length || !g) return away();
  box.style.position = 'relative';
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';     // its size never depends on the style file
  box.appendChild(cv);

  var note = el('note'), val = el('val'), slots = [].slice.call(el('week').children), playBtn = el('play');
  var A = window.AFT_BOTS || {}, CAT = (window.AFT_BOTS_CATALOG || {}).strategies || [];
  var MINUS = '\u2212', DOT = ' \u00b7 ';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var LEN = 1380, OUT = 700, HOLD = 5000, SUM = 4000;   // minutes in a day; ms: the view goes out to the whole day, the day stays, the five days together stay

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
  // the five days together: [the sum's words, its tone, the count's words], from those days alone
  function total(D) {
    var sum = 0, n = [0, 0, 0];
    D.forEach(function (d) { var c = cents(d[1]); sum += c; n[c > 0 ? 0 : (c < 0 ? 1 : 2)]++; });
    return [money(sum), tone(sum), count(n[0], 'winning day') + ', ' + count(n[1], 'losing day') + (n[2] ? ', ' + count(n[2], 'flat day') : '')];
  }
  // a minute of the day (0 is 18:00 New York time) as a clock: "10:35 AM"; on the axis, on the hour, "10 AM"
  function clock(m, short) { var x = (m + 1080) % 1440, h = Math.floor(x / 60), n = x % 60; return (h % 12 || 12) + (short && !n ? '' : ':' + (n < 10 ? '0' : '') + n) + (h < 12 ? ' AM' : ' PM'); }
  function price(t) { var s = Math.abs(t * M.k).toFixed(M.f).split('.'); return (t < 0 ? MINUS : '') + group(s[0]) + (s[1] ? '.' + s[1] : ''); }
  function leg(t) { return ((M.l || {})[L[si].s] || [])[t[8] - 1] || ''; }     // the name of the book's leg that made a trade; '' on its own
  function lot(t) { return (t[0] > 0 ? '+' : MINUS) + t[9]; }          // the contracts of a trade as the chart has them: "+4", a short "−4"
  function tally(n) {
    return count(n[0] + n[1] + n[2], 'trade') + ': ' + n[1] + ' at target, ' + n[2] + ' at stop' + (n[0] ? ', ' + n[0] + ' by rule' : '');
  }

  /* ---------- a market's data ---------- */
  var asked = {}, M = null, C = [], T = [], MS = [0], si = 0, di = 0;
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
  var W = 0, H = 0, now = 0, out = 0, lo = 0, hi = 0, col = null, UP = '38,166,154', DN = '239,83,80', GR = '52,194,122', RD = '255,107,107';
  function rgba(c, a) { return 'rgba(' + c + ',' + a + ')'; }
  function nice(x) { var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  function size() {
    var r = Math.min(window.devicePixelRatio || 1, 3), cs = getComputedStyle(fig), v = function (n, d) { return cs.getPropertyValue(n).trim() || d; };
    W = box.clientWidth; H = Math.min(box.clientHeight, 420);
    if (!W || !H) return;
    cv.width = Math.round(W * r); cv.height = Math.round(H * r);
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    col = { dim: v('--dim', '#9a9fb3'), text: v('--text', '#d8dbe6'), bright: v('--bright', '#fff'), bg: v('--bg2', '#12131c'), line: v('--line2', '#2f3349'), font: v('--sans', 'sans-serif') };
    lo = hi = 0;
  }
  function levels(t, at) { var r = [t[5], t[6]]; (t[11] || []).forEach(function (m) { if (m[0] <= at) r = [m[1], m[2]]; }); return r; }
  // the price scale's width: the day's prices with a little room, in the chart's lettering
  function room(fs) { g.font = '500 ' + fs + 'px ' + col.font; return Math.ceil(Math.max(fs < 11 ? 46 : 56, g.measureText(price(C.length ? C[0][2] : 0)).width + 11)); }
  // draws the day as far as minute m; z: 0 the running view, 1 the whole day, between them on the way; ease: ms since
  // the last picture, over which the price scale moves (0: at once)
  function draw(m, z, ease) {
    if (!W || !M) return;
    var small = W < 400, fs = small ? 10 : 11, gut = room(fs), foot = small ? 17 : 20, pw = W - gut, ph = H - foot;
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
    v = (h - l) * 0.07; h += v * 1.7; l -= v;
    if (!ease || hi <= lo) { hi = h; lo = l; } else { v = 1 - Math.exp(-ease / 170); hi += (h - hi) * v; lo += (l - lo) * v; }
    var Y = function (p) { return (hi - p) / (hi - lo) * ph; }, cr = function (p) { return Math.round(p - 0.5) + 0.5; };

    g.clearRect(0, 0, W, H);
    g.textBaseline = 'middle'; g.lineWidth = 1;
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
    // the trades' boxes: the side the trade ended on stays strong, the other goes faint once it has closed
    var live = null;
    seen.forEach(function (t) {
      var open = t[3] >= S, p = t[2], ye = Y(p), end = open ? S : t[3] + 1, r = [[t[1], t[5], t[6]]].concat(t[11] || []), won = t[0] * (t[4] - p) > 0;
      if (open) live = t;
      r.forEach(function (s, j) {
        var x0 = X(s[0]), x1 = X(j + 1 < r.length ? Math.min(r[j + 1][0], end) : end), ys = Y(s[1]), yt = Y(s[2]), loss = t[0] * (p - s[1]) > 0;
        if (s[0] >= end || x1 < 0) return;
        if (r.length === 1) x1 = Math.max(x1, x0 + 2);
        g.fillStyle = rgba(GR, open ? 0.2 : won ? 0.22 : 0.07); g.fillRect(x0, Math.min(ye, yt), x1 - x0, Math.abs(yt - ye));
        if (loss) { g.fillStyle = rgba(RD, open ? 0.2 : won ? 0.07 : 0.24); g.fillRect(x0, Math.min(ye, ys), x1 - x0, Math.abs(ys - ye)); }
        g.fillStyle = rgba(GR, open ? 0.95 : won ? 0.7 : 0.25); g.fillRect(x0, yt - 0.5, x1 - x0, 1);
        g.fillStyle = rgba(RD, open ? 0.95 : won ? 0.3 : 0.75); g.fillRect(x0, ys - 0.5, x1 - x0, 1);
      });
      g.fillStyle = 'rgba(255,255,255,' + (open ? 0.85 : 0.4) + ')'; g.fillRect(X(t[1]), ye - 0.5, Math.max(X(end) - X(t[1]), 2), 1);
    });
    // the candles
    var bw = Math.max(1, Math.min(slot * per * 0.68, 9));
    bars.forEach(function (q) {
      if (q[0] < 0) return;
      var up = q[4] >= q[1], cx = X((q[0] + 0.5) * per * 5), y0 = Y(Math.max(q[1], q[4])), y1 = Y(Math.min(q[1], q[4]));
      g.fillStyle = 'rgb(' + (up ? UP : DN) + ')';
      g.fillRect(cx - 0.5, Y(q[2]), 1, Math.max(1, Y(q[3]) - Y(q[2])));
      g.fillRect(cx - bw / 2, y0, bw, Math.max(1, y1 - y0));
    });
    // the last price
    var last = bars[bars.length - 1], up = last[4] >= last[1];
    if (last[0] >= 0) { g.setLineDash([2, 3]); g.strokeStyle = 'rgb(' + (up ? UP : DN) + ')'; g.beginPath(); g.moveTo(0, cr(Y(last[4]))); g.lineTo(pw, cr(Y(last[4]))); g.stroke(); g.setLineDash([]); }
    // each trade's entry, a triangle pointing the way it trades, and its exit, a dot
    var k = 1 - 0.35 * e;
    seen.forEach(function (t) {
      x = X(t[1] + 0.5); y = Y(t[2]); n = t[0] * 5.5 * k;
      g.beginPath(); g.moveTo(x, y + n * 0.5); g.lineTo(x - 4.5 * k, y + n * 1.9); g.lineTo(x + 4.5 * k, y + n * 1.9); g.closePath();
      g.fillStyle = col.bright; g.strokeStyle = col.bg; g.stroke(); g.fill();
      if (t[3] >= S) return;
      g.beginPath(); g.arc(X(t[3] + 0.5), Y(t[4]), 3.4 * k, 0, 7);
      g.fillStyle = 'rgb(' + (t[0] * (t[4] - t[2]) >= 0 ? GR : RD) + ')'; g.stroke(); g.fill();
    });
    // the words on the chart, in boxes that do not cover each other or the corner's own words: the target and the stop of
    // the newest open trade on their lines, then each trade's exit and entry, newest first. A box that finds no room is
    // tried with fewer words, then left out: the list under the chart has the trade too
    var LH = fs + 3, put = [[0, 0, small ? 178 : 236, 20]], tag = function (s, x, y, mid, bg, ink, al) {
      var w = 0, h = LH * s.length + 3, r;
      s.forEach(function (v, j) { g.font = (j && j === s.length - 1 ? '700 ' : '500 ') + fs + 'px ' + col.font; w = Math.max(w, g.measureText(v).width); });
      w += 8; x = Math.max(2, Math.min(mid ? x - w / 2 : x, pw - w - 2)); r = [x, y - h / 2, w, h];
      if (r[1] < 1 || r[1] + h > ph - 1 || put.some(function (o) { return r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3]; })) return false;
      put.push(r); g.globalAlpha = al; g.textAlign = 'left';
      if (bg) { g.fillStyle = bg; g.fillRect(r[0], r[1], r[2], r[3]); }
      g.fillStyle = ink;
      s.forEach(function (v, j) { g.font = (j && j === s.length - 1 ? '700 ' : '500 ') + fs + 'px ' + col.font; g.fillText(v, x + 4, r[1] + 2 + LH * (j + 0.5)); });
      g.globalAlpha = 1; g.font = '500 ' + fs + 'px ' + col.font;
      return true;
    }, near = function (s, x, p, dir, bg, ink, al) {          // over (dir -1) or under (1) a price, as near to it as there is room, else on its other side
      var h = LH * s.length + 3, j;
      for (j = 0; j < 9; j++) if (tag(s, x, Y(p) + (j < 6 ? dir * (12 + h / 2 + 14 * j) : -dir * (9 + h / 2 + 14 * (j - 6))), 1, bg, ink, al)) return true;
      return false;
    };
    if (live && z < 0.05) {
      q = levels(live, S);
      n = live[0] > 0 ? 9.5 : -9.5;
      tag(['Target'], pw, Y(q[1]) - n, 0, '', 'rgb(' + GR + ')', 1) || tag(['Target'], pw, Y(q[1]) + n, 0, '', 'rgb(' + GR + ')', 1);
      tag(['Stop'], pw, Y(q[0]) + n, 0, '', 'rgb(' + RD + ')', 1) || tag(['Stop'], pw, Y(q[0]) - n, 0, '', 'rgb(' + RD + ')', 1);
    }
    if (z < 0.05) {
      seen.filter(function (t) { return t[3] < S && S - t[3] < 260; }).sort(function (p, q) { return q[3] - p[3]; }).forEach(function (t, j) {
        var age = S - t[3], full = age < 80 && j < (small ? 1 : 2), bg = 'rgb(' + (t[10] >= 0 ? GR : RD) + ')', dir = t[4] > t[2] ? -1 : 1, x = X(t[3] + 0.5), al = Math.min(1, 0.35 + (260 - age) / 200);
        full && near([(t[0] > 0 ? 'Sold ' : 'Bought ') + t[9] + ' at ' + price(t[4]), money(t[10])], x, t[4], dir, bg, '#0b0c12', 1) || near([money(t[10])], x, t[4], dir, bg, '#0b0c12', al);
      });
      seen.slice().reverse().forEach(function (t) {
        var open = t[3] >= S, old = S - t[3] > 60, s = leg(t), x = X(t[1] + 0.5);
        if (x < -4) return;
        if (open) near([s ? s + ' entry' : 'Entry', lot(t) + ' at ' + price(t[2])], x, t[2], t[0], col.bright, '#0b0c12', 1) || near([(s || 'Entry') + ' ' + lot(t)], x, t[2], t[0], col.bright, '#0b0c12', 1);
        else near([(s || 'Entry') + ' ' + lot(t)], x, t[2], t[0], old ? '' : 'rgba(18,19,28,.8)', col.text, old ? 0.45 : 0.85);
      });
    } else if (z > 0.95) {          // the whole day: what each trade made, where there is room, the largest first
      put.push([pw - 100, 0, 100, 20]);
      seen.slice().sort(function (p, q) { return Math.abs(q[10]) - Math.abs(p[10]); }).forEach(function (t) {
        near([whole(t[10])], X(t[3] + 0.5), t[4], t[4] > t[2] ? -1 : 1, 'rgba(18,19,28,.8)', 'rgb(' + (t[10] >= 0 ? GR : RD) + ')', 1);
      });
    }
    g.restore();
    // the scale's tags: the last price, and the newest open trade's entry, target and stop, each at its own height or
    // as near to it as the others leave
    var tags = [], r;
    if (last[0] >= 0) tags.push([Y(last[4]), price(last[4]), 'rgb(' + (up ? UP : DN) + ')', '#fff', last[4]]);
    if (live && z < 0.05) { r = levels(live, S); tags.push([Y(r[1]), price(r[1]), 'rgb(' + GR + ')', '#0b0c12'], [Y(r[0]), price(r[0]), 'rgb(' + RD + ')', '#0b0c12'], [Y(live[2]), price(live[2]), col.bright, '#0b0c12']); }
    g.setLineDash([2, 3]);
    if (tags.length > 1) tags.slice(1).forEach(function (t) { g.strokeStyle = t[2]; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(X(S), cr(t[0])); g.lineTo(pw, cr(t[0])); g.stroke(); g.globalAlpha = 1; });
    g.setLineDash([]);
    n = fs + 5; tags.sort(function (p, q) { return p[0] - q[0]; });
    tags.forEach(function (t, j) { t[0] = Math.max(t[0], j ? tags[j - 1][0] + n : n / 2); });
    for (i = tags.length - 1, y = ph - n / 2; i >= 0; i--) { tags[i][0] = Math.min(tags[i][0], y); y = tags[i][0] - n; }
    g.strokeStyle = col.line; g.beginPath(); g.moveTo(pw + 0.5, 0); g.lineTo(pw + 0.5, ph + 0.5); g.moveTo(0, ph + 0.5); g.lineTo(W, ph + 0.5); g.stroke();
    g.textAlign = 'left'; g.fillStyle = col.dim;
    for (v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      y = Y(v);
      if (y > 8 && y < ph - 7 && !tags.some(function (t) { return Math.abs(t[0] - y) < n; })) g.fillText(price(Math.round(v)), pw + 6, y);
    }
    tags.forEach(function (t) { g.fillStyle = t[2]; g.fillRect(pw + 1, t[0] - n / 2 + 0.5, gut - 1, n - 1); g.fillStyle = t[3]; g.fillText(t[1], pw + 6, t[0] + 0.5); });
    // what the candles are
    n = seen.filter(function (t) { return t[3] >= S; });
    v = L[si].m + DOT + (per === 1 ? '5' : '15') + (z > 0.6 && pw < 220 ? '-minute' : '-minute candles') + (n.length > 1 ? DOT + n.length + ' open' + (n.every(function (t) { return t[0] === n[0][0]; }) ? ', all ' + (n[0][0] > 0 ? 'long' : 'short') : '') : '');
    g.fillStyle = col.bg; g.globalAlpha = 0.75; g.fillRect(4, 4, g.measureText(v).width + 8, 16); g.globalAlpha = 1;
    g.fillStyle = col.dim; g.fillText(v, 8, 12.5);
    if (z < 0.6) return;
    // the whole day has no room for a word at every trade: what the marks are, at the top right
    x = pw - g.measureText('Entry').width - g.measureText('Exit').width - 46;
    g.fillStyle = col.bg; g.globalAlpha = 0.75; g.fillRect(x - 4, 4, pw - x, 16); g.globalAlpha = 1;
    g.fillStyle = col.bright; g.beginPath(); g.moveTo(x + 5, 8.5); g.lineTo(x + 1, 15.5); g.lineTo(x + 9, 15.5); g.closePath(); g.fill();
    g.fillStyle = col.text; g.fillText('Entry', x + 13, 12.5); x += 13 + g.measureText('Entry').width + 12;
    g.fillStyle = 'rgb(' + GR + ')'; g.beginPath(); g.arc(x, 12, 3, 0, 7); g.fill();
    g.fillStyle = 'rgb(' + RD + ')'; g.beginPath(); g.arc(x + 7, 12, 3, 0, 7); g.fill();
    g.fillStyle = col.text; g.fillText('Exit', x + 14, 12.5);
  }

  // the five days together: a bar a day from a line at zero, each over its own day's button
  function week() {
    if (!W || !col) return;
    var D = L[si].d, c = D.map(function (d) { return d[1]; }), h = Math.max.apply(null, c.concat(0)), l = Math.min.apply(null, c.concat(0)), r = (h - l) || 1, top = 34, room = H - top - 26, fs = W < 400 ? 10 : 11, n = slots.length;
    var Y = function (v) { return top + (h - v) / r * room; }, z = Math.round(Y(0)) + 0.5, w = W / n;
    g.clearRect(0, 0, W, H);
    g.font = '500 ' + fs + 'px ' + col.font; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = col.dim;
    g.fillText('Each day\u2019s result', 8, 12.5);
    g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, z); g.lineTo(W, z); g.stroke();
    c.forEach(function (v, i) { g.fillStyle = 'rgb(' + (v < 0 ? RD : GR) + ')'; g.fillRect(w * i + w * 0.28, Math.min(Y(v), z), w * 0.44, Math.max(1.5, Math.abs(Y(v) - z))); });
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
    slots.forEach(function (li, j) { li.classList.toggle('is-cur', j === i); li.style.setProperty('--p', j === i ? p : 0); });
  }
  function strategy(i) {
    si = (i + L.length) % L.length;
    var s = L[si], D = s.d, e = null, T = total(D);
    CAT.forEach(function (x) { if (x && x.slug === s.s) e = x; });
    el('name').innerHTML = e && A.nameSpan ? A.nameSpan(e) : '<span class="bx-sname bx-wm" data-lvl="plain">' + esc(s.n) + '</span>';
    el('mk').textContent = s.m;
    i = e && A.combines ? A.combines(e) : 0;
    el('in').textContent = i ? (A.combCount ? A.combCount(e) || 'several' : i) + ' in one' : '';
    el('mk').style.setProperty('--mc', 'var(--' + s.m.toLowerCase() + ',var(--dim))');
    el('pos').innerHTML = (si + 1) + '<span class="hs-of"> of </span><span class="hs-sl">/</span>' + L.length;
    el('rec').href = '/trading-bots/strategies/#' + encodeURIComponent(s.s);
    el('rec').innerHTML = '<span><span class="hs-ra">Open ' + esc(s.n) + '\'s </span><span class="hs-rb">full record</span><span aria-hidden="true"> \u203a</span></span>';
    slots.forEach(function (li, j) {
      var d = D[j], p = d ? parts(d[0]) : 0, c = d ? cents(d[1]) : 0;
      li.className = d ? tone(c) : 'is-none';
      li.innerHTML = d ? '<button type="button" aria-label="Show ' + weekday(d[0]) + ', ' + day(d[0]) + ': ' + money(c) + '"><span class="hs-wd">' + weekday(d[0]) + ' <span class="hs-mo">' + MON[p[1] - 1] + ' </span>' + p[2] +
        '</span><b class="hs-r"><span class="hs-rx">' + money(c) + '</span><span class="hs-rw">' + whole(c) + '</span></b></button>' : '';
    });
    // the text for screen readers: the strategy and its days as words; it changes only here
    el('alt').textContent = 'Hypothetical backtest replay, not live trading. ' + s.n + ', ' + s.m + ', strategy ' + (si + 1) + ' of ' + L.length +
      ': a price chart of each of ' + count(D.length) + ' in its record with every trade the backtest made: its entry, contracts, stop, target, exit and result in dollars. ' +
      D.map(function (d) { var c = cents(d[1]); return weekday(d[0]) + ', ' + day(d[0]) + ': ' + count(d[2], 'trade') + ', closed ' + money(c) + ', a ' + kind(c) + ' day'; }).join('; ') + '. ' +
      count(D.length) + ' together: ' + T[0] + '; ' + T[2] + '.';
  }
  function openDay(i) {
    var d = L[si].d[i];
    di = i; M = window.AFT_REPLAY_M[L[si].m]; unpack(); lo = hi = 0;
    mark(i, 0);
  }
  function sum() {          // the five days together
    var D = L[si].d, T = total(D);
    say('<span class="hs-li"><span class="hs-nt">' + count(D.length) + ' together</span><b class="' + T[1] + '">' + T[0] + '</b></span><span class="hs-li"><span>' + T[2] + '</span></span><span class="hs-li"><span>' + tally(ends([].concat.apply([], M.t[L[si].s]))) + '</span></span>');
    dates = ''; el('date').innerHTML = range(D[0][0], D[D.length - 1][0]);
    big(T[0], T[1]);
    mark(-1, 0); week();
  }
  // day i (left out: the first while playing, the latest at rest) of strategy s: played, or shown whole and still
  var turn = 0, tries = 0;
  function show(s, i) {
    var my = ++turn;
    if (s !== si || !shown) strategy(s);
    if (i === undefined) i = run ? 0 : L[si].d.length - 1;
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
  function busy() { return document.body.classList.contains('noscroll') || document.documentElement.classList.contains('crt-lock'); }
  function live() { return run && ready && inView && !document.hidden && !busy() && ph !== 'load'; }
  function step(dt) {
    var D = L[si].d, m;
    if (ph === 'draw') {
      m = minute(t); draw(m, 0, dt); mark(di, (m / LEN).toFixed(3));
      if (m < LEN) return tell(m);
      ph = 'out'; t = 0; closed();
      if (di === D.length - 1) need(L[(si + 1) % L.length].m, function () {});     // the next strategy's market, ahead of its turn
    } else if (ph === 'out') {
      draw(LEN, Math.min(1, t / OUT), dt);
      if (t >= OUT + HOLD) { t = 0; if (di < D.length - 1) show(si, di + 1); else { ph = 'sum'; sum(); } }
    } else if (ph === 'sum' && t >= SUM) show(si + 1);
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
  function go(i) { show(i); el('say').textContent = L[si].n + ', ' + (si + 1) + ' of ' + L.length; }     // Previous and Next
  playBtn.addEventListener('click', function () { run = !run; button(); if (run && ph === 'rest') show(si, di === L[si].d.length - 1 ? 0 : di); else kick(); });
  el('prev').addEventListener('click', function () { go((si || L.length) - 1); });
  el('next').addEventListener('click', function () { go((si + 1) % L.length); });
  el('week').addEventListener('click', function (e) {
    var li = e.target.closest ? e.target.closest('li') : null, i = slots.indexOf(li);
    if (i >= 0 && L[si].d[i]) show(si, i);
  });

  run = !((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection || {}).saveData === true);
  var want = (/[?&]replay=([a-z0-9-]+)/.exec(location.search) || [])[1], first = 0;
  L.forEach(function (s, i) { if (s.s === want) first = i; });
  size(); show(first); button();
  function again() { size(); if (ph === 'sum') week(); else draw(now, out, 0); }
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(box);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
  if (!inView) new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; kick(); }, { threshold: 0.2 }).observe(fig);
  document.addEventListener('visibilitychange', kick);
  if ('MutationObserver' in window) [document.body, document.documentElement].forEach(function (n) { new MutationObserver(kick).observe(n, { attributes: true, attributeFilter: ['class'] }); });
  (window.requestIdleCallback || function (f) { setTimeout(f, 80); })(function () { ready = true; kick(); });
})();
