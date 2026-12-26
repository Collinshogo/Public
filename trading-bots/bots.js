/* AFT Trading Bots storefront: page script.
   No tracking of its own and no network call beyond this folder's own data files.
   - What is on the page comes from two small files: bots-config.js (the Lifetime plan, the set-up guide link,
     each tier's checkout link) and data/catalog.js (which strategies are named, and in which tier).
     A strategy that is not named there is not on the page.
   - Coming soon: an entry with coming_soon set to true is listed like any other, in the same lists, with the
     tag "Coming soon" beside its name wherever the name shows. It never links to a script page, a checkout or a trial,
     and with a strategy open the bar does not offer its tier.
     In a plan card its line carries an asterisk; with foldSoon (bots-config.js) those lines stand behind one line at the
     end of the list ("35 more coming soon"). With cardsShown its card is left off the plans page, and the Strategy
     Library lists it. Its record, and the bar while the record is open, carry "Tell me when it opens", an email to support with its subject written.
   - Tiers and the selection bar: one choice, kept in localStorage. Tiers are bundles: each higher tier
     includes the ones below it (data-rank on each tier card). A tier with no checkout link yet shows
     "Opening soon" in the bar, and that button does nothing.
   - A tier is defined once, by its card in index.html (name, rank, price, its lines) and its checkout key in
     bots-config.js. With closedPlanRow (bots-config.js) a plan that is not open yet is one thin row under the open ones.
     Its look follows its place among the tiers, worked out here: the lettering of its title and
     of its strategies' names, the card's finish, the tier pill, the bar and the open strategy's tier line.
     A card with no data-price reads "Price to be set" wherever its price would stand.
   - A tier's list: one line per named strategy, never two side by side: its name, its return on drawdown as a percentage
     and profit factor from the published figures, and its own monthly price; under the list one line says the figures are
     a hypothetical backtest and over which dates. Every released one is shown.
   - The strategy cards: all of them, or the first of the grid (bots-config.js cardsShown) with a button for the other
     released ones, a link to the Library with every strategy, and the questions after them.
   - The open strategy: every strategy name is a real link (#slug). The hash opens the view in place,
     Back or Close returns to the same spot, and the choice in the bar is never lost. While a strategy
     is open the bar also carries the button that chooses that strategy's tier, so one bar is pinned, not two.
   - The Strategies page (/trading-bots/strategies/) runs this same script: its tier cards are built here from the
     catalog, and strategies.js draws its list from what this script exposes as window.AFT_BOTS.
   - No saving line: a plan card shows its price and its trial only. Lifetime says what the top tier would cost
     over the same money.
   - Performance: drawn from data/<slug>.json (schema aft.strategy-performance/2, or /1 in an older file).
     The four figures are printed exactly as the file's display strings give them. First screen: the chart,
     the four-figure bar and the monthly P&L. What it is, how it trades, the test, the hard days and the check scroll below
     (recordParts, the same parts in the Strategy Library's open card).
   - How it trades: counts of the record's own trade list from data/extras.js, shown only when they were made from the list
     the record names (lib() loads a data file the page did not load itself). */
