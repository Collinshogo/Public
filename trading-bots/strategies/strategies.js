/* AFT Trading Bots: the Strategies page's table. No tracking of its own and no network call beyond this site's own data files.
   Everything it shows comes from data/catalog.js: the strategies, their grades and prices, and the block of figures that
   the publishing tool writes there from each strategy's data file. Figures are printed as the display strings give them.
   A click on a column heading sorts the table, as in a spreadsheet; a click on a row opens that strategy's card under it.
   The search, the filters, the sort and the open card live in the address, so a link opens the same view.
   Under 768 px the same table is drawn as stacked rows (strategies.css): the headings are hidden there, so the Sort
   list above the table sorts it, and each row shows three figures with their names over them.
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
  // A record file is asked for with the cache token this script was loaded with (the ?v= of its own address), so a
  // page read fresh never pairs the new catalog with an older cached record.
  var VER = (/[?&]v=([A-Za-z0-9._-]+)/.exec((document.currentScript && document.currentScript.getAttribute('src')) || '') || [])[1] || '';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = A.esc;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function month(ym) { var p = ym.split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  // The words for trades per day. The number (trades per trading day) and the words the record carries ("3 per day",
  // "4 per week") are worked out once, when the record is published. The table's column is headed "Trades / day" and
  // shows the bare number (perDay); a strategy under one trade a day keeps its own words ("4 per week").
  var FREQ = {
    filter: 'Trades per day',
    note: 'Trades per day is the trades taken divided by the trading days in the test, rounded to a whole number. Trading days are the Monday to Friday dates in the tested range, first and last day included. Holidays are not removed. A strategy that averages under one trade a day shows its trades per week (five trading days).'
  };
  function perDay(words) { var m = /^(\d+) per day$/.exec(words || ''); return m ? m[1] : (words || ''); }
  var HYPOTHETICAL = 'Every figure here is a hypothetical backtest from TradingView\'s Strategy Tester. A backtest does not represent actual trading.';

  // The columns, in the order they stand. first: the direction of the first click (best first).
  // f: the number in the catalog; d: its printed form; sub: the small line under the heading; note: the note under the table that explains it.
  var COLS = [
    { k: 'name', label: 'Strategy', first: 'asc' },
    { k: 'inst', label: 'Instrument', first: 'asc' },
    { k: 'tier', label: 'Plan', first: 'asc' },
    { k: 'rod', label: 'Return on drawdown', first: 'desc', f: 'rodd_pct', d: 'rodd_pct' },   // net profit / max drawdown, a percentage
    { k: 'np', label: 'Net profit', first: 'desc', f: 'net_profit_usd', d: 'net_profit' },
    { k: 'mp', label: 'Backtest monthly average', first: 'desc', f: 'monthly_profit_usd', d: 'monthly_profit', note: 'hyp-note' },
    { k: 'pf', label: 'Profit factor', first: 'desc', f: 'profit_factor', d: 'profit_factor' },
    { k: 'fq', label: 'Trades / day', first: 'desc', f: 'trade_frequency', d: 'trade_frequency', note: 'freq-note' },
    { k: 'dd', label: 'Max drawdown', first: 'asc', f: 'max_drawdown_usd', d: 'max_drawdown_usd' },
    { k: 'wr', label: 'Win rate', first: 'desc', f: 'win_rate_pct', d: 'win_rate' },
    { k: 'price', label: 'Price', first: 'desc', sub: A.trialDays ? A.trialDays + ' days free, then monthly' : 'a month' }   // the trial is said once, under the heading (bots-config.js trialDays)
  ];
  // The Sort list (shown under 1180 px, where the headings are off screen or hidden): each entry is a column and a
  // direction, the same state a click on a heading sets.
  var SORTS = [
    ['tier', 'asc', 'Plan'],
    ['rod', 'desc', 'Return on drawdown, high to low'],
    ['np', 'desc', 'Net profit, high to low'],
    ['mp', 'desc', 'Backtest monthly average, high to low'],
    ['pf', 'desc', 'Profit factor, high to low'],
    ['dd', 'asc', 'Max drawdown, low to high'],
    ['wr', 'desc', 'Win rate, high to low'],
    ['fq', 'desc', 'Trades per day, high to low'],
    ['price', 'asc', 'Price, low to high'],
    ['name', 'asc', 'Name, A to Z']
  ];
  // On a phone a row shows return on drawdown, net profit and max drawdown. Sorted by one of these four, that figure
  // takes the third place and max drawdown moves to the second (strategies.css), so max drawdown is always shown.
  var EXTRA = { mp: 1, pf: 1, fq: 1, wr: 1 };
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
  // A combined script holds several strategies in one script (the catalog's contains and also_holds; bots.js combines)
  function isCombined(s) { return !!(A.combines && A.combines(s)); }
  var nSoon = all.filter(function (r) { return A.isSoon(r.s); }).length;

  /* ---------- the view: read from the address, written back to it ---------- */
  // status: '' every strategy, 'live' the released ones, 'soon' the coming-soon ones. type: '' | 'single' | 'combined'.
  var st = { q: '', market: '', grade: '', status: '', type: '', sort: 'tier', dir: 'asc', r: {}, open: '', ld: false };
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
    var su = u.get('status') === 'released' ? 'live' : u.get('status');   // the address says "released"; an older link's "live" still reads
    st.status = su === 'live' || su === 'soon' ? su : '';
    st.type = u.get('type') === 'single' || u.get('type') === 'combined' ? u.get('type') : '';
    st.sort = col(u.get('sort')) ? u.get('sort') : 'tier';
    st.dir = u.get('dir') === 'asc' || u.get('dir') === 'desc' ? u.get('dir') : col(st.sort).first;
    RANGES.forEach(function (c) {
      ['min', 'max'].forEach(function (e) {
        var v = u.get(c.k + '_' + e);
        st.r[c.k + '_' + e] = v !== null && v !== '' && isFinite(Number(v)) ? v : '';
      });
    });
    if (!statusOn()) st.status = '';   // a choice the view does not offer (low drawdown mode) is not kept behind it
  }
  // replaceState fires no hashchange, so bots.js does not react to the #slug written here.
  function toAddress() {
    var u = new URLSearchParams();
    if (st.ld) u.set('mode', 'low');
    if (st.q) u.set('q', st.q);
    if (st.market) u.set('market', st.market);
    if (st.grade) u.set('grade', st.grade);
    if (st.status && statusOn()) u.set('status', st.status === 'live' ? 'released' : st.status);
    if (st.type) u.set('type', st.type);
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
  // The three-way choice between every strategy, the released ones and the coming-soon ones: once beside the count and
  // once at the top of the filter sheet. Its counts are those of the records in view (segState writes them again on
  // every draw: the whole catalog, or in low drawdown mode the strategies that have such a record).
  var SEG = [['', 'All', all.length], ['live', 'Available now', all.length - nSoon], ['soon', 'Coming soon', nSoon]];
  function segHtml() {
    return SEG.map(function (o) { return '<button type="button" data-status="' + o[0] + '" aria-pressed="false">' + esc(o[1]) + ' (' + o[2] + ')</button>'; }).join('');
  }
  $('#status').innerHTML = segHtml();
  body.innerHTML =
    '<div class="bx-seg-box" id="f-status-box"><span id="f-status-l">Show</span><div class="bx-seg" id="f-status" role="group" aria-labelledby="f-status-l">' + segHtml() + '</div></div>' +
    field('f-market', 'Instrument', [['', 'All instruments']].concat(markets.map(function (m) { return [m, m]; }))) +
    field('f-grade', 'Plan', [['', 'All plans']].concat(A.ladder.map(function (p, i) { return [String(i + 1), planOf(i + 1)]; }), anyUnset ? [[NOT_SET, 'Not set']] : [])) +
    field('f-type', 'Type', [['', 'All'], ['single', 'Single strategy'], ['combined', 'Combined script']]) +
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
    $('#f-type').value = st.type;
    Object.keys(st.r).forEach(function (k) { $('#f-' + k).value = st.r[k]; });
  }
  // The released / coming-soon choice applies only while the records in view hold both kinds: in low drawdown mode
  // every record is a released strategy's, so the choice is hidden and not applied there.
  function statusOn() {
    var soon = 0, n = 0;
    all.forEach(function (r) { if (st.ld && !r.fl) return; n++; if (A.isSoon(r.s)) soon++; });
    return soon > 0 && soon < n;
  }
  // The one place the mode changes. A released / coming-soon choice the new view does not offer is dropped with it, so
  // turning the mode off again lands on the whole list, and the line about a mode a link turned off (ldGone) goes.
  var ldGone = '';
  function setLd(on) {
    st.ld = HAS_LD && !!on;
    ldGone = '';
    if (!statusOn()) st.status = '';
  }
  function active() {
    return (st.market ? 1 : 0) + (st.grade ? 1 : 0) + (st.type ? 1 : 0) + (st.status && statusOn() ? 1 : 0) + Object.keys(st.r).filter(function (k) { return st.r[k] !== ''; }).length;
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
    if (st.q) {   // the name, the market and the plan's name
      var hay = (r.s.name + ' ' + (r.s.chip || '') + ' ' + (r.s.market_line || '') + ' ' + (r.g === null ? '' : planOf(r.g))).toLowerCase();
      if (hay.indexOf(st.q.trim().toLowerCase()) < 0) return false;
    }
    if (st.status && statusOn() && (st.status === 'soon') !== A.isSoon(r.s)) return false;
    if (st.type && (st.type === 'combined') !== isCombined(r.s)) return false;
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
  // data-l is the figure's name, printed over it on a phone (strategies.css); is-sort marks the column the list is sorted by.
  function cell(r, c) {
    var shown = c.k === 'pf' ? A.pf2(r.f) : r.f && r.f.display && r.f.display[c.d];   // profit factor with two decimals
    if (shown && c.k === 'fq') shown = perDay(shown);
    return '<td role="cell" class="bx-c-' + c.k + (shown && (c.k === 'np' || c.k === 'mp') ? ' ' + A.tone(r.f[c.f]) : '') + (c.k === st.sort ? ' is-sort' : '') + '" data-l="' + esc(c.label) + '">' + (shown ? esc(shown) : NONE) + '</td>';
  }
  // A line that cart.js gives an "Add to cart" button keeps the button's room from the start (cart.css .crt-slot),
  // so the line does not grow when the button arrives. The test is cart.js's sellable(): a released, named strategy with a
  // price and its own Whop checkout link.
  function slot(r) {
    return r.s.named === true && !A.isSoon(r.s) && r.price !== null &&
      /^https:\/\/whop\.com\/checkout\/plan_[A-Za-z0-9]+\/?$/.test(String(LINKS[r.s.slug] || ''));
  }
  // The row carries the table's roles itself, because under 768 px strategies.css lays the same rows out as stacked
  // cards (display:block and grid), which would otherwise drop the table semantics. The price is one line: the price,
  // then cart.js's small Add to cart button beside it (the trial is said once, under the Price heading). In the name
  // cell the instrument and the plan stand beside the name on a phone (.bx-r-sub); from 768 px they have their own
  // columns, and a combined script's "Combines n strategies" chip stands under its name (.bx-cmb, not on a phone).
  function rowHtml(r) {
    var s = r.s;
    return '<tr role="row" class="bx-row" data-slug="' + esc(s.slug) + '">' +
      '<th scope="row" role="rowheader" class="bx-c-name"><button type="button" class="bx-r-open" aria-expanded="false">' + '<span class="bx-r-id">' + A.nameSpan(s) + '<span class="bx-r-sub">' + (s.chip ? '<span class="bx-r-inst">' + esc(s.chip) + '</span> ' : '') + (r.g === null ? 'Plan not set' : '<span class="bx-tier" data-lvl="' + A.finish(s.tier) + '">' + esc(planOf(r.g)) + '</span>') + '</span>' + (A.combChip ? A.combChip(s) : '') + '</span><span class="bx-r-chev" aria-hidden="true">›</span></button></th>' +
      '<td role="cell" class="bx-c-inst">' + (s.chip ? esc(s.chip) : NONE) + '</td>' +
      '<td role="cell" class="bx-c-tier"><span class="bx-tier" data-lvl="' + A.finish(s.tier) + '">' + (r.g === null ? 'Plan not set' : esc(planOf(r.g))) + '</span></td>' +
      COLS.filter(function (c) { return c.f; }).map(function (c) { return cell(r, c); }).join('') +
      '<td role="cell" class="bx-c-price' + (r.price === null && A.isSoon(s) ? ' is-soon' : '') + '">' + (r.price !== null ? '<span class="bx-pr"><b>' + esc(A.dollars(r.price)) + '</b> <small>a month</small></span>' + (slot(r) ? '<span class="crt-slot" aria-hidden="true"></span>' : '') : '<span class="is-none">' + (A.isSoon(s) ? 'Coming soon' : 'Price at release') + '</span>') + '</td>' +
      '</tr>';
  }
  var tableEl = $('.bx-table');
  tableEl.setAttribute('role', 'table');
  $('#t-head').setAttribute('role', 'rowgroup');
  $('#rows').setAttribute('role', 'rowgroup');
  $('#t-head').innerHTML = '<tr role="row">' + COLS.map(function (c) {
    return '<th scope="col" role="columnheader" class="bx-h-' + c.k + '" data-k="' + c.k + '"><button type="button" data-sort="' + c.k + '"' + (c.note ? ' aria-describedby="' + c.note + '"' : '') + '>' +
      '<span class="bx-h-t">' + esc(c.label) + '<span class="bx-arrow" aria-hidden="true"></span></span>' + (c.sub ? '<small>' + esc(c.sub) + '</small>' : '') + '</button></th>';
  }).join('') + '</tr>';
  // The Sort list: its ten orders, and one more entry that names any other order a heading or a link has set
  var sortSel = $('#sort');
  sortSel.innerHTML = SORTS.map(function (o) { return '<option value="' + o[0] + ':' + o[1] + '">' + esc(o[2]) + '</option>'; }).join('') + '<option value="" hidden></option>';
  function sortWords() {
    var c = col(st.sort), text = c.k === 'name' || c.k === 'inst' ? (st.dir === 'asc' ? 'A to Z' : 'Z to A')
      : (c.k === 'tier' ? 'lowest plan first' : (st.dir === 'asc' ? 'low to high' : 'high to low'));
    return (c.k === 'fq' ? 'Trades per day' : c.k === 'name' ? 'Name' : c.label) + ', ' + text;
  }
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
  // The line has two parts. The first ("Hypothetical backtests from Jan 1, 2026.") always stands above the table. The
  // rest (the end dates, where each strategy's own dates are, the last run) follows it on the same line, and under
  // 560 px is shown under the table with the other notes instead (the same words, written into both places here;
  // strategies.css shows one of the two).
  function asOf() {
    var froms = isos('window_from'), tos = isos('window_to'), runs = isos('run_date').sort(), win = '', end = '';
    if (froms.length && tos.length) {
      var wFrom = A.span(froms), wTo = A.span(tos), ends = A.endWords ? A.endWords(tos) : '';
      if (ends) {
        win = ' from ' + wFrom;
        end = ' End dates ' + (ends.indexOf(' or ') < 0 ? 'run from ' : 'are ') + ends + ' by strategy.';
      } else {
        if (wFrom.slice(-6) === wTo.slice(-6) && wFrom.indexOf('–') < 0) wFrom = wFrom.slice(0, -6);
        win = ', ' + wFrom + ' to ' + wTo;
      }
    }
    var upd = runs.length ? ' Last test run ' + A.day(runs[runs.length - 1]) + '.' : '';
    $('#as-of-win').textContent = win;
    $$('[data-asof="end"]').forEach(function (el) { el.textContent = end; });
    $$('[data-asof="upd"]').forEach(function (el) { el.textContent = upd; });
  }
  function headState() {
    $$('#t-head th').forEach(function (th) {
      var on = th.dataset.k === st.sort;
      th.setAttribute('aria-sort', on ? (st.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.classList.toggle('is-on', on);
      $('.bx-arrow', th).textContent = on ? (st.dir === 'asc' ? ' ↑' : ' ↓') : '';
    });
    // the Sort list reads the same state; an order it does not list is named in its spare entry
    var key = st.sort + ':' + st.dir, spare = sortSel.options[sortSel.options.length - 1];
    var listed = SORTS.some(function (o) { return o[0] + ':' + o[1] === key; });
    spare.textContent = listed ? '' : sortWords();
    spare.hidden = listed;
    sortSel.value = listed ? key : '';
    // strategies.css reads these on a phone: which figure the rows are sorted by
    tableEl.setAttribute('data-sort', st.sort);
    tableEl.classList.toggle('has-extra', EXTRA[st.sort] === 1);
  }
  function segState() {
    var on = statusOn(), n = 0, soon = 0;
    all.forEach(function (r) { if (st.ld && !r.fl) return; n++; if (A.isSoon(r.s)) soon++; });
    $('#status').hidden = !on;
    $('#f-status-box').hidden = !on;
    $$('.bx-seg button').forEach(function (b) {
      var o = SEG.filter(function (x) { return x[0] === b.dataset.status; })[0];
      b.textContent = o[1] + ' (' + (o[0] === 'live' ? n - soon : o[0] === 'soon' ? soon : n) + ')';
      b.setAttribute('aria-pressed', b.dataset.status === st.status ? 'true' : 'false');
    });
  }
  // In low drawdown mode the list can be empty only because the strategies that match have no low drawdown record.
  // offMode() is the list as it would stand with the mode off; when none of its strategies has such a record the empty
  // list names them (one by its name, several by their number) and offers to turn the mode off, which keeps the
  // search and the filters (#empty-ld-off).
  function offMode() {
    if (!st.ld) return [];
    st.ld = false; setMode();
    var list = all.filter(passes);
    st.ld = true; setMode();
    return list.every(function (r) { return !r.fl; }) ? list : [];
  }
  // What the empty list says: the search's own words when there is one, and the released or coming-soon choice when it is set
  function emptyWords(off) {
    if (off.length) {
      return off.length === 1 ? off[0].s.name + ' has no low drawdown record. Turn low drawdown mode off to see it.'
        : off.length + ' strategies match ' + (st.q.trim() ? '\u201c' + st.q.trim() + '\u201d' : 'these filters') + ', and none has a low drawdown record. Turn low drawdown mode off to see them.';
    }
    var which = st.status && statusOn() ? (st.status === 'live' ? 'No strategy available now' : 'No coming-soon strategy') : 'No strategy';
    return st.q.trim() ? which + ' matches \u201c' + st.q.trim() + '\u201d. Search takes a name, a market or a plan.' : which + ' matches these filters.';
  }
  function draw() {
    setMode();
    document.body.classList.toggle('bx-ld-on', st.ld);
    $('#ld-note').hidden = !st.ld;
    $('#ld-chip').hidden = !st.ld;
    asOf();
    segState();
    var list = all.filter(passes).sort(order);
    if (st.open && !list.some(function (r) { return r.s.slug === st.open; })) st.open = '';
    if (hl && !list.some(function (r) { return r.s.slug === hl; })) hl = '';
    $('#rows').innerHTML = list.map(rowHtml).join('');
    $('#table-frame').hidden = !list.length;
    $('#table-notes').hidden = !list.length;
    $('#empty').hidden = !!list.length;
    var off = list.length ? [] : offMode();
    $('#empty-msg').textContent = emptyWords(off);
    $('#empty-ld-off').hidden = !off.length;
    $('#dash-note').hidden = !list.some(function (r) { return !r.f || (r.price === null && !A.isSoon(r.s)); });
    // The count says how many are coming soon, so no number reads as strategies available today.
    var pool = st.ld ? all.filter(function (r) { return r.fl; }) : all;
    var soonAll = pool.filter(function (r) { return A.isSoon(r.s); }).length, soonIn = list.filter(function (r) { return A.isSoon(r.s); }).length;
    function strats(n) { return n + (n === 1 ? ' strategy' : ' strategies'); }
    var only = statusOn() ? st.status : '', liveAll = pool.length - soonAll;   // the released or the coming-soon ones alone
    setCount((only === 'live'
      ? (list.length === liveAll ? strats(liveAll) + ' available now' : 'Showing ' + list.length + ' of ' + strats(liveAll) + ' available now')
      : only === 'soon'
      ? (list.length === soonAll ? strats(soonAll) + ' coming soon' : 'Showing ' + list.length + ' of ' + strats(soonAll) + ' coming soon')
      : !soonAll
      ? (list.length === pool.length ? strats(pool.length) : 'Showing ' + list.length + ' of ' + strats(pool.length))
      : (list.length === pool.length ? strats(pool.length - soonAll) + ' and ' + soonAll + ' coming soon'
        : !list.length ? 'Showing 0 of ' + pool.length
        : 'Showing ' + list.length + ' of ' + pool.length + ': ' + (!soonIn ? strats(list.length) : soonIn === list.length ? soonIn + ' coming soon' : strats(list.length - soonIn) + ' and ' + soonIn + ' coming soon'))) +
      (st.ld ? ' in low drawdown mode' : ''));
    var n = active(), badge = $('#f-n');
    badge.hidden = !n;
    badge.textContent = n ? String(n) : '';
    $('#f-open').setAttribute('aria-label', 'Filter' + (n ? ', ' + n + ' active' : ''));
    headState();
    hint();
    if (st.open) openCard(st.open, true);
    mark();
    swipeHint();
    barSync();
  }
  function changed() { draw(); toAddress(); }
  // The count is a live region. It is written only when its words change, so a draw that leaves the count as it was
  // is not read out again. say() adds a line for screen readers after it (a new order, a mode a link turned off); the
  // next draw takes that line out.
  function setCount(words) {
    var el = $('#count'), extra = $('.bx-vh', el);
    if (extra) el.removeChild(extra);
    if (el.textContent !== words) el.textContent = words;
  }
  function say(words) {
    var s = document.createElement('span');
    s.className = 'bx-vh';
    s.textContent = ' ' + words;
    $('#count').appendChild(s);
  }
  // Is the table wider than its frame? While it is, the hint under the tools says the table scrolls sideways (never on
  // a phone, where the rows are stacked), and the frame is marked .is-wide: from 1320 px strategies.css pins the
  // heading row under the top bar and lets the frame show past its edges only for a table that fits it.
  var frameEl = $('#table-frame');
  function swipeHint() {
    var wide = !frameEl.hidden && tableEl.offsetWidth > frameEl.clientWidth + 1;
    frameEl.classList.toggle('is-wide', wide);
    $('#swipe').hidden = !wide;
  }
  if (window.ResizeObserver) new ResizeObserver(swipeHint).observe(frameEl);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(swipeHint);
  // The row the arrow keys have reached from the search box (hl); Enter opens it.
  var hl = '';
  function mark() {
    $$('#rows .bx-row.is-hl').forEach(function (tr) { tr.classList.remove('is-hl'); });
    var tr = hl ? $('#rows tr[data-slug="' + hl + '"]') : null;
    if (tr) tr.classList.add('is-hl');
    return tr;
  }

  /* ---------- the card under a row ---------- */
  // asked: a record on its way, so a card drawn twice while it loads asks for it once. A standard record comes through
  // bots.js (AFT_BOTS.getDoc), which on a #slug address has already asked for it; a low drawdown record is this page's own.
  var docs = {}, asked = {};
  var chartWatch = window.ResizeObserver ? new ResizeObserver(redraw) : null;
  function getDoc(slug) {
    var ld = st.ld, key = (ld ? 'lowdd/' : '') + slug;
    if (docs[key]) return Promise.resolve(docs[key]);
    if (!asked[key]) asked[key] = (!ld && A.getDoc ? A.getDoc(slug) : fetch(DATA + key + '.json' + (VER ? '?v=' + VER : '')).then(function (r) {
      if (!r.ok) throw new Error('data file ' + r.status);
      return r.json();
    })).then(function (d) { docs[key] = d; delete asked[key]; return d; }, function (e) { delete asked[key]; throw e; });
    return asked[key];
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
  // 2026-12-22: over the record, what kind of script this is: a combined script's chip ("Combines 6 strategies"), or
  // for a strategy that a combined script also holds, a quiet line naming those scripts (bots.js combChip, insideWords).
  function kindHtml(s) {
    var chip = A.combChip ? A.combChip(s) : '', ins = (A.insideWords ? A.insideWords(s) : '').replace(/^Also inside/, 'Inside');   // the fact under the record says "Also inside", with its warning
    return chip || ins ? '<p class="bx-c-kind">' + chip + (ins ? '<span class="bx-c-in">' + esc(ins) + '</span>' : '') + '</p>' : '';
  }
  var LD_LINE = 'Low drawdown mode: this is the backtest with the setting \u201cRun in low drawdown mode\u201d on. Its max drawdown is a backtest result, not a limit on a live or prop firm account\u2019s drawdown. Tick the setting at the top of the strategy\u2019s settings before you create the alert.';
  // A link to a strategy in low drawdown mode (?mode=low#slug) whose strategy has no such record opens its standard
  // record, and the card says so (takeHash sets ldGone; the same words are read out through the count's live region).
  function goneWords(r) { return r.s.name + ' has no low drawdown record, so low drawdown mode was turned off.' + (r.fs ? ' This is its standard record.' : ''); }
  // The card ends with a button that closes it and goes back to its row: on a phone the record is several screens long.
  function cardHtml(r) {
    return kindHtml(r.s) + (st.ld ? '<p class="bx-c-ld">' + esc(LD_LINE) + '</p>' : (ldGone === r.s.slug ? '<p class="bx-c-ld is-off">' + esc(goneWords(r)) + '</p>' : '')) + '<div class="bx-c-rec">' + (r.f ? '<p class="bx-note">Loading…</p>' : '<p class="bx-c-none">No figures published yet</p>') + '</div>' +
      '<p class="bx-c-hyp">' + esc(HYPOTHETICAL) + '</p>' + factsHtml(r.s) +
      (A.isSoon(r.s) ? '' : tvHtml(r.s) + (A.trialWords && A.trialWords(r.price) ? '<p class="bx-c-trial">' + esc(A.trialWords(r.price)) + '</p>' : '') +   // its trial, over its button
        '<div class="bx-c-buy">' + buyHtml(r) + '</div>') +
      '<p class="bx-c-end"><button type="button" class="btn btn-ghost bx-c-close">Close ' + esc(r.s.name) + '</button></p>';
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
      '<p class="bx-cap bx-daily-n">' + esc(A.dayRule) + ' K is thousands.</p></div>' : '';   // the same sentence as the plans page's sheet (bots.js DAY_RULE)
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
  // keep: the card is closed only to be drawn again (openCard), so what belongs to the open card stays as it is
  function closeCard(keep) {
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
    if (!keep) { ldGone = ''; watchOpen(null); }
  }
  // again: the same card drawn again after the list was (draw)
  function openCard(slug, again) {
    closeCard(true);
    if (slug !== ldGone) ldGone = '';
    var tr = $('#rows tr[data-slug="' + slug + '"]'), r = bySlug[slug];
    if (!tr || !r) { watchOpen(null); return; }
    var b = $('.bx-r-open', tr), id = 'card-' + slug;
    st.open = slug;
    tr.classList.add('is-open');
    b.setAttribute('aria-expanded', 'true');
    b.setAttribute('aria-controls', id);
    tr.insertAdjacentHTML('afterend', '<tr role="row" class="bx-det"><td role="cell" colspan="' + COLS.length + '"><div class="bx-card" id="' + id + '">' + cardHtml(r) + '</div></td></tr>');
    watchOpen([tr, tr.nextElementSibling], again);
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
    st.q = ''; st.market = ''; st.grade = ''; st.status = ''; st.type = '';
    Object.keys(st.r).forEach(function (k) { st.r[k] = ''; });
    toPanel();
  }
  var qEl = $('#q');
  qEl.addEventListener('input', function () { st.q = this.value; hl = ''; changed(); });
  // The box's hint. With a mouse and a keyboard it says its shortcut. On a narrow phone in low drawdown mode the chip
  // beside the box leaves room for one word (the box's label still says name, market or plan).
  var keysHint = !!window.matchMedia && matchMedia('(hover:hover) and (pointer:fine) and (min-width:768px)').matches;
  var tight = window.matchMedia ? matchMedia('(max-width:439.98px)') : null;
  function hint() {
    var words = st.ld && tight && tight.matches ? 'Search' : 'Name, market or plan' + (keysHint ? ' (press /)' : '');
    if (qEl.placeholder !== words) qEl.placeholder = words;
  }
  if (tight && tight.addEventListener) tight.addEventListener('change', hint);
  $('#ld-box').hidden = !HAS_LD;
  $('#ld').addEventListener('change', function () { setLd(this.checked); changed(); });
  $('#f-market').addEventListener('change', function () { st.market = this.value; changed(); });
  $('#f-grade').addEventListener('change', function () { st.grade = this.value; changed(); });
  $('#f-type').addEventListener('change', function () { st.type = this.value; changed(); });
  [$('#status'), $('#f-status')].forEach(function (box) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-status]');
      if (!b) return;
      st.status = b.dataset.status;
      changed();
    });
  });
  // The chip in the pinned search row while low drawdown mode is on: back to the switch
  $('#ld-chip').addEventListener('click', function () {
    $('#ld-box').scrollIntoView({ block: 'center' });
    $('#ld').focus({ preventScroll: true });
  });
  fromAddress();
  Object.keys(st.r).forEach(function (k) {
    $('#f-' + k).addEventListener('input', function () { st.r[k] = this.value; changed(); });
  });
  $('#f-clear').addEventListener('click', function () { clearFilters(); changed(); });
  $('#empty-clear').addEventListener('click', function () { clearFilters(); changed(); });
  // The empty list's other button, in low drawdown mode: the mode goes off, the search and the filters stay, and focus
  // goes to the first strategy now listed.
  $('#empty-ld-off').addEventListener('click', function () {
    setLd(false);
    toPanel();
    changed();
    var b = $('#rows .bx-r-open');
    if (b) b.focus({ preventScroll: true });
  });
  // One way to sort, for the headings and the Sort list: the column, and its direction (the column's own first
  // direction when none is given).
  function sortBy(k, dir) {
    st.sort = k;
    st.dir = dir || col(k).first;
    changed();
    // the new order is read out: the Sort list's own words for it, or the words of an order only a heading sets
    var key = st.sort + ':' + st.dir, o = SORTS.filter(function (x) { return x[0] + ':' + x[1] === key; })[0];
    say('Sorted by ' + (o ? o[2] : sortWords()).replace(/^[A-Z]/, function (c) { return c.toLowerCase(); }) + '.');
  }
  // The first click sorts a column best first, the second reverses it.
  $('#t-head').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-sort]');
    if (!b) return;
    var k = b.dataset.sort;
    sortBy(k, st.sort === k ? (st.dir === 'asc' ? 'desc' : 'asc') : '');
  });
  sortSel.addEventListener('change', function () {
    var p = this.value.split(':');
    if (col(p[0])) sortBy(p[0], p[1]);
  });
  // The button at the end of an open card closes it and puts the reader, and focus, back on its row.
  $('#rows').addEventListener('click', function (e) {
    var th = e.target.closest('.bx-c-close') && st.open ? $('#rows tr[data-slug="' + st.open + '"] .bx-c-name') : null;
    if (!th) return;
    closeCard();
    toAddress();
    barSync();
    $('.bx-r-open', th).focus({ preventScroll: true });
    th.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  // A click anywhere on a row opens its card; a second click closes it. The name is the row's button for the keyboard.
  // The row's Add to cart button is its own control (cart.js): a click on it adds, and leaves the card as it is.
  $('#rows').addEventListener('click', function (e) {
    if (e.target.closest('a, .crt-add, .bx-det')) return;
    var tr = e.target.closest('tr.bx-row');
    if (!tr || String(window.getSelection && window.getSelection()) !== '') return;
    if (st.open === tr.dataset.slug) closeCard(); else openCard(tr.dataset.slug);
    toAddress();
    barSync();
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
    new MutationObserver(function () { tierView(!sheetEl.hidden && fromTier(hashSlug())); if (sheetEl.hidden) barSync(); })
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
    // A strategy the view leaves out is shown all the same: the filters go, and if it has no low drawdown record the
    // mode goes too, which its card then says in a line of its own (ldGone) and the count's live region reads out.
    var gone = false;
    if (!passes(bySlug[slug])) {
      clearFilters();
      if (!passes(bySlug[slug])) { setLd(false); gone = true; toPanel(); }
    }
    if (gone) ldGone = slug;
    st.open = slug;
    changed();
    if (gone) say(goneWords(bySlug[slug]));
    landing = slug;
    land();
  }
  window.addEventListener('hashchange', takeHash);
  // The rows above a linked row can still change height after the page is put on it (the web fonts arrive and names
  // re-wrap on a phone): until the visitor scrolls, taps or presses a key, the page is put back on the row once the
  // fonts and the page have loaded.
  var landing = '';
  function land() {
    var th = landing && st.open === landing ? $('#rows tr[data-slug="' + landing + '"] .bx-c-name') : null;
    if (th) th.scrollIntoView({ block: 'start', inline: 'nearest' });
  }
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { landing = ''; }, { passive: true }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(land);
  window.addEventListener('load', land);

  /* ---------- the filter panel: behind one button at every width; a sheet on phones ---------- */
  var panel = $('#filters'), back = $('#f-back'), opener = $('#f-open');
  var phone = window.matchMedia('(max-width:899.98px)');
  // Under 900 px the panel is a sheet over the page, and while it is open a modal dialog: it takes the dialog's role,
  // everything else in the page is inert (the backdrop is not: a tap on it closes the sheet), focus starts on its
  // heading, Tab stays inside it, and Escape, Done, the cross and the backdrop close it; focus then goes back to the
  // Filter button. From 900 px it is a group in the page, as its markup says.
  var modal = false, held = [];
  function hold(on) {
    held.forEach(function (el) { el.removeAttribute('inert'); });
    held = [];
    if (!on) return;
    for (var el = panel; el && el !== document.body; el = el.parentNode) {
      Array.prototype.forEach.call(el.parentNode.children, function (sib) {
        if (sib === el || sib === back || sib.hasAttribute('inert') || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(sib.tagName)) return;
        sib.setAttribute('inert', '');
        held.push(sib);
      });
    }
  }
  function openPanel() {
    panel.classList.add('is-open');
    opener.setAttribute('aria-expanded', 'true');
    modal = phone.matches;
    if (!modal) { $('#f-done').focus({ preventScroll: true }); return; }
    back.hidden = false;
    document.body.classList.add('noscroll');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    hold(true);
    $('#f-title').focus({ preventScroll: true });
  }
  function closePanel() {
    if (!panel.classList.contains('is-open')) return;
    panel.classList.remove('is-open');
    opener.setAttribute('aria-expanded', 'false');
    back.hidden = true;
    document.body.classList.remove('noscroll');
    if (modal) {
      modal = false;
      panel.setAttribute('role', 'group');
      panel.removeAttribute('aria-modal');
      hold(false);
    }
    opener.focus({ preventScroll: true });
  }
  // Tab from the sheet's last control goes to its first, and Shift+Tab from its first (or its heading) to its last
  panel.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || !modal) return;
    var stops = $$('button, select, input', panel).filter(function (x) { return !x.disabled && x.getClientRects().length > 0; });
    var at = document.activeElement, first = stops[0], last = stops[stops.length - 1];
    if (!first) return;
    if (e.shiftKey ? (at === first || at === $('#f-title')) : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  opener.addEventListener('click', function () { if (panel.classList.contains('is-open')) closePanel(); else openPanel(); });
  $('#f-done').addEventListener('click', closePanel);
  $('#f-x').addEventListener('click', closePanel);
  back.addEventListener('click', closePanel);
  // Escape closes the filter panel when it is open. Otherwise, from the search box it clears the search first and
  // closes the open card second; from anywhere else it closes the open card and puts focus back on its row. Nothing
  // here runs while the full-screen view is open over the table (bots.js closes that view, and only that, on the same key).
  var viewOpen = false;
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape') viewOpen = !!sheetEl && !sheetEl.hidden; }, true);
  function clearSearch() { st.q = ''; hl = ''; qEl.value = ''; changed(); }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (panel.classList.contains('is-open')) { closePanel(); return; }
    if (viewOpen) return;
    var inSearch = document.activeElement === qEl;
    if (inSearch && (st.q || hl)) { e.preventDefault(); clearSearch(); return; }
    if (!st.open) { if (st.q && !inSearch && !(e.target.closest && e.target.closest('select, header'))) clearSearch(); return; }
    var b = $('#rows tr[data-slug="' + st.open + '"] .bx-r-open');
    closeCard();
    toAddress();
    barSync();
    if (b && !inSearch) b.focus({ preventScroll: true });
  });
  // "/" puts the cursor in the search box (unless a field has it, or a view is open over the page). In the box, Down
  // and Up move a highlight through the rows in view and Enter opens the highlighted row's card.
  function typing(el) { return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable); }
  function covered() {
    return panel.classList.contains('is-open') || (!!sheetEl && !sheetEl.hidden) || document.documentElement.classList.contains('crt-lock');
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || typing(document.activeElement) || covered()) return;
    e.preventDefault();
    qEl.focus();
    qEl.select();
  });
  qEl.addEventListener('keydown', function (e) {
    var down = e.key === 'ArrowDown', up = e.key === 'ArrowUp';
    if (e.key === 'Enter') {
      var at = mark();
      if (!at) return;
      e.preventDefault();
      if (st.open !== hl) { openCard(hl); toAddress(); barSync(); }
      hl = '';
      mark();
      $('.bx-r-open', at).focus({ preventScroll: true });
      $('.bx-c-name', at).scrollIntoView({ block: 'start', inline: 'nearest' });
      return;
    }
    if (!down && !up) return;
    var rows = $$('#rows tr.bx-row'), i = -1;
    if (!rows.length) return;
    e.preventDefault();
    rows.forEach(function (tr, n) { if (tr.dataset.slug === hl) i = n; });
    i = down ? Math.min(rows.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
    hl = rows[i].dataset.slug;
    $('.bx-c-name', mark()).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  qEl.addEventListener('blur', function () { if (hl) { hl = ''; mark(); } });
  if (phone.addEventListener) phone.addEventListener('change', closePanel);

  /* ---------- the pinned bar: on while the tier cards are on screen, while an open card is on screen, and while the cart holds something ---------- */
  // With a card open and on screen the bar names that strategy and offers its Add to cart; after an add it shows the
  // cart. Once the reader has scrolled the open row and its card out of view the bar goes back to the cart's own state
  // (or off), and names the strategy again when either is back in view (watchOpen, further down). cart.js
  // draws the bar (window.AFT_CART.bar) and says how many items the cart holds each time it redraws (the aft:cart
  // event); it loads after this script, so the first of those events is also where the bar learns the open card.
  // bots.js passes no strategy on this page, so the open card is passed again here after each of its redraws.
  var plansEl = $('#plans'), plansSeen = !(plansEl && window.IntersectionObserver), cartN = 0;
  // Is the open card on screen? Its row and the row that holds the card are watched; with no watcher it counts as on
  // screen, as before. When only the scroll changes the bar, its words are not read out by a screen reader.
  var openSeen = true, parts = [], flags = [], barSel = $('#bar .bx-bar-sel');
  var openWatch = window.IntersectionObserver ? new IntersectionObserver(function (list) {
    list.forEach(function (e) { var i = parts.indexOf(e.target); if (i >= 0) flags[i] = e.isIntersecting; });
    var now = flags.some(Boolean);
    if (now === openSeen) return;
    openSeen = now;
    if (barSel) { barSel.setAttribute('aria-live', 'off'); setTimeout(function () { barSel.setAttribute('aria-live', 'polite'); }, 500); }
    barSync();
  }) : null;
  // els: the open row and its card's row, or nothing once the card is closed. again: the same card, drawn again.
  function watchOpen(els, again) {
    if (!openWatch) return;
    openWatch.disconnect();
    if (!again) openSeen = true;
    parts = els || [];
    flags = parts.map(function () { return openSeen; });
    parts.forEach(function (el) { openWatch.observe(el); });
  }
  function barSync() {
    var shown = st.open && openSeen ? st.open : null;
    if (window.AFT_CART && !(sheetEl && !sheetEl.hidden)) window.AFT_CART.bar(shown);
    document.body.classList.toggle('bx-bar-on', plansSeen || !!shown || cartN > 0);
    // strategies.css gives the open card more room at its end under the two-button bar. The mark for it is set only
    // while the card is on screen, so the card never changes height while it is out of view.
    if (shown || !st.open) document.body.classList.toggle('bx-card-two', !!shown && document.body.classList.contains('bx-bar-two'));
  }
  if (plansEl && window.IntersectionObserver) {
    new IntersectionObserver(function (seen) {
      plansSeen = seen[seen.length - 1].isIntersecting;
      barSync();
    }).observe(plansEl);
  }
  document.addEventListener('aft:cart', function (e) { cartN = (e.detail && e.detail.n) || 0; barSync(); });

  /* ---------- start ---------- */
  setMode();
  toPanel();
  draw();
  takeHash();
  // a released / coming-soon choice the address asked for and the view does not offer (low drawdown mode) leaves the
  // address too (not while a plan card's full view is open over the table: its address is its own)
  if (!st.status && new URLSearchParams(location.search).get('status') && !fromTier(hashSlug())) toAddress();
})();
