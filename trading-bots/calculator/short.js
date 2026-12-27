/* AFT Trading Bots: short links to a calculator result. Used by the calculator (its copy buttons) and by /c/ (which opens them).
   allfluencetrading.com/c/#1a2b3c is the same as /trading-bots/calculator/#a=live&ls=...&lx=...
   - Each strategy is two characters: its place in SLUGS times 8 plus its size (0 low drawdown, 1 to 5), written in base 62.
     **SLUGS is only ever added to at its end.** A strategy keeps its place for good, because links are shared. One that is not
     in the list makes no short link: the long address is copied.
   - A prop firm account has a dot after its strategies: the kind of loss limit (f static, i trailing, e end-of-day), the
     target, a dash and the loss limit; or .n before the rules are set.
   - Every other key of the address (start date, balance, more rules) follows as it is, after &. */
(function () {
  'use strict';
  var SLUGS = (
    'continuum midas slipstream aftershock lantern the-press meridian prime-meridian golden-meridian hallmark ' +
    'the-alloy the-assay the-fix the-ingot the-print the-sluice the-touchstone the-motherlode capstone keystone ' +
    'sextant halyard beacon outrigger tripwire polaris moontide night-watch landfall sea-wall afterglow ' +
    'anchorage narrows slack-water starboard causeway floodgate nightjar ebb-tide jetty spillway culvert quay ' +
    'wharf mooring grand-junction highline crossbeam girder roundhouse viaduct rivet boxcar flywheel turntable ' +
    'gantry hemlock slate junction ridgeline headwater highbank millrace cairn oxbow ironwood switchback'
  ).split(' ');
  var ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', KIND = { fixed: 'f', intraday: 'i', eod: 'e' }, BACK = { f: 'fixed', i: 'intraday', e: 'eod' };
  var LONG = '/trading-bots/calculator/', SHORT = '/c/';
  // The address the copy buttons give: a small server that answers with this result's own title and picture, and sends a
  // person on to the calculator (README, "Short links and share pictures"). /c/# links given out before it keep working.
  var LINK = 'https://go.allfluencetrading.com/';
  function legs(ss, zs) {   // '' when one of them has no place or no plain size
    var out = '';
    for (var i = 0; i < ss.length; i++) {
      var n = SLUGS.indexOf(ss[i]), z = zs[i] === 'low' ? 0 : /^[1-5]$/.test(zs[i]) ? Number(zs[i]) : -1;
      if (n < 0 || z < 0) return '';
      n = n * 8 + z; out += ABC.charAt(Math.floor(n / 62)) + ABC.charAt(n % 62);
    }
    return out;
  }
  function read(code) {   // [[slug, size]..], or null
    var out = [];
    if (!code || code.length % 2) return null;
    for (var i = 0; i < code.length; i += 2) {
      var a = ABC.indexOf(code.charAt(i)), b = ABC.indexOf(code.charAt(i + 1)), n = a * 62 + b, s = SLUGS[Math.floor(n / 8)], z = n % 8;
      if (a < 0 || b < 0 || !s || z > 5) return null;
      out.push([s, z ? String(z) : 'low']);
    }
    return out;
  }
  function split(hash) {   // the address's keys, values left encoded
    var q = {}, keys = [];
    String(hash).replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { q[kv.slice(0, i)] = kv.slice(i + 1); keys.push(kv.slice(0, i)); } });
    return { q: q, keys: keys };
  }
  // The short form of a calculator address (its part after #), or '' where there is none.
  function make(hash) {
    var a = split(hash), q = a.q, used, code;
    if (q.a === 'live') {
      if (!q.ls) return '';
      var ss = q.ls.split(',');
      code = legs(ss, q.lx ? q.lx.split(',') : ss.map(function () { return '1'; }));
      used = ['a', 'ls', 'lx'];
    } else {
      if (!q.s) return '';
      var ws = q.w ? q.w.split(',') : [], z = (q.m === 'low' ? 'low' : '') + (q.x && !(q.m === 'low' && q.x === '1') ? q.x : q.m === 'low' ? '' : '1');
      code = legs([q.s].concat(ws), [z].concat(q.wx ? q.wx.split(',') : ws.map(function () { return z; })));
      used = ['s', 'w', 'wx', 'm', 'x'];
      if (code) {
        if (KIND[q.k] && /^\d+$/.test(q.t || '') && /^\d+$/.test(q.l || '')) { code += '.' + KIND[q.k] + q.t + '-' + q.l; used.push('k', 't', 'l'); }
        else code += '.n';
      }
    }
    if (!code) return '';
    a.keys.forEach(function (k) { if (used.indexOf(k) < 0) code += '&' + k + '=' + q[k]; });
    return code;
  }
  // The calculator address of a short form (its part after #), or '' when it is not one.
  function open(code) {
    code = String(code).replace(/^#/, '');
    var i = code.indexOf('&'), rest = i < 0 ? '' : code.slice(i), head = i < 0 ? code : code.slice(0, i), d = head.indexOf('.'), g = read(d < 0 ? head : head.slice(0, d));
    if (!g) return '';
    if (d < 0) {
      return 'a=live&ls=' + g.map(function (x) { return x[0]; }).join(',') + (g.some(function (x) { return x[1] !== '1'; }) ? '&lx=' + g.map(function (x) { return x[1]; }).join(',') : '') + rest;
    }
    var r = /^([fie])(\d+)-(\d+)$/.exec(head.slice(d + 1)), f = g[0], o = g.slice(1), p = ['s=' + f[0]];
    if (o.length) p.push('w=' + o.map(function (x) { return x[0]; }).join(','), 'wx=' + o.map(function (x) { return x[1]; }).join(','));
    if (f[1] === 'low') p.push('m=low');
    if (r) p.push('k=' + BACK[r[1]], 't=' + r[2], 'l=' + r[3]); else if (head.slice(d + 1) !== 'n') return '';
    if (f[1] !== 'low' && f[1] !== '1') p.push('x=' + f[1]);
    return p.join('&') + rest;
  }
  window.AFT_SHORT = { make: make, open: open, long: LONG, short: SHORT, link: LINK, slugs: SLUGS };
})();