(function () {
  'use strict';

  var CFG = window.AFT_BOTS_CONFIG || {};
  // The cache token this script was loaded with (the "?v=" of its own address, README.md "Cache token"). A record is fetched with the same
  // one, so figures from a new catalog are never set beside an older cached record.
  var VER = (function () {
    var m = /[?&]v=([A-Za-z0-9._-]+)/.exec((document.currentScript && document.currentScript.getAttribute('src')) || '');
    return m ? '?v=' + m[1] : '';
  })();
  var CAT = window.AFT_BOTS_CATALOG || {};
  // a coming-soon strategy is a catalog entry like any other that also carries
  // coming_soon: true. It is in the regular lists with the tag "Coming soon" beside its name (soonTag), and in its
  // tier's card when it has a tier. Its figures come only from its own data file; without one it reads as "No figures
  // published yet". Its instrument, when the catalog gives none, is the first word of its market line.
  var FIGS = CAT.figures || {};
  function isSoon(s) { return !!s && s.coming_soon === true; }
  function hasFigs(s) { return !isSoon(s) || Object.prototype.hasOwnProperty.call(FIGS, s.slug); }   // no data file is fetched for one without figures
  (CAT.strategies || []).forEach(function (s) {
    if (isSoon(s) && !s.chip && /^[A-Z0-9]{2,6} · /.test(String(s.market_line))) s.chip = String(s.market_line).split(' · ')[0];
  });
  // how much the page shows at first (bots-config.js): the cards that stand before the button (0 = every card), the
  // coming-soon lines of a plan card behind one line, a plan that is not open yet as one thin row
  var CARDS = typeof CFG.cardsShown === 'number' && CFG.cardsShown > 0 ? Math.floor(CFG.cardsShown) : 0;
  var FOLD = CFG.foldSoon !== false, ROW = CFG.closedPlanRow !== false;
  var LINKS = CFG.checkout || {};
  var KEY = 'aft-bots-tier';
  var MINUS = '−';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- formatting ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function usd(n, signed, cents) {
    var abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents === false ? 0 : 2, maximumFractionDigits: cents === false ? 0 : 2 });
    return (n < 0 ? MINUS : (signed ? '+' : '')) + '$' + abs;
  }
  function tone(n) { return n < 0 ? 'bx-neg' : (n > 0 ? 'bx-pos' : ''); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(iso) { var p = String(iso).split('-'); return MON[Number(p[1]) - 1] + ' ' + Number(p[2]) + ', ' + p[0]; }
  function month(ym) { var p = ym.split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }

  /* ---------- daily P&L: shared by the open strategy view and the Strategy Library's open card ---------- */
  // The words in a day's cell: under 1,000 whole dollars with a sign, 1,000 to 9,999 in K with one decimal, 10,000 and over
  // in whole K; half rounds away from zero; exactly zero is "0". Worked in whole cents so no float edge decides a rounding.
  function dayWords(v) {
    var c = Math.round(Math.abs(v) * 100), s = v < 0 ? MINUS : '+', r = Math.floor((c + 50) / 100), t;
    if (c === 0) return '0';
    if (r < 1000) return s + r;
    t = Math.floor((c + 5000) / 10000);
    if (t < 100) return s + (t / 10).toFixed(1) + 'K';
    return s + Math.floor((c + 50000) / 100000) + 'K';
  }
  function dayExact(v) { return Math.round(v * 100) === 0 ? '$0.00' : usd(v, true); }
  var DOW = [['Su', 'Sunday'], ['Mo', 'Monday'], ['Tu', 'Tuesday'], ['We', 'Wednesday'], ['Th', 'Thursday'], ['Fr', 'Friday'], ['Sa', 'Saturday']];
  function hasDays(d) { return !!(d && d.days && d.days.length && d.months && d.months.length && d.test); }
  // The dates a record covers: the test's own dates, stretched to the record's first and last day when one lies outside
  // them. A trade closed at or after 18:00 New York on the test's last date counts to the next weekday, so a record can
  // hold a day after its window; that day is part of the record and is never left out of a calendar or a count.
  // more: the Monday-to-Friday dates the stretch adds, for a count of trading days.
  function recSpan(d) {
    var t = (d && d.test) || {}, from = t.window_from, to = t.window_to, iso = /^\d{4}-\d{2}-\d{2}$/, more = 0;
    if (!iso.test(from) || !iso.test(to)) return { from: from, to: to, more: 0, known: false };
    ((d && d.days) || []).forEach(function (e) { if (iso.test(e[0])) { if (e[0] < from) from = e[0]; if (e[0] > to) to = e[0]; } });
    function ms(s) { return Date.parse(s + 'T00:00:00Z'); }
    function weekdays(x, end) { for (var n = 0; x <= end; x += 864e5) if (new Date(x).getUTCDay() % 6) n++; return n; }   // Monday to Friday, both ends included
    if (from < t.window_from) more += weekdays(ms(from), ms(t.window_from) - 864e5);
    if (to > t.window_to) more += weekdays(ms(t.window_to) + 864e5, ms(to));
    return { from: from, to: to, more: more, known: true };
  }
  function calId(key, ym) { return key + '-cal-' + ym; }
  // What a day's figure counts, said under every Daily P&L: the second sentence is the leaderboard page's own
  // (leaderboard/index.html, "How this is counted"), word for word.
  var DAY_RULE = 'Each day is the total of the trades closed that day. A trade closed at or after 18:00 (6:00 p.m.) New York time counts toward the next weekday, the futures session it belongs to.';
  var SHOWN = 2;   // months shown by day, the latest on top
  // One month of the Monthly P&L list. A record with days gets a button that shows that month's calendar; one without
  // draws exactly as before.
  function monthItem(d, m, words, key) {
    var cls = 'bx-month ' + (m.pnl_usd > 0 ? 'is-win' : (m.pnl_usd < 0 ? 'is-loss' : ''));
    var inner = '<span>' + esc(month(m.month)) + '</span><b class="' + tone(m.pnl_usd) + '">' + esc(words) + '</b>';
    if (!hasDays(d)) return '<li class="' + cls + '">' + inner + '</li>';
    var latest = d.months.indexOf(m) >= d.months.length - SHOWN;
    return '<li class="bx-mo-li"><button type="button" class="' + cls + ' bx-mo-b" data-cal="' + (latest ? 'latest' : 'earlier') + '" aria-expanded="' + latest + '" aria-controls="' + calId(key, m.month) + '">' + inner + '</button></li>';
  }
  // The calendars: the two latest months shown, the latest first, every earlier month drawn hidden in the place after them
  // (one at a time).
  // Weeks are rows; Monday to Friday are columns, with a Sunday or a Saturday column only when the record has an entry on
  // that weekday, then in every calendar of the record.
  function dailyCals(d, key) {
    if (!hasDays(d)) return '';
    var amt = {}, on = {};
    d.days.forEach(function (e) { amt[e[0]] = e[1]; on[new Date(e[0] + 'T00:00:00Z').getUTCDay()] = 1; });
    var cols = [1, 2, 3, 4, 5];
    if (on[0]) cols.unshift(0);
    if (on[6]) cols.push(6);
    var start = cols[0], sp = recSpan(d), from = sp.from, to = sp.to, cut = Math.max(0, d.months.length - SHOWN);   // a day the record holds is always inside
    function iso(dt) { return dt.toISOString().slice(0, 10); }
    function cell(dt, mo) {
      if (dt.getUTCMonth() !== mo) return '<td class="is-pad"></td>';
      var k = iso(dt), n = dt.getUTCDate(), name = day(k);
      if (k < from || k > to) return '<td class="is-out"><i aria-hidden="true">' + n + '</i><span class="bx-vh">' + esc(name) + ': outside the test</span></td>';
      if (!Object.prototype.hasOwnProperty.call(amt, k)) return '<td><i aria-hidden="true">' + n + '</i><span class="bx-vh">' + esc(name) + ': no trade closed</span></td>';
      var v = amt[k], full = name + ': ' + dayExact(v);
      return '<td class="' + (v > 0 ? 'is-win' : (v < 0 ? 'is-loss' : 'is-zero')) + '" title="' + esc(full) + '"><i aria-hidden="true">' + n + '</i>' +
        '<b class="' + tone(v) + '" aria-hidden="true">' + esc(dayWords(v)) + '</b><span class="bx-vh">' + esc(full) + '</span></td>';
    }
    function cal(m, hidden) {
      var y = Number(m.month.slice(0, 4)), mo = Number(m.month.slice(5, 7)) - 1;
      var first = new Date(Date.UTC(y, mo, 1)), last = new Date(Date.UTC(y, mo + 1, 0));
      var wk = new Date(first.getTime() - ((first.getUTCDay() - start + 7) % 7) * 864e5), rows = '';
      while (wk <= last) {
        var cells = '', inMonth = false;
        cols.forEach(function (c) {
          var dt = new Date(wk.getTime() + ((c - start + 7) % 7) * 864e5);
          if (dt.getUTCMonth() === mo) inMonth = true;
          cells += cell(dt, mo);
        });
        if (inMonth) rows += '<tr>' + cells + '</tr>';
        wk = new Date(wk.getTime() + 7 * 864e5);
      }
      return '<table class="bx-cal" id="' + calId(key, m.month) + '"' + (hidden ? ' hidden' : '') + '><caption>' + esc(month(m.month) + ' · ' + usd(m.pnl_usd, true)) + '</caption>' +
        '<thead><tr>' + cols.map(function (c) { return '<th scope="col" abbr="' + DOW[c][1] + '"><span aria-hidden="true">' + DOW[c][0] + '</span><span class="bx-vh">' + DOW[c][1] + '</span></th>'; }).join('') + '</tr></thead>' +
        '<tbody>' + rows + '</tbody></table>';
    }
    return '<div class="bx-cals">' + d.months.slice(cut).reverse().map(function (m) { return cal(m, false); }).join('') +
      d.months.slice(0, cut).map(function (m) { return cal(m, true); }).join('') + '</div>';
  }
  // An open record with day paths links to the account rules calculator with that strategy chosen, and a low drawdown
  // record to the calculator's low drawdown mode (m=low).
  function calcLink(d) {
    if (!(d && Array.isArray(d.day_paths) && d.day_paths.length && /^[a-z0-9-]+$/.test(String(d.slug)))) return '';
    return '<p class="bx-calc-l"><a href="/trading-bots/calculator/#' + (d.mode === 'low_drawdown' ? 'm=low&amp;' : '') + 's=' + d.slug + '">Run it through your account\'s rules</a></p>';
  }
  // A month button: an earlier month shows its calendar in the place after the two (pressing it again, or another
  // month, closes or swaps it); one of the two latest scrolls its calendar into view.
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button.bx-mo-b') : null;
    var cal = b && document.getElementById(b.getAttribute('aria-controls'));
    if (!cal) return;
    var how = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (b.getAttribute('data-cal') !== 'earlier') { cal.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: how }); return; }
    var opening = b.getAttribute('aria-expanded') !== 'true';
    $$('button.bx-mo-b[data-cal="earlier"]', b.closest('.bx-months')).forEach(function (o) {
      var c = document.getElementById(o.getAttribute('aria-controls'));
      o.setAttribute('aria-expanded', 'false');
      if (c) c.hidden = true;
    });
    if (opening) {
      b.setAttribute('aria-expanded', 'true');
      cal.hidden = false;
      cal.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: how });
    }
  });
  var TBS = 'Price to be set';   // a tier whose card carries no data-price
  function priceWords(p) { return p.price === null ? TBS : '$' + p.price.toLocaleString('en-US') + (p.kind === 'lifetime' ? ' once' : ' a month'); }
  function colour(c) { return /^#[0-9a-f]{3,8}$/i.test(String(c)); }
  // The lettering ladder (bots.css): the LEVEL is the finish of the strategy's tier, plain in the lower tiers (nameFinish(), below), the
  // PALETTE is the strategy's own three colours. The tier and the colours come from the catalog, so moving a
  // strategy to another tier there changes its lettering everywhere on the page with no style edit.
  // The colours are the strategy's market's (bots.css: --mnq, --mgc, --mes, each with its light and end stops);
  // only a strategy on another market keeps its own three colours from the catalog.
  var MKT = { MNQ: 'mnq', MGC: 'mgc', MES: 'mes', MYM: 'mym', M2K: 'm2k', MCL: 'mcl', MBT: 'mbt' };
  function palette(s) {          // [custom property, value] pairs for one name
    var g = s.lettering, out = [['--n', String(String(s.name).length)]], m = MKT[String(marketCode(s)).toUpperCase()];
    if (m) {
      out.push(['--c0', 'var(--' + m + '-0)'], ['--c1', 'var(--' + m + ')'], ['--c2', 'var(--' + m + '-2)']);
    } else if (g && g.length === 3 && g.every(colour)) {
      out.push(['--c0', g[0]], ['--c1', g[1]], ['--c2', g[2]]);
    }
    return out;
  }
  function lettering(s) {        // the attributes that letter a name: its level and its palette
    return ' data-lvl="' + nameFinish(s.tier) + '"' + (BOLT[s.tier] ? ' data-bolt=""' : '') + ' style="' + palette(s).map(function (p) { return p[0] + ':' + p[1]; }).join(';') + '"';
  }
  // The sheen on a name (bots.css): an empty element over the name that carries the name again as data,
  // hidden from screen readers and from selection. It goes on a name only when its tier's finish is lit:
  // the top tier (sheen) and, with four or more tiers, the one under it (polished, a slower and fainter pass).
  function sheenSpan(text) { return '<span class="bx-sh" aria-hidden="true" data-t="' + esc(text) + '"></span>'; }
  function lit(fin) { return fin === 'sheen' || fin === 'polished'; }
  function sheen(s) { return (lit(nameFinish(s.tier)) ? sheenSpan(s.name) : '') + (BOLT[s.tier] ? boltSpan(s.name) : ''); }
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

  // "Tell me when it opens", for a plan that is not open yet and for a coming-soon strategy: an email to support with
  // its subject and one line written. No form, and nothing is sent from the page.
  function tellHref(name, plan) {
    return 'mailto:support@allfluencetrading.com?subject=' + encodeURIComponent('Tell me when ' + name + ' opens') +
      '&body=' + encodeURIComponent('Please tell me when ' + (plan ? 'the ' + name + ' plan' : name) + ' opens.');
  }
  function tellLink(name, plan) {
    return '<a class="btn btn-ghost bx-tell" href="' + esc(tellHref(name, plan)) + '" aria-label="Tell me when it opens: ' + esc(name) + ', by email">Tell me when it opens</a>';
  }

  /* ---------- the Strategies page: its tier cards come from the catalog ---------- */
  var ON_LIST = document.body.dataset.page === 'strategies';
  var DATA = document.body.dataset.dataBase || 'data/';
  // A generated data file that puts one object on window (key): the object when the page has it, else the file is asked
  // for once, with this script's cache token. While the page is still being read its own deferred files come first.
  var libs = {};
  function lib(file, key) {
    if (window[key]) return Promise.resolve(window[key]);
    if (!libs[file]) libs[file] = new Promise(function (ok, no) {
      function add() {
        if (window[key]) { ok(window[key]); return; }
        var s = document.createElement('script');
        s.src = DATA + file + VER;
        s.onload = function () { if (window[key]) ok(window[key]); else no(new Error(file)); };
        s.onerror = function () { delete libs[file]; no(new Error(file)); };
        document.head.appendChild(s);
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
    });
    return libs[file];
  }
  if (ON_LIST && $('#plan-grid')) {
    $('#plan-grid').innerHTML = (CAT.tiers || []).map(function (t) {
      return '<article class="bx-plan" data-plan="' + esc(t.id) + '" data-name="' + esc(t.name) + '" data-price="' + Number(t.price) + '" data-kind="monthly" data-rank="' + Number(t.rank) + '">' +
        '<header><h3 class="bx-wm bx-tname">' + esc(t.name) + '</h3></header>' +
        '<p class="bx-price"><span class="bx-amt">$' + Number(t.price).toLocaleString('en-US') + '</span><span class="bx-per">a month</span></p>' +
        '<button class="btn btn-ghost bx-choose" type="button" data-choose="' + esc(t.id) + '">Choose ' + esc(t.name) + '</button>' +
        '<div class="bx-strats"><ul data-tier-list="' + esc(t.id) + '"></ul></div>' +
        '</article>';
    }).join('');
  }

  /* ---------- the page's switches ---------- */
  // The one-time plan: built here and added to the page only when the config switches it on,
  // so with the switch off nothing about it is in the page at all.
  // What Lifetime costs against the top tier's monthly price, both read from the page: the fewest whole months
  // of the top tier that cost more than Lifetime, and what they cost. No saving over a period is claimed.
  function lifeSum(top) {
    var tp = Number(top.dataset.price), life = 15000;
    if (!(tp > 0) || !(life > tp)) return '';
    var m = Math.floor(life / tp) + 1;
    return '<p class="bx-life-sum">Less than ' + m + ' months of ' + esc(top.dataset.name) + ' (' + m + ' \u00d7 $' + tp.toLocaleString('en-US') +
      ' = $' + (m * tp).toLocaleString('en-US') + '), then nothing more, every future strategy included.</p>';
  }
  if (CFG.lifetime === true) {
    var grid = $('#plan-grid');
    var topCard = $$('#plan-grid .bx-plan[data-rank]').sort(function (a, b) { return Number(b.dataset.rank) - Number(a.dataset.rank); })[0];
    if (grid && topCard) {     // it stands level with the top tier, whichever tier that is, and wears its finish (wear(), below)
      grid.insertAdjacentHTML('afterend',
        '<article class="bx-plan bx-life" data-plan="lifetime" data-name="Lifetime" data-price="15000" data-kind="lifetime" data-rank="' + esc(topCard.dataset.rank) + '">' +
        '<div class="bx-life-main"><header><h3 class="bx-wm bx-tname">Lifetime</h3>' +
        '<p class="bx-plan-for">Pay once, with no monthly charge. Every strategy in every plan, and every strategy and update released in future.</p>' +
        '<p class="bx-life-note">Yours for life, with every update included and ' + esc(topCard.dataset.name) + '\'s support and access. "For life" means for as long as All Fluence Trading offers the bots.</p>' +
        // Lifetime alone adds these two; no monthly tier offers a call or session
        '<ul class="bx-inc bx-life-adds"><li>Premium support</li>' +
        '<li>A one-on-one with the founder: help setting up your strategies and answers to your questions</li></ul></header>' +
        // Lifetime's other three terms, word for word, always shown: no tap opens them
        '<ul class="bx-life-terms"><li>Access starts when Whop confirms the transfer (a bank transfer can take a few business days).</li><li>The one-on-one is booked by email after purchase.</li><li>The transfer goes to the bank details Whop shows at checkout; AFT never sends bank details by email or Discord.</li></ul></div>' +
        '<div class="bx-life-buy"><p class="bx-price"><span class="bx-amt">$15,000</span><span class="bx-per">once</span></p>' + lifeSum(topCard) +
        // how Lifetime is paid, under its price and above its button (the cart, the FAQ and the thanks
        // page say it in the same words)
        '<p class="bx-life-pay">Paid by bank transfer or wire through Whop <span class="bx-nb">(no card)</span>. No free trial.</p>' +   // when access starts is its second term
        '<button class="btn btn-ghost bx-choose" type="button" data-choose="lifetime">Choose Lifetime</button>' +
        // the sentence the plans' footnote, the FAQ, the cart and the legal page use
        '<p class="bx-life-fine">No refunds once charged.</p></div>' +
        '</article>');
    }
  }
  // The set-up guide: a link exists only when the config switches it on.
  if (CFG.setupGuide === true && typeof CFG.setupGuideUrl === 'string' && CFG.setupGuideUrl.charAt(0) === '/') {
    var gl = $('#guide-line');
    if (gl) { gl.innerHTML = 'Setting one up: <a href="' + esc(CFG.setupGuideUrl) + '">read the setup guide</a>.'; gl.hidden = false; }
  }
  function checkoutLink(planId) {
    var u = LINKS[planId];
    return (typeof u === 'string' && /^https:\/\//.test(u)) ? u : '';
  }

  var plans = {};
  $$('.bx-plan[data-plan]').forEach(function (el) {
    plans[el.dataset.plan] = { id: el.dataset.plan, name: el.dataset.name, price: el.hasAttribute('data-price') ? Number(el.dataset.price) : null,
      kind: el.dataset.kind, rank: Number(el.dataset.rank), el: el };
  });
  // The free trial (bots-config.js trialDays). Every monthly plan and every released single strategy
  // starts with that many days free, and Lifetime has none. A plan card, a Library line and the open strategy say it in a
  // short phrase with the price ("14 days free, then $497 a month"); with no trialDays nothing about a trial is shown.
  var TRIAL = typeof CFG.trialDays === 'number' && CFG.trialDays > 0 ? Math.floor(CFG.trialDays) : 0;
  function trialWords(price) { return TRIAL && typeof price === 'number' && price > 0 ? TRIAL + ' days free, then ' + dollars(price) + ' a month' : ''; }

  // The ladder: the monthly tiers, lowest first. A tier's place on it is its finish (bots.css), and each step up
  // adds light: the lowest is plain, the top one is the mirror polish with the glow and the bright sheen, with four
  // or more the one under the top is the satin polish with the slow sheen, and every tier between is the quiet
  // gradient. Add a tier card, take one away or change a rank and the finishes follow.
  var ladder = Object.keys(plans).map(function (id) { return plans[id]; })
    .filter(function (p) { return p.kind === 'monthly'; }).sort(function (a, b) { return a.rank - b.rank; });
  var FIN = {}, LET = {}, BOLT = {};
  // The card keeps its tier's finish (FIN: its edge, its badge and its title's colours, bots.css); the title and
  // the tier's strategy names wear the lettering (LET): the lowest tier plain, the top tier the sheen and the lightning
  // (BOLT), the one under the top (with three or more tiers) the same sheen, every tier between solid colour.
  function wear(p, fin, lt, bolt) {   // a finish goes on the plan's card; the lettering on its title, with its sheen and lightning
    var t = $('.bx-tname', p.el);
    p.el.setAttribute('data-lvl', fin);
    if (!t) return;
    var sh = $('.bx-sh', t), bo = $('.bx-bolt', t);
    t.setAttribute('data-lvl', lt);
    if (lit(lt) && !sh) t.insertAdjacentHTML('beforeend', sheenSpan(p.name));
    if (!lit(lt) && sh) t.removeChild(sh);
    if (bolt) { t.setAttribute('data-bolt', ''); if (!bo) t.insertAdjacentHTML('beforeend', boltSpan(p.name)); }
    else { t.removeAttribute('data-bolt'); if (bo) t.removeChild(bo); }
  }
  ladder.forEach(function (p, i) {
    var n = ladder.length, hd = $('header', p.el);
    FIN[p.id] = i === 0 ? 'plain' : (i === n - 1 ? 'sheen' : (n >= 4 && i === n - 2 ? 'polished' : 'gradient'));
    LET[p.id] = i === 0 ? 'plain' : (i === n - 1 || (n >= 3 && i === n - 2) ? 'sheen' : 'solid');
    BOLT[p.id] = i === n - 1;
    wear(p, FIN[p.id], LET[p.id], BOLT[p.id]);
    // The plan card's "Tier n" badge is gone: a strategy's badge now names its plan, and the card
    // already does in its title.
  });
  // The one-time plan is the top tier paid once. It has no finish of its own: its card and its title wear the
  // top tier's, so the top tier's own rules (bots.css) draw them, and it follows the top tier if the tiers change.
  if (plans.lifetime && ladder.length) { var topId = ladder[ladder.length - 1].id; wear(plans.lifetime, FIN[topId], LET[topId], BOLT[topId]); }
  function finish(tier) { return FIN[tier] || 'plain'; }
  // A strategy's NAME wears its tier's finish only in the upper half of the monthly tiers (with four tiers,
  // Tier 1 and Tier 2), so only those names stand out. A name in the lower half, or with no tier, is plain everywhere
  // it shows. The tier cards, the tier badges and the small cards' borders keep their tier's own finish (finish()).
  // Every tier's names now wear its lettering (LET, above); a name with no tier is plain.
  function nameFinish(tier) { return LET[tier] || 'plain'; }
  // A strategy's grade follows the tier it sits in: the lowest tier holds Tier 4, the top tier Tier 1. The words
  // name the grade and the tiers that include it, wherever a strategy's tier is shown.
  function grade(tier) { return plans[tier] ? ladder.length - ladder.indexOf(plans[tier]) : null; }
  function gradeWords(tier) {
    if (!plans[tier]) return 'Plan not set';   // the plan's name alone (no "and up")
    return plans[tier].name;
  }
  // Wherever a strategy's tier is shown it is the card's badge, "Tier n" in its tier's finish; where the line
  // also names what to buy, the tier card's name stands beside it.
  // The badge names the plan, in its finish. The plan alone, with no "and up" beside it.
  function tierBadge(tier) { return plans[tier] ? '<span class="bx-tier" data-lvl="' + finish(tier) + '">' + esc(plans[tier].name) + '</span>' : 'Plan not set'; }
  function tierWith(tier) { return tierBadge(tier); }

  // What a tier gives beyond its strategies. A tier's own lines are the items of the [data-perks] list in its card
  // (index.html), and a tier has every line of the tiers under it as well. Its card shows its own lines, marked as
  // added where there is a tier under it, and its "Plus everything in" line on the same running line. The block
  // under the cards shows every line as a table. Change a line in its card and both follow; a new tier card needs
  // nothing here.
  var perkRows = [];             // every line once, lowest tier first: {text, from: its tier's place on the ladder}
  ladder.forEach(function (p, i) {
    var ul = $('[data-perks]', p.el), plus = $('.bx-perks-plus', p.el);
    var low = perkRows.length;
    (ul ? $$('li', ul) : []).forEach(function (li) { perkRows.push({ text: li.textContent.trim(), from: i }); });
    if (!ul || !low) { if (plus) plus.hidden = true; return; }
    ul.classList.add('is-add');
  });
  var ruleBox = $('.bx-rule'), perksHead = $('.bx-perks-h');
  if (ruleBox && perksHead && ladder.length > 1 && perkRows.length) {
    ruleBox.insertAdjacentHTML('beforeend', '<div class="bx-cmp"><p class="bx-perks-h" id="bx-cmp-h">' + esc(perksHead.textContent) + '</p>' +
      '<table aria-labelledby="bx-cmp-h"><thead><tr><td></td>' +
      ladder.map(function (p) { return '<th scope="col"><span>' + esc(p.name) + '</span></th>'; }).join('') + '</tr></thead><tbody>' +
      perkRows.map(function (r) {
        return '<tr><th scope="row">' + esc(r.text) + '</th>' + ladder.map(function (p, i) {
          return i >= r.from ? '<td class="is-in"><span class="bx-vh">Yes</span></td>' : '<td><span class="bx-vh">No</span></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>');
  }
  // What a chosen tier holds, for the bar: the grades of its own strategies and of every tier under it.
  function holds(p) {
    if (p.kind === 'lifetime') return 'Every strategy, for life';
    if (ladder.length > 1 && p === ladder[ladder.length - 1]) return 'Every strategy';
    var gs = ladder.filter(function (q) { return q.rank <= p.rank; }).map(function (q) { return q.name; }).reverse();   // by plan name
    if (gs.length > 1) return gs.slice(0, -1).join(', ') + ' and ' + gs[gs.length - 1] + ' strategies';
    return gs[0] + ' strategies';
  }

  /* ---------- the named strategies, from the catalog ---------- */
  // A grade that is set decides the strategy's tier: Tier 1 is the top tier, Tier 4 the lowest.
  (CAT.strategies || []).forEach(function (s) {
    if (s && [1, 2, 3, 4].indexOf(s.grade) >= 0 && ladder[ladder.length - s.grade]) s.tier = ladder[ladder.length - s.grade].id;
  });
  // A monthly plan with no released strategy, its own or a lower plan's (released strategies of its rank or lower),
  // says so on its card, right above its button. The count comes from the catalog, so the note goes by itself
  // the day one of its strategies is released. bots-config.js sellUnreleasedTiers: true = the plan can still be bought
  // and the note warns; false = the plan is closed: no trial line, its button reads "Not open yet" and does nothing,
  // and the cart refuses it (cart.js). A closed plan is one thin row under the open ones (rowPlan) unless bots-config.js
  // closedPlanRow is false (then a card in the plans' order); either way it has "Tell me when it opens". Every other monthly plan gets its trial line
  // here, and under it how many released strategies it holds.
  var SELL_EMPTY = CFG.sellUnreleasedTiers !== false, CLOSED = {};
  function releasedIn(p) {
    return (CAT.strategies || []).filter(function (s) { return s && !isSoon(s) && plans[s.tier] && plans[s.tier].kind === 'monthly' && plans[s.tier].rank <= p.rank; }).length;
  }
  // The released strategies a plan holds: "12 released strategies", and for a plan over others that have some, "30
  // released strategies: its own 18 and the 12 in Supreme"
  function releasedOwn(p) {
    return (CAT.strategies || []).filter(function (s) { return s && !isSoon(s) && s.tier === p.id; }).length;
  }
  function holdsWords(p) {
    var n = releasedIn(p), low = ladder.filter(function (q) { return q.rank < p.rank && releasedOwn(q); }).reverse();
    return n + ' released ' + (n === 1 ? 'strategy' : 'strategies') + (low.length && releasedOwn(p)
      ? ': ' + listWords(['its own ' + releasedOwn(p)].concat(low.map(function (q) { return 'the ' + releasedOwn(q) + ' in ' + q.name; }))) : '');
  }
  // A closed plan's row: its name, its price, why it is closed, the way to its coming-soon strategies in the Library and
  // the email link. Its card's other parts stay in the page unshown (the table under the plans is built from them).
  function rowPlan(p) {
    var n = (CAT.strategies || []).filter(function (s) { return isSoon(s) && s.tier === p.id; }).length, grid = p.el.parentNode;
    p.el.classList.add('is-row');
    p.el.insertAdjacentHTML('beforeend', '<p class="bx-row-say">Not open yet: no ' + esc(p.name) + ' strategy is released.</p><p class="bx-row-do">' +
      (n ? '<a class="bx-row-l" href="' + (ON_LIST ? '' : 'strategies/') + '?grade=' + grade(p.id) + '&amp;status=soon" aria-label="' + n + ' coming soon: ' + esc(p.name) + ' in the Strategy Library">' + n + ' coming soon</a>' : '') +
      tellLink(p.name, true) + '</p>');
    grid.classList.add('has-row');
    grid.appendChild(p.el);
  }
  ladder.forEach(function (p) {
    var empty = releasedIn(p) === 0, btn = $('.bx-choose', p.el), pr = $('.bx-price', p.el), w = trialWords(p.price);
    CLOSED[p.id] = empty && !SELL_EMPTY;
    if (pr && !empty) pr.insertAdjacentHTML('afterend', '<p class="bx-holds">' + esc(holdsWords(p)) + '</p>');
    if (w && pr && !CLOSED[p.id]) pr.insertAdjacentHTML('afterend', '<p class="bx-trial">' + esc(w) + '</p>');
    if (!empty) return;
    p.el.classList.add('is-empty');
    if (CLOSED[p.id] && ROW) { rowPlan(p); return; }
    if (!btn) return;
    btn.insertAdjacentHTML('beforebegin', '<p class="bx-empty-note" id="bx-empty-' + esc(p.id) + '">' + esc('No ' + p.name + ' strategy is released yet. ' + (SELL_EMPTY
      ? 'Its strategies are coming soon, with no release date. Nothing in ' + p.name + ' can be run today' + (TRIAL ? ', and the ' + TRIAL + ' free days would pass with nothing to run.' : '.')
      : p.name + ' opens when its first one is released.')) + '</p>');
    btn.setAttribute('aria-describedby', 'bx-empty-' + p.id);   // the button is read with the note's reason
    if (CLOSED[p.id]) { btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'Not open yet'; btn.insertAdjacentHTML('afterend', tellLink(p.name, true)); }
  });
  var names = {}, tiers = {}, slugs = [], soon = {};
  function onPage(s) { return s && (s.named === true || isSoon(s)) && /^[a-z0-9-]+$/.test(String(s.slug)) && s.name && !document.getElementById(s.slug); }
  function inTier(s) { return !!plans[s.tier] && plans[s.tier].kind === 'monthly'; }
  var named = (CAT.strategies || []).filter(function (s) { return onPage(s) && inTier(s); });
  // The Strategies page lists every entry with a TradingView page, a strategy whose tier is not set (tier: null) included,
  // and every coming-soon entry (it has no TradingView page). Only named strategies with a tier reach the tier cards.
  var listed = (CAT.strategies || []).filter(function (s) {
    return onPage(s) && (isSoon(s) || /^https:\/\/www\.tradingview\.com\/script\//.test(String(s.tv_url))) && (s.tier === null || s.tier === undefined && isSoon(s) || inTier(s));
  });
  // The bots page's strategy cards: every named strategy with a tier, and every coming-soon entry, with or without one.
  var carded = (CAT.strategies || []).filter(function (s) { return onPage(s) && (inTier(s) || (isSoon(s) && (s.tier === null || s.tier === undefined))); });
  var shown = ON_LIST ? listed : carded;
  shown.forEach(function (s) { names[s.slug] = s.name; tiers[s.slug] = s.tier; slugs.push(s.slug); if (isSoon(s)) soon[s.slug] = s; });
  // a strategy's own buying facts, from three optional catalog fields. contains: the slugs of the strategies
  // one script holds. inside: the slug of the script that already holds this one. tv_plan: the least TradingView plan it
  // needs, when that is above the lowest paid plan. A name is printed only for a strategy this page lists.
  function listWords(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function facts(s) {
    var out = [];
    if (!s) return out;
    var list = function (a) { return (Array.isArray(a) ? a : typeof a === 'string' ? [a] : []); };
    var held = function (x) { return list(x && x.contains).concat(list(x && x.also_holds)); };   // a book's parts: slugs listed here, and names of parts that are not
    var beside = function (a) { return a.length > 2 ? 'Do not run it beside any of them' : a.length > 1 ? 'Do not run it beside either of them' : 'Do not run both'; };
    var acct = ' on the same account.', put = function (k, a, rest) { if (a.length) out.push({ k: k, v: listWords(a) + '. ' + rest + acct, line: k + ' ' + listWords(a) + '. ' + rest + acct }); };
    var parts = list(s.contains).map(function (x) { return names[x] || ''; }).concat(list(s.also_holds)).filter(Boolean);
    put('Contains', parts, (parts.length > 1 ? 'It runs them together as one and does not take every trade each would take alone, so its record is not the sum of theirs. ' : '') + 'Do not run them beside it');
    var books = list(s.inside).map(function (x) { return names[x] || ''; }).filter(Boolean);
    put('Also inside', books, beside(books));
    // Two books that hold a strategy in common would trade it twice.
    var twins = held(s).length ? shown.filter(function (o) { return o.slug !== s.slug && held(o).some(function (x) { return held(s).indexOf(x) >= 0; }); }).map(function (o) { return o.name; }) : [];
    put('Shares strategies with', twins, beside(twins));
    if (typeof s.tv_plan === 'string' && /^[A-Za-z]+$/.test(s.tv_plan)) out.push({ k: 'TradingView plan', v: s.tv_plan + ' or higher', line: 'Needs TradingView ' + s.tv_plan + ' or higher.' });
    return out;
  }

  // a combined script holds several strategies in one script. combines: how many (the catalog's contains
  // and also_holds together; 0 for a single strategy, and for a script that lists only one). combChip: the chip that
  // says so, "Combines 6 strategies", on a strategy card, in the Library's name cell and over its open card.
  // combCount: the number it prints; the scripts in NO_COUNT say "several" (0 here).
  // insideWords: for a strategy that combined scripts also hold, "Also inside Continuum, Keystone and Capstone" (the
  // names this page lists). Each describes that one strategy; nothing here says how a plan is assigned.
  var NO_COUNT = ['causeway', 'floodgate'];
  function combines(s) {
    var n = s ? (Array.isArray(s.contains) ? s.contains.length : 0) + (Array.isArray(s.also_holds) ? s.also_holds.length : 0) : 0;
    return n > 1 ? n : 0;
  }
  function combCount(s) { return s && NO_COUNT.indexOf(s.slug) >= 0 ? 0 : combines(s); }
  function combChip(s) { return combines(s) ? '<span class="bx-cmb">Combines ' + (combCount(s) || 'several') + ' strategies</span>' : ''; }
  function insideWords(s) {
    var a = (s && Array.isArray(s.inside) ? s.inside : s && typeof s.inside === 'string' ? [s.inside] : []).map(function (x) { return names[x] || ''; }).filter(Boolean);
    return a.length ? 'Also inside ' + listWords(a) : '';
  }

  // The one mark of a coming-soon strategy: a small plain tag right after its name, read with the name.
  function soonTag(s) { return isSoon(s) ? '<span class="bx-cs"><span class="bx-vh">, </span>Coming soon</span>' : ''; }
  function nameSpan(s) {
    var n = '<span class="bx-sname bx-wm"' + lettering(s) + '>' + esc(s.name) + sheen(s) + '</span>';
    return isSoon(s) ? '<span class="bx-nt">' + n + soonTag(s) + '</span>' : n;
  }
  // A plan card's line shows the name alone, so the line keeps to one row at every width:
  // a coming-soon line carries an asterisk right after its name (inside the name, so it is never cut off) and reads
  // ", coming soon"; the card says once, under its list, what the asterisk means.
  function rowName(s) {
    return '<span class="bx-sname bx-wm"' + lettering(s) + '>' + esc(s.name) +
      (isSoon(s) ? '<span class="bx-star" aria-hidden="true">*</span><span class="bx-vh">, coming soon</span>' : '') + sheen(s) + '</span>';
  }

  // Tier cards: one line per named strategy, in the catalog's order: its name, its return on drawdown (
  // net profit / max drawdown, a whole percent), its profit factor (two decimals), both from the published figures, and its own
  // monthly price. A strategy with no published figures shows a dash for both; one with no price shows no price.
  // The whole line is the link that opens the strategy (bots.css lines the figures up in columns).
  function half(n, d) { var k = Math.pow(10, d); return (Math.round((n + Number.EPSILON * Math.abs(n)) * k) / k).toFixed(d); }
  // A profit factor is printed with two decimals wherever these pages show it, rounded half up from its number
  // (from the display string only when a record has no number); '' when there is neither.
  function pf2(fig) {
    var n = fig && typeof fig.profit_factor === 'number' ? fig.profit_factor : NaN;
    if (!isFinite(n) && fig && fig.display && fig.display.profit_factor) n = Number(String(fig.display.profit_factor).replace(/,/g, ''));
    return isFinite(n) ? half(n, 2) : '';
  }
  // One figure over another as a whole percent, rounded half up, with a thousands separator ("5,319%"); used
  // for return on drawdown (net profit / max drawdown). null without both figures. v is the unrounded percentage, for sorting.
  function retPct(net, cap) {
    if (typeof net !== 'number' || typeof cap !== 'number' || !(cap > 0)) return null;
    var v = net / cap * 100, r = Number(half(Math.abs(v), 0));
    return { v: v, t: (v < 0 && r > 0 ? '-' : '') + r.toLocaleString('en-US') + '%' };
  }
  function figCells(s) {
    var f = FIGS[s.slug], dash = '<span aria-hidden="true">\u2014</span><span class="bx-vh">not published</span>';
    var ok = f && typeof f.net_profit_usd === 'number' && typeof f.max_drawdown_usd === 'number' && f.max_drawdown_usd > 0 && typeof f.profit_factor === 'number';
    var ret = ok ? retPct(f.net_profit_usd, f.max_drawdown_usd) : null, pf = ok ? half(f.profit_factor, 2) : '';
    // a coming-soon strategy shows no price until it can be bought; its line stands in the
    // card with an asterisk and reads ", coming soon" after its name
    var pr = !isSoon(s) && typeof s.price === 'number' && s.price > 0 ? s.price : null;
    return '<span class="bx-fg" data-fig="rod"' + (ret ? ' data-v="' + ret.t + '"' : '') + '><span class="bx-vh">, return on drawdown </span>' + (ret ? ret.t : dash) + '</span>' +
      '<span class="bx-fg" data-fig="pf"' + (ok ? ' data-v="' + pf + '"' : '') + '><span class="bx-vh">, profit factor </span>' + (ok ? pf : dash) + '</span>' +
      '<span class="bx-fg bx-fg-p" data-fig="price"' + (pr ? ' data-v="' + pr + '"' : '') + '>' +
      (pr ? '<span class="bx-vh">, on its own </span>$' + pr.toLocaleString('en-US') + '<span class="bx-fg-u">/mo</span>' : '') + '</span>';
  }
  // a plan card lists its strategies by instrument. Each instrument the plan has a strategy on is a
  // group headed by a small box with the instrument's code in its colour and its name beside it (from the catalog's
  // market_line); the instruments stand in one fixed order on every card, an instrument this list does not know after
  // them. Inside a group the released strategies come first, in the catalog's order, then the coming-soon ones, each
  // with its asterisk (rowName). With FOLD the coming-soon ones stand apart, in the same groups, behind one line under
  // the released ones ("35 more coming soon. No release dates are promised.").
  var MARKET_ORDER = ['MNQ', 'MGC', 'MES', 'MBT', 'MYM', 'M2K', 'MCL'];
  function marketName(s) { var p = String(s.market_line || '').split(' \u00b7 '); return p.length > 1 ? p.slice(1).join(' \u00b7 ') : ''; }
  function marketPlace(m) { var i = MARKET_ORDER.indexOf(String(m).toUpperCase()); return i < 0 ? MARKET_ORDER.length : i; }
  // the lists are long on a phone, so the figures' column names stand under every
  // instrument's head, not once over the whole list: whichever group is on screen says what its figures are.
  var FIG_HEAD = '<p class="bx-fh" aria-hidden="true"><span class="bx-fh-rod" title="Return on drawdown in the backtest">Return on drawdown (backtest)</span><span title="Profit factor">PF</span>' +
    '<span><span class="bx-fh-pw">Price</span><span class="bx-fh-pn">Price</span></span><span></span></p>';
  function fillList(ul, list) {
    var groups = [], at = {};
    list.forEach(function (s) {
      var m = marketCode(s) || '';
      if (!Object.prototype.hasOwnProperty.call(at, m)) { at[m] = groups.length; groups.push({ m: m, name: marketName(s), list: [] }); }
      groups[at[m]].list.push(s);
    });
    groups.map(function (g, i) { g.i = i; return g; }).sort(function (a, b) { return marketPlace(a.m) - marketPlace(b.m) || a.i - b.i; }).forEach(function (g) {
      var key = MKT[String(g.m).toUpperCase()];
      var li = document.createElement('li');
      li.className = 'bx-mkg';
      li.setAttribute('data-market', g.m);
      li.innerHTML = '<p class="bx-mkh"><span class="bx-mk"' + (key ? ' style="--mc:var(--' + key + ')"' : '') + '>' + esc(g.m) + '</span>' +
        (g.name ? '<span class="bx-mkn">' + esc(g.name) + '</span>' : '') + '</p>' + FIG_HEAD + '<ul class="bx-mkl"></ul>';
      var inner = $('.bx-mkl', li);
      g.list.filter(function (s) { return !isSoon(s); }).concat(g.list.filter(isSoon)).forEach(function (s) {
        var row = document.createElement('li');
        row.className = 'bx-srow';
        row.setAttribute('data-lvl', finish(s.tier));
        row.innerHTML = '<a class="bx-slink" href="#' + s.slug + '">' + rowName(s) + figCells(s) + '<span class="bx-arw" aria-hidden="true">›</span></a>';
        inner.appendChild(row);
      });
      ul.appendChild(li);
    });
  }
  $$('[data-tier-list]').forEach(function (ul) {
    var own = named.filter(function (s) { return s.tier === ul.getAttribute('data-tier-list'); });
    var later = FOLD ? own.filter(isSoon) : [], now = FOLD ? own.filter(function (s) { return !isSoon(s); }) : own;
    fillList(ul, now);
    if (!later.length) return;
    ul.insertAdjacentHTML('afterend', '<details class="bx-soonf"><summary>' + later.length + (now.length ? ' more' : '') + ' coming soon. No release dates are promised.</summary><ul></ul></details>');
    fillList($('ul', ul.nextElementSibling), later);
  });

  // no saving line and no struck one-by-one total on a plan card.
  function dollars(n) {
    var r = Math.round(n * 100) / 100;
    return '$' + r.toLocaleString('en-US', { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }

  // Every named strategy's line shows in its tier card (every posted strategy on the page).
  // Over the figures, their column names; under them, one line naming them a hypothetical backtest, with the
  // dates the listed strategies' records cover (a range where their last days differ).
  function span(isos) {
    var u = isos.filter(function (v, i) { return isos.indexOf(v) === i; }).sort();
    if (u.length === 1) return day(u[0]);
    var a = u[0].split('-'), b = u[u.length - 1].split('-');
    if (a[0] === b[0] && a[1] === b[1]) return MON[Number(a[1]) - 1] + ' ' + Number(a[2]) + '\u2013' + Number(b[2]) + ', ' + a[0];
    return day(u[0]) + ' \u2013 ' + day(u[u.length - 1]);
  }
  // The last days of several records, in words, for a line that also names their first day. One date: '' (the caller
  // keeps its plain "from X to Y"). Two dates in one month: "Dec 17 or 18, 2026". Otherwise the first and the last:
  // "Nov 26 to Dec 18, 2026", the year said once when both share it.
  function endWords(isos) {
    var u = isos.filter(function (v, i) { return isos.indexOf(v) === i; }).sort();
    if (u.length < 2) return '';
    var a = u[0].split('-'), b = u[u.length - 1].split('-');
    if (u.length === 2 && a[0] === b[0] && a[1] === b[1]) return MON[Number(a[1]) - 1] + ' ' + Number(a[2]) + ' or ' + Number(b[2]) + ', ' + a[0];
    return (a[0] === b[0] ? MON[Number(a[1]) - 1] + ' ' + Number(a[2]) : day(u[0])) + (u.length === 2 ? ' or ' : ' to ') + day(u[u.length - 1]);
  }
  // The column names stand in every instrument group (FIG_HEAD) and the dates under the list; a card with a coming-soon strategy says under its list what
  // the asterisk means, before the dates.
  // In a narrow list the lines leave out their "/mo" (bots.css). Its price column's head reads "Price",
  // as on desktop; "$/mo" beside the performance figures read as monthly profit.
  // The coming-soon lines behind their own line have both of their own.
  $$('[data-tier-list],.bx-soonf>ul').forEach(function (ul) {
    var links = $$('.bx-slink', ul);
    var fs = links.map(function (a) { return FIGS[a.getAttribute('href').slice(1)]; }).filter(function (f) { return f && f.window_from && f.window_to; });
    if (!links.length) return;
    // A list with an own price of four digits ("$1,012") gets a wider price column (bots.css, data-p4), so the price
    // never runs into the profit factor beside it.
    var st4 = ul.closest('.bx-strats');
    if (st4 && $$('.bx-fg-p[data-v]', ul).some(function (e) { return Number(e.getAttribute('data-v')) >= 1000; })) st4.setAttribute('data-p4', '');
    var last = ul;
    if ($('.bx-star', ul)) { ul.insertAdjacentHTML('afterend', '<p class="bx-starnote" aria-hidden="true"><span class="bx-star">*</span> Coming soon</p>'); last = ul.nextElementSibling; }
    if (!fs.length) return;
    var tos = fs.map(function (f) { return f.window_to; });
    var from = span(fs.map(function (f) { return f.window_from; })), to = span(tos), ends = endWords(tos), words;
    if (ends) words = 'Hypothetical backtests from ' + from + ', ending ' + ends + '.';   // the listed strategies stop on different days: the first day, then the days they end on
    else {
      if (from.slice(-6) === to.slice(-6) && from.indexOf('\u2013') < 0) from = from.slice(0, -6);   // one year: said once, at the end
      words = 'Hypothetical backtest, ' + from + ' to ' + to;
    }
    // the same line over the list and under it: a long list's figures are named a hypothetical backtest before the first of them
    ul.insertAdjacentHTML('beforebegin', '<p class="bx-hypo bx-hypo-top">' + words + '</p>');
    last.insertAdjacentHTML('afterend', '<p class="bx-hypo">' + words + '</p>');
  });
  // A plan line's name takes the size at which its card's widest name fits beside the figures: --pr-k is that
  // name's width per pixel of font, and bots.css works the size out from the list's width. The lists' letter spacing
  // changes with their width, so a list is measured again whenever its width changes.
  // The widest name takes 97% of its column, not all of it: an exact fit came out a few hundredths of a pixel
  // over after rounding, and the name was cut.
  // The lines behind "more coming soon" are measured on their own, when that line is opened.
  function fitRows(lists) {
    lists.forEach(function (st) {
      var widest = 0;
      $$('.bx-srow .bx-sname', st).forEach(function (nm) {
        var t = nm.firstChild, f = parseFloat(getComputedStyle(nm).fontSize), r;
        if (!t || t.nodeType !== 3 || !(f > 0)) return;
        r = document.createRange();
        r.selectNodeContents(t);
        var star = $('.bx-star', nm);
        if (star) r.setEndAfter(star);        // a coming-soon name is measured with its asterisk
        widest = Math.max(widest, r.getBoundingClientRect().width / f);
      });
      if (widest > 0) st.style.setProperty('--pr-k', (0.97 / widest).toFixed(5));
    });
  }
  var rowLists = $$('.bx-strats>ul,.bx-soonf').filter(function (st) { return !!$('.bx-srow', st); });
  fitRows(rowLists);
  $$('.bx-soonf').forEach(function (f) { f.addEventListener('toggle', function () { if (f.open) fitRows([f]); }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitRows(rowLists); });
  if (window.ResizeObserver && window.WeakMap) {
    var rowW = new WeakMap(), rowRO = new ResizeObserver(function (es) {
      fitRows(es.filter(function (e) {
        var w = Math.round(e.contentRect.width);
        if (rowW.get(e.target) === w) return false;
        rowW.set(e.target, w);
        return true;
      }).map(function (e) { return e.target; }));
    });
    rowLists.forEach(function (st) { rowRO.observe(st); });
  }
  // The strategy cards: one title line (the name, the market
  // code in a small chip, the badge "Tier n" at the right), one line of figures, the equity chart from the record's own
  // turning points with the total profit written on it; the max drawdown and the profit factor bottom left.
  // Every name on the grid takes one size, 16px or, where the widest name does not fit at 16px, the size at which it does
  // (fitNames). A coming-soon card's mark sits on its chart, top left, the same place on each; its title says it to screen
  // readers.
  function tierNo(s) { return plans[s.tier] ? plans[s.tier].name : gradeWords(s.tier); }   // the plan's name
  function marketCode(s) { return s.chip || String(s.market_line || '').split(' \u00b7 ')[0]; }
  // the grid runs by tier, tier 1 first, and within a tier by return on drawdown, highest
  // first; a coming-soon build sits in its tier by the same rule. A card with no tier or no figures comes after the ones
  // that have them; ties keep the catalog's order. Only this grid is ordered so: the Library keeps its own order.
  function byTier(list) {
    return list.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) {
      var ra = plans[a.s.tier] ? plans[a.s.tier].rank : -Infinity, rb = plans[b.s.tier] ? plans[b.s.tier].rank : -Infinity;
      var fa = FIGS[a.s.slug], fb = FIGS[b.s.slug];
      var da = fa && typeof fa.return_on_drawdown === 'number' ? fa.return_on_drawdown : -Infinity;
      var db = fb && typeof fb.return_on_drawdown === 'number' ? fb.return_on_drawdown : -Infinity;
      return (rb - ra) || (db - da) || (a.i - b.i);
    }).map(function (x) { return x.s; });
  }
  // Under each card's chart, one line naming it a hypothetical backtest, with that strategy's own dates from the
  // catalog's figures (the year said once when both dates share it). A strategy with no dates there gets no line.
  function cardHypo(s) {
    var f = FIGS[s.slug], iso = /^\d{4}-\d{2}-\d{2}$/;
    if (!f || !iso.test(f.window_from) || !iso.test(f.window_to)) return '';
    var from = day(f.window_from), to = day(f.window_to);
    if (from.slice(-4) === to.slice(-4)) from = from.slice(0, -6);
    return '<p class="bx-strat-hypo">Hypothetical backtest · ' + esc(from) + ' to ' + esc(to) + '</p>';
  }
  function marketVar(s) { var k = MKT[String(marketCode(s)).toUpperCase()]; return k ? ' style="--mc:var(--' + k + ')"' : ''; }
  var stratGrid = $('#strat-grid');
  // The line over the cards counts the cards' released strategies and coming-soon ones (catalog, at load)
  var stratSub = $('#strat-sub');
  if (stratGrid && stratSub) {
    var nLive = carded.filter(function (s) { return !isSoon(s); }).length, nSoon = carded.length - nLive;
    stratSub.textContent = nLive + (nLive === 1 ? ' strategy is' : ' strategies are') + ' released and on sale.' + (nSoon ? (CARDS
      ? ' ' + nSoon + ' more ' + (nSoon === 1 ? 'is' : 'are') + ' coming soon, in the Strategy Library.'
      : ' The ' + nSoon + ' marked Coming soon ' + (nSoon === 1 ? 'joins its plan when it is' : 'join their plan when they are') + ' released.') : '') + ' No release dates are promised.';
    // The hero's count (index.html, #hero-count; its own words stand when this does not run): the released strategies and
    // how many markets they trade, from the same list.
    var heroCount = $('#hero-count'), mkts = {}, WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    carded.forEach(function (s) { if (!isSoon(s) && marketCode(s)) mkts[marketCode(s)] = 1; });
    var nMk = Object.keys(mkts).length;
    if (heroCount && nLive && nMk) heroCount.textContent = nLive + (nLive === 1 ? ' released strategy' : ' released strategies') + ' across ' + (WORDS[nMk] || nMk) +
      (nMk === 1 ? ' micro futures market' : ' micro futures markets');
  }
  // The return on drawdown line over the cards (index.html, #rodd-eg): a worked example from the catalog's figures, the
  // released strategy with the highest return on drawdown, its net profit over its max drawdown and the result as the
  // cards print it. Without one the line stands without an example.
  var roddEg = $('#rodd-eg');
  if (roddEg) {
    var roddBest = null;
    carded.forEach(function (s) {
      var f = FIGS[s.slug], r = !isSoon(s) && f ? retPct(f.net_profit_usd, f.max_drawdown_usd) : null;
      if (r && (!roddBest || r.v > roddBest.r.v)) roddBest = { s: s, f: f, r: r };
    });
    if (roddBest) roddEg.textContent = roddBest.s.name + ': ' + usd(roddBest.f.net_profit_usd) + ' \u00f7 ' + usd(roddBest.f.max_drawdown_usd) + ' = ' + roddBest.r.t + '. ';
  }
  // The limits block (index.html, #limits) names the months the records cover: the earliest first day and the latest
  // last day in the catalog's figures, the year said once when both share it. Its own words stand when there are none.
  var limFrom = $('#lim-from'), limTo = $('#lim-to');
  if (limFrom && limTo) {
    var isoDay = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/, lim0 = '', lim1 = '';
    Object.keys(FIGS).forEach(function (k) {
      var f = FIGS[k];
      if (!f || !isoDay.test(f.window_from) || !isoDay.test(f.window_to)) return;
      if (!lim0 || f.window_from < lim0) lim0 = f.window_from;
      if (f.window_to > lim1) lim1 = f.window_to;
    });
    if (lim0 && lim1) {
      limFrom.textContent = MONTHS[Number(lim0.slice(5, 7)) - 1] + (lim0.slice(0, 4) === lim1.slice(0, 4) ? '' : ' ' + lim0.slice(0, 4));
      limTo.textContent = MONTHS[Number(lim1.slice(5, 7)) - 1] + ' ' + lim1.slice(0, 4);
    }
  }
  // With CARDS the grid holds the released strategies only, and the ones after the first CARDS (data-more) are out of
  // sight until the button under the grid is pressed; the Library has every strategy.
  var gridList = byTier(carded).filter(function (s) { return !CARDS || !isSoon(s); });
  if (stratGrid) {
    stratGrid.innerHTML = gridList.map(function (s, i) {
      return '<a class="bx-strat" href="#' + s.slug + '" data-slug="' + s.slug + '"' + (CARDS && i >= CARDS ? ' data-more=""' : '') + ' data-tier="' + esc(s.tier == null ? '' : s.tier) + '" data-lvl="' + finish(s.tier) + '">' +
        '<div class="bx-strat-top"><h3><span class="bx-wm"' + lettering(s) + '>' + esc(s.name) + sheen(s) + '</span>' + (isSoon(s) ? '<span class="bx-vh">, Coming soon</span>' : '') + '</h3>' +
        '<span class="bx-strat-k"' + marketVar(s) + '>' + esc(marketCode(s)) + '</span>' +   // in its market's own colour
        '<span class="bx-tier" data-lvl="' + finish(s.tier) + '">' + esc(tierNo(s)) + '</span></div>' +
        (combines(s) ? '<p class="bx-strat-kind">' + combChip(s) + '</p>' : '') +   // a combined script says so under its title line
        '<dl class="bx-hl" data-hl="' + s.slug + '"></dl>' +
        '<div class="bx-spark' + (isSoon(s) ? ' has-cs' : '') + '" data-spark="' + s.slug + '" aria-hidden="true">' + (isSoon(s) ? '<span class="bx-cs">Coming soon</span>' : '') + '</div>' + cardHypo(s) +
        '<p class="bx-strat-go"><span class="bx-risk" data-risk="' + s.slug + '"></span><span class="bx-open">Open strategy</span></p>' +
        '</a>';
    }).join('');
  }
  // The names' one size. Each name's width per pixel of font is measured (it scales with the font), and the grid
  // gets the ratio of the widest and the room the code and the badge take; bots.css sizes every name from the card's width.
  function fitNames() {
    if (!stratGrid) return;
    var widest = 0, room = 0, codeRoom = 0;
    $$('.bx-strat', stratGrid).forEach(function (c) {
      var nm = $('h3 .bx-wm', c), code = $('.bx-strat-k', c), tier = $('.bx-tier', c);
      var f = parseFloat(getComputedStyle(nm).fontSize);
      if (f > 0) widest = Math.max(widest, nm.getBoundingClientRect().width / f);
      room = Math.max(room, code.getBoundingClientRect().width + tier.getBoundingClientRect().width);
      codeRoom = Math.max(codeRoom, code.getBoundingClientRect().width);
    });
    if (!(widest > 0)) return;
    stratGrid.style.setProperty('--nm-k', (0.97 / widest).toFixed(5));
    stratGrid.style.setProperty('--nm-r', Math.ceil(room + 2 * 8 + 4) + 'px');   // two 8px gaps and a little air (the badge sits at the right)
    stratGrid.style.setProperty('--nm-c', Math.ceil(codeRoom + 8 + 4) + 'px');   // the code's room alone, for the narrowest cards, where the badge takes a line of its own (bots.css)
  }
  fitNames();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNames);
  var moreBox = $('#strat-more');
  if (stratGrid && moreBox && CARDS) {
    var nMore = Math.max(0, gridList.length - CARDS);
    var lowest = gridList.slice(CARDS).reduce(function (m, s) { return typeof s.price === 'number' && s.price > 0 && (!m || s.price < m) ? s.price : m; }, 0);
    moreBox.innerHTML = (nMore ? '<button type="button" class="btn btn-ghost bx-more-b" aria-controls="strat-grid">Show the other ' + nMore + ' released ' + (nMore === 1 ? 'strategy' : 'strategies') + (lowest ? ', from ' + dollars(lowest) + ' a month' : '') + '</button>' : '') +
      '<p class="bx-more-l"><a href="strategies/">All ' + carded.length + ', with search and filters, in the Strategy Library</a></p>';
    moreBox.hidden = false;
    if (nMore) $('.bx-more-b', moreBox).addEventListener('click', function (e) {
      stratGrid.classList.add('is-all');
      e.currentTarget.parentNode.removeChild(e.currentTarget);
      fitNames();
      var first = $('.bx-strat[data-more]', stratGrid);
      if (first) first.focus({ preventScroll: true });   // the pressed button is gone: focus goes to the first card it opened
    });
    // with a short row of cards the questions stand under them, so that the strategies come sooner on a phone
    var faq = $('.bx-faq'), cardsSec = stratGrid.closest('section');
    if (faq && cardsSec) {
      cardsSec.insertAdjacentHTML('afterend', '<section id="questions"><div class="wrap"><div class="bx-head"><h2>Questions</h2></div></div></section>');
      $('#questions .wrap').appendChild(faq);
    }
  }

  var docs = {};                // slug -> loaded data file
  var sel = { plan: null };
  var openSlug = null, cameFromPage = false, lastTrigger = null, chosenAt = 0;

  var bar = $('#bar'), barPlan = $('#bar-plan'), barDetail = $('#bar-detail'), barPrice = $('#bar-price'), barBtn = $('#bar-btn'), barAlt = $('#bar-alt');
  var sheet = $('#sheet'), backdrop = $('#backdrop'), sheetK = $('#sheet-k'), sheetTitle = $('#sheet-title');
  var sheetBody = $('#sheet-body');
  // The view's heading is in the page only while the view is open, so the closed view leaves no empty heading in
  // the outline; the dialog is named by it only then. (A page that still has it in its markup works the same way.)
  if (!sheetTitle) {
    sheetTitle = document.createElement('h2');
    sheetTitle.className = 'bx-wm'; sheetTitle.id = 'sheet-title'; sheetTitle.tabIndex = -1;
  }
  var sheetIdBox = sheetK ? sheetK.parentNode : null;
  // While the view is open the page behind it is inert (its top bar, main part and footer); the selection bar
  // at the bottom, and the cart it opens, stay usable.
  var behind = [$('header.tbn'), $('main'), $('footer')].filter(Boolean);
  function setBehind(on) { behind.forEach(function (el) { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); }); }

  /* ---------- the selection ---------- */
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && plans[s.plan] && !CLOSED[s.plan]) sel.plan = s.plan;
    } catch (e) { /* private mode: the page works without it */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) { /* ignore */ } }

  // Does the chosen tier include this strategy? A higher tier includes the ones below it.
  function includes(planId, slug) { return !!plans[planId] && plans[planId].rank >= plans[tiers[slug]].rank; }

  // The bar's main button. It is a link only when it leads somewhere: to the tiers, or to a tier's checkout.
  function setBtn(act, text, href, planId) {
    barBtn.textContent = text;
    barBtn.dataset.act = act;
    if (planId) barBtn.dataset.plan = planId; else delete barBtn.dataset.plan;
    barBtn.removeAttribute('aria-disabled');
    barBtn.removeAttribute('rel');
    if (act === 'soon') {            // no checkout link yet: it reads "Opening soon" and does nothing
      barBtn.removeAttribute('href');
      barBtn.setAttribute('role', 'button');
      barBtn.setAttribute('aria-disabled', 'true');
    } else if (act === 'checkout') { // a real link to the tier's checkout
      barBtn.setAttribute('href', href);
      barBtn.setAttribute('rel', 'noopener');
      barBtn.removeAttribute('role');
    } else {
      barBtn.setAttribute('href', '#plans');
      barBtn.setAttribute('role', 'button');
    }
  }

  // The bar is the one pinned line. Closed: the choice and its checkout. With a strategy open it also says
  // whether the choice includes that strategy and offers its tier, so no second bar is stacked on it.
  function render() {
    var p = plans[sel.plan];
    Object.keys(plans).forEach(function (id) {
      var on = sel.plan === id, btn = $('.bx-choose', plans[id].el);
      if (CLOSED[id]) return;   // a closed plan's button keeps "Not open yet"
      plans[id].el.classList.toggle('is-chosen', on);
      btn.textContent = on ? plans[id].name + ' chosen' : 'Choose ' + plans[id].name;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var own = openSlug && !soon[openSlug] ? plans[tiers[openSlug]] : null, nm = openSlug ? names[openSlug] : '';   // a coming-soon one's tier is not offered
    var two = false;
    bar.classList.toggle('has-sel', !!p);
    barAlt.hidden = true;
    if (!p) {
      barPrice.hidden = true;
      if (own) {
        barPlan.innerHTML = 'Plan: ' + tierWith(own.id);   // "Plan: Supreme"
        barDetail.textContent = priceWords(own);
        setBtn('choose', 'Choose ' + own.name, '', own.id);
      } else {
        barPlan.textContent = 'No plan chosen yet';
        barDetail.textContent = ON_LIST ? 'Pick one below' : 'Pick one above';
        setBtn('tiers', 'See plans');
      }
    } else {
      barPlan.innerHTML = (p.kind === 'monthly' ? tierBadge(p.id) + ' ' : '') + esc(p.name) + '<span class="bx-bp-price"> · ' + esc(priceWords(p)) + '</span>';
      barPrice.hidden = false;
      barPrice.innerHTML = p.price === null ? '<small class="bx-tbs-bar">' + TBS + '</small>'
        : '$' + p.price.toLocaleString('en-US') + '<small>' + (p.kind === 'lifetime' ? 'once' : 'a month') + '</small>';
      var link = checkoutLink(p.id);
      if (link) setBtn('checkout', 'Checkout', link); else setBtn('soon', 'Opening soon');
      if (!own) {
        barDetail.textContent = holds(p);
      } else if (includes(p.id, openSlug)) {
        barDetail.textContent = '✓ Includes ' + nm;
      } else {
        barDetail.innerHTML = esc(nm) + ': ' + tierBadge(own.id);
        barAlt.textContent = 'Switch to ' + own.name + (own.price === null ? '' : ' · $' + own.price.toLocaleString('en-US'));
        barAlt.dataset.plan = own.id;
        barAlt.hidden = false;
        two = true;
      }
    }
    if (!window.AFT_CART) bar.classList.toggle('is-away', !p && !openSlug);   // with the cart, the cart says when the bar shows
    document.body.classList.toggle('bx-bar-two', two);   // two buttons: the bar takes a second row on narrow screens
    if (window.AFT_CART) window.AFT_CART.bar(openSlug);   // the cart (cart.js) redraws this bar and the tier buttons
  }

  function choose(plan) { sel.plan = plan; chosenAt = Date.now(); save(); render(); }

  $$('.bx-choose').forEach(function (b) {
    b.addEventListener('click', function () { if (!CLOSED[b.dataset.choose]) choose(b.dataset.choose); });
  });

  barBtn.addEventListener('click', function (e) {
    var act = barBtn.dataset.act;
    if (act === 'tell') return;                              // an email link (cart.js): the browser opens it
    if (act === 'checkout') {
      if (Date.now() - chosenAt < 600) e.preventDefault();   // a double tap on Choose must not run on into checkout
      return;                                                // otherwise the link itself opens the checkout
    }
    e.preventDefault();
    if (act === 'soon') return;
    if (act === 'choose') { choose(barBtn.dataset.plan); return; }
    if (openSlug) closeSheet();
    $('#plans').scrollIntoView({ behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  barBtn.addEventListener('keydown', function (e) {          // role="button": Space presses it as well as Enter
    if (e.key === ' ' && barBtn.getAttribute('role') === 'button') { e.preventDefault(); barBtn.click(); }
  });
  barAlt.addEventListener('click', function () {
    choose(barAlt.dataset.plan);
    barBtn.focus({ preventScroll: true });       // the tapped button is hidden now: keep focus in the bar
  });

  /* ---------- the open strategy ---------- */
  function hashSlug() {
    var h = '';
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* ignore */ }
    return Object.prototype.hasOwnProperty.call(names, h) ? h : null;
  }

  function showSheet(slug) {
    openSlug = slug;
    if (sheetIdBox && sheetTitle.parentNode !== sheetIdBox) sheetIdBox.appendChild(sheetTitle);
    sheet.setAttribute('aria-labelledby', 'sheet-title');
    sheetTitle.textContent = names[slug];
    var s = shown.filter(function (x) { return x.slug === slug; })[0];
    sheetTitle.setAttribute('data-lvl', nameFinish(tiers[slug]));
    if (BOLT[tiers[slug]]) sheetTitle.setAttribute('data-bolt', ''); else sheetTitle.removeAttribute('data-bolt');
    ['--n', '--c0', '--c1', '--c2'].forEach(function (k) { sheetTitle.style.removeProperty(k); });
    if (s) {
      palette(s).forEach(function (p) { sheetTitle.style.setProperty(p[0], p[1]); });
      if (sheen(s)) sheetTitle.insertAdjacentHTML('beforeend', sheen(s));
      if (isSoon(s)) {          // the tag takes about six letters' room, so the name's fitted size counts it (the title stays one line at 360 px)
        sheetTitle.insertAdjacentHTML('beforeend', soonTag(s));
        sheetTitle.style.setProperty('--n', String(String(s.name).length + 6));
      }
    }
    sheetK.innerHTML = tierBadge(tiers[slug]);
    sheetBody.innerHTML = '<p class="bx-note">Loading…</p>';
    render();
    backdrop.hidden = false;
    sheet.hidden = false;
    setBehind(true);
    document.body.classList.add('noscroll');
    sheetBody.scrollTop = 0;
    sheetTitle.focus({ preventScroll: true });
    if (soon[slug] && !hasFigs(soon[slug])) {   // no data file: the catalog's own words, as for a record with no figures
      renderPanel({ slug: slug, name: names[slug], status: 'none', what: { market_line: soon[slug].market_line, timeframe: soon[slug].timeframe } });
      return;
    }
    getDoc(slug).then(function (doc) { if (openSlug === slug) renderPanel(doc); },
      function () { if (openSlug === slug) sheetBody.innerHTML = '<p class="bx-note">This strategy’s record did not load. Reload the page to try again.</p>'; });
  }

  function hideSheet() {
    if (!openSlug) return;
    var was = openSlug;
    openSlug = null;
    sheet.hidden = true;
    backdrop.hidden = true;
    setBehind(false);
    if (sheetTitle.parentNode) sheetTitle.parentNode.removeChild(sheetTitle);
    sheet.removeAttribute('aria-labelledby');
    document.body.classList.remove('noscroll');
    render();
    // focus goes back to what opened the view; a view opened straight from a link goes back to its strategy's card
    // (or, while that card is out of sight, to the button that shows it or the link beside it)
    var seen = function (x) { return x && x.getClientRects().length > 0 ? x : null; };
    var back = lastTrigger && document.contains(lastTrigger) ? lastTrigger : seen($('#strat-grid .bx-strat[data-slug="' + was + '"]')) || $('#strat-more button,#strat-more a');
    if (back) back.focus({ preventScroll: true });
    lastTrigger = null;
  }

  // Close: step back in history when the view was opened from this page (so Back and Close agree);
  // when the page was loaded straight onto a strategy link, clear the hash instead.
  function closeSheet() {
    if (!openSlug) return;
    if (cameFromPage) { cameFromPage = false; history.back(); }
    else { history.replaceState(null, '', location.pathname + location.search); hideSheet(); }
  }

  function route() {
    var s = hashSlug();
    if (s) { if (s !== openSlug) showSheet(s); }
    else { cameFromPage = false; hideSheet(); }
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var s = a.getAttribute('href').slice(1);
    if (Object.prototype.hasOwnProperty.call(names, s)) { lastTrigger = a; if (!openSlug) cameFromPage = true; }
  });
  window.addEventListener('hashchange', route);
  // A link to an FAQ item (#faq-...) opens the item as it scrolls to it
  function openFaq(id) { var d = id && document.getElementById(id); if (d && d.tagName === 'DETAILS') d.open = true; }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#faq-"]');
    if (a) openFaq(a.getAttribute('href').slice(1));
  });
  try { if (/^#faq-/.test(location.hash)) openFaq(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* ignore */ }
  // The open record's link to the limits block (#limits, on the plans page): it closes the view and goes to the block.
  // The view's own history entry becomes the block's, so Back returns to where the strategy was opened from.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-limits]'), box = document.getElementById('limits');
    if (!a || !openSlug || !box) return;
    e.preventDefault();
    cameFromPage = false;
    history.replaceState(null, '', location.pathname + location.search + '#limits');
    hideSheet();
    box.setAttribute('tabindex', '-1');
    box.focus({ preventScroll: true });
    box.scrollIntoView();
  });
  $('#sheet-close').addEventListener('click', closeSheet);
  backdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openSlug) closeSheet();
  });
  // While the view is open, Tab goes through the view's own controls and then the bar's, and from the bar's last
  // back to the view's first; Shift+Tab the other way. The open cart keeps focus inside itself (cart.js).
  var TABS = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,iframe,[tabindex]:not([tabindex="-1"])';
  function viewStops() {
    return $$(TABS, sheet).concat($$(TABS, bar)).filter(function (x) { return x.getClientRects().length > 0 && !x.closest('[hidden],[inert]'); });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || !openSlug) return;
    var cp = $('#crt-panel');
    if (cp && !cp.hidden) return;
    var s = viewStops(), a = document.activeElement, i = s.indexOf(a), k = 0;
    if (!s.length) return;
    e.preventDefault();
    if (i >= 0) { s[e.shiftKey ? (i - 1 + s.length) % s.length : (i + 1) % s.length].focus(); return; }
    // focus on no stop (the view's heading, focused when it opens): the next stop after it in its own part, else the
    // first stop of the part after it; anywhere else, the view's first stop (or, with Shift, the bar's last)
    var box = sheet.contains(a) ? sheet : (bar.contains(a) ? bar : null);
    if (box) {
      k = s.length;
      for (var j = 0; j < s.length; j++) {
        if (box.contains(s[j]) && (a.compareDocumentPosition(s[j]) & Node.DOCUMENT_POSITION_FOLLOWING)) { k = j; break; }
      }
      if (k === s.length && box === sheet) k = s.filter(function (x) { return sheet.contains(x); }).length;
    }
    s[e.shiftKey ? (k - 1 + s.length) % s.length : k % s.length].focus();
  });

  /* ---------- data ---------- */
  // A record is asked for once, whoever asks while it is on its way (the open strategy view, a card's chart, the
  // Library's card through AFT_BOTS.getDoc).
  var onWay = {};
  function getDoc(slug) {
    if (docs[slug]) return Promise.resolve(docs[slug]);
    if (!onWay[slug]) onWay[slug] = fetch(DATA + slug + '.json' + VER).then(function (r) {
      if (!r.ok) throw new Error('data file ' + r.status);
      return r.json();
    }).then(function (d) { docs[slug] = d; delete onWay[slug]; return d; }, function (e) { delete onWay[slug]; throw e; });
    return onWay[slug];
  }

  /* ---------- the performance view: the same parts, in the same order, for every strategy ---------- */
  // A row whose value runs past 40 characters (in practice Profile, Contains and Shares strategies with) is marked
  // bx-dl-long: on a phone bots.css sets it under its label as a full-width, left-aligned row. A row can ask for it (r[2]).
  function dl(rows) {
    return '<dl class="bx-dl">' + rows.filter(function (r) { return r && r[1]; }).map(function (r) {
      var long = String(r[1]).replace(/<[^>]*>/g, '').replace(/&[a-z0-9#]+;/gi, '.').length > 40 || r[2] ? ' class="bx-dl-long"' : '';
      return '<dt' + long + '>' + esc(r[0]) + '</dt><dd' + long + '>' + r[1] + '</dd>';
    }).join('') + '</dl>';
  }
  function tile(label, value, cls, small) {
    return '<div class="bx-tile"><span>' + esc(label) + '</span><b class="' + (cls || '') + '">' + esc(value) + '</b>' +
      (small ? '<small>' + esc(small) + '</small>' : '') + '</div>';
  }
  function kpi(label, value, cls) {
    return '<div class="bx-kpi"><dt>' + esc(label) + '</dt><dd class="' + (cls || '') + '">' + esc(value) + '</dd></div>';
  }
  function has(v) { return v !== undefined && v !== null && v !== ''; }
  // The full hypothetical-performance statement, word for word as in each page's own block (.bx-hypo-full, #hypo). An open
  // record carries it right after its first screen, here and in the Strategy Library's card (strategies.js).
  var HYPO_FULL = '<p class="bx-hypo-full">Hypothetical performance. These results are based on simulated or hypothetical performance results that have certain inherent limitations. ' +
    'Unlike the results shown in an actual performance record, these results do not represent actual trading. Also, because these trades have not actually been executed, ' +
    'these results may have under- or over-compensated for the impact, if any, of certain market factors, such as lack of liquidity. Simulated or hypothetical trading ' +
    'programs in general are also subject to the fact that they are designed with the benefit of hindsight. No representation is being made that any account will or is ' +
    'likely to achieve profits or losses similar to these being shown.</p>';

  /* ---------- the record's parts under the first screen: the test, the hard days, the check ---------- */
  // one renderer for the open strategy view and the Strategy Library's open card (strategies.js), so both
  // show the same parts from the record that is on screen (in low drawdown mode, the low drawdown record). Every figure
  // here is the record's own or worked out from its own fields; none is a size, a contract count or a second drawdown.
  function cents(v) { return Math.round(Number(v) * 100); }
  // "Jan 14 to 16, 2026", "Jan 30 to Feb 3, 2026", "Dec 30, 2026 to Jan 2, 2027"; one day alone is that day.
  function dayRange(a, b) {
    var p = String(a).split('-'), q = String(b).split('-');
    if (a === b) return day(a);
    if (p[0] !== q[0]) return day(a) + ' to ' + day(b);
    if (p[1] !== q[1]) return MON[Number(p[1]) - 1] + ' ' + Number(p[2]) + ' to ' + day(b);
    return MON[Number(p[1]) - 1] + ' ' + Number(p[2]) + ' to ' + Number(q[2]) + ', ' + p[0];
  }
  // The first or the last Monday-to-Friday date of a month (holidays are not removed), as the leaderboard counts a full
  // month: a month is whole when the test covers both.
  function edgeWeekday(ym, last) {
    var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1, dt = last ? new Date(Date.UTC(y, m + 1, 0)) : new Date(Date.UTC(y, m, 1));
    while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) dt = new Date(dt.getTime() + (last ? -864e5 : 864e5));
    return dt.toISOString().slice(0, 10);
  }
  // The hard days: what the record's daily totals (days: a date and the total of the trades closed that day, only for
  // days with a closed trade) say about its losing side. Sums are in whole cents, so no float edge decides a figure and
  // the same steps give the same answer anywhere. null for a record without days.
  //   losing        days that closed under zero, of days (the days with a closed trade); losing_pct, a whole percent
  //   one_in        days over losing, rounded: "about 1 day in <n>"; 0 with no losing day
  //   run           the most losing days one after another in days (a day with no closed trade is skipped, a day that
  //                 closed at zero or up ends a run): its length, its first and last day, and how often a run that long
  //                 happened (the first is the one dated)
  //   worst_week    the lowest total of a Monday-to-Sunday week (ISO), by its Monday; null when no week closed down.
  //                 from is the day it is labelled by: its Monday, or the test's first day when the test began later in
  //                 that week (part: true)
  //   best          the day with the highest total (the first of them, when two are equal)
  //   lowest_month  the lowest of the record's months, a part month left out (edgeWeekday) unless every month is one
  //   below         the most days in a row that closed at or under an earlier high of the running total (the start, zero,
  //                 is the first high); open when that stretch had not ended at the last day
  function hardDays(d) {
    if (!d || !Array.isArray(d.days) || !d.days.length) return null;
    var days = d.days, n = days.length, t = d.test || {};
    var losing = 0, run = 0, best = { len: 0, from: '', to: '', times: 0 };
    var cum = 0, peak = 0, since = 0, sinceFrom = '', below = { len: 0, from: '', to: '', open: false };
    var weeks = {}, order = [], i, c, top = 0;
    for (i = 0; i < n; i++) {
      c = cents(days[i][1]);
      if (c > cents(days[top][1])) top = i;
      if (c < 0) {
        losing++; run++;
        if (run > best.len) best = { len: run, from: days[i - run + 1][0], to: days[i][0], times: 1 };
        else if (run === best.len) best.times++;
      } else run = 0;
      cum += c;
      if (cum > peak) { peak = cum; since = 0; }
      else {
        since++;
        if (since === 1) sinceFrom = days[i][0];
        if (since > below.len) below = { len: since, from: sinceFrom, to: days[i][0], open: false };
      }
      var dt = new Date(days[i][0] + 'T00:00:00Z'), mon = new Date(dt.getTime() - ((dt.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
      if (!Object.prototype.hasOwnProperty.call(weeks, mon)) { weeks[mon] = 0; order.push(mon); }
      weeks[mon] += c;
    }
    below.open = below.len > 0 && since === below.len && below.to === days[n - 1][0];
    var worst = null;
    order.sort().forEach(function (k) { if (weeks[k] < 0 && (!worst || weeks[k] < worst.cents)) worst = { monday: k, cents: weeks[k] }; });
    var iso = /^\d{4}-\d{2}-\d{2}$/, known = iso.test(t.window_from) && iso.test(t.window_to);
    var ms = (d.months || []).filter(function (m) { return m && typeof m.pnl_usd === 'number' && /^\d{4}-\d{2}$/.test(String(m.month)); });
    var whole = known ? ms.filter(function (m) { return t.window_from <= edgeWeekday(m.month, false) && t.window_to >= edgeWeekday(m.month, true); }) : ms;
    var pool = whole.length ? whole : ms, low = null;
    pool.forEach(function (m) { if (!low || cents(m.pnl_usd) < cents(low.usd)) low = { month: m.month, usd: m.pnl_usd, part: !whole.length, left: whole.length > 0 && whole.length < ms.length }; });
    return {
      days: n, losing: losing, losing_pct: Math.round(losing * 100 / n), one_in: losing ? Math.round(n / losing) : 0,
      run: best, best: { date: days[top][0], usd: cents(days[top][1]) / 100 }, worst_week: worst ? { monday: worst.monday, usd: worst.cents / 100, from: known && worst.monday < t.window_from ? t.window_from : worst.monday,
        part: known && worst.monday < t.window_from } : null, lowest_month: low, below: below
    };
  }
  function count(n, word) { return n.toLocaleString('en-US') + ' ' + word + (n === 1 ? '' : 's'); }
  function red(n) { return n < 0 ? 'bx-neg' : ''; }   // these tiles are plain; a figure under zero is red, none is green
  // What the tests take off each trade: "$0.75 per contract" is charged on the way in and on the way out
  function eachWay(c, short) {
    var m = /^\$(\d+(?:\.\d+)?) per contract$/.exec(String(c));
    return m ? c + ', each way' + (short ? '' : ' ($' + (Number(m[1]) * 2).toFixed(2) + ' for a full trade)') : String(c);
  }
  // Minutes in words: "45 minutes", "1 hour 4 minutes", "17 hours"
  function lasting(min) {
    var n = Math.round(min), h = Math.floor(n / 60), m = n % 60;
    return [h ? count(h, 'hour') : '', m || !h ? count(m, 'minute') : ''].filter(Boolean).join(' ');
  }
  // How it trades (data/extras.js, whose header names each part): long and short trades with their results, the time in a
  // trade, how trades ended, when they opened in four parts of the New York day and the weekdays without a closed trade. The counts belong to one trade list: a record that names
  // another list, a low drawdown record and a strategy with no entry get no box. No size and no single trade is in it.
  var WHEN = ['18:00 to 3:00', '3:00 to 9:30', '9:30 to 11:30', '11:30 to 18:00'];
  function howHtml(d, soonRec) {
    var x = (window.AFT_BOTS_EXTRA || {})[d.slug], sum = String((d.source || {}).trade_list_sha256 || '');
    function nums(a, n) { return Array.isArray(a) && a.length >= n && a.every(function (v) { return typeof v === 'number' && isFinite(v); }); }
    if (d.mode || !x || !x.r || sum.indexOf(x.r) !== 0) return '';
    function side(a) { return nums(a, 2) && esc(count(a[0], 'trade') + ', ') + '<span class="bx-nb ' + tone(a[1]) + '">' + esc(usd(a[1], true)) + '</span>'; }
    var ends = nums(x.ends, 3) ? [[x.ends[0], 'at the target'], [x.ends[1], 'at the stop'], [x.ends[2], 'closed by a rule']].map(function (p) { return p[0].toLocaleString('en-US') + ' ' + p[1]; }).join(', ') : '';
    return '<section class="bx-part bx-howt"><h3>How it trades</h3>' + dl([
        ['Long', side(x.long)],
        ['Short', side(x.short)],
        ['Typical trade lasts', nums(x.open, 2) && esc(lasting(x.open[0]))],
        ['Longest trade', nums(x.open, 2) && esc(lasting(x.open[1]))],
        ['How trades ended', esc(ends)],
        ['Weekdays without a closed trade', nums(x.days, 2) && esc((x.days[1] - x.days[0]).toLocaleString('en-US') + ' of ' + x.days[1].toLocaleString('en-US')), true]
      ]) + (nums(x.when, 4) ? '<h4 class="bx-when-h">When its trades opened, New York time</h4><ul class="bx-when">' + WHEN.map(function (w, i) {
        return '<li><span>' + w + '</span><i aria-hidden="true"><b style="width:' + Math.max(0, Math.min(100, x.when[i])) + '%"></b></i><strong>' + x.when[i] + '%</strong></li>';
      }).join('') + '</ul>' : '') +
      '<p class="bx-note">Counted from this test\u2019s own list of trades. Hypothetical backtest, not live trading.' +
      (!soonRec && nums(x.h, 24) && x.h[17] === 0 ? ' On a normal trading day it closes every trade by 16:09 New York time and opens none until 18:00.' : '') + '</p>' + '</section>';
  }
  // The box at once when the page has its two data files; else its place, filled when they are in.
  function howPart(d, soonRec) {
    if (d.mode || !/^[a-z0-9-]+$/.test(String(d.slug))) return '';
    if (window.AFT_BOTS_EXTRA) return howHtml(d, soonRec);
    lib('extras.js', 'AFT_BOTS_EXTRA').then(function () {
      $$('[data-how="' + d.slug + '"]').forEach(function (el) { el.outerHTML = howHtml(d, soonRec); });
    }, function () { /* no box */ });
    return '<div data-how="' + d.slug + '" hidden></div>';
  }
  // Its trades on the market's own candles, any day of the record's last two calendar weeks: the hero's panel
  // (hero-sim.js), kept on this strategy. Its script, style and list are asked for when the first report opens; a
  // strategy the list does not hold, a coming-soon one and a low drawdown record have no such part.
  function replayPart(d, soonRec) {
    if (d.mode || soonRec || !/^[a-z0-9-]+$/.test(String(d.slug))) return '';
    return '<section class="bx-part bx-rep"><h3>Watch its trades</h3><p class="bx-note">Pick a day from the last two weeks of this test. Every trade is drawn as TradingView shows it, with its target, its stop and its result in dollars. Hypothetical backtest, not live trading.</p><div class="bx-rep-in" data-replay="' + d.slug + '"></div></section>';
  }
  function replayFill() {
    if (!$('.bx-rep')) return;
    if (!$('link[href*="hero-sim.css"]')) {
      var c = document.createElement('link');
      c.rel = 'stylesheet'; c.href = DATA.replace(/data\/$/, '') + 'hero-sim.css' + VER;
      document.head.appendChild(c);
    }
    function none() { $$('.bx-rep').forEach(function (el) { el.hidden = !el.querySelector('.hs'); }); }
    lib('replay.js', 'AFT_REPLAY').then(function () { return lib('../hero-sim.js', 'AFT_REPLAY_FILL'); }).then(function (fill) { fill(); none(); }, none);
  }
  // A strategy tested at a higher slippage than the combined strategies that contain it says so beside its slippage (an
  // empty line that is filled once one of theirs is read). Only a record over the usual 2 ticks is compared.
  function ticks(d) { var m = /^(\d+) ticks?$/.exec(String(d && d.test && d.test.slippage)); return m ? Number(m[1]) : null; }
  function slipNote(d, own) {
    var books = own ? [].concat(own.inside || []).filter(function (x) { return names[x] && !soon[x]; }) : [], n = ticks(d);
    if (d.mode || !books.length || !(n > 2)) return '';
    getDoc(books[0]).then(function (b) {
      var k = ticks(b);
      if (k !== null && k < n) $$('[data-slip="' + d.slug + '"]').forEach(function (el) { el.textContent = 'Tested at a higher slippage than the combined strategies that contain it.'; el.hidden = false; });
    }, function () { /* no line */ });
    return '<p class="bx-note" data-slip="' + esc(d.slug) + '" hidden></p>';
  }
  function hardPart(d) {
    var f = d.figures, wo = d.worked_out, t = d.test || {}, h = hardDays(d);
    var tiles = tile('Trades', f.trades.toLocaleString('en-US'), '', has(f.winners) ? f.winners.toLocaleString('en-US') + ' winners' : '');
    if (h) {
      tiles += tile('Losing days', h.losing.toLocaleString('en-US') + ' of ' + h.days.toLocaleString('en-US'), '', 'days with a closed trade (' + h.losing_pct + '%)');
      tiles += h.run.len
        ? tile('Longest losing run', count(h.run.len, 'day'), '', (h.run.len > 1 ? 'in a row, ' : '') + (h.run.times > 1 ? h.run.times + ' times; first ' : '') + dayRange(h.run.from, h.run.to))
        : tile('Longest losing run', 'None', '', 'No losing day in this test');
    }
    if (has(f.winners) && f.trades >= f.winners) tiles += tile('Trades that did not win', (f.trades - f.winners).toLocaleString('en-US') + ' of ' + f.trades.toLocaleString('en-US'), '', '');
    if (wo && has(wo.worst_day_usd)) tiles += tile('Worst day', usd(wo.worst_day_usd, true), red(wo.worst_day_usd), has(wo.worst_day_date) ? day(wo.worst_day_date) : '');
    if (h) {
      tiles += tile('Best day', usd(h.best.usd, true), red(h.best.usd), day(h.best.date));
      tiles += h.worst_week ? tile('Worst week', usd(h.worst_week.usd, true), 'bx-neg', 'week of ' + day(h.worst_week.from) + (h.worst_week.part ? ', part week' : ''))
        : tile('Worst week', 'None', '', 'No losing week in this test');
      if (h.lowest_month) tiles += tile(h.lowest_month.left ? 'Lowest full month' : 'Lowest month', usd(h.lowest_month.usd, true), red(h.lowest_month.usd), month(h.lowest_month.month) + (h.lowest_month.part ? ', part month' : ''));
      tiles += h.below.len
        ? tile('Longest time below a previous high', count(h.below.len, 'day'), '', 'by daily close, ' + dayRange(h.below.from, h.below.to) + (h.below.open ? '; not back at a high when the test ended' : ''))
        : tile('Longest time below a previous high', 'None', '', 'Every day closed at a new high');
    }
    var say = '', cap = '';
    if (h) {
      var iso = /^\d{4}-\d{2}-\d{2}$/, span = iso.test(t.window_from) && iso.test(t.window_to) ? (Date.parse(t.window_to) - Date.parse(t.window_from)) / 864e5 : 0;
      say = '<p class="bx-hard-say">Expect losing days. ' + (h.losing
        ? 'In this backtest ' + (h.one_in >= 2 ? 'about 1 day in ' + h.one_in : 'more than half of the days') + ' that it traded closed down. '
        : 'This backtest shows none, and one test is not a reason to expect none. ') +
        (span >= 365 && span <= 372 ? 'One year of history' : span >= 300 && span < 365 ? 'Less than a year of history' : 'This stretch of history') + ' is one market; a live account can lose more, and for longer, than any figure here.</p>';
      cap = '<p class="bx-note">Worked out from this record\u2019s daily totals, at each day\u2019s close. A day here is a day with a closed trade; a run skips the days with none. Hypothetical backtest. ' +
        'The max drawdown above is TradingView Strategy Tester\u2019s own figure. A trailing loss limit, which follows the highest point reached with open trades included, can see a larger fall.</p>';
    }
    return '<section class="bx-part bx-hard"><h3>The hard days</h3><div class="bx-tiles">' + tiles + '</div>' + say + cap + '</section>';
  }
  // The profile row: how often the strategy trades and what a trade averaged, from the record's own figures. A part whose
  // field is missing is left out. No size, contract count, percent of equity or multiplier is in it.
  function profile(d) {
    var f = d && d.figures, show = (f && f.display) || {}, t = (d && d.test) || {}, out = [];
    if (!f || d.status !== 'figures') return '';
    if (has(show.trade_frequency)) out.push('about ' + String(show.trade_frequency).replace(/^(\d[\d,]*) per /, function (m, n) { return n + (n === '1' ? ' trade per ' : ' trades per '); }));
    if (Array.isArray(d.days) && d.days.length && typeof f.trading_days === 'number') {
      // every day the record holds is counted; where one lies outside the test's dates (recSpan), the trading days
      // gain the weekdays up to it, so both counts cover the same dates
      var on = d.days.length, of = f.trading_days + recSpan(d).more;
      if (on > 0 && on <= of) out.push('closed trades on ' + on.toLocaleString('en-US') + ' of ' + of.toLocaleString('en-US') + ' trading days');
    }
    if (has(show.avg_trade)) out.push('average trade ' + show.avg_trade + (has(t.commission) ? ' after costs' : ''));
    return out.join(' \u00b7 ');
  }
  // A catalog entry's optional about: two or three plain sentences in the strategy's own words (a string, or a list of
  // them), set above the profile. Nothing is drawn for an entry without it.
  function aboutHtml(s) {
    var a = s && s.about, list = typeof a === 'string' ? [a] : (Array.isArray(a) ? a : []);
    return list.filter(function (x) { return typeof x === 'string' && x.trim(); }).map(function (x) { return '<p class="bx-about">' + esc(x.trim()) + '</p>'; }).join('');
  }
  // The daily P&L as a file: one line per day of the record's days, the date, that day's total and the words
  // "hypothetical backtest". Nothing else of the record is in it, and it is no list of trades.
  var csvDocs = {};
  function daysCsv(d) {
    return 'date,day_total_usd,label\r\n' + ((d && d.days) || []).filter(function (e) { return /^\d{4}-\d{2}-\d{2}$/.test(String(e[0])) && isFinite(Number(e[1])); })
      .map(function (e) { return e[0] + ',' + (cents(e[1]) / 100).toFixed(2) + ',hypothetical backtest\r\n'; }).join('');
  }
  function csvName(d) { return 'aft-' + d.slug + (d.mode === 'low_drawdown' ? '-low-drawdown' : '') + '-daily-pnl-hypothetical-backtest.csv'; }
  function tvOk(u) { return typeof u === 'string' && /^https:\/\/([a-z]+\.)?tradingview\.com\//.test(u); }
  function checkPart(d, own, soonRec) {
    var t = d.test, f = d.figures, show = f.display, p = d.proof || {}, low = d.mode === 'low_drawdown';
    var run = has(p.run_date) ? p.run_date : t.run_date, set = [esc(t.tester)];
    // the data file's link, else the catalog's tv_url; released strategies only, in a new tab
    var tvUrl = has(p.tradingview_url) ? p.tradingview_url : (own || {}).tv_url;
    if (has(t.symbol)) set.push('<button type="button" class="bx-copy" data-copy="' + esc(t.symbol) + '"><span class="bx-copy-v">' + esc(t.symbol) + '</span> <span class="bx-copy-w">Copy</span></button>');
    if (has(t.timeframe)) set.push(esc(String(t.timeframe).replace(/^(\d+) (minute|hour|day)s?$/, '$1-$2')) + ' chart');
    set.push(esc(day(t.window_from) + ' to ' + day(t.window_to)));
    if (has(t.start_capital_usd)) set.push(esc(usd(t.start_capital_usd, false, false)) + ' start');
    if (has(t.commission)) set.push('commission ' + esc(eachWay(t.commission, true)));
    if (has(t.slippage)) set.push('slippage ' + esc(t.slippage));
    if (low) set.push('with \u201cRun in low drawdown mode\u201d ticked');
    if (has(run)) set.push('run ' + esc(day(run)));
    var settings = '<p class="bx-ck"><strong>The settings this test used:</strong> ' + set.join(', ') + '.<span class="bx-vh" role="status"></span></p>';
    var key = (low ? 'lowdd/' : '') + d.slug, csv = '';
    if (Array.isArray(d.days) && d.days.length && /^[a-z0-9-]+$/.test(String(d.slug))) {
      csvDocs[key] = d;
      csv = '<button type="button" class="btn btn-ghost bx-csv" data-csv="' + esc(key) + '">Download the daily results (CSV)</button>';
    }
    if (soonRec) {
      return '<section class="bx-part bx-check"><h3>Check it yourself</h3><p class="bx-ck">This strategy is not released, so its record cannot be checked yet.</p>' +
        settings + '<p class="bx-ck-do">' + tellLink((own && own.name) || d.name) + csv + '</p></section>';
    }
    var pf = pf2(f), figs = [];
    if (has(show.net_profit)) figs.push('net profit ' + esc(show.net_profit));
    if (typeof f.trades === 'number') figs.push(esc(count(f.trades, 'trade')));
    if (pf) figs.push('profit factor ' + esc(pf));
    if (has(show.max_drawdown_usd)) figs.push('max drawdown ' + esc(show.max_drawdown_usd));
    var tv = tvOk(tvUrl) ? '<a class="bx-ck-tv" href="' + esc(tvUrl) + '" rel="noopener" target="_blank">Open the strategy on TradingView</a>' : '';
    return '<section class="bx-part bx-check"><h3>Check it yourself</h3>' + settings +
      '<p class="bx-ck"><strong>The figures to compare:</strong> ' + figs.join(', ') + '.</p>' +
      '<p class="bx-ck">With access you can run the strategy in TradingView\u2019s Strategy Tester over the same dates. ' +
      (TRIAL ? 'The free trial is enough: TradingView\u2019s List of Trades then shows every trade of the test with its time, price and result. ' : '') +
      (t.timeframe === '1 minute' ? 'A full-window test on a 1-minute chart needs more history than a standard chart loads; your TradingView plan decides how far back it reaches. ' : '') +
      'Small differences can also come from your data and from bars added since the run date. This record shows what the test did over those dates, not what the strategy will do next.</p>' +
      (tv || csv ? '<p class="bx-ck-do">' + tv + csv + '</p>' : '') +
      (csv ? '<p class="bx-note">Months and days add up to the net profit. Win rate and profit factor need the List of Trades.</p>' : '') +
      '<p class="bx-note">Found a mismatch? Email <a href="mailto:support@allfluencetrading.com">support@allfluencetrading.com</a> with the strategy and the dates.</p></section>';
  }
  // The parts, for the record d of the catalog entry own (soonRec: a coming-soon strategy, which gets no link). How it
  // trades and the test share one box of the layout (.bx-duo), so the two pages place the same three boxes.
  function recordParts(d, own, soonRec) {
    var t = d.test, windowWords = day(t.window_from) + ' to ' + day(t.window_to);
    return '<div class="bx-duo">' + howPart(d, soonRec) + '<section class="bx-part"><h3>The test</h3>' + dl([
        ['Tested with', esc(t.tester)],
        ['Symbol', has(t.symbol) && esc(t.symbol)],
        ['Window', esc(windowWords)],
        ['Starting balance', has(t.start_capital_usd) && esc(usd(t.start_capital_usd, false, false))],
        ['Commission', has(t.commission) && esc(eachWay(t.commission))],
        ['Slippage', has(t.slippage) && esc(t.slippage)]
      ]) + slipNote(d, own) + '<p class="bx-lim-l"><a href="' + (document.getElementById('limits') ? '' : '/trading-bots/') + '#limits" data-limits>What this test cannot tell you</a></p></section></div>' +
      hardPart(d) + checkPart(d, own, soonRec);
  }
  // The symbol's Copy button and the daily P&L download, wherever a record's parts are drawn.
  function copyDone(b, ok) {
    var w = $('.bx-copy-w', b), said = b.parentNode && $('[role="status"]', b.parentNode);
    if (!ok) {              // no clipboard: the symbol is selected, ready to copy by hand
      var r = document.createRange(), sel = window.getSelection && window.getSelection();
      r.selectNodeContents($('.bx-copy-v', b));
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
      return;
    }
    if (w) w.textContent = 'Copied';
    if (said) said.textContent = 'Symbol copied';
    clearTimeout(b._t);
    b._t = setTimeout(function () { if (w) w.textContent = 'Copy'; if (said) said.textContent = ''; }, 2400);
  }
  function copyOld(text) {
    var ta = document.createElement('textarea'), ok = false;
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button.bx-copy, button.bx-csv') : null;
    if (!b) return;
    if (b.classList.contains('bx-csv')) {
      var d = csvDocs[b.getAttribute('data-csv')];
      if (!d || !window.Blob || !window.URL || !URL.createObjectURL) return;
      var url = URL.createObjectURL(new Blob([daysCsv(d)], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
      a.href = url; a.download = csvName(d); a.style.display = 'none';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return;
    }
    var text = b.getAttribute('data-copy') || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { copyDone(b, true); }, function () { var ok = copyOld(text); b.focus({ preventScroll: true }); copyDone(b, ok); });
    } else { var ok = copyOld(text); b.focus({ preventScroll: true }); copyDone(b, ok); }
  });

  function renderPanel(d) {
    var w = d.what || {};
    var own = shown.filter(function (x) { return x.slug === d.slug; })[0] || {};
    var ownPrice = typeof own.price === 'number' && own.price > 0 ? (trialWords(own.price) || dollars(own.price) + ' a month') : 'Price at release';   // with its trial
    sheetK.innerHTML = (w.market_line ? esc(w.market_line) + ' · ' : '') + tierBadge(tiers[d.slug]);

    // its profile first (profile()), under the catalog's about lines when the entry has them
    // what a combined script contains comes first; its other facts keep their place after the price
    var ownFacts = facts(own).map(function (x) { return [x.k, esc(x.v)]; });
    var what = '<section class="bx-part"><h3>The strategy</h3>' + aboutHtml(own) +
      dl(ownFacts.filter(function (x) { return x[0] === 'Contains'; }).concat([['Profile', esc(profile(d))], ['Market', has(w.market_line) && esc(w.market_line)], ['Chart', has(w.timeframe) && esc(w.timeframe)],
        ['Plan', tierWith(tiers[d.slug])], ['On its own', isSoon(own) ? 'Coming soon' : esc(ownPrice)]], ownFacts.filter(function (x) { return x[0] !== 'Contains'; }))) + '</section>';   // a coming-soon build is not sold on its own: "Coming soon" in place of a price

    if (d.status !== 'figures') {
      sheetBody.innerHTML = '<div class="bx-nofig">' +
        '<p>No figures are published for ' + esc(d.name) + ' yet.</p>' +
        '<p>Nothing is shown here until a current Strategy Tester record for it is posted. No number is estimated, and none is carried over from another strategy. When it is posted, this view shows the same parts as every other strategy: the chart, the figures, the monthly P&amp;L, the test and the check.</p>' +
        (isSoon(own) ? '<p class="bx-ck-do">' + tellLink(own.name) + '</p>' : '') + '</div><div class="bx-more">' + what + '</div>';
      return;
    }

    var t = d.test, f = d.figures, show = f.display;
    var windowWords = day(t.window_from) + ' to ' + day(t.window_to);
    var hasCurve = d.equity && d.equity.length, hasMonths = d.months && d.months.length;
    var kpiLen = Math.max(show.net_profit.length, show.max_drawdown_usd.length);
    var moWords = hasMonths ? d.months.map(function (m) { return usd(m.pnl_usd, true); }) : [];
    var moLen = moWords.reduce(function (a, s) { return Math.max(a, s.length); }, 0);

    // The caption beside the label: the window, the start, the sizing and the costs, as the record states them.
    var cap = [d.label.text, windowWords];
    if (has(t.start_capital_usd)) cap.push(usd(t.start_capital_usd, false, false) + ' start');
    if (has(t.commission) && has(t.slippage)) cap.push('after commission and slippage');
    else if (has(t.commission)) cap.push('after commission');

    // First screen: the chart, the four figures in one bar, one caption, the monthly P&L.
    var first = '<div class="bx-first">' +
      (hasCurve ? '<div class="bx-chart" id="bx-chart"></div>'
        : (d.overview_image ? '<div class="bx-chart is-image"><img src="' + esc(DATA) + esc(d.overview_image) + '" alt="The Strategy Tester overview for ' + esc(d.name) + ': a hypothetical backtest, ' + esc(windowWords) + '"></div>' : '')) +
      '<dl class="bx-kpis' + (kpiLen >= 15 ? ' is-long is-xlong' : (kpiLen >= 12 ? ' is-long' : '')) + '">' +
        kpi('Net profit', show.net_profit, tone(f.net_profit_usd)) +
        kpi('Win rate', show.win_rate) +
        kpi('Profit factor', pf2(f)) +
        kpi('Max drawdown', show.max_drawdown_usd) +
      '</dl>' +
      '<p class="bx-cap">' + cap.map(esc).join(' · ') + '</p>' +
      (hasMonths ? '<div class="bx-mo"><h3 class="bx-mo-h" id="bx-mo-h">Monthly P&amp;L</h3>' +
      '<ul class="bx-months' + (moLen >= 12 ? ' is-long is-xlong' : (moLen >= 11 ? ' is-long' : '')) + '" aria-labelledby="bx-mo-h" style="--mo-n:' + Math.min(12, d.months.length) + '">' + d.months.map(function (m, i) {
        return monthItem(d, m, moWords[i], 'bxs');
      }).join('') + '</ul></div>' : '') +
      '</div>';

    // Under the Monthly P&L list: the two latest months by day, the latest on top. The first screen above keeps its height.
    var cals = dailyCals(d, 'bxs');
    var daily = cals ? '<div class="bx-daily"><h3 class="bx-mo-h">Daily P&amp;L</h3>' + cals +
      '<p class="bx-cap bx-daily-n">' + DAY_RULE + ' K is thousands.</p></div>' : '';

    // Below the first screen: what it is, the test, the hard days, the check (recordParts).
    var more = '<div class="bx-more">' + what + recordParts(d, own, !!soon[d.slug]) + '</div>';

    sheetBody.innerHTML = first + HYPO_FULL + replayPart(d, !!soon[d.slug]) + daily + calcLink(d) + more;
    replayFill();
    if (hasCurve) {
      var box = $('#bx-chart');
      drawChart(box, d.equity);
      if (chartWatch) { chartWatch.disconnect(); chartWatch.observe(box); }
    }
  }

  function linePath(eq, w, hgt, pad) {
    var vals = eq.map(function (p) { return p[1]; });
    var lo = Math.min.apply(null, vals.concat([0])), hi = Math.max.apply(null, vals.concat([0]));
    var span = (hi - lo) || 1, n = eq.length;
    var X = function (i) { return pad.l + (w - pad.l - pad.r) * (n === 1 ? 0 : i / (n - 1)); };
    var Y = function (v) { return pad.t + (hgt - pad.t - pad.b) * (1 - (v - lo) / span); };
    var d = eq.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
    return { d: d, X: X, Y: Y, lo: lo, hi: hi, n: n };
  }

  // A round step for the money axis: 1, 2, 2.5 or 5 times a power of ten, giving about `want` lines.
  function niceStep(span, want) {
    var raw = span / want, pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / pow;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
  }

  // The chart fills its box: the box takes whatever height the first screen has left.
  // The line is the record's own day-by-day equity; the axis marks are round steps for reading it, not figures.
  function drawChart(box, eq) {
    if (!box || !eq || !eq.length) return;
    var w = Math.max(220, Math.round(box.clientWidth - 20));
    var hgt = Math.max(120, Math.round(box.clientHeight - 12));
    // money axis: round steps; its labels sit in a gutter on the left, clear of the line
    var vals = eq.map(function (p) { return p[1]; });
    var lo0 = Math.min.apply(null, vals.concat([0])), hi0 = Math.max.apply(null, vals.concat([0]));
    var step = niceStep((hi0 - lo0) || 1, hgt < 220 ? 3 : 5), marksY = [], widest = 2;
    for (var v = Math.ceil(lo0 / step) * step; v <= hi0 + 1e-9; v += step) {
      var txt0 = Math.abs(v) < 1e-9 ? '$0' : usd(v, true, false);
      marksY.push([v, txt0]);
      widest = Math.max(widest, txt0.length);
    }
    var pad = { l: Math.round(widest * 6.4 + 12), r: 8, t: 14, b: 26 };
    var g = linePath(eq, w, hgt, pad);
    var zero = g.Y(0), last = eq[eq.length - 1];
    var area = g.d + ' L' + g.X(g.n - 1).toFixed(1) + ' ' + zero.toFixed(1) + ' L' + g.X(0).toFixed(1) + ' ' + zero.toFixed(1) + ' Z';
    var lines = '', labels = '', ticks = '';

    marksY.forEach(function (mk) {
      var y = g.Y(mk[0]), isZero = mk[1] === '$0';   // the zero line is solid
      lines += '<line x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#2f3349" stroke-width="1"' + (isZero ? '' : ' stroke-dasharray="3 5"') + '/>';
      labels += '<text class="bx-gl" text-anchor="end" x="' + (pad.l - 7) + '" y="' + (y + 4).toFixed(1) + '">' + esc(mk[1]) + '</text>';
    });

    // time axis: one mark per month, so the chart reads against the monthly P&L under it
    var marks = [], seen = '';
    eq.forEach(function (pt, i) {
      var ym = pt[0].slice(0, 7);
      if (ym !== seen) { seen = ym; marks.push([i, ym]); }
    });
    var every = Math.max(1, Math.ceil(marks.length / Math.max(1, Math.floor((w - pad.l - pad.r) / 64))));
    marks.forEach(function (mk, k) {
      var x = g.X(mk[0]), mo = Number(mk[1].slice(5)), yr = mk[1].slice(0, 4);
      if (k) lines += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + pad.t + '" y2="' + (hgt - pad.b) + '" stroke="#23263a" stroke-width="1"/>';
      if (k % every) return;
      var txt = MON[mo - 1] + (k === 0 || mo === 1 ? ' ' + yr : '');
      if (x > w - pad.r - 44) return;   // no label hard against the right edge
      ticks += '<text class="bx-xl" x="' + (x + (k ? 4 : 0)).toFixed(1) + '" y="' + (hgt - 8) + '">' + esc(txt) + '</text>';
    });

    box.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + hgt + '" preserveAspectRatio="none" role="img" aria-label="Equity curve from ' +
      esc(day(eq[0][0])) + ' to ' + esc(day(last[0])) + ', ending at ' + esc(usd(last[1], true)) + '. Hypothetical backtest: profit and loss added up day by day.">' +
      '<defs><linearGradient id="bx-eq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
      lines +
      '<path d="' + area + '" fill="url(#bx-eq)"/>' +
      '<path d="' + g.d + '" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + g.X(g.n - 1).toFixed(1) + '" cy="' + g.Y(last[1]).toFixed(1) + '" r="3.5" fill="#fff"/>' +
      labels + ticks +
      '</svg>';
    box.dataset.w = w; box.dataset.h = hgt;
  }

  // A card's quick highlights: the record's own display figures, as the Strategy Library
  // table prints them, label over figure. The card carries no label words; the sheet and the Strategy Library keep them.
  function highlights(d) {
    if (d.status !== 'figures' || !d.figures || !d.figures.display) return '';
    var f = d.figures, show = f.display;
    // Three figures in one line; the total profit is written on the chart (spark).
    var ret = retPct(f.net_profit_usd, f.max_drawdown_usd);   // return on drawdown as a percentage
    // A label is written in two parts, so a narrow card can set it on two lines (bots.css). The middle figure is the
    // backtest's net profit over its months, named so: it is no forecast of a month.
    return [[['Return on', 'drawdown'], ret && ret.t, ''], [['Backtest', 'avg month'], show.monthly_profit, tone(f.monthly_profit_usd)],
            [['Win rate'], show.win_rate, '']].filter(function (h) { return h[1]; }).map(function (h) {
      return '<div class="bx-hl-i"><dt>' + h[0].map(function (w) { return '<span>' + esc(w) + '</span>'; }).join(' ') + '</dt><dd' + (h[2] ? ' class="' + h[2] + '"' : '') + '>' + esc(h[1]) + '</dd></div>';
    }).join('');
  }

  // A card's bottom-left pair, labelled, as the record prints them; a strategy without figures shows none.
  function risk(d) {
    if (d.status !== 'figures' || !d.figures || !d.figures.display) return '';
    var show = d.figures.display;
    return [['Max drawdown', show.max_drawdown_usd], ['Profit factor', pf2(d.figures)]].filter(function (h) { return h[1]; }).map(function (h) {
      return '<span class="bx-risk-i">' + esc(h[0]) + ' <b>' + esc(h[1]) + '</b></span>';
    }).join('');
  }

  // A card's equity chart. The line runs through every turning point
  // inside every day (the record's day_paths, each day's path added to the close before it); where a record's paths do not
  // match its days, the daily closes alone. Faint dollar gridlines labelled on the right ($0 dashed), month names along the
  // bottom, a dot at the last point, a soft green fill. It is drawn at the box's own width and 230/600 of it high, so it is
  // never stretched and its words keep their size. The total profit is written inside it, top left on every card (under a
  // coming-soon card's mark, which sits there too), a size smaller where the line would cross it.
  function cardPoints(d) {
    var eq = d.equity, dp = d.day_paths, pts = [[0, 0]], base = 0, ok = Array.isArray(dp) && dp.length === eq.length;
    if (ok) {
      for (var i = 0; i < eq.length && ok; i++) {
        var path = dp[i], k = path && path.length;
        if (!k || Math.abs(base + Number(path[k - 1]) - Number(eq[i][1])) > 0.01) { ok = false; break; }
        for (var j = 0; j < k; j++) pts.push([i + (j + 1) / k, base + Number(path[j])]);
        base = Number(eq[i][1]);
      }
    }
    if (!ok) pts = [[0, 0]].concat(eq.map(function (e, i) { return [i + 1, Number(e[1])]; }));
    return pts;
  }
  function niceStep(span, n) {
    var raw = (span || 1) / n, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), ms = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < ms.length; i++) if (ms[i] * p >= raw) return ms[i] * p;
    return 10 * p;
  }
  function kWords(v) {
    if (Math.abs(v) < 0.5) return '$0';
    var a = Math.abs(v) / 1000, s = Math.abs(a - Math.round(a)) < 1e-9 ? String(Math.round(a)) : String(Math.round(a * 10) / 10);
    return (v < 0 ? '\u2212' : '') + '$' + s + 'k';
  }
  function spark(el, d, isSoonCard) {
    var mark = isSoonCard ? '<span class="bx-cs">Coming soon</span>' : '';
    if (d.status !== 'figures' || !d.equity || !d.equity.length) {
      el.innerHTML = mark + (d.status === 'figures' ? '' : '<span class="bx-spark-none">No figures published yet</span>');
      el.classList.add('is-none');   // no chart: the box keeps no room for one (bots.css)
      return;
    }
    var W = Math.round((el.getBoundingClientRect().width - el.clientLeft * 2) * 100) / 100;   // the box's exact width
    if (!(W > 60)) return;
    if (Number(el.dataset.w) === W) return;
    el.dataset.w = W;
    var H = Math.round(W * 230 / 600 * 100) / 100, pts = cardPoints(d), n = d.equity.length;
    var lo = 0, hi = 0;
    pts.forEach(function (p) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; });
    var span = (hi - lo) || 1, step = niceStep(span, 4), top = hi + span * .03, bot = lo - span * .05;
    var padR = 46, padT = 10, padB = 20, pw = W - padR, ph = H - padT - padB;
    var X = function (x) { return x / n * pw; }, Y = function (v) { return padT + (top - v) / (top - bot) * ph; };
    var xs = [], ys = [];   // the line's points as they are drawn, kept to place the total (placeTotal)
    var line = 'M' + pts.map(function (p) { var x = X(p[0]).toFixed(1), y = Y(p[1]).toFixed(1); xs.push(Number(x)); ys.push(Number(y)); return x + ',' + y; }).join(' L');
    var area = line + ' L' + X(n).toFixed(1) + ',' + Y(bot).toFixed(1) + ' L0,' + Y(bot).toFixed(1) + ' Z';
    var grid = '';
    for (var k = Math.ceil(bot / step); k * step <= top + 1e-6; k++) {
      var v = k * step, y = Y(v);
      grid += '<line x1="0" x2="' + pw.toFixed(1) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="gl' + (k === 0 ? ' z' : '') + '"/>' +
        '<text x="' + (W - 4) + '" y="' + (y + 3.5).toFixed(1) + '" class="gt" text-anchor="end">' + kWords(v) + '</text>';
    }
    var seen = {}, ticks = '';
    d.equity.forEach(function (e, i) {
      var m = Number(String(e[0]).slice(5, 7));
      if (!seen[m]) { seen[m] = 1; if ((m - 1) % 2 === 0) ticks += '<text x="' + (X(i) + 2).toFixed(1) + '" y="' + (H - 6) + '" class="gt">' + MON[m - 1] + '</text>'; }
    });
    var last = pts[pts.length - 1], ex = X(last[0]).toFixed(1), ey = Y(last[1]).toFixed(1), id = 'bxg-' + el.getAttribute('data-spark');
    var f = d.figures || {}, net = f.display && f.display.net_profit;
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34c27a" stop-opacity=".32"/><stop offset="1" stop-color="#34c27a" stop-opacity="0"/></linearGradient></defs>' +
      grid + ticks + '<path d="' + area + '" fill="url(#' + id + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="#3fd88a" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="4" fill="#3fd88a"/><circle cx="' + ex + '" cy="' + ey + '" r="8" fill="#3fd88a" fill-opacity=".2"/></svg>' +
      (net ? '<div class="bx-spark-tp"><span>Net profit</span><b class="' + tone(f.net_profit_usd) + '">' + esc(net) + '</b></div>' : '') + mark;
    el.classList.toggle('has-cs', !!isSoonCard);
    var tp = $('.bx-spark-tp', el);
    el._line = tp && !fontsIn ? [xs, ys, W] : null;   // kept only until the page's fonts are in (below)
    if (tp) placeTotal(el.firstChild, tp, xs, ys, W);
  }
  // How much of the line, in px of its length, lies inside a box (x0, y0 to x1, y1, in the chart's own units). It is worked
  // out from the line's own points, never asked of the drawing: every segment is cut to the box, so a long segment that
  // crosses the box with no point inside it counts too.
  function crossing(xs, ys, x0, y0, x1, y1) {
    var sum = 0;
    for (var i = 1; i < xs.length; i++) {
      var ax = xs[i - 1], ay = ys[i - 1], bx = xs[i], by = ys[i];
      if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) continue;
      var dx = bx - ax, dy = by - ay, t0 = 0, t1 = 1, p = [-dx, dx, -dy, dy], q = [ax - x0, x1 - ax, ay - y0, y1 - ay], out = false;
      for (var k = 0; k < 4 && !out; k++) {
        if (p[k] === 0) { if (q[k] < 0) out = true; continue; }
        var r = q[k] / p[k];
        if (p[k] < 0) { if (r > t1) out = true; else if (r > t0) t0 = r; }
        else { if (r < t0) out = true; else if (r < t1) t1 = r; }
      }
      if (!out && t1 > t0) sum += (t1 - t0) * Math.sqrt(dx * dx + dy * dy);
    }
    return sum;
  }
  // The total's size, always in the same corner: the first of the two where no part of the line comes within 3px of it,
  // else the one the line crosses least. Each try reads the label's box once; the line itself is the points spark() drew.
  function placeTotal(svg, tp, xs, ys, W) {
    var o = svg && svg.getBoundingClientRect(), k = o && o.width > 0 ? W / o.width : 0;
    if (!k) return;
    var ways = ['is-top', 'is-sm is-top'], best = null;
    for (var i = 0; i < ways.length; i++) {
      tp.className = 'bx-spark-tp' + (ways[i] ? ' ' + ways[i] : '');
      var r = tp.getBoundingClientRect();
      var c = crossing(xs, ys, (r.left - o.left) * k - 3, (r.top - o.top) * k - 3, (r.right - o.left) * k + 3, (r.bottom - o.top) * k + 3);
      if (!(c > 0.01)) return;
      if (!best || c < best[1]) best = [ways[i], c];
    }
    tp.className = 'bx-spark-tp' + (best[0] ? ' ' + best[0] : '');
  }
  // A card's chart is drawn, and its record fetched, only when the card comes near the screen (cardNear: 800px above
  // or below it), so the page neither downloads nor draws a chart nobody has scrolled to. Until then the card shows
  // its figures from the catalog and its chart box keeps the chart's room (bots.css), so nothing moves when it is drawn.
  // A chart whose box changes width (a window resize, a rotation) is drawn again only while its card is near the screen,
  // a moment after the last change; one that is far is drawn again when it next comes near.
  function cardFill(slug, d) {     // the card's figures as the record prints them (the same as the catalog's)
    var hl = $('[data-hl="' + slug + '"]'), rk = $('[data-risk="' + slug + '"]'), a = highlights(d), b = risk(d);
    if (hl && hl.innerHTML !== a) hl.innerHTML = a;
    if (rk && rk.innerHTML !== b) rk.innerHTML = b;
  }
  function cardDraw(el) {
    var slug = el.getAttribute('data-spark');
    if (docs[slug]) { spark(el, docs[slug], !!soon[slug]); return; }
    if (el._asked) return;
    el._asked = true;
    getDoc(slug).then(function (d) {
      cardFill(slug, d);
      spark(el, d, !!soon[slug]);
      if (cardWatch) cardWatch.observe(el);
      land();
    }, function () { el._asked = false; /* the card still reads without its record; it is asked for again when next near */ });
  }
  // A total placed before the page's fonts arrived was measured in the fallback font; once they are in, each chart
  // already drawn has its total placed again, at its real size.
  var fontsIn = !(document.fonts && document.fonts.ready);
  if (!fontsIn) document.fonts.ready.then(function () {
    fontsIn = true;
    $$('.bx-spark[data-spark]').forEach(function (el) {
      var tp = $('.bx-spark-tp', el), g = el._line;
      el._line = null;
      if (tp && g) placeTotal(el.firstChild, tp, g[0], g[1], g[2]);
    });
  });
  var cardLate = [], cardTimer;
  var cardWatch = window.ResizeObserver ? new ResizeObserver(function (es) {
    es.forEach(function (e) { if (e.target._near && cardLate.indexOf(e.target) < 0) cardLate.push(e.target); });
    clearTimeout(cardTimer);
    cardTimer = setTimeout(function () { cardLate.splice(0).forEach(function (el) { if (el._near) cardDraw(el); }); }, 150);
  }) : null;
  var cardNear = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target._near = e.isIntersecting; if (e.isIntersecting) cardDraw(e.target); });
  }, { rootMargin: '800px 0px' }) : null;

  // Redraw the chart whenever its box changes size (window, rotation, the bar taking a second row).
  function redraw() {
    var box = $('#bx-chart');
    if (!box || !openSlug || !docs[openSlug] || docs[openSlug].status !== 'figures') return;
    if (Number(box.dataset.w) === Math.max(220, Math.round(box.clientWidth - 20)) && Number(box.dataset.h) === Math.max(120, Math.round(box.clientHeight - 12))) return;
    drawChart(box, docs[openSlug].equity);
  }
  var chartWatch = window.ResizeObserver ? new ResizeObserver(redraw) : null;
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redraw, 120);
  });


  /* ---------- the Top strategies block ---------- */
  // Two boards from the catalog's leaders (data/catalog.js; the records tool writes them by the leaderboard's own rule):
  // the newest week in the records and the last full month, three lines each. A line is the strategy's name in its
  // lettering, its return on drawdown for the period (the period's profit over the record's max drawdown, printed as
  // the leaderboard prints it) and the period's profit; it opens the strategy. A week's line whose record stops before
  // the week's Friday says so. Both labels begin with "Backtest", so neither board reads as a live feed: the week's is
  // "Backtest · latest week"; the month's follows the calendar in New York, "Backtest · last month" while the board's
  // month is the month before this one, else "Backtest · latest full month". Nothing is typed here; a board with no
  // line is taken away, and with no board the section is.
  // Under each name stands its instrument's code in small letters, in the instrument's colour;
  // a week's line that stops early says so beside it.
  // Each line also carries three figures of the strategy's full backtest: its max
  // drawdown, its win rate and its profit factor, as the strategy's own card prints them; a dash for one the record
  // does not hold. bots.css sets them by the board's width: a labelled line of their own on a narrow board, a column
  // each under the board's row of column labels (index.html, .bx-tb-c) on a wide one. The note under the boards says
  // they are the full backtest's; the return and the profit are the period's.
  (function () {
    var box = $('#bx-top'), L = CAT.leaders;
    if (!box) return;
    var bySlug = {};
    (CAT.strategies || []).forEach(function (s) { if (s && s.slug) bySlug[s.slug] = s; });
    function isDay(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d)); }
    function shortDay(d) { return MON[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8)); }
    function daySpan(a, b) {        // "Dec 14–18, 2026", "Nov 30 – Dec 4, 2026"
      return (a.slice(0, 7) === b.slice(0, 7) ? shortDay(a) + '\u2013' + Number(b.slice(8)) : shortDay(a) + ' \u2013 ' + shortDay(b)) + ', ' + b.slice(0, 4);
    }
    function addDays(d, n) { return new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n)).toISOString().slice(0, 10); }
    var today = '';
    try { today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { /* an older browser */ }
    if (!isDay(today)) today = '';
    // the leaderboard's own figures: a whole percent with a thousands separator, and the profit with its sign and cents
    function pct(p) { var r = Math.round(Math.abs(p)); return (p < 0 && r > 0 ? MINUS : '') + r.toLocaleString('en-US') + '%'; }
    // one figure of the record: read out under its full name, shown after its short label where the board has no row
    // of column labels (bots.css)
    function stat(key, full, short, val) {
      return '<span class="bx-tr-q" data-q="' + key + '"><span class="bx-vh">, ' + full + ' </span>' +
        '<span class="bx-tr-ql" aria-hidden="true">' + short + '</span>' +
        '<b>' + (val ? esc(val) : '<span aria-hidden="true">\u2014</span><span class="bx-vh">not published</span>') + '</b></span>';
    }
    function lines(b, kind) {
      return ((b && b.rows) || []).slice(0, 3).map(function (r, i) {
        var s = bySlug[r.slug], f = FIGS[r.slug];
        if (!s || typeof r.pnl_usd !== 'number' || !isFinite(r.pnl_usd)) return '';
        var dd = f && typeof f.max_drawdown_usd === 'number' && f.max_drawdown_usd > 0 ? f.max_drawdown_usd : null;
        var p = dd ? r.pnl_usd / dd * 100 : null, c = Math.round(r.pnl_usd * 100);
        var part = [isDay(r.from) ? 'from ' + shortDay(r.from) : '', isDay(r.to) ? 'to ' + shortDay(r.to) : ''].filter(Boolean).join(' ');
        var mk = marketCode(s) || '', mkey = MKT[String(mk).toUpperCase()];
        var fd = (f && f.display) || {}, ddT = fd.max_drawdown_usd || (dd ? usd(dd) : ''), wrT = fd.win_rate || '';
        return '<li class="bx-tr" data-r="' + (i + 1) + '"><a class="bx-tr-a" href="#' + esc(s.slug) + '">' +
          '<span class="bx-tr-k"><span class="bx-vh">Place </span>' + (i + 1) + '<span class="bx-vh">: </span></span>' +
          '<span class="bx-tr-n">' + nameSpan(s) + '</span>' + (mk || part ? '<span class="bx-tr-m">' +
            (mk ? '<span class="bx-tr-mk"' + (mkey ? ' style="--mc:var(--' + mkey + ')"' : '') + '><span class="bx-vh">, </span>' + esc(mk) + '</span>' : '') +
            (part ? '<span class="bx-tr-e">' + esc(part) + '</span>' : '') + '</span>' : '') +
          '<span class="bx-tr-v' + (p === null ? '' : ' ' + tone(c)) + '"><span class="bx-vh">, return on drawdown </span>' +
          (p === null ? '<span aria-hidden="true">\u2014</span><span class="bx-vh">no drawdown stated</span>' : pct(p)) + '<small aria-hidden="true">RoDD</small></span>' +
          '<span class="bx-tr-p ' + tone(c) + '"><span class="bx-vh">, profit </span>' + usd(r.pnl_usd, c > 0) + '</span>' +
          '<span class="bx-tr-s">' + stat('dd', 'max drawdown', 'Max DD', ddT) + stat('wr', 'win rate', 'Win rate', wrT) +
            stat('pf', 'profit factor', 'PF', pf2(f)) + '<span class="bx-vh"> (full backtest)</span></span>' +
          '</a></li>';
      }).join('');
    }
    var shown = 0;
    $$('.bx-tb', box).forEach(function (el) {
      var kind = el.getAttribute('data-board'), b = L && L[kind], html = lines(b, kind), k = $('.bx-tb-k', el), d = $('.bx-tb-d', el);
      var ok = !!html && (kind === 'week' ? isDay(b.from) && isDay(b.to) : /^\d{4}-(0[1-9]|1[0-2])$/.test(String(b.month)));
      if (!ok) { el.hidden = true; return; }
      shown++;
      $('.bx-tb-l', el).innerHTML = html;
      if (kind === 'week') {
        k.textContent = 'Backtest \u00b7 latest week';
        d.textContent = daySpan(b.from, b.to);
      } else {
        var before = today ? addDays(today.slice(0, 8) + '01', -1).slice(0, 7) : '';
        k.textContent = b.month === before ? 'Backtest \u00b7 last month' : 'Backtest \u00b7 latest full month';
        d.textContent = MONTHS[Number(b.month.slice(5)) - 1] + ' ' + b.month.slice(0, 4);
      }
    });
    if (!shown) box.hidden = true;
    else if (shown === 1) box.setAttribute('data-one', '');
    // The note's sentence on RoDD (#rodd-top) with the first line's own two figures; its written words stand without them
    ['week', 'month'].some(function (kind) {
      var b = L && L[kind], r0 = b && b.rows && b.rows[0], f = r0 && FIGS[r0.slug], el = $('#rodd-top');
      var n = f && f.max_drawdown_usd > 0 && typeof r0.pnl_usd === 'number' ? Math.round(r0.pnl_usd / f.max_drawdown_usd * 100) : 0;
      if (!el || !(n > 0) || !$('.bx-tb[data-board="' + kind + '"] .bx-tr', box)) return false;
      el.textContent = n.toLocaleString('en-US') + '% RoDD does not mean an account grew ' + n.toLocaleString('en-US') + '%. It means the backtest\'s profit that ' + kind + ' was ' +
        (n / 100).toFixed(2) + ' times the strategy\'s biggest drop in the whole test.';
      return true;
    });
    // Under the week's lines, the lowest result of the same week among every record on this page (data/months.js, w). It
    // is shown only when each of those records has its entry and the entry is of the same test, so it never names a wrong one.
    var lowEl = $('#week-low');
    if (lowEl && L && L.week && isDay(L.week.from)) lib('months.js', 'AFT_BOTS_MONTHS').then(function (M) {
      var std = (M && M.std) || {}, low = null;
      var same = Object.keys(names).every(function (slug) {
        var f = FIGS[slug], m = std[slug], w = m && m.w;
        if (!f) return true;
        if (!m || !m.t || m.t[1] !== f.window_to || m.t[2] !== f.run_date) return false;
        if (w && w[0] === L.week.from && typeof w[2] === 'number' && (!low || w[2] < low.v)) low = { slug: slug, v: w[2] };
        return true;
      });
      if (!same || !low) { lowEl.hidden = true; return; }
      lowEl.innerHTML = (low.v < 0 ? 'Worst' : 'Lowest') + ' of the week: <a href="#' + low.slug + '">' + esc(names[low.slug]) + '</a>, <b class="' + tone(low.v) + '">' + esc(usd(low.v, true)) + '</b>';
    }).catch(function () { lowEl.hidden = true; });
    else if (lowEl) lowEl.hidden = true;
  })();
  // What is on sale and from what price, over the plans (#sale-line): the lowest price of a released strategy with its own
  // checkout, then each open plan's.
  (function () {
    var el = $('#sale-line'), own = CFG.strategyCheckout || {}, low = 0;
    if (!el) return;
    named.forEach(function (s) { if (!isSoon(s) && typeof s.price === 'number' && s.price > 0 && own[s.slug] && (!low || s.price < low)) low = s.price; });
    var parts = (low ? ['one strategy from ' + dollars(low) + ' a month'] : []).concat(ladder.filter(function (p) { return !CLOSED[p.id] && p.price && checkoutLink(p.id); })
      .map(function (p) { return p.name + ' at ' + dollars(p.price); }));
    if (parts.length) { el.textContent = 'On sale today: ' + parts.join(', ') + '.'; el.hidden = false; }
  })();
  // The other companies' prices in "What it costs to run" (bots-config.js otherCosts), in whole dollars: one that has
  // cents reads "about". An amount that is not set leaves its line without one; the sum is said, to the nearest ten dollars, only with all three and their day.
  (function () {
    var c = CFG.otherCosts || {}, sum = $('#cost-sum'), all = ['tradingview', 'data', 'crosstrade'];
    function ok(k) { return typeof c[k] === 'number' && c[k] > 0; }
    $$('[data-cost]').forEach(function (el) { var k = el.getAttribute('data-cost'); if (ok(k)) el.textContent = ', ' + (c[k] % 1 ? 'about ' + dollars(Math.round(c[k])) : dollars(c[k])) + ' a month'; });
    if (sum && all.every(ok) && c.checked) sum.textContent = 'TradingView, its data and CrossTrade come to about ' + dollars(Math.round(all.reduce(function (a, k) { return a + c[k]; }, 0) / 10) * 10) + ' a month together, checked ' + c.checked + '. ';
  })();
  // A button that copies the text of another element on the page (the message for a prop firm, #firm-msg)
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button[data-copy-from]') : null, src = b && document.getElementById(b.getAttribute('data-copy-from'));
    if (!src || b.textContent === 'Copied') return;
    var words = b.textContent, said = b.parentNode && $('[role="status"]', b.parentNode), text = src.textContent.trim();
    function done(ok) {
      if (!ok) {            // no clipboard: the message is selected, ready to copy by hand
        var r = document.createRange(), s = window.getSelection && window.getSelection();
        r.selectNodeContents(src);
        if (s) { s.removeAllRanges(); s.addRange(r); }
        if (said) said.textContent = 'The message is selected. Copy it now.';
        return;
      }
      b.textContent = 'Copied';
      if (said) said.textContent = 'Message copied';
      setTimeout(function () { b.textContent = words; if (said) said.textContent = ''; }, 2400);
    }
    function byHand() { var ok = copyOld(text); b.focus({ preventScroll: true }); done(ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, byHand);
    else byHand();
  });


  /* ---------- start ---------- */
  // A name's lightning runs only while the name is on screen; off screen it never strikes (bots.css, .is-off).
  // Names drawn later (the Strategy Library's list, the open strategy's title) are picked up as they arrive.
  if ('IntersectionObserver' in window && 'MutationObserver' in window) {
    // Each lit name that comes on screen takes the least-used of thirteen moments 0.6 s apart in the 7.8 s strike
    // loop (bots.css), in a scattered order, set against the page clock; so no two names on screen strike together.
    var BOLT_AT = [0, 5, 10, 2, 7, 12, 4, 9, 1, 6, 11, 3, 8], boltUse = {};
    var boltIO = new IntersectionObserver(function (es) { es.forEach(function (e) {
      var b = e.target, s = b.getAttribute('data-s');
      if (e.isIntersecting && s === null) {
        s = BOLT_AT[0]; BOLT_AT.forEach(function (m) { if ((boltUse[m] || 0) < (boltUse[s] || 0)) s = m; });
        boltUse[s] = (boltUse[s] || 0) + 1; b.setAttribute('data-s', s);
        b.style.setProperty('--bd', (((s * 0.6 - performance.now() / 1000) % 7.8 + 7.8) % 7.8 - 7.8).toFixed(3) + 's');
      } else if (!e.isIntersecting && s !== null) { boltUse[s]--; b.removeAttribute('data-s'); }
      b.classList.toggle('is-off', !e.isIntersecting);
    }); });
    // the sheen on a lit name is paused the same way while the name is off screen (bots.css, .is-still):
    // each one is a masked animation, and hundreds of them running at once cost the page its smooth scroll. A name
    // starts still and runs once it is seen.
    var sheenIO = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-still', !e.isIntersecting); }); });
    var LIT = '.bx-wm[data-lvl="polished"]:not([data-sw]),.bx-wm[data-lvl="sheen"]:not([data-sw])';
    var watchBolts = function () {
      $$('.bx-bolt:not([data-w])').forEach(function (b) { b.setAttribute('data-w', ''); b.classList.add('is-off'); boltIO.observe(b); });
      $$(LIT).forEach(function (n) { n.setAttribute('data-sw', ''); n.classList.add('is-still'); sheenIO.observe(n); });
    };
    watchBolts();
    new MutationObserver(watchBolts).observe(document.body, { childList: true, subtree: true });
  }
  // Option B (bots.css): with the class bx-ult-holo on the page root, the foil's rainbow edge shifts a little
  // with the pointer on a desktop. Off by default; nothing runs without the class, a fine pointer and motion allowed.
  (function () {
    var root = document.documentElement, fine = window.matchMedia && matchMedia('(pointer: fine)'), still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
    var queued = false, hx = 0, hy = 0;
    function on() { return (root.classList.contains('bx-ult-holo') || document.body.classList.contains('bx-ult-holo')) && fine && fine.matches && !(still && still.matches); }
    document.addEventListener('pointermove', function (e) {
      if (!on()) return;
      hx = Math.max(-1, Math.min(1, e.clientX / innerWidth * 2 - 1)); hy = Math.max(-1, Math.min(1, e.clientY / innerHeight * 2 - 1));
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        $$('.bx-wm[data-bolt]>.bx-bolt').forEach(function (b) { b.style.setProperty('--hx', hx.toFixed(3)); b.style.setProperty('--hy', hy.toFixed(3)); });
      });
    }, { passive: true });
  })();
  window.AFT_BOTS = { named: named, listed: listed, isSoon: isSoon, soonTag: soonTag, plans: plans, ladder: ladder, nameSpan: nameSpan, grade: grade, finish: finish, esc: esc,
    usd: usd, day: day, tone: tone, dollars: dollars, retPct: retPct, priceWords: priceWords, dayWords: dayWords, monthItem: monthItem, dailyCals: dailyCals,
    calcLink: calcLink, span: span, endWords: endWords, hypoFull: HYPO_FULL, dayRule: DAY_RULE, getDoc: getDoc, pf2: pf2, trialDays: TRIAL, trialWords: trialWords, facts: facts,   // the trial (bots-config.js trialDays)
    combines: combines, combCount: combCount, combChip: combChip, insideWords: insideWords,   // combined scripts, for the Library
    dl: dl, tile: tile, recordParts: recordParts, replayPart: replayPart, replayFill: replayFill, hardDays: hardDays, tellHref: tellHref, tellLink: tellLink, eachWay: eachWay, profile: profile, about: aboutHtml, daysCsv: daysCsv, csvName: csvName };   // the record's parts, shared with the Library's card
  // A link from another page to a part of this page (#method, #limits, #about, #how) lands before the strategy cards
  // have their charts; each card then grows and, on a wide screen, pushes that part down the page. Until the reader
  // scrolls, taps or presses a key, the page is put back on that part as the cards fill (once a frame at most).
  var landOn = null, landQueued = false;
  try {
    var landId = decodeURIComponent(location.hash.slice(1));
    if (landId && !Object.prototype.hasOwnProperty.call(names, landId)) landOn = document.getElementById(landId);
  } catch (e) { /* ignore */ }
  var landSize = null;
  function landStop() { landOn = null; if (landSize) { landSize.disconnect(); landSize = null; } }
  function land() {
    if (!landOn || landQueued) return;
    landQueued = true;
    requestAnimationFrame(function () {
      landQueued = false;
      if (landOn && !openSlug) landOn.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }
  if (landOn) {
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, landStop, { passive: true }); });
    window.addEventListener('hashchange', landStop);
    // The page over that part also changes height after the first landing on a phone (the web fonts arrive, the top
    // boards are filled): any change in the main part's height puts the page back on it, as a card's chart does.
    if (window.ResizeObserver && $('#main')) { landSize = new ResizeObserver(land); landSize.observe($('#main')); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(land);
    window.addEventListener('load', land);
  }
  load();
  render();
  if (stratGrid) slugs.forEach(function (slug) {
    var sp = $('[data-spark="' + slug + '"]');
    if (soon[slug] && !hasFigs(soon[slug])) { if (sp) spark(sp, { status: 'none' }, true); return; }
    if (FIGS[slug]) cardFill(slug, { status: 'figures', figures: FIGS[slug] });   // the catalog's figures at once; the record's own when it is read
    if (!sp) return;
    if (cardNear) cardNear.observe(sp); else { sp._near = true; cardDraw(sp); }   // no observer: every chart at load, as before
  });
  route();
})();
