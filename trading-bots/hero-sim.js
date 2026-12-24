/* AFT Trading Bots: the hero's replay panel (index.html, figure#hero-sim; styles in hero-sim.css; README.md,
   "Hero replay"). One released strategy at a time: the turning points of the running result on each of the latest five
   days in its record, joined from 0 in the record's order; how the day closed; then the five days together and the
   next strategy. The line is drawn from one turning point to the next: the test does not record whether a trade's best
   or worst point came first, so it is no recording of how the result moved between them, and the large readout shows
   only the last turning point reached, never a value between two. Every figure is a hypothetical backtest result from data/replay.js (window.AFT_REPLAY, generated from
   the strategy records); only the five-day sum and count are worked out here. All five days are shown whatever
   their results. The records do not mark where a trade begins or ends, so nothing here marks, counts or scores one.
   It starts once the page is idle and the panel is on screen, and stops while the panel is off screen, the tab is
   hidden, or a strategy or the cart is open. With reduced motion or Save-Data it shows the first strategy's latest
   day drawn and waits for Play. With no data the panel is taken away. */
(function () {
  'use strict';
  var fig = document.getElementById('hero-sim');
  if (!fig) return;
  var L = ((window.AFT_REPLAY || {}).strategies || []).filter(function (s) {
    return s && s.s && s.n && s.d && s.d.length && s.d.every(function (d) { return d && d[1] && d[1].length && typeof d[2] === 'number'; });
  });
  if (!L.length) { fig.hidden = true; fig.parentNode.classList.add('is-solo'); return; }

  var el = function (id) { return document.getElementById('hs-' + id); };
  var box = el('chart'), note = el('note'), val = el('val'), slots = [].slice.call(el('week').children), playBtn = el('play');
  var A = window.AFT_BOTS || {}, CAT = (window.AFT_BOTS_CATALOG || {}).strategies || [];
  var MINUS = '\u2212', DOT = ' \u00b7 ';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var HOLD = 1300, SUM = 2200, FADE = 260;   // ms: a closed day stays, the five days together stay, the line fades out

  /* ---------- words ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function cents(v) { return Math.round(v * 100); }
  function group(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function sign(c, plus) { return c < 0 ? MINUS : (c > 0 && plus ? '+' : ''); }
  // dollars and cents, with its sign: "+$412.50", "−$51.00", "$0.00"
  function money(c) { var a = Math.abs(c), d = a % 100; return sign(c, 1) + '$' + group((a - d) / 100) + '.' + (d < 10 ? '0' : '') + d; }
  // a slot's result where the slot is too narrow for the cents: whole dollars (cents under a dollar, thousands from 10,000)
  function whole(c) {
    var a = Math.abs(c), r = Math.round(a / 100);
    return a && !r ? money(c) : sign(c, 1) + '$' + (r < 1e4 ? group(r) : (r < 99950 ? (Math.round(a / 1e4) / 10).toFixed(1) : Math.round(a / 1e5)) + 'K');
  }
  function axis(v) { var a = Math.abs(v); return sign(v) + '$' + (a < 10000 ? group(a) : a / 1000 + 'K'); }
  function tone(c) { return c > 0 ? 'is-pos' : (c < 0 ? 'is-neg' : 'is-flat'); }
  function kind(c) { return c > 0 ? 'winning' : (c < 0 ? 'losing' : 'flat'); }
  function parts(iso) { return String(iso).split('-').map(Number); }
  function day(iso) { var p = parts(iso); return MON[p[1] - 1] + ' ' + p[2] + ', ' + p[0]; }
  function weekday(iso) { var p = parts(iso); return WD[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]; }
  function count(n, w) { return n + (w ? ' ' + w : '') + (n === 1 ? ' day' : ' days'); }
  // the days a summary covers: "Dec 14\u201318, 2026"; a narrow panel leaves the year out (.hs-yr)
  function range(a, b) {
    var p = parts(a), q = parts(b), same = p[0] === q[0], yr = function (y) { return '<span class="hs-yr">, ' + y + '</span>'; };
    return a === b ? day(a) : MON[p[1] - 1] + ' ' + p[2] + (same ? '' : yr(p[0])) + '\u2013' + (same && p[1] === q[1] ? '' : MON[q[1] - 1] + ' ') + q[2] + yr(q[0]);
  }
  // the five days together: [the sum's words, its tone, the count's words], from those days alone
  function total(D) {
    var sum = 0, n = [0, 0, 0];
    D.forEach(function (d) { var c = cents(d[2]); sum += c; n[c > 0 ? 0 : (c < 0 ? 1 : 2)]++; });
    return [money(sum), tone(sum), count(n[0], 'winning') + ', ' + count(n[1], 'losing') + (n[2] ? ', ' + count(n[2], 'flat') : '')];
  }
  function closed(d) { return 'Closed ' + money(cents(d[2])) + DOT + kind(cents(d[2])) + ' day'; }

  /* ---------- the chart ---------- */
  box.innerHTML = '<svg class="hs-svg" focusable="false"><defs><clipPath id="hs-ca"><rect/></clipPath><clipPath id="hs-cb"><rect/></clipPath></defs>' +
    '<g></g><g><path class="hs-ar hs-up" clip-path="url(#hs-ca)"/><path class="hs-ar hs-dn" clip-path="url(#hs-cb)"/>' +
    '<path class="hs-ln hs-up" clip-path="url(#hs-ca)"/><path class="hs-ln hs-dn" clip-path="url(#hs-cb)"/>' +
    '<g class="hs-head"><line class="hs-gd"/><circle class="hs-hh" r="7"/><circle class="hs-hd" r="3.5"/></g></g></svg>';
  var svg = box.firstChild, grid = svg.childNodes[1], plot = svg.childNodes[2], clips = svg.querySelectorAll('rect');
  var areas = plot.querySelectorAll('.hs-ar'), lines = plot.querySelectorAll('.hs-ln'), head = plot.lastChild, guide = head.firstChild, dots = head.querySelectorAll('circle');
  function set(n, o) { for (var k in o) n.setAttribute(k, o[k]); }
  function nice(x) { var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }

  var si = 0, di = 0, G = null, P = [], prog = 0, shown = '';
  // the day's geometry: its own scale, always with zero in it, padded; a grid line at each round step
  function layout() {
    var W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    var gut = W < 400 ? 50 : 58, x0 = 9, x1 = W - gut - 9, n = P.length - 1;
    var lo = Math.min.apply(null, P), hi = Math.max.apply(null, P), pad = Math.max((hi - lo) * 0.14, 20);
    plot.setAttribute('class', hi > lo ? '' : 'is-zero');          // a day that never moved: its line is neither colour
    lo -= pad; hi += pad;
    var sy = (H - 1) / (hi - lo), y = function (v) { return (hi - v) * sy + 0.5; }, step = nice(Math.max((hi - lo) * (H < 120 ? 15 : 23) / H, 1)), y0 = Math.round(y(0) - 0.5) + 0.5;
    var html = '<line class="hs-ax" x1="' + (W - gut + 0.5) + '" x2="' + (W - gut + 0.5) + '" y1="0" y2="' + H + '"/>', v, yy;
    for (v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      yy = Math.round(y(v) - 0.5) + 0.5;
      if (yy < 8 || yy > H - 8) continue;
      html += '<line class="' + (v ? 'hs-gl' : 'hs-zl') + '" x1="0" x2="' + (W - gut) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="hs-yl' + (v ? '' : ' is-zero') + '" x="' + (W - 7) + '" y="' + (yy + 3.5) + '" text-anchor="end">' + axis(Math.round(v)) + '</text>';
    }
    set(svg, { viewBox: '0 0 ' + W + ' ' + H });
    grid.innerHTML = html;
    set(clips[0], { x: 0, y: 0, width: W, height: y0 });
    set(clips[1], { x: 0, y: y0, width: W, height: H - y0 });
    G = { X: [], Y: [], pre: [], y0: y0, x1: W - gut };
    for (var i = 0, d = ''; i <= n; i++) {
      G.X[i] = x0 + (x1 - x0) * i / n; G.Y[i] = i ? y(P[i]) : y0;
      d += (i ? 'L' : 'M') + G.X[i].toFixed(1) + ' ' + G.Y[i].toFixed(1);
      G.pre[i] = d;
    }
  }
  // the line as far as p of the day (0 to 1): its head, and in the readout the last turning point the head has reached
  // (the day's start, 0, before the first). The head moves between two points; the readout never shows a value between
  // them, so every figure it shows is one the record holds.
  function frame(p) {
    prog = p;
    if (!G) return;
    var n = P.length - 1, f = Math.min(p, 1) * n, i = Math.min(Math.floor(f), n - 1), k = f - i;
    var hx = G.X[i] + (G.X[i + 1] - G.X[i]) * k, hy = G.Y[i] + (G.Y[i + 1] - G.Y[i]) * k, c = cents(p >= 1 ? P[n] : P[i]);
    var d = G.pre[i] + 'L' + hx.toFixed(1) + ' ' + hy.toFixed(1), a = d + 'L' + hx.toFixed(1) + ' ' + G.y0 + 'L' + G.X[0].toFixed(1) + ' ' + G.y0 + 'Z';
    lines[0].setAttribute('d', d); lines[1].setAttribute('d', d);
    areas[0].setAttribute('d', a); areas[1].setAttribute('d', a);
    set(guide, { x1: hx, x2: G.x1, y1: Math.round(hy - 0.5) + 0.5, y2: Math.round(hy - 0.5) + 0.5 });
    set(dots[0], { cx: hx, cy: hy }); set(dots[1], { cx: hx, cy: hy });
    var txt = money(c);
    if (ph !== 'sum' && txt !== shown) { shown = txt; val.textContent = txt; val.className = 'hs-val ' + tone(c); head.setAttribute('class', 'hs-head ' + tone(c)); }
    slots[di].style.setProperty('--p', Math.min(p, 1).toFixed(3));
  }

  /* ---------- a strategy, a day ---------- */
  function slot(i, d, done) {
    var c = cents(d[2]), s = slots[i];
    s.className = done ? tone(c) : (i === di ? 'is-cur' : '');
    s.style.setProperty('--p', done ? 1 : 0);
    s.querySelector('.hs-r').innerHTML = done ? '<span class="hs-rx">' + money(c) + '</span><span class="hs-rw">' + whole(c) + '</span>' : '';
  }
  function strategy(i) {
    si = (i + L.length) % L.length;
    var s = L[si], D = s.d, e = null, T = total(D), mk = /^[A-Z0-9]{2,6}$/.test(s.m) ? s.m : '';
    CAT.forEach(function (x) { if (x && x.slug === s.s) e = x; });
    el('name').innerHTML = e && A.nameSpan ? A.nameSpan(e) : '<span class="bx-sname bx-wm" data-lvl="plain">' + esc(s.n) + '</span>';
    el('mk').textContent = mk;
    el('mk').style.setProperty('--mc', mk ? 'var(--' + mk.toLowerCase() + ',var(--dim))' : '');
    el('pos').textContent = (si + 1) + ' of ' + L.length;
    el('rec').href = '/trading-bots/strategies/#' + encodeURIComponent(s.s);
    el('rec').innerHTML = '<span><span class="hs-ra">Open ' + esc(s.n) + '\'s </span><span class="hs-rb">full record</span><span aria-hidden="true"> \u203a</span></span>';
    slots.forEach(function (li, j) {
      var d = D[j], p = d ? parts(d[0]) : 0;
      li.className = d ? '' : 'is-none';
      li.innerHTML = d ? '<span class="hs-wd">' + weekday(d[0]) + ' <span class="hs-mo">' + MON[p[1] - 1] + ' </span>' + p[2] + '</span><b class="hs-r"></b>' : '';
    });
    // the text for screen readers: the strategy and its days as words; it changes only here
    el('alt').textContent = 'Hypothetical backtest replay, not live trading. ' + s.n + (mk ? ', ' + mk : '') + ', strategy ' + (si + 1) + ' of ' + L.length +
      ': the turning points of the running result on each of the latest ' + count(D.length) + ' in its record, and how each day closed. ' +
      D.map(function (d) { var c = cents(d[2]); return weekday(d[0]) + ', ' + day(d[0]) + ': closed ' + money(c) + ', a ' + kind(c) + ' day'; }).join('; ') + '. ' +
      count(D.length) + ' together: ' + T[0] + '; ' + T[2] + '.';
  }
  function openDay(i) {          // day i of the strategy, nothing drawn yet
    var D = L[si].d;
    di = i; P = [0].concat(D[i][1]);
    D.forEach(function (d, j) { slot(j, d, j < i); });
    el('date').textContent = day(D[i][0]);
    plot.setAttribute('opacity', 1); grid.setAttribute('opacity', 1);
    layout(); shown = ''; frame(0);
  }
  function drawing() { note.innerHTML = '<span>Day ' + (di + 1) + ' of ' + L[si].d.length + DOT + 'the day\'s turning points</span>'; }
  function stamp() { var d = L[si].d[di]; note.innerHTML = '<b class="' + tone(cents(d[2])) + '">' + esc(closed(d)) + '</b>'; slot(di, d, true); }
  function sum(big) {          // big: the timed summary, where the date and the readout carry the five days too
    var D = L[si].d, T = total(D);
    note.innerHTML = '<span class="hs-nt">' + count(D.length) + ': <b class="' + T[1] + '">' + T[0] + '</b></span><span class="hs-nc">' + T[2] + '</span>';
    if (!big) return;
    el('date').innerHTML = range(D[0][0], D[D.length - 1][0]);
    val.textContent = shown = T[0]; val.className = 'hs-val ' + T[1];
  }
  // a strategy at rest: its latest day drawn, every slot filled, the five days together in the note
  function rest(i) {
    ph = 'rest'; strategy(i);
    openDay(L[si].d.length - 1); frame(1);
    L[si].d.forEach(function (d, j) { slot(j, d, true); });
    slots[di].className += ' is-cur';
    sum();
  }
  function begin(i) { ph = 'draw'; t = 0; strategy(i); openDay(0); drawing(); }

  /* ---------- the clock ---------- */
  var ph = 'rest', t = 0, run = false, ready = false, seen = !('IntersectionObserver' in window), raf = 0, last = 0;
  function span() { return Math.max(4000, Math.min(6000, 3400 + 55 * (P.length - 1))); }     // ms to draw a day: 4 to 6 seconds by its length
  function busy() { return document.body.classList.contains('noscroll') || document.documentElement.classList.contains('crt-lock'); }
  function live() { return run && ready && seen && !document.hidden && !busy(); }
  function step() {
    var D = L[si].d, end;
    if (ph === 'draw') {
      if (t < span()) return frame(t / span());
      frame(1); stamp(); ph = 'hold'; t = 0;
    } else if (ph === 'hold' || ph === 'sum') {
      end = ph === 'sum' ? SUM : HOLD;
      if (ph === 'sum' || di < D.length - 1) plot.setAttribute('opacity', Math.max(0, Math.min(ph === 'sum' ? 1 - t / 370 : 1, (end - t) / FADE)).toFixed(2));
      // the five days together: the last day's line and its scale go out, so the sum never stands over one day's picture
      if (ph === 'sum') grid.setAttribute('opacity', plot.getAttribute('opacity'));
      if (t < end) return;
      t = 0;
      if (ph === 'sum') begin(si + 1);
      else if (di < D.length - 1) { ph = 'draw'; openDay(di + 1); drawing(); }
      else { ph = 'sum'; sum(1); }
    }
  }
  function tick(now) {
    raf = 0;
    if (!live()) { last = 0; return; }          // stopped since this frame was asked for: nothing moves
    t += Math.max(0, Math.min(now - last, 100)); last = now;
    step();
    kick();
  }
  function kick() {
    if (!live()) last = 0;          // stopped: the time away is not counted when it goes on
    else if (!raf) { last = last || performance.now(); raf = requestAnimationFrame(tick); }
  }
  function button() { playBtn.classList.toggle('is-on', run); playBtn.setAttribute('aria-label', run ? 'Pause the replay' : 'Play the replay'); }
  function go(i) {            // Previous and Next: the strategy before or after, drawn from its first day while playing
    if (run) begin(i); else rest(i);
    el('say').textContent = L[si].n + ', ' + (si + 1) + ' of ' + L.length;
    kick();
  }
  playBtn.addEventListener('click', function () { run = !run; if (run && ph === 'rest') begin(si); button(); kick(); });
  el('prev').addEventListener('click', function () { go(si - 1); });
  el('next').addEventListener('click', function () { go(si + 1); });

  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection || {}).saveData === true;
  if (still) rest(0); else { run = true; begin(0); }
  button();
  if ('ResizeObserver' in window) new ResizeObserver(function () { var p = prog; layout(); frame(p); }).observe(box);
  if (!seen) new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; kick(); }, { threshold: 0.2 }).observe(fig);
  document.addEventListener('visibilitychange', kick);
  if ('MutationObserver' in window) [document.body, document.documentElement].forEach(function (n) { new MutationObserver(kick).observe(n, { attributes: true, attributeFilter: ['class'] }); });
  (window.requestIdleCallback || function (f) { setTimeout(f, 80); })(function () { ready = true; kick(); });
})();
