/* AFT Trading Bots: the Strategies page's table. No tracking of its own and no network call beyond this site's own data files.
   Everything it shows comes from data/catalog.js: the strategies, their grades and prices, and the block of figures that
   the publishing tool writes there from each strategy's data file. Figures are printed as the display strings give them.
   A click on a column heading sorts the table, as in a spreadsheet; a click on a row opens that strategy's card under it.
   The search, the filters, the sort, the open card and its comparison live in the address, so a link opens the same view.
   An open card can be compared with a second strategy: ?vs=<slug>#<slug> shows the two side by side in the card, and
   closing the comparison gives the record back (compareHtml).
   Under 768 px the same table is drawn as stacked rows (strategies.css): the headings are hidden there, so the Sort
   list above the table sorts it, and each row shows three figures with their names over them.
   This page never uses the full-screen strategy view of bots.js: a link to #slug opens the card in the table instead. */
(function () {
  'use strict';

  var A = window.AFT_BOTS;
  if (!A) return;
  var FIG = (window.AFT_BOTS_CATALOG || {}).figures || {};
  // the low drawdown mode records (data/lowdd.js), second records beside the standard ones. With the switch on
  // every figure, filter, sort and card reads them, and a strategy without one is not listed.
  var LD = (window.AFT_BOTS_LOWDD || {}).figures || {};
  var HAS_LD = Object.keys(LD).length > 0;
  // how each strategy traded (data/extras.js, its header explains the keys): the long and short split and the hours of
  // the day in the comparison, and the searches for a part of the day. A strategy without an entry shows neither.
  var EXTRAS = window.AFT_BOTS_EXTRA || {};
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
    { k: 'np', label: 'Net profit ($)', f: 'net_profit_usd' },
    { k: 'price', label: 'Price a month ($)' }        // the strategy's own price, not a figure of its record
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
  // vs: the strategy the open card is compared with, and vsOf: the card it belongs to (another card opens with none).
  var st = { q: '', market: '', grade: '', status: '', type: '', sort: 'tier', dir: 'asc', r: {}, open: '', ld: false, vs: '', vsOf: '' };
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
    st.vsOf = hashSlug();
    st.vs = st.vsOf && Object.prototype.hasOwnProperty.call(bySlug, u.get('vs') || '') ? u.get('vs') : '';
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
    if (st.open && st.vs) u.set('vs', st.vs);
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
  // What the search reads for a row: its name, its market (and what people call that market), its plan, and whether it
  // is a combined script, released or coming soon. Every word typed has to begin a word of it.
  var ALSO = { MNQ: 'nq nasdaq100 nasdaq-100 us100', MGC: 'gc', MES: 'es s&p500 sp500 spx', MBT: 'btc crypto', MYM: 'ym djia dowjones jones us30', M2K: 'rty russell2000', MCL: 'cl crude' };
  function hayOf(r) {
    if (!r.hay) {
      r.hay = (r.s.name + ' ' + (r.s.chip || '') + ' ' + (r.s.market_line || '') + ' ' + (ALSO[r.s.chip] || '') + ' ' + (r.g === null ? '' : planOf(r.g)) + ' ' +
        (isCombined(r.s) ? 'combined' : 'single') + (A.isSoon(r.s) ? ' coming soon' : ' released available now')).toLowerCase();
    }
    return r.hay;
  }
  // A search for a price: "697", "$1,012", "697 a month", or a limit, "under 700". null for any other search.
  function askedPrice(q) {
    var m = /^(under|below|less than|up to|max|maximum)?\s*\$?\s*(\d{3,}|\d{1,3}(?:,\d{3})+)(?:\.\d\d?)?\s*(?:\$|usd|dollars?)?\s*(?:(?:\/|a|per)?\s*mo(?:nth)?)?$/.exec(String(q).trim().toLowerCase());
    return m ? { n: Number(m[2].replace(/,/g, '')), max: !!m[1] } : null;
  }
  function matches(r, q) {
    var words = q.trim().toLowerCase().split(/\s+/).filter(Boolean), p = askedPrice(q);
    if (p && r.price !== null && (p.max ? r.price <= p.n : r.price === p.n)) return true;
    return words.every(function (w) { return startsWord(hayOf(r), w); });
  }
  // Whether a word of the text begins with w, so "es" finds MES by its nickname and not Dow Jones or Press
  function startsWord(text, w) {
    for (var i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + 1)) if (!i || !/[a-z0-9]/.test(text.charAt(i - 1))) return true;
    return false;
  }
  function passes(r) {
    if (st.ld && !r.fl) return false;
    if (st.q.trim() && !matches(r, st.q)) return false;
    if (st.status && statusOn() && (st.status === 'soon') !== A.isSoon(r.s)) return false;
    if (st.type && (st.type === 'combined') !== isCombined(r.s)) return false;
    if (st.market && r.s.chip !== st.market) return false;
    if (st.grade === NOT_SET ? r.g !== null : (st.grade && String(r.g) !== st.grade)) return false;
    return RANGES.every(function (c) {
      var lo = st.r[c.k + '_min'], hi = st.r[c.k + '_max'];
      if (lo === '' && hi === '') return true;
      var v = c.k === 'price' ? [r.price, r.price] : r.f ? filterValues(r.f, c) : [null];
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
  // the dates of the records the view shows (the low drawdown ones while the switch is on)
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
    return st.q.trim() ? which + ' matches \u201c' + st.q.trim() + '\u201d.' : which + ' matches these filters.';
  }

  /* ---------- an empty list's next step ---------- */
  // Words people search for that are no strategy's name, market or plan lead somewhere: a sentence, buttons that change
  // the view (go) or links (href), and for the hours of the day the released strategies themselves. Any other search
  // that finds nothing offers one step as well: without the filters, the name that was nearly typed, or the released
  // strategies. "Clear all" always stands after them. Every figure here is read from the data files as it is said.
  function released() { return all.filter(function (r) { return !A.isSoon(r.s); }); }
  // The lowest and the highest price of one released strategy, or null when none has a price
  function priceSpan() {
    var p = released().map(function (r) { return r.price; }).filter(function (v) { return v !== null; });
    return p.length ? { low: Math.min.apply(null, p), high: Math.max.apply(null, p) } : null;
  }
  // The view an empty list's button opens: the search and the filters go, then only what the button names is set.
  function view(o) {
    return function () {
      clearFilters();
      if (o.low !== undefined) setLd(o.low);
      if (o.live && statusOn()) st.status = 'live';
      if (o.max) st.r.price_max = String(o.max);
      if (o.q) st.q = o.q;
      if (o.sort) { st.sort = o.sort; st.dir = o.dir || col(o.sort).first; }
      toPanel();
      changed();
      var b = $('#rows .bx-r-open');
      if (b) b.focus({ preventScroll: true });
    };
  }
  var LIVE = { say: 'Search takes a name, a market, a plan or a price.', acts: [{ t: 'Show the strategies available now', go: view({ live: true }) }] };
  var CHEAP = { t: 'Show the lowest price first', go: view({ live: true, sort: 'price', dir: 'asc' }) };
  // The four parts of the day data/extras.js counts (when), New York time, and the words that ask for each
  var HOURS = [
    { say: 'Between 6 PM and 3 AM', words: 'overnight night evening late asia asian tokyo globex' },
    { say: 'Between 3 AM and 9:30 AM', words: 'london europe european premarket pre-market early' },
    { say: 'Between 9:30 AM and 11:30 AM', words: 'morning open opening york ny rth' },
    { say: 'Between 11:30 AM and 6 PM', words: 'afternoon midday noon lunch close closing' }
  ];
  function share(slug, i) { var w = (EXTRAS[slug] || {}).when; return Array.isArray(w) && num(w[i]) !== null ? w[i] : null; }
  function hoursDoor(i) {
    if (st.ld) return null;        // the hours are counted from the standard records
    var top = released().filter(function (r) { return share(r.s.slug, i) !== null; })
      .sort(function (a, b) { return share(b.s.slug, i) - share(a.s.slug, i) || byName(a, b); }).slice(0, 5);
    return top.length ? {
      say: HOURS[i].say + ' New York time, these released strategies opened the largest share of their trades in the backtest:',
      list: top.map(function (r) { return { t: r.s.name + ' ' + share(r.s.slug, i) + '%', slug: r.s.slug }; }),
      acts: LIVE.acts
    } : null;
  }
  function priceDoor(n) {
    var span = priceSpan();
    if (!span) return null;
    // a plan at that price, when it holds a released strategy
    var plan = ((window.AFT_BOTS_CATALOG || {}).tiers || []).filter(function (t) {
      return t.price === n && released().some(function (r) { return r.g !== null && A.ladder[A.ladder.length - r.g] && A.ladder[A.ladder.length - r.g].rank <= t.rank; });
    })[0];
    var acts = n < span.low ? [CHEAP] : n < span.high ? [{ t: 'Show the ones at ' + A.dollars(n) + ' or less', go: view({ live: true, max: n, sort: 'price', dir: 'desc' }) }] : LIVE.acts;
    if (plan) return { say: plan.name + ' is the plan at ' + A.dollars(n) + ' a month.', acts: [{ t: 'See the plans', href: '#plans' }].concat(acts) };
    return { say: n < span.low ? lowWords(span.low) : n < span.high ? 'No strategy is exactly ' + A.dollars(n) + ' a month.' : 'One strategy costs ' + A.dollars(span.low) + ' to ' + A.dollars(span.high) + ' a month.', acts: acts };
  }
  function lowWords(low) { return 'The lowest price for one strategy is ' + A.dollars(low) + ' a month' + (A.trialDays ? ', after ' + A.trialDays + ' free days.' : '.'); }
  var YT = (window.AFT_CONFIG || {}).youtube;
  // In this order; the first that holds one of the typed words is the one shown.
  var DOORS = [
    { words: 'prop props firm firms funded funding evaluation eval challenge payout', make: function () {
      return { say: 'Trading a prop firm account? Low drawdown mode lists the strategies that have a second backtest with a reduced drawdown. The calculator runs a strategy through your account\'s own loss limits.',
        acts: [HAS_LD ? { t: st.ld ? 'Show every strategy in this mode' : 'Turn low drawdown mode on', go: view({ low: true }) } : null, { t: 'Open the calculator', href: '/trading-bots/calculator/' }] };
    } },
    { words: 'cheap cheapest cheaper price prices priced pricing cost costs affordable budget inexpensive lowest', make: function () {
      var span = priceSpan();
      return span ? { say: lowWords(span.low), acts: [CHEAP, { t: 'What it really costs', href: '/trading-bots/costs/' }] } : null;
    } },
    { words: HOURS[0].words, make: function () { return hoursDoor(0); } },
    { words: HOURS[1].words, make: function () { return hoursDoor(1); } },
    { words: HOURS[2].words, make: function () { return hoursDoor(2); } },
    { words: HOURS[3].words, make: function () { return hoursDoor(3); } },
    { words: 'beginner beginners newbie new start starter learn learning lesson lessons course easy easiest', make: function () {
      return { say: 'New to futures? Start with the free lessons, and practice on paper in the AFT Challenge, before you pay for a strategy.',
        acts: [YT ? { t: 'Watch the free lessons on YouTube', href: YT, out: true } : null, { t: 'See the AFT Challenge', href: '/challenge/' }] };
    } },
    { words: 'safe safer safest risk risky conservative drawdown', make: function () {
      return { say: 'No backtest makes a strategy safe. The list can start with the smallest max drawdown in the backtest.', acts: [{ t: 'Smallest max drawdown first', go: view({ live: true, sort: 'dd', dir: 'asc' }) }] };
    } },
    { words: 'best top winner winners leader leaders leaderboard ranking ranked', make: function () {
      return { say: 'The Leaderboard ranks the strategies month by month, by return on drawdown in the backtest.', acts: [{ t: 'Open the Leaderboard', href: '/trading-bots/leaderboard/' }] };
    } },
    { words: 'free trial', make: function () {
      return A.trialDays ? { say: 'Every strategy available now starts with ' + A.trialDays + ' free days.', acts: LIVE.acts } : null;
    } },
    { words: 'billing cancel canceling refund refunds', make: function () { return { say: 'Billing, access and canceling have a page of their own.', acts: [{ t: 'Billing, access and canceling', href: '/trading-bots/billing/' }] }; } },
    { words: 'setup install installation broker crosstrade tradovate ninjatrader tradingview', make: function () { return { say: 'The setup guide goes from the TradingView chart to your broker, step by step.', acts: [{ t: 'Open the setup guide', href: '/trading-bots/setup/' }] }; } }
  ];
  // The first door that knows one of the typed words; four letters or more of a word are enough ("begin", "overni").
  function door(q) {
    var typed = q.trim().toLowerCase().split(/[^a-z-]+/).filter(Boolean), p = askedPrice(q), out = null;
    if (p) return priceDoor(p.n);
    DOORS.some(function (d) {
      var hit = d.words.split(' ').some(function (w) { return typed.some(function (t) { return t === w || (t.length >= 4 && w.indexOf(t) === 0); }); });
      if (hit) out = d.make();
      return !!out;
    });
    return out;
  }
  // How many letters apart two words are (added, left out or changed), for a name that was nearly typed
  function apart(a, b) {
    var row = [], i, j;
    for (j = 0; j <= b.length; j++) row[j] = j;
    for (i = 1; i <= a.length; i++) {
      var last = row[0];
      row[0] = i;
      for (j = 1; j <= b.length; j++) {
        var was = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
        last = was;
      }
    }
    return row[b.length];
  }
  function nearName(q) {
    var t = q.trim().toLowerCase().replace(/^the\s+/, ''), best = null, at = t.length >= 7 ? 3 : 2;        // under two letters off; under three for a longer word
    if (t.length < 4) return null;
    all.forEach(function (r) {
      if (st.ld && !r.fl) return;
      var d = apart(t, r.s.name.toLowerCase().replace(/^the\s+/, ''));
      if (d < at) { at = d; best = r; }
    });
    return best;
  }
  // How many rows the search alone would find, were the filters off
  function withoutFilters() {
    var keep = { market: st.market, grade: st.grade, status: st.status, type: st.type, r: st.r }, n;
    st.market = st.grade = st.status = st.type = '';
    st.r = {};
    RANGES.forEach(function (c) { st.r[c.k + '_min'] = st.r[c.k + '_max'] = ''; });
    n = all.filter(passes).length;
    Object.keys(keep).forEach(function (k) { st[k] = keep[k]; });
    return n;
  }
  function nextStep() {
    var q = st.q.trim(), n = q && active() ? withoutFilters() : 0, near;
    if (n) return { say: (n === 1 ? '1 strategy matches' : n + ' strategies match') + ' it without the filters.', acts: [{ t: 'Search without the filters', go: view({ q: q }) }] };
    if (!q) return { say: '', acts: LIVE.acts };
    var d = door(q);
    if (d) return d;
    near = nearName(q);
    if (near) return { say: 'Did you mean ' + near.s.name + '?', acts: [{ t: 'Show ' + near.s.name, go: view({ q: near.s.name }) }] };
    return LIVE;
  }
  var goes = [];        // what each button of the empty list does, in their order
  function drawEmpty(off) {
    var step = off.length ? { say: '', acts: [] } : nextStep(), say = $('#empty-say'), list = $('#empty-list');
    $('#empty-msg').textContent = emptyWords(off);
    say.textContent = step.say;
    say.hidden = !step.say;
    list.hidden = !(step.list && step.list.length);
    list.innerHTML = (step.list || []).map(function (x) { return '<li><button type="button" class="btn btn-ghost" data-slug="' + esc(x.slug) + '">' + esc(x.t) + '</button></li>'; }).join('');
    goes = [];
    $('#empty-acts').innerHTML = step.acts.filter(Boolean).map(function (a, i) {
      var cls = 'btn ' + (i || step.list ? 'btn-ghost' : 'bx-btn-red');        // one red button at most, and none under the strategies themselves
      if (a.href) return '<a class="' + cls + '" href="' + esc(a.href) + '"' + (a.out ? ' rel="noopener" target="_blank"' : '') + '>' + esc(a.t) + '</a>';
      goes.push(a.go);
      return '<button type="button" class="' + cls + '" data-go="' + (goes.length - 1) + '">' + esc(a.t) + '</button>';
    }).join('');
    $('#empty-ld-off').hidden = !off.length;
  }
  function draw() {
    setMode();
    document.body.classList.toggle('bx-ld-on', st.ld);
    $('#ld-note').hidden = !st.ld;
    $('#ld-chip').hidden = !st.ld;
    asOf();
    segState();
    var list = all.filter(passes).sort(order);
    if (st.open && !list.some(function (r) { return r.s.slug === st.open; })) st.open = st.vs = '';
    if (hl && !list.some(function (r) { return r.s.slug === hl; })) hl = '';
    $('#rows').innerHTML = list.map(rowHtml).join('');
    $('#table-frame').hidden = !list.length;
    $('#table-notes').hidden = !list.length;
    $('#empty').hidden = !!list.length;
    if (!list.length) drawEmpty(offMode());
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
  // the strategy's own buying facts (what one script contains, the script that already holds it, the least
  // TradingView plan), over its trial line and button. Nothing is printed for a strategy without such a fact.
  // the list is always in the card (hidden while it is empty), because the record adds its profile line at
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
  // over the record, what kind of script this is: a combined script's chip ("Combines 6 strategies"), or
  // for a strategy that a combined script also holds, a quiet line naming those scripts (bots.js combChip, insideWords).
  function kindHtml(s) {
    var chip = A.combChip ? A.combChip(s) : '', ins = (A.insideWords ? A.insideWords(s) : '').replace(/^Also inside/, 'Inside');   // the fact under the record says "Also inside", with its warning
    return chip || ins ? '<p class="bx-c-kind">' + chip + (ins ? '<span class="bx-c-in">' + esc(ins) + '</span>' : '') + '</p>' : '';
  }
  var LD_LINE = 'Low drawdown mode: this is the backtest with the setting \u201cRun in low drawdown mode\u201d on. Its max drawdown is a backtest result, not a limit on a live or prop firm account\u2019s drawdown. Tick the setting at the top of the strategy\u2019s settings before you create the alert.';
  // A link to a strategy in low drawdown mode (?mode=low#slug) whose strategy has no such record opens its standard
  // record, and the card says so (takeHash sets ldGone; the same words are read out through the count's live region).
  function goneWords(r) { return r.s.name + ' has no low drawdown record, so low drawdown mode was turned off.' + (r.fs ? ' This is its standard record.' : ''); }
  // A released strategy's record links to that strategy's own page, an address made for reading and sharing. The list of
  // names under the table (index.html, #by-name) says which strategies have a page.
  function pageHtml(s) {
    return A.isSoon(s) || !$('#by-name a[href="/trading-bots/strategies/' + s.slug + '/"]') ? '' : '<p class="bx-calc-l bx-c-page"><a href="/trading-bots/strategies/' + esc(s.slug) + '/">Open the page for ' + esc(s.name) + '</a></p>';
  }
  // The card: over everything what kind of script it is and the Compare with list, then the comparison (empty until a
  // second strategy is picked) and the record. One of the two shows (showVs). The card ends with a button that closes
  // it and goes back to its row: on a phone the record is several screens long.
  function cardHtml(r) {
    return '<div class="bx-c-top">' + kindHtml(r.s) + pickHtml(r) + '</div>' +
      (st.ld ? '<p class="bx-c-ld">' + esc(LD_LINE) + '</p>' : (ldGone === r.s.slug ? '<p class="bx-c-ld is-off">' + esc(goneWords(r)) + '</p>' : '')) +
      '<div class="bx-vs" hidden></div>' +
      '<div class="bx-c-own"><div class="bx-c-rec">' + (r.f ? '<p class="bx-note bx-wait">Loading…</p>' : '<p class="bx-c-none">No figures published yet</p>') + '</div>' +
      '<p class="bx-c-hyp">' + esc(HYPOTHETICAL) + '</p>' + factsHtml(r.s) + pageHtml(r.s) +
      (A.isSoon(r.s) ? (A.tellLink && !r.f ? '<p class="bx-c-tell">' + A.tellLink(r.s.name) + '</p>' : '') : (r.f ? '' : tvHtml(r.s)) +   // with a record, its check part carries this link (bots.js checkPart)
        (A.trialWords && A.trialWords(r.price) ? '<p class="bx-c-trial">' + esc(A.trialWords(r.price)) + '</p>' : '') +   // its trial, over its button
        '<div class="bx-c-buy">' + buyHtml(r) + '</div>') +
      '<p class="bx-c-end"><button type="button" class="btn btn-ghost bx-c-close">Close ' + esc(r.s.name) + '</button></p></div>';
  }

  /* ---------- two strategies side by side ---------- */
  // Any strategy with a record in the mode shown can stand beside the open one. The list is grouped by market, the
  // released strategies of a market first.
  function canVs(slug, other) { return !!other && other !== slug && !!bySlug[other] && !!bySlug[other].f; }
  function pickHtml(r) {
    if (!r.f) return '';
    var groups = [], at = {};
    all.forEach(function (o) {
      if (!canVs(r.s.slug, o.s.slug)) return;
      var m = String(o.s.market_line || o.s.chip || 'Other');
      if (!Object.prototype.hasOwnProperty.call(at, m)) { at[m] = groups.length; groups.push({ m: m, list: [] }); }
      groups[at[m]].list.push(o);
    });
    if (!groups.length) return '';
    return '<div class="bx-vs-pick"><label class="bx-vs-l"><span>Compare with</span><select class="bx-vs-sel"><option value="">Choose a strategy</option>' + groups.map(function (g) {
      return '<optgroup label="' + esc(g.m) + '">' + g.list.filter(function (o) { return !A.isSoon(o.s); }).concat(g.list.filter(function (o) { return A.isSoon(o.s); })).map(function (o) {
        return '<option value="' + esc(o.s.slug) + '">' + esc(o.s.name) + (A.isSoon(o.s) ? ' (coming soon)' : '') + '</option>';
      }).join('') + '</optgroup>';
    }).join('') + '</select></label><button type="button" class="btn btn-ghost bx-vs-x" hidden>Back to the record</button></div>';
  }
  function list2(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function arr(a) { return Array.isArray(a) ? a : typeof a === 'string' ? [a] : []; }
  // What the two have in common: one script that holds the other, two scripts that hold strategies in common, two in one
  // market, or none of these; then, for every pair, the one rule about accounts. A part that is not listed on this page
  // is counted and not named.
  var ONE_EACH = ' Run one strategy per market in an account. At a prop firm, run only one index strategy (MNQ, MES, MYM or M2K): several can accidentally hedge each other. A gold or Bitcoin strategy can run beside it.';
  function togetherWords(a, b) {
    var holds = function (x, y) { return arr(x.contains).indexOf(y.slug) >= 0 || arr(y.inside).indexOf(x.slug) >= 0; };
    if (holds(a, b)) return a.name + ' already contains ' + b.name + '.' + ONE_EACH;
    if (holds(b, a)) return b.name + ' already contains ' + a.name + '.' + ONE_EACH;
    var parts = function (s) { return arr(s.contains).concat(arr(s.also_holds)); }, both = parts(a).filter(function (x) { return parts(b).indexOf(x) >= 0; });
    var known = both.filter(function (x) { return bySlug[x]; }).map(function (x) { return bySlug[x].s.name; }), rest = both.length - known.length;
    if (both.length) {
      if (rest) known.push(rest === 1 ? 'one part that is not sold on its own' : rest + ' parts that are not sold on their own');
      return 'Both hold ' + list2(known) + '.' + ONE_EACH;
    }
    var none = isCombined(a) || isCombined(b) ? 'hold none of the same strategies' : 'are two separate strategies';
    return (a.chip && a.chip === b.chip ? 'Both trade ' + a.chip
      : 'They trade different markets' + (a.chip && b.chip ? ', ' + a.chip + ' and ' + b.chip + ',' : '')) + ' and ' + none + '.' + ONE_EACH;
  }
  function small(t) { return t ? '<small>' + esc(t) + '</small>' : ''; }
  function dates(from, to) { return from === to ? A.day(from) : (from.slice(0, 4) === to.slice(0, 4) ? A.day(from).slice(0, -6) : A.day(from)) + ' to ' + A.day(to); }        // the year once when both share it
  // The share of its trades a strategy opened in each part of the day, each with its bar (data/extras.js, when), in the
  // words of the record's own How it trades part (bots.js)
  var PARTS = ['18:00 to 3:00', '3:00 to 9:30', '9:30 to 11:30', '11:30 to 18:00'];
  function whenHtml(slug) {
    var w = PARTS.map(function (t, i) { return share(slug, i); });
    if (w.some(function (v) { return v === null; })) return '';
    return '<ul class="bx-vs-h">' + PARTS.map(function (t, i) {
      return '<li><span>' + t + '</span><b>' + w[i] + '%</b><i aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, w[i])) + '%"></i></i></li>';
    }).join('') + '</ul>';
  }
  function splitWords(slug) {
    var x = EXTRAS[slug] || {}, l = arr(x.long)[0], s = arr(x.short)[0];
    if (num(l) === null || num(s) === null || !(l + s > 0)) return '';
    var p = Math.round(l / (l + s) * 100);
    return p + '% long, ' + (100 - p) + '% short';
  }
  // The counts of data/extras.js belong to one trade list: they are shown when the record names that same list.
  function sameList(slug, d) {
    var r = (EXTRAS[slug] || {}).r;
    return !!r && String((d.source || {}).trade_list_sha256 || '').indexOf(r) === 0;
  }
  // One side's cells, by row. d: its record, null while it loads, false when it did not load. The figures of the
  // catalog stand at once; the days come from the record. In low drawdown mode the long and short split and the hours
  // are left out: they are counted from the standard record's trades.
  function vsSide(r, d) {
    var s = r.s, f = r.f || {}, show = f.display || {}, wait = d === null ? 'Loading\u2026' : d === false ? 'Did not load' : '', t = (d && d.test) || {}, w = (d && d.worked_out) || {}, h = d && A.hardDays ? A.hardDays(d) : null, o = {};
    var plan = r.g === null ? '' : '<span class="bx-tier" data-lvl="' + A.finish(s.tier) + '">' + esc(planOf(r.g)) + '</span>';
    o.market = esc(s.market_line || s.chip || '');
    o.price = (plan ? plan + ' ' : '') + (r.price !== null ? '<span class="bx-vs-pr"><b>' + esc(A.dollars(r.price)) + '</b> a month</span>' + (slot(r) ? '<button class="crt-add crt-add-sm" type="button" data-crt="add" data-crt-t="strat" data-crt-id="' + esc(s.slug) + '">Add to cart</button>' : '')
      : '<span class="bx-vs-pr">' + (A.isSoon(s) ? 'Coming soon' : 'Price at release') + '</span>');
    o.kind = isCombined(s) ? (A.combCount(s) || 'Several') + ' strategies in one script' : 'One strategy';
    o.fq = esc(perDay(show.trade_frequency));
    o.wr = esc(show.win_rate || '');
    o.pf = esc(A.pf2(r.f));
    o.dd = esc(show.max_drawdown_usd || '');
    o.worst = wait || (num(w.worst_day_usd) === null ? '' : '<span class="' + (w.worst_day_usd < 0 ? 'bx-neg' : '') + '">' + esc(A.usd(w.worst_day_usd, true)) + '</span>' + small(w.worst_day_date ? A.day(w.worst_day_date) : ''));
    o.losing = wait || (h ? esc(h.losing.toLocaleString('en-US') + ' of ' + h.days.toLocaleString('en-US')) + small(h.losing_pct + '% of the days with a closed trade') : '');
    o.below = wait || (h ? (h.below.len ? esc(h.below.len.toLocaleString('en-US') + (h.below.len === 1 ? ' day' : ' days')) + small(dates(h.below.from, h.below.to) + (h.below.open ? '; not back at a high when the test ended' : '')) : 'None') : '');
    var counts = !st.ld && !!EXTRAS[s.slug], ok = counts && d && sameList(s.slug, d);
    o.split = ok ? esc(splitWords(s.slug)) : counts && !d ? wait : '';
    o.when = ok ? whenHtml(s.slug) : counts && !d ? wait : '';
    o.test = f.window_from && f.window_to ? esc(dates(f.window_from, f.window_to)) : '';
    return o;
  }
  var ROWS = [
    ['market', 'Market'], ['price', 'Plan and price'], ['kind', 'What it holds'], ['fq', 'Trades a day'], ['wr', 'Win rate'], ['pf', 'Profit factor'], ['dd', 'Max drawdown'], ['worst', 'Worst day'],
    ['losing', 'Losing days'], ['below', 'Longest time below a previous high'], ['split', 'Long and short'], ['when', 'When it opens its trades', 'New York time'], ['test', 'Dates tested']
  ];
  // A table in roles, as the Library's own rows are: it is laid out as a grid, and on a phone each row's name stands
  // over its two cells. A row neither side has a figure for is left out.
  function compareHtml(a, b, da, db) {
    var x = vsSide(a, da), y = vsSide(b, db), head = a.s.name + ' and ' + b.s.name;
    return '<p class="bx-vs-say">' + esc(togetherWords(a.s, b.s)) + '</p>' +
      '<div class="bx-vs-t" role="table" aria-label="' + esc(head) + ' side by side, hypothetical backtests"><div class="bx-vs-r bx-vs-hd" role="row"><span role="columnheader"><span class="bx-vh">Compared</span></span>' +
      [a, b].map(function (r) {        // --w: the longest word of the name, which sets its size where the card is narrow
        return '<span class="bx-vs-n" role="columnheader" style="--w:' + String(r.s.name).split(/\s+/).reduce(function (m, w) { return Math.max(m, w.length); }, 1) + '">' + A.nameSpan(r.s) + '</span>';
      }).join('') + '</div>' +
      ROWS.filter(function (r) { return x[r[0]] || y[r[0]]; }).map(function (r) {
        return '<div class="bx-vs-r" role="row"><span class="bx-vs-k" role="rowheader">' + esc(r[1]) + small(r[2]) + '</span>' +
          [x, y].map(function (o) { return '<div class="bx-vs-c" role="cell">' + (o[r[0]] || NONE) + '</div>'; }).join('') + '</div>';
      }).join('') + '</div>' +
      '<p class="bx-c-hyp">' + esc(HYPOTHETICAL) + (st.ld ? ' Both columns are the low drawdown mode records.' : '') + '</p>' +
      '<p class="bx-c-end"><button type="button" class="btn btn-ghost bx-vs-x">Back to the record of ' + esc(a.s.name) + '</button>' +
      '<button type="button" class="btn btn-ghost bx-vs-go" data-slug="' + esc(b.s.slug) + '">Open the record of ' + esc(b.s.name) + '</button></p>';
  }
  // Shows the open card's comparison, or its record when none is picked. The list keeps its place and its focus.
  function showVs() {
    var card = $('#rows .bx-card'), slug = st.open, other = st.vs, sel = card && $('.bx-vs-sel', card);
    if (!sel) return;
    var box = $('.bx-vs', card), a = bySlug[slug], b = bySlug[other], got = [null, null];
    sel.value = other;
    $('.bx-vs-x', card).hidden = !other;
    box.hidden = !other;
    $('.bx-c-own', card).hidden = !!other;
    if (!other) { box.innerHTML = ''; return; }
    function put() {
      if (st.open !== slug || st.vs !== other || !card.isConnected) return;
      box.innerHTML = compareHtml(a, b, got[0], got[1]);
    }
    put();
    Promise.all([slug, other].map(function (s, i) {
      return getDoc(s).then(function (d) { got[i] = d && d.status === 'figures' ? d : false; }, function () { got[i] = false; });
    })).then(put);
  }
  function pickVs(other) {
    st.vs = canVs(st.open, other) ? other : '';
    st.vsOf = st.open;
    showVs();
    toAddress();
    barSync();
    if (st.vs) say('Comparing ' + bySlug[st.open].s.name + ' with ' + bySlug[st.vs].s.name + '.');
  }
  // Back to the record: the top of the card, with the list in focus (it is where the comparison was picked)
  function dropVs() {
    pickVs('');
    var th = $('#rows tr[data-slug="' + st.open + '"] .bx-c-name'), sel = $('#rows .bx-vs-sel');
    if (sel) sel.focus({ preventScroll: true });
    if (th) th.scrollIntoView({ block: 'start', inline: 'nearest' });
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
      '</div>' + (A.hypoFull || '') + (A.replayPart && !st.ld ? A.replayPart(d, A.isSoon((bySlug[d.slug] || {}).s)) : '') + daily +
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
    if (!keep) { st.vs = ''; ldGone = ''; watchOpen(null); }
  }
  // again: the same card drawn again after the list was (draw)
  function openCard(slug, again) {
    closeCard(true);
    if (slug !== ldGone) ldGone = '';
    if (st.vsOf !== slug || !canVs(slug, st.vs)) st.vs = '';        // a comparison belongs to its card, and to a strategy with a record in the mode shown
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
    if (st.vs) showVs();
    getDoc(slug).then(function (d) {
      var card = document.getElementById(id);
      if (!card || st.open !== slug) return;
      $('.bx-c-rec', card).innerHTML = d.status === 'figures' ? recordHtml(d) : '<p class="bx-c-none">No figures published yet</p>';
      if (d.status === 'figures') { profileLine(card, d); if (A.replayFill) A.replayFill(); }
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
  // The empty list's own buttons: one that changes the view, or a strategy it names, whose record opens
  $('#empty').addEventListener('click', function (e) {
    var go = e.target.closest('button[data-go]'), one = e.target.closest('button[data-slug]');
    if (go && goes[Number(go.dataset.go)]) goes[Number(go.dataset.go)]();
    else if (one) { reveal(one.dataset.slug); focusRow(one.dataset.slug); }
  });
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
  // The comparison: picked from the open card's list, closed by its two buttons, and the button that opens the other record.
  $('#rows').addEventListener('change', function (e) {
    if (e.target.classList.contains('bx-vs-sel')) pickVs(e.target.value);
  });
  $('#rows').addEventListener('click', function (e) {
    if (e.target.closest('.bx-vs-x')) { dropVs(); return; }
    var go = e.target.closest('.bx-vs-go');
    if (!go) return;
    reveal(go.dataset.slug);
    focusRow(go.dataset.slug);
  });
  function focusRow(slug) {
    var th = $('#rows tr[data-slug="' + slug + '"] .bx-c-name');
    if (!th) return;
    $('.bx-r-open', th).focus({ preventScroll: true });
    th.scrollIntoView({ block: 'start', inline: 'nearest' });
  }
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
    if (!location.hash) return;
    var u = new URLSearchParams(location.search);        // the open card's comparison goes with its #slug
    u.delete('vs');
    history.replaceState(null, '', location.pathname + (String(u) ? '?' + u : ''));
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
    reveal(slug);
    landing = slug;
    land();
  }
  // Opens a strategy's card, whatever the view. A strategy the view leaves out is shown all the same: the filters go, and
  // if it has no low drawdown record the mode goes too, which its card then says in a line of its own (ldGone) and the
  // count's live region reads out.
  function reveal(slug) {
    var gone = false;
    if (!passes(bySlug[slug])) {
      clearFilters();
      if (!passes(bySlug[slug])) { setLd(false); gone = true; toPanel(); }
    }
    if (gone) ldGone = slug;
    st.open = slug;
    changed();
    if (gone) say(goneWords(bySlug[slug]));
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
    if (st.vs) { if (inSearch) pickVs(''); else dropVs(); return; }        // the comparison closes first, its card stays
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
