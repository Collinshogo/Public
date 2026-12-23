/* AFT Trading Bots: the Strategies page's table. No tracking of its own and no network call beyond this site's own data files.
   Everything it shows comes from data/catalog.js: the strategies, their grades and prices, and the block of figures that
   the publishing tool writes there from each strategy's data file. Figures are printed as the display strings give them.
   A click on a column heading sorts the table, as in a spreadsheet; a click on a row opens that strategy's card under it.
   The search, the filters, the sort and the open card live in the address, so a link opens the same view.
   This page never uses the full-screen strategy view of bots.js: a link to #slug opens the card in the table instead. */
(function () {
  'use strict';

  var A = window.AFT_BOTS;
  if (!A) return;
  var FIG = (window.AFT_BOTS_CATALOG || {}).figures || {};
  // 2026-12-22: the low drawdown mode records (data/lowdd.js), second records beside the standard ones. With the switch on
  // every figure, filter, sort and card reads them, and a strategy without one is not listed.
  var LD = (window.AFT_BOTS_LOWDD || {}).figures || {};
  var HAS_LD = Object.keys(LD).length > 0;
  var LINKS = (window.AFT_BOTS_CONFIG || {}).strategyCheckout || {};
  var DATA = document.body.dataset.dataBase || '../data/';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = A.esc;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function month(ym) { var p = ym.split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  // The words for Trade frequency. The number (trades per trading day) and the words shown ("3 per day",
  // "4 per week") are worked out once, when the record is published.
  var FREQ = {
    sub: 'average trades taken',
    filter: 'Trade frequency (trades per day)',
    note: 'Trade frequency is the trades taken divided by the trading days in the test, rounded to a whole number. Trading days are the Monday to Friday dates in the tested range, first and last day included. Holidays are not removed. A strategy that averages under one trade a day shows its trades per week (five trading days).'
  };
  var HYPOTHETICAL = 'Every figure here is a hypothetical backtest from TradingView\'s Strategy Tester. A backtest does not represent actual trading.';

  // The columns, in the order they stand. first: the direction of the first click (best first).
  // f: the number in the catalog; d: its printed form; sub: the small line under the heading; note: the note under the table that explains it.
  var COLS = [
    { k: 'name', label: 'Strategy', first: 'asc' },
    { k: 'inst', label: 'Instrument', first: 'asc' },
    { k: 'tier', label: 'Plan', first: 'asc' },
    { k: 'rod', label: 'Return on drawdown', first: 'desc', f: 'rodd_pct', d: 'rodd_pct' },   // net profit / max drawdown, a percentage
    { k: 'np', label: 'Net profit', first: 'desc', f: 'net_profit_usd', d: 'net_profit' },
    { k: 'mp', label: 'Monthly profit', first: 'desc', f: 'monthly_profit_usd', d: 'monthly_profit', sub: 'average per month', note: 'hyp-note' },
    { k: 'pf', label: 'Profit factor', first: 'desc', f: 'profit_factor', d: 'profit_factor' },
    { k: 'fq', label: 'Trade frequency', first: 'desc', f: 'trade_frequency', d: 'trade_frequency', sub: FREQ.sub, note: 'freq-note' },
    { k: 'dd', label: 'Max drawdown', first: 'asc', f: 'max_drawdown_usd', d: 'max_drawdown_usd' },
    { k: 'wr', label: 'Win rate', first: 'desc', f: 'win_rate_pct', d: 'win_rate' },
    { k: 'price', label: 'Price', first: 'desc' }
  ];
  var RANGES = [
    { k: 'pf', label: 'Profit factor', f: 'profit_factor' },
    { k: 'fq', label: FREQ.filter, f: 'trade_frequency' },
    { k: 'dd', label: 'Max drawdown ($)', f: 'max_drawdown_usd' },
    { k: 'rod', label: 'Return on drawdown (%)', f: 'rodd_pct' },
    { k: 'np', label: 'Net profit ($)', f: 'net_profit_usd' }
  ];
  function col(k) { return COLS.filter(function (c) { return c.k === k; })[0]; }

  /* ---------- the rows' data ---------- */
  // A strategy whose tier is not set has no grade (g: null).
  // Each row's figures gain its return on drawdown as a percentage (rodd_pct, and its printed form), worked out
  // from the record's own net profit and max drawdown; the catalog's figures themselves are not changed.
  function withReturn(f) {
    if (!f) return null;
    var ret = A.retPct(f.net_profit_usd, f.max_drawdown_usd), g = {}, k;
    for (k in f) if (Object.prototype.hasOwnProperty.call(f, k)) g[k] = f[k];
    g.display = {};
    for (k in (f.display || {})) if (Object.prototype.hasOwnProperty.call(f.display, k)) g.display[k] = f.display[k];
    g.rodd_pct = ret ? ret.v : null;
    if (ret) g.display.rodd_pct = ret.t;
    return g;
  }
  var all = A.listed.map(function (s) {
    return { s: s, fs: withReturn(FIG[s.slug]), fl: withReturn(LD[s.slug]), g: A.grade(s.tier), price: !A.isSoon(s) && num(s.price) !== null && s.price > 0 ? s.price : null };   // no price of its own for a coming-soon build
  });
  // r.f is the record the view shows: the standard one, or the low drawdown one while the switch is on (setMode).
  function setMode() { all.forEach(function (r) { r.f = st.ld ? r.fl : r.fs; }); }
  var bySlug = {};
  all.forEach(function (r) { bySlug[r.s.slug] = r; });
  var NOT_SET = 'none';
  var anyUnset = all.some(function (r) { return r.g === null; });
  var markets = all.map(function (r) { return r.s.chip; }).filter(function (m, i, l) { return m && l.indexOf(m) === i; }).sort();

  /* ---------- the view: read from the address, written back to it ---------- */
  var st = { q: '', market: '', grade: '', sort: 'tier', dir: 'asc', r: {}, open: '', ld: false };
  function hashSlug() {
    var h = '';
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* ignore */ }
    return Object.prototype.hasOwnProperty.call(bySlug, h) ? h : '';
  }
  function fromAddress() {
    var u = new URLSearchParams(location.search);
    st.q = u.get('q') || '';
    st.ld = HAS_LD && u.get('mode') === 'low';
    st.market = markets.indexOf(u.get('market')) >= 0 ? u.get('market') : '';
    var g = u.get('grade') || '';
    st.grade = (g === NOT_SET && anyUnset) || (/^[1-9]$/.test(g) && Number(g) <= A.ladder.length) ? g : '';
    st.sort = col(u.get('sort')) ? u.get('sort') : 'tier';
    st.dir = u.get('dir') === 'asc' || u.get('dir') === 'desc' ? u.get('dir') : col(st.sort).first;
    RANGES.forEach(function (c) {
      ['min', 'max'].forEach(function (e) {
        var v = u.get(c.k + '_' + e);
        st.r[c.k + '_' + e] = v !== null && v !== '' && isFinite(Number(v)) ? v : '';
      });
    });
  }
  // replaceState fires no hashchange, so bots.js does not react to the #slug written here.
  function toAddress() {
    var u = new URLSearchParams();
    if (st.ld) u.set('mode', 'low');
    if (st.q) u.set('q', st.q);
    if (st.market) u.set('market', st.market);
    if (st.grade) u.set('grade', st.grade);
    Object.keys(st.r).forEach(function (k) { if (st.r[k] !== '') u.set(k, st.r[k]); });
    if (st.sort !== 'tier') u.set('sort', st.sort);
    if (st.dir !== col(st.sort).first) u.set('dir', st.dir);
    var qs = u.toString();
    var hash = st.open ? '#' + st.open : (hashSlug() ? '' : location.hash);
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + hash);
  }

  /* ---------- the filter panel ---------- */
  var body = $('#f-body');
  function options(list) {
    return list.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('');
  }
  // A grade is shown as the plan it comes in (grade 1 the top plan), never as "Tier n"
  function planOf(g) { var p = A.ladder[A.ladder.length - g]; return p ? p.name : 'Plan not set'; }
  function field(id, label, list) {
    return '<label class="bx-fld"><span>' + esc(label) + '</span><select id="' + id + '">' + options(list) + '</select></label>';
  }
  body.innerHTML =
    field('f-market', 'Instrument', [['', 'All instruments']].concat(markets.map(function (m) { return [m, m]; }))) +
    field('f-grade', 'Plan', [['', 'All plans']].concat(A.ladder.map(function (p, i) { return [String(i + 1), planOf(i + 1)]; }), anyUnset ? [[NOT_SET, 'Not set']] : [])) +
    RANGES.map(function (c) {
      return '<fieldset class="bx-rng"><legend>' + esc(c.label) + '</legend>' +
        '<input type="number" step="any" inputmode="decimal" id="f-' + c.k + '_min" placeholder="Min" aria-label="' + esc(c.label) + ', minimum">' +
        '<input type="number" step="any" inputmode="decimal" id="f-' + c.k + '_max" placeholder="Max" aria-label="' + esc(c.label) + ', maximum">' +
        '</fieldset>';
    }).join('');

  function toPanel() {
    $('#q').value = st.q;
    $('#ld').checked = st.ld;
    $('#f-market').value = st.market;
    $('#f-grade').value = st.grade;
    Object.keys(st.r).forEach(function (k) { $('#f-' + k).value = st.r[k]; });
  }
  function active() {
    return (st.market ? 1 : 0) + (st.grade ? 1 : 0) + Object.keys(st.r).filter(function (k) { return st.r[k] !== ''; }).length;
  }

  /* ---------- which rows, in which order ---------- */
  // The Trade frequency filter compares the number a buyer reads. A row shown "<n> per day" is that whole
  // number, taken from the record's own words and not rounded again here. A row shown per week (under one a day) is
  // its quotient against a minimum, so a minimum of 1 leaves it out, and 0, the whole trades a day it reads, against a
  // maximum, so a maximum under 1 (or of 0) keeps only those rows. Sorting stays on the quotient.
  function filterValues(f, c) {
    var v = num(f[c.f]);
    if (c.k === 'fq' && v !== null) {
      var words = (f.display && f.display.trade_frequency) || '', m = /^(\d+) per day$/.exec(words);
      if (m) return [Number(m[1]), Number(m[1])];
      if (/^\d+ per week$/.test(words)) return [v, 0];
    }
    return [v, v];
  }
  function passes(r) {
    if (st.ld && !r.fl) return false;
    if (st.q) {
      var hay = (r.s.name + ' ' + (r.s.chip || '') + ' ' + (r.s.market_line || '')).toLowerCase();
      if (hay.indexOf(st.q.trim().toLowerCase()) < 0) return false;
    }
    if (st.market && r.s.chip !== st.market) return false;
    if (st.grade === NOT_SET ? r.g !== null : (st.grade && String(r.g) !== st.grade)) return false;
    return RANGES.every(function (c) {
      var lo = st.r[c.k + '_min'], hi = st.r[c.k + '_max'];
      if (lo === '' && hi === '') return true;
      var v = r.f ? filterValues(r.f, c) : [null];
      if (v[0] === null) return false;           // no figure cannot meet a limit
      return (lo === '' || v[0] >= Number(lo)) && (hi === '' || v[1] <= Number(hi));
    });
  }
  function value(r, k) {
    if (k === 'name') return r.s.name.toLowerCase();
    if (k === 'inst') return r.s.chip ? String(r.s.chip).toLowerCase() : null;
    if (k === 'tier') return r.g;
    if (k === 'price') return r.price;
    return r.f ? num(r.f[col(k).f]) : null;
  }
  // A row with no value goes last in either direction.
  function rank(x, y, dir) {
    if (x === null || y === null) return x === y ? 0 : (x === null ? 1 : -1);
    if (x === y) return 0;
    var c = typeof x === 'string' ? x.localeCompare(y) : (x < y ? -1 : 1);
    return dir === 'asc' ? c : -c;
  }
  function byName(a, b) { return a.s.name.localeCompare(b.s.name); }
  // The default order: by tier, and inside a tier by return on drawdown, highest first; rows with no figures follow in name order.
  // (the order is unchanged; it reads the catalog's return_on_drawdown, the same order as the percentage shown.)
  function rodOf(r) { return r.f ? num(r.f.return_on_drawdown) : null; }
  function order(a, b) {
    if (st.sort === 'tier') return rank(a.g, b.g, st.dir) || rank(rodOf(a), rodOf(b), 'desc') || byName(a, b);
    return rank(value(a, st.sort), value(b, st.sort), st.dir) || byName(a, b);
  }

  /* ---------- drawing the table ---------- */
  var NONE = '<span aria-hidden="true">–</span><span class="bx-vh">Not published yet</span>';
  function cell(r, c) {
    var shown = c.k === 'pf' ? A.pf2(r.f) : r.f && r.f.display && r.f.display[c.d];   // profit factor with two decimals
    return '<td class="bx-c-' + c.k + (shown && (c.k === 'np' || c.k === 'mp') ? ' ' + A.tone(r.f[c.f]) : '') + '">' + (shown ? esc(shown) : NONE) + '</td>';
  }
  // A line that cart.js gives an "Add to cart" button keeps the button's room from the start (cart.css .crt-slot),
  // so the line does not grow when the button arrives. The test is cart.js's sellable(): a released, named strategy with a
  // price and its own Whop checkout link.
  function slot(r) {
    return r.s.named === true && !A.isSoon(r.s) && r.price !== null &&
      /^https:\/\/whop\.com\/checkout\/plan_[A-Za-z0-9]+\/?$/.test(String(LINKS[r.s.slug] || ''));
  }
  // A released strategy's free trial, read before its price: "14 days free, then $347 a month" (bots-config.js trialDays)
  function trialHead(r) { return A.trialDays && r.price !== null && !A.isSoon(r.s) ? '<span class="bx-r-trial">' + A.trialDays + ' days free, then</span> ' : ''; }
  function rowHtml(r) {
    var s = r.s;
    return '<tr class="bx-row" data-slug="' + esc(s.slug) + '">' +
      '<th scope="row" class="bx-c-name"><button type="button" class="bx-r-open" aria-expanded="false">' + '<span class="bx-r-id">' + A.nameSpan(s) + '<span class="bx-r-sub">' + (s.chip ? esc(s.chip) + ' ' : '') + (r.g === null ? 'Plan not set' : '<span class="bx-tier" data-lvl="' + A.finish(s.tier) + '">' + esc(planOf(r.g)) + '</span>') + '</span></span><span class="bx-r-chev" aria-hidden="true">›</span></button></th>' +
      '<td class="bx-c-inst">' + (s.chip ? esc(s.chip) : NONE) + '</td>' +
      '<td class="bx-c-tier"><span class="bx-tier" data-lvl="' + A.finish(s.tier) + '">' + (r.g === null ? 'Plan not set' : esc(planOf(r.g))) + '</span></td>' +
      COLS.filter(function (c) { return c.f; }).map(function (c) { return cell(r, c); }).join('') +
      '<td class="bx-c-price">' + (r.price !== null ? trialHead(r) + '<b>' + esc(A.dollars(r.price)) + '</b> <small>a month</small>' + (slot(r) ? '<span class="crt-slot" aria-hidden="true"></span>' : '') : '<span class="is-none">' + (A.isSoon(s) ? 'Coming soon' : 'Price at release') + '</span>') + '</td>' +
      '</tr>';
  }
  $('#t-head').innerHTML = '<tr>' + COLS.map(function (c) {
    return '<th scope="col" class="bx-h-' + c.k + '" data-k="' + c.k + '"><button type="button" data-sort="' + c.k + '"' + (c.note ? ' aria-describedby="' + c.note + '"' : '') + '>' +
      '<span class="bx-h-t">' + esc(c.label) + '<span class="bx-arrow" aria-hidden="true"></span></span>' + (c.sub ? '<small>' + esc(c.sub) + '</small>' : '') + '</button>' +
      (c.k === 'name' ? '<span class="bx-h-more"><button type="button" data-sort="inst">Instrument<span class="bx-arrow" aria-hidden="true"></span></button><button type="button" data-sort="tier">Plan<span class="bx-arrow" aria-hidden="true"></span></button></span>' : '') + '</th>';
  }).join('') + '</tr>';
  $('#freq-note').textContent = FREQ.note;
  // The date line above the table: the strategies' first days, their last days and the latest test run, all from the
  // catalog's figures; the year is said once when every date shares it. Where the last days differ the line says so in
  // a sentence of its own ("End dates run from Nov 26 to Dec 18, 2026 by strategy"; bots.js endWords).
  // 2026-12-22: the dates of the records the view shows (the low drawdown ones while the switch is on)
  function isos(key) {
    var src = st.ld ? LD : FIG;
    return Object.keys(src).map(function (k) { return src[k] && src[k][key]; })
      .filter(function (d) { return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d); });
  }
  function asOf() {
    var froms = isos('window_from'), tos = isos('window_to'), runs = isos('run_date').sort();
    $('#as-of-win').textContent = '';
    $('#as-of-upd').textContent = '';
    if (froms.length && tos.length) {
      var wFrom = A.span(froms), wTo = A.span(tos), ends = A.endWords ? A.endWords(tos) : '';
      if (ends) {
        $('#as-of-win').textContent = ' from ' + wFrom + '. End dates ' + (ends.indexOf(' or ') < 0 ? 'run from ' : 'are ') + ends + ' by strategy';
      } else {
        if (wFrom.slice(-6) === wTo.slice(-6) && wFrom.indexOf('–') < 0) wFrom = wFrom.slice(0, -6);
        $('#as-of-win').textContent = ', ' + wFrom + ' to ' + wTo;
      }
    }
    if (runs.length) $('#as-of-upd').textContent = ' Last test run ' + A.day(runs[runs.length - 1]) + '.';
  }
  function headState() {
    $$('#t-head th').forEach(function (th) {
      var on = th.dataset.k === st.sort;
      th.setAttribute('aria-sort', on ? (st.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.classList.toggle('is-on', on);
      $('.bx-arrow', th).textContent = on ? (st.dir === 'asc' ? ' ↑' : ' ↓') : '';
    });
    $$('#t-head .bx-h-more button').forEach(function (b) {
      var on = b.dataset.sort === st.sort;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      $('.bx-arrow', b).textContent = on ? (st.dir === 'asc' ? ' ↑' : ' ↓') : '';
    });
  }
  function draw() {
    setMode();
    document.body.classList.toggle('bx-ld-on', st.ld);
    $('#ld-note').hidden = !st.ld;
    asOf();
    var list = all.filter(passes).sort(order);
    if (st.open && !list.some(function (r) { return r.s.slug === st.open; })) st.open = '';
    $('#rows').innerHTML = list.map(rowHtml).join('');
    $('#table-frame').hidden = !list.length;
    $('#swipe').hidden = !list.length;
    $('#table-notes').hidden = !list.length;
    $('#empty').hidden = !!list.length;
    $('#dash-note').hidden = !list.some(function (r) { return !r.f || (r.price === null && !A.isSoon(r.s)); });
    // The count says how many are coming soon, so no number reads as strategies available today.
    var pool = st.ld ? all.filter(function (r) { return r.fl; }) : all;
    var soonAll = pool.filter(function (r) { return A.isSoon(r.s); }).length, soonIn = list.filter(function (r) { return A.isSoon(r.s); }).length;
    function strats(n) { return n + (n === 1 ? ' strategy' : ' strategies'); }
    $('#count').textContent = (!soonAll
      ? (list.length === pool.length ? strats(pool.length) : 'Showing ' + list.length + ' of ' + strats(pool.length))
      : (list.length === pool.length ? strats(pool.length - soonAll) + ' and ' + soonAll + ' coming soon'
        : 'Showing ' + list.length + ' of ' + pool.length + ': ' + strats(list.length - soonIn) + ' and ' + soonIn + ' coming soon')) +
      (st.ld ? ' in low drawdown mode' : '');
    var n = active(), badge = $('#f-n');
    badge.hidden = !n;
    badge.textContent = n ? String(n) : '';
    $('#f-open').setAttribute('aria-label', 'Filter' + (n ? ', ' + n + ' active' : ''));
    headState();
    if (st.open) openCard(st.open);
  }
  function changed() { draw(); toAddress(); }

  /* ---------- the card under a row ---------- */
  var docs = {};
  var chartWatch = window.ResizeObserver ? new ResizeObserver(redraw) : null;
  function getDoc(slug) {
    var key = (st.ld ? 'lowdd/' : '') + slug;
    if (docs[key]) return Promise.resolve(docs[key]);
    return fetch(DATA + key + '.json').then(function (r) {
      if (!r.ok) throw new Error('data file ' + r.status);
      return r.json();
    }).then(function (d) { docs[key] = d; return d; });
  }
  function buyHtml(r) {
    if (A.isSoon(r.s)) return '';   // a coming-soon strategy has no buy button and no "Opening soon"
    var link = LINKS[r.s.slug];
    return r.price !== null && typeof link === 'string' && /^https:\/\//.test(link)
      ? '<a class="btn bx-btn-red bx-r-btn" href="' + esc(link) + '" rel="noopener">Buy ' + esc(r.s.name) + '</a>'
      : '<span class="btn btn-ghost bx-r-btn" role="button" aria-disabled="true">Opening soon</span>';
  }
  // 2026-12-14: the strategy's own buying facts (what one script contains, the script that already holds it, the least
  // TradingView plan), over its trial line and button. Nothing is printed for a strategy without such a fact.
  // 2026-12-22: the list is always in the card (hidden while it is empty), because the record adds its profile line at
  // the top once it has loaded (profileLine); the catalog's about lines, when an entry has them, stand over it.
  function factsHtml(s) {
    var f = A.facts ? A.facts(s) : [];
    return (A.about ? A.about(s) : '') + '<ul class="bx-c-facts"' + (f.length ? '' : ' hidden') + '>' + f.map(function (x) { return '<li>' + esc(x.line) + '</li>'; }).join('') + '</ul>';
  }
  function profileLine(card, d) {
    var ul = $('.bx-c-facts', card), words = A.profile ? A.profile(d) : '';
    if (!ul || !words) return;
    ul.insertAdjacentHTML('afterbegin', '<li class="bx-c-prof">Profile: ' + esc(words) + '</li>');
    ul.hidden = false;
  }
  // The strategy's public TradingView page (the catalog's tv_url), over its trial line and its button. Released
  // strategies only: a coming-soon one has no page and no link.
  function tvHtml(s) {
    return !A.isSoon(s) && /^https:\/\/www\.tradingview\.com\/script\//.test(String(s.tv_url))
      ? '<a class="btn btn-ghost bx-r-btn bx-c-tv" href="' + esc(s.tv_url) + '" target="_blank" rel="noopener">See it on TradingView</a>' : '';
  }
  var LD_LINE = 'Low drawdown mode: this is the backtest with the setting \u201cRun in low drawdown mode\u201d on. Tick it at the top of the strategy\u2019s settings before you create the alert.';
  function cardHtml(r) {
    return (st.ld ? '<p class="bx-c-ld">' + esc(LD_LINE) + '</p>' : '') + '<div class="bx-c-rec">' + (r.f ? '<p class="bx-note">Loading…</p>' : '<p class="bx-c-none">No figures published yet</p>') + '</div>' +
      '<p class="bx-c-hyp">' + esc(HYPOTHETICAL) + '</p>' + factsHtml(r.s) +
      (A.isSoon(r.s) ? '' : tvHtml(r.s) + (A.trialWords && A.trialWords(r.price) ? '<p class="bx-c-trial">' + esc(A.trialWords(r.price)) + '</p>' : '') +   // its trial, over its button
        '<div class="bx-c-buy">' + buyHtml(r) + '</div>');
  }
  function kpi(label, val, cls) {
    return '<div class="bx-kpi"><dt>' + esc(label) + '</dt><dd class="' + (cls || '') + '">' + esc(val) + '</dd></div>';
  }
  // The same parts, in the same order, as the open strategy view on the bots page. After the calendars come the test,
  // the hard days and the check (bots.js recordParts), from the record that is shown: in low drawdown mode d is the low
  // drawdown record. The card prints the strategy's own facts itself (factsHtml), so that part is not repeated here.
  function recordHtml(d) {
    var t = d.test, f = d.figures, show = f.display;
    var windowWords = A.day(t.window_from) + ' to ' + A.day(t.window_to);
    // Low drawdown mode shows the figures without the equity curve.
    var hasCurve = !st.ld && d.equity && d.equity.length, hasMonths = d.months && d.months.length;
    var kpiLen = Math.max(show.net_profit.length, show.max_drawdown_usd.length);
    var moWords = hasMonths ? d.months.map(function (m) { return A.usd(m.pnl_usd, true); }) : [];
    var moLen = moWords.reduce(function (a, s) { return Math.max(a, s.length); }, 0);
    var cap = [d.label.text, windowWords];
    if (num(t.start_capital_usd) !== null) cap.push(A.usd(t.start_capital_usd, false, false) + ' start');
    if (t.commission && t.slippage) cap.push('after commission and slippage');
    else if (t.commission) cap.push('after commission');
    // Under the Monthly P&L list: the two latest months by day, the latest on top, drawn by bots.js as in the open strategy view.
    var cals = A.dailyCals(d, 'bxc-' + d.slug);
    var daily = cals ? '<div class="bx-daily"><h3 class="bx-mo-h">Daily P&amp;L</h3>' + cals +
      '<p class="bx-cap bx-daily-n">Each day is the total of the trades closed that day. K is thousands.</p></div>' : '';
    var basis = num(f.trades) !== null && num(f.trading_days) !== null
      ? '<p class="bx-cap">' + esc(f.trades.toLocaleString('en-US') + ' trades over ' + f.trading_days.toLocaleString('en-US') + ' trading days') + '</p>' : '';
    return '<div class="bx-first">' +
      (hasCurve ? '<div class="bx-chart"></div>'
        : (d.overview_image && !st.ld ? '<div class="bx-chart is-image"><img src="' + esc(DATA) + esc(d.overview_image) + '" alt="The Strategy Tester overview for ' + esc(d.name) + ': a hypothetical backtest, ' + esc(windowWords) + '"></div>' : '')) +
      '<dl class="bx-kpis' + (kpiLen >= 15 ? ' is-long is-xlong' : (kpiLen >= 12 ? ' is-long' : '')) + '">' +
        kpi('Net profit', show.net_profit, A.tone(f.net_profit_usd)) +
        kpi('Win rate', show.win_rate) +
        kpi('Profit factor', A.pf2(f)) +
        kpi('Max drawdown', show.max_drawdown_usd) +
      '</dl>' +
      '<p class="bx-cap">' + cap.map(esc).join(' · ') + '</p>' + basis +
      (hasMonths ? '<div class="bx-mo"><h3 class="bx-mo-h">Monthly P&amp;L</h3>' +
        '<ul class="bx-months' + (moLen >= 12 ? ' is-long is-xlong' : (moLen >= 11 ? ' is-long' : '')) + '" aria-label="Monthly P&amp;L" style="--mo-n:' + Math.min(12, d.months.length) + '">' + d.months.map(function (m, i) {
          return A.monthItem(d, m, moWords[i], 'bxc-' + d.slug);
        }).join('') + '</ul></div>' : '') +
      '</div>' + (A.hypoFull || '') + daily +
      (A.recordParts ? '<div class="bx-more">' + A.recordParts(d, (bySlug[d.slug] || {}).s || {}, A.isSoon((bySlug[d.slug] || {}).s)) + '</div>' : '') + A.calcLink(d);
  }
  function closeCard() {
    var det = $('#rows .bx-det');
    if (det) det.parentNode.removeChild(det);
    $$('#rows .bx-row.is-open').forEach(function (tr) {
      var b = $('.bx-r-open', tr);
      tr.classList.remove('is-open');
      b.setAttribute('aria-expanded', 'false');
      b.removeAttribute('aria-controls');
    });
    if (chartWatch) chartWatch.disconnect();
    st.open = '';
  }
  function openCard(slug) {
    closeCard();
    var tr = $('#rows tr[data-slug="' + slug + '"]'), r = bySlug[slug];
    if (!tr || !r) return;
    var b = $('.bx-r-open', tr), id = 'card-' + slug;
    st.open = slug;
    tr.classList.add('is-open');
    b.setAttribute('aria-expanded', 'true');
    b.setAttribute('aria-controls', id);
    tr.insertAdjacentHTML('afterend', '<tr class="bx-det"><td colspan="' + COLS.length + '"><div class="bx-card" id="' + id + '">' + cardHtml(r) + '</div></td></tr>');
    if (!r.f) return;
    getDoc(slug).then(function (d) {
      var card = document.getElementById(id);
      if (!card || st.open !== slug) return;
      $('.bx-c-rec', card).innerHTML = d.status === 'figures' ? recordHtml(d) : '<p class="bx-c-none">No figures published yet</p>';
      if (d.status === 'figures') profileLine(card, d);
      var box = $('.bx-chart:not(.is-image)', card);
      if (box) { drawChart(box, d.equity); if (chartWatch) chartWatch.observe(box); }
    }, function () {
      var card = document.getElementById(id);
      if (card) $('.bx-c-rec', card).innerHTML = '<p class="bx-note">This strategy’s record did not load. Reload the page to try again.</p>';
    });
  }

  /* ---------- the chart: the record's own day-by-day equity, drawn as on the open strategy view ---------- */
  function niceStep(span, want) {
    var raw = span / want, pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / pow;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
  }
  function drawChart(box, eq) {
    if (!box || !eq || !eq.length) return;
    var w = Math.max(220, Math.round(box.clientWidth - 20)), hgt = Math.max(120, Math.round(box.clientHeight - 12));
    var vals = eq.map(function (p) { return p[1]; });
    var lo = Math.min.apply(null, vals.concat([0])), hi = Math.max.apply(null, vals.concat([0]));
    var span = (hi - lo) || 1, step = niceStep(span, hgt < 220 ? 3 : 5), marksY = [], widest = 2;
    for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      var t0 = Math.abs(v) < 1e-9 ? '$0' : A.usd(v, true, false);
      marksY.push([v, t0]);
      widest = Math.max(widest, t0.length);
    }
    var pad = { l: Math.round(widest * 6.4 + 12), r: 8, t: 14, b: 26 }, n = eq.length;
    var X = function (i) { return pad.l + (w - pad.l - pad.r) * (n === 1 ? 0 : i / (n - 1)); };
    var Y = function (val) { return pad.t + (hgt - pad.t - pad.b) * (1 - (val - lo) / span); };
    var line = eq.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
    var zero = Y(0), last = eq[n - 1], lines = '', labels = '', ticks = '';
    var area = line + ' L' + X(n - 1).toFixed(1) + ' ' + zero.toFixed(1) + ' L' + X(0).toFixed(1) + ' ' + zero.toFixed(1) + ' Z';
    marksY.forEach(function (mk) {
      var y = Y(mk[0]);
      lines += '<line x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#2f3349" stroke-width="1"' + (mk[1] === '$0' ? '' : ' stroke-dasharray="3 5"') + '/>';
      labels += '<text class="bx-gl" text-anchor="end" x="' + (pad.l - 7) + '" y="' + (y + 4).toFixed(1) + '">' + esc(mk[1]) + '</text>';
    });
    var marks = [], seen = '';
    eq.forEach(function (pt, i) {
      var ym = pt[0].slice(0, 7);
      if (ym !== seen) { seen = ym; marks.push([i, ym]); }
    });
    var every = Math.max(1, Math.ceil(marks.length / Math.max(1, Math.floor((w - pad.l - pad.r) / 64))));
    marks.forEach(function (mk, k) {
      var x = X(mk[0]), mo = Number(mk[1].slice(5)), yr = mk[1].slice(0, 4);
      if (k) lines += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + pad.t + '" y2="' + (hgt - pad.b) + '" stroke="#23263a" stroke-width="1"/>';
      if (k % every || x > w - pad.r - 44) return;
      ticks += '<text class="bx-xl" x="' + (x + (k ? 4 : 0)).toFixed(1) + '" y="' + (hgt - 8) + '">' + esc(MON[mo - 1] + (k === 0 || mo === 1 ? ' ' + yr : '')) + '</text>';
    });
    box.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + hgt + '" preserveAspectRatio="none" role="img" aria-label="Equity curve from ' +
      esc(A.day(eq[0][0])) + ' to ' + esc(A.day(last[0])) + ', ending at ' + esc(A.usd(last[1], true)) + '. Hypothetical backtest: profit and loss added up day by day.">' +
      '<defs><linearGradient id="bx-eq-card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
      lines + '<path d="' + area + '" fill="url(#bx-eq-card)"/>' +
      '<path d="' + line + '" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(last[1]).toFixed(1) + '" r="3.5" fill="#fff"/>' +
      labels + ticks + '</svg>';
    box.dataset.w = w; box.dataset.h = hgt;
  }
  function redraw() {
    var box = $('.bx-card .bx-chart:not(.is-image)'), d = docs[(st.ld ? 'lowdd/' : '') + st.open];
    if (!box || !d || !d.equity) return;
    if (Number(box.dataset.w) === Math.max(220, Math.round(box.clientWidth - 20)) && Number(box.dataset.h) === Math.max(120, Math.round(box.clientHeight - 12))) return;
    drawChart(box, d.equity);
  }

  /* ---------- events ---------- */
  function clearFilters() {
    st.q = ''; st.market = ''; st.grade = '';
    Object.keys(st.r).forEach(function (k) { st.r[k] = ''; });
    toPanel();
  }
  $('#q').addEventListener('input', function () { st.q = this.value; changed(); });
  $('#ld-box').hidden = !HAS_LD;
  $('#ld').addEventListener('change', function () { st.ld = this.checked; changed(); });
  $('#f-market').addEventListener('change', function () { st.market = this.value; changed(); });
  $('#f-grade').addEventListener('change', function () { st.grade = this.value; changed(); });
  fromAddress();
  Object.keys(st.r).forEach(function (k) {
    $('#f-' + k).addEventListener('input', function () { st.r[k] = this.value; changed(); });
  });
  $('#f-clear').addEventListener('click', function () { clearFilters(); changed(); });
  $('#empty-clear').addEventListener('click', function () { clearFilters(); changed(); });
  // The first click sorts a column best first, the second reverses it.
  $('#t-head').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-sort]');
    if (!b) return;
    var k = b.dataset.sort;
    if (st.sort === k) st.dir = st.dir === 'asc' ? 'desc' : 'asc';
    else { st.sort = k; st.dir = col(k).first; }
    changed();
  });
  // A click anywhere on a row opens its card; a second click closes it. The name is the row's button for the keyboard.
  $('#rows').addEventListener('click', function (e) {
    if (e.target.closest('a, .bx-det')) return;
    var tr = e.target.closest('tr.bx-row');
    if (!tr || String(window.getSelection && window.getSelection()) !== '') return;
    if (st.open === tr.dataset.slug) closeCard(); else openCard(tr.dataset.slug);
    toAddress();
  });

  // A strategy picked in a tier card opens bots.js's full-screen view in place, as on the AFT Trading Bots
  // page: the table, its filters, its sort and the page's scroll stay as they are. The open row's #slug is taken off the
  // address first (replaceState, no hashchange), so Close and Back return to an address with no strategy in it and
  // bots.js does not reopen that row's view; the #slug is written back once the view closes.
  var tierPick = '';
  $('#plans').addEventListener('click', function (e) {
    var a = e.target.closest('a.bx-slink');
    if (!a) return;
    var s = a.getAttribute('href').slice(1);
    if (!Object.prototype.hasOwnProperty.call(bySlug, s)) return;
    tierPick = s;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });
  function fromTier(slug) {
    return slug && (slug === tierPick || (history.state && history.state.bxTier === slug));
  }
  // strategies.css hides bots.js's view on this page (a link anywhere else opens the card in the table); a tier pick
  // lifts that rule for as long as its view is open, with the display bots.css gives the two elements.
  var sheetEl = $('#sheet'), backEl = $('#backdrop');
  function tierView(on) {
    [[sheetEl, 'flex'], [backEl, 'block']].forEach(function (p) {
      if (on) p[0].style.setProperty('display', p[1], 'important'); else p[0].style.removeProperty('display');
    });
  }
  if (sheetEl && backEl && window.MutationObserver) {
    new MutationObserver(function () { tierView(!sheetEl.hidden && fromTier(hashSlug())); })
      .observe(sheetEl, { attributes: true, attributeFilter: ['hidden'] });
  }

  // Any other link to #slug (or a page loaded onto one): bots.js opens its full-screen view first, so that view is
  // closed and the card opens in the table.
  function takeHash() {
    var slug = hashSlug(), sheet = $('#sheet');
    if (fromTier(slug)) {   // the view stays open where the visitor is; this history entry is marked so Forward does the same
      if (!(history.state && history.state.bxTier === slug)) history.replaceState({ bxTier: slug }, '', location.href);
      return;
    }
    if (tierPick && !slug) { tierPick = ''; if (st.open) toAddress(); return; }   // the view closed: an open row's #slug goes back
    tierPick = '';
    if (!slug) return;
    if (sheet && !sheet.hidden) $('#sheet-close').click();
    if (!passes(bySlug[slug])) { clearFilters(); if (!passes(bySlug[slug])) { st.ld = false; toPanel(); } }
    st.open = slug;
    changed();
    var th = $('#rows tr[data-slug="' + slug + '"] .bx-c-name');
    if (th) th.scrollIntoView({ block: 'start', inline: 'nearest' });
  }
  window.addEventListener('hashchange', takeHash);

  /* ---------- the filter panel: behind one button at every width; a sheet on phones ---------- */
  var panel = $('#filters'), back = $('#f-back'), opener = $('#f-open');
  var phone = window.matchMedia('(max-width:899.98px)');
  function openPanel() {
    panel.classList.add('is-open');
    opener.setAttribute('aria-expanded', 'true');
    if (phone.matches) { back.hidden = false; document.body.classList.add('noscroll'); }
    $('#f-done').focus({ preventScroll: true });
  }
  function closePanel() {
    if (!panel.classList.contains('is-open')) return;
    panel.classList.remove('is-open');
    opener.setAttribute('aria-expanded', 'false');
    back.hidden = true;
    document.body.classList.remove('noscroll');
    opener.focus({ preventScroll: true });
  }
  opener.addEventListener('click', function () { if (panel.classList.contains('is-open')) closePanel(); else openPanel(); });
  $('#f-done').addEventListener('click', closePanel);
  $('#f-x').addEventListener('click', closePanel);
  back.addEventListener('click', closePanel);
  // Escape closes the filter panel when it is open; otherwise it closes the open card and puts focus back on its
  // row, unless the full-screen view is open over the table (bots.js closes that view, and only that, on the same key).
  var viewOpen = false;
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape') viewOpen = !!sheetEl && !sheetEl.hidden; }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (panel.classList.contains('is-open')) { closePanel(); return; }
    if (viewOpen || !st.open) return;
    var b = $('#rows tr[data-slug="' + st.open + '"] .bx-r-open');
    closeCard();
    toAddress();
    if (b) b.focus({ preventScroll: true });
  });
  if (phone.addEventListener) phone.addEventListener('change', closePanel);

  /* ---------- the pinned bar belongs to the tier cards: it shows only while they are on screen ---------- */
  var plansEl = $('#plans');
  if (plansEl && window.IntersectionObserver) {
    new IntersectionObserver(function (seen) {
      document.body.classList.toggle('bx-bar-on', seen[seen.length - 1].isIntersecting);
    }).observe(plansEl);
  } else {
    document.body.classList.add('bx-bar-on');
  }

  /* ---------- start ---------- */
  setMode();
  toPanel();
  draw();
  takeHash();
})();
