/* AFT Trading Bots: the cart. One cart on every Trading Bots page, kept in localStorage, opened from the count
   in the top bar (nav.css's bar; the count is added here). It needs no server and holds no key: Whop's plan ids are public.
   - What can be added: each tier, Lifetime, and each released strategy with a price (never a coming-soon one). The prices,
     names and tiers come from data/catalog.js; each item's Whop checkout link from bots-config.js (checkout,
     strategyCheckout), and its plan id is the last part of that link.
   - The rules: a tier takes out the single strategies it already includes, and says so; one tier at a time (a second
     replaces the first); Lifetime is checked out alone (adding it replaces the cart; adding anything to a Lifetime cart asks
     first); when the singles cost at least as much as the lowest tier that holds them all, one line says so with a button to
     switch. With bots-config.js multiCart off, the cart holds one item and says why. A plan with no released strategy
     (emptyTier) carries a warning in the cart, or with bots-config.js sellUnreleasedTiers off cannot be added at all.
     Two strategies in the cart that hold the same strategies (the catalog's contains, inside and also_holds) get an amber
     note with a button to take the extra one out and one to keep both (overlap()); nothing is ever refused.
   - Checkout: Whop's embedded checkout (cdn.whop.com elements, loaded only when Checkout is pressed) is mounted in the cart
     panel with every plan in the cart as one charge (items), returning to /trading-bots/thanks/. Items are fixed when it is
     made, so any change to the cart takes it down. If it does not load, each item links to its own Whop checkout.
   - An add: the count in the top bar and the bar at the bottom of the page say it. The panel opens by itself only when the
     add has something the buyer must read (an item that was replaced or taken out, two items that take the same trades) or
     asks a question (Lifetime). A plan that costs less than the items is said in the bar, where the page has one (add(), bar()).
   - An address: ?add=<plan or strategy slug> puts it in the cart (only what is on sale), and #cart opens the panel; both
     leave the address once they are used, so a page read again adds nothing (fromAddress()).
   - The bar at the bottom of the page is on screen while the cart holds something, while a strategy is open, and on the
     plans page once the visitor is past the plans (bar(), is-away).
   - Where it hooks in: the tier cards' buttons and the bar at the bottom of the bots page and the Strategy Library (bots.js
     calls window.AFT_CART.bar after each of its redraws), the strategy cards, the Library's lines and open cards. */
(function () {
  'use strict';

  var KEY = 'aft-bots-cart';
  var PLACED = 'aft-bots-placed';   // the time a Lifetime order was placed, for the thanks page (used once there)
  var LAST = 'aft-bots-last';       // what the cart held when its checkout was opened (names and types only), for the thanks page
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WHOP_JS = 'https://cdn.whop.com/elements/amber/elements.js';
  var THANKS = '/trading-bots/thanks/';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function per(it) { return it.t === 'life' ? ' once' : ' a month'; }
  function list(names) { return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]; }

  /* ---------- data: config and catalog (loaded here on pages that do not load them) ---------- */
  function cfg() { return window.AFT_BOTS_CONFIG || null; }
  function cat() { return window.AFT_BOTS_CATALOG || null; }
  function load(src) {
    return new Promise(function (ok) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = ok;
      document.head.appendChild(s);
    });
  }
  var V = '?v=68';   // the site's cache token (README.md, "Cache token")
  var ready = null;
  function data() {
    if (!ready) ready = Promise.all([cfg() ? 0 : load('/trading-bots/bots-config.js' + V), cat() ? 0 : load('/trading-bots/data/catalog.js' + V)]);
    return ready;
  }
  function link(it) {
    if (it.t === 'tier' && closedTier(it.id)) return '';
    var c = cfg() || {}, m = it.t === 'strat' ? (c.strategyCheckout || {}) : (c.checkout || {});
    var u = m[it.t === 'life' ? 'lifetime' : it.id];
    return typeof u === 'string' && /^https:\/\/whop\.com\/checkout\/plan_[A-Za-z0-9]+\/?$/.test(u) ? u : '';
  }
  function plan(it) { var u = link(it); return u ? u.match(/plan_[A-Za-z0-9]+/)[0] : ''; }
  // Is any checkout link set? When none is (bots-config.js), the empty cart says checkout is opening soon.
  function anyOpen() {
    var c = cfg(); if (!c) return true;
    var a = c.checkout || {}, b = c.strategyCheckout || {};
    return Object.keys(a).map(function (k) { return a[k]; }).concat(Object.keys(b).map(function (k) { return b[k]; }))
      .some(function (u) { return typeof u === 'string' && /^https:\/\/whop\.com\/checkout\/plan_[A-Za-z0-9]+\/?$/.test(u); });
  }
  function multi() { var c = cfg(); return !c || c.multiCart !== false; }
  // The free trial's length (bots-config.js trialDays). Every monthly item starts with it; Lifetime has none.
  function trialDays() { var c = cfg(), d = c && c.trialDays; return typeof d === 'number' && d > 0 ? Math.floor(d) : 0; }
  function tiers() { return ((cat() || {}).tiers || []).slice().sort(function (a, b) { return a.rank - b.rank; }); }
  function tierById(id) { return tiers().filter(function (t) { return t.id === id; })[0] || null; }
  function strat(slug) { return ((cat() || {}).strategies || []).filter(function (s) { return s && s.slug === slug; })[0] || null; }
  // A strategy's tier, as bots.js places it: a grade that is set decides it (1 the top tier, 4 the lowest)
  function tierOf(s) {
    var ts = tiers();
    if (s && [1, 2, 3, 4].indexOf(s.grade) >= 0 && ts[ts.length - s.grade]) return ts[ts.length - s.grade].id;
    return s && tierById(s.tier) ? s.tier : null;
  }
  // A plan with no released strategy, its own or a lower plan's, as bots.js counts it (every one it holds is coming
  // soon). bots-config.js sellUnreleasedTiers: true = it stays purchasable and the cart warns; false = it is closed:
  // it has no link, cannot be added, and a saved one is dropped.
  function emptyTier(id) {
    var t = tierById(id);
    if (!t) return false;
    return !((cat() || {}).strategies || []).some(function (s) {
      var st = s && s.coming_soon !== true ? tierById(tierOf(s)) : null;
      return !!st && st.rank <= t.rank;
    });
  }
  function sellEmpty() { var c = cfg(); return !c || c.sellUnreleasedTiers !== false; }
  function closedTier(id) { return !sellEmpty() && emptyTier(id); }
  function sellable(s) { return !!s && s.named === true && s.coming_soon !== true && typeof s.price === 'number' && s.price > 0 && !!link({ t: 'strat', id: s.slug }); }
  function rankOf(it) {
    if (it.t === 'tier') { var t = tierById(it.id); return t ? t.rank : 0; }
    if (it.t === 'strat') { var tr = tierById(tierOf(strat(it.id))); return tr ? tr.rank : Infinity; }
    return Infinity;
  }
  // An item as the cart shows it. The catalog's name and price win over the copy kept with the item.
  function fresh(it) {
    var o = { t: it.t, id: it.id, name: it.name, price: it.price };
    if (it.t === 'tier') { var t = tierById(it.id); if (t) { o.name = t.name; o.price = t.price; } }
    if (it.t === 'strat') { var s = strat(it.id); if (s) { o.name = s.name; o.price = s.price; } }
    return o;
  }
  function valid(it) {
    if (!it || ['tier', 'strat', 'life'].indexOf(it.t) < 0) return false;
    if (!cat() || !cfg()) return typeof it.name === 'string' && typeof it.price === 'number';
    if (it.t === 'tier') return !!tierById(it.id) && !!link(it);
    if (it.t === 'strat') return sellable(strat(it.id));
    return cfg().lifetime === true && !!link(it) && typeof it.price === 'number';
  }

  /* ---------- the cart itself ---------- */
  var cart = [];
  var kept = [];   // the overlaps the buyer chose to keep, as 'slug|slug' pairs, saved with the cart (overlap(), below)
  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null'), items = v && Array.isArray(v.items) ? v.items : [];
      cart = items.filter(valid).map(fresh);
      kept = v && Array.isArray(v.keep) ? v.keep.filter(function (k) { return typeof k === 'string'; }) : [];
      if (items.some(function (x) { return x && x.t === 'tier' && closedTier(x.id); })) write();   // a closed plan saved earlier is dropped for good
    }
    catch (e) { cart = cart.filter(valid).map(fresh); }   // private mode: the cart lives for this page only
  }
  function write() {
    // a kept pair lasts while both of its strategies are in the cart
    kept = kept.filter(function (k) { return k.split('|').every(function (id) { return has('strat', id); }); });
    var o = { v: 1, items: cart };
    if (kept.length) o.keep = kept;
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
  }
  function has(t, id) { return cart.some(function (x) { return x.t === t && (t === 'life' || x.id === id); }); }
  function tierIn() { return cart.filter(function (x) { return x.t === 'tier'; })[0] || null; }
  function lifeIn() { return has('life'); }
  // What already holds a strategy: the tier in the cart that includes it, or Lifetime
  function holder(slug) {
    if (lifeIn()) return 'Lifetime';
    var t = tierIn(), s = strat(slug), r = rankOf({ t: 'strat', id: slug });
    return t && s && rankOf(t) >= r ? t.name : '';
  }
  function total() { return cart.reduce(function (a, x) { return a + x.price; }, 0); }
  // The lowest tier that holds every single in the cart (and the tier in it), when it costs no more than the cart
  function cheaper() {
    if (lifeIn() || !multi()) return null;
    var singles = cart.filter(function (x) { return x.t === 'strat'; });
    if (!singles.length) return null;
    var need = Math.max.apply(null, cart.map(rankOf));
    var t = tiers().filter(function (x) { return x.rank === need; })[0];
    if (!t || !link({ t: 'tier', id: t.id }) || has('tier', t.id) || t.price > total()) return null;
    return t;
  }
  // Two strategies in the cart that would take some trades twice, from the catalog's contains, inside and also_holds
  // (names and relations only). 'contains': one script already holds the other (a lists b in contains, or b lists a in
  // inside). 'twins': two scripts whose parts overlap, the rule bots.js facts() uses for "Shares strategies with". A pair
  // the buyer chose to keep (kept) is left out. Read on every redraw, so a cart restored from localStorage is checked too.
  function arr(a) { return Array.isArray(a) ? a : typeof a === 'string' ? [a] : []; }
  function pairKey(a, b) { return [a, b].sort().join('|'); }
  function overlap() {
    var out = [], ss = cart.filter(function (x) { return x.t === 'strat'; }).map(function (x) { return strat(x.id); }).filter(Boolean);
    var unkept = function (a, b) { return kept.indexOf(pairKey(a.slug, b.slug)) < 0; };
    var holds = function (a, b) { return arr(a.contains).indexOf(b.slug) >= 0 || arr(b.inside).indexOf(a.slug) >= 0; };
    var held = function (s) { return arr(s.contains).concat(arr(s.also_holds)); };
    ss.forEach(function (a) {
      var parts = ss.filter(function (b) { return b !== a && holds(a, b) && unkept(a, b); });
      if (parts.length) out.push({ kind: 'contains', a: a, others: parts });
    });
    ss.forEach(function (a, i) {
      ss.slice(i + 1).forEach(function (b) {   // b is the later-added of the two
        if (holds(a, b) || holds(b, a) || !unkept(a, b)) return;
        if (held(a).some(function (x) { return held(b).indexOf(x) >= 0; })) out.push({ kind: 'twins', a: a, others: [b] });
      });
    });
    return out;
  }
  function overlapText(o) {
    var names = o.others.map(function (s) { return s.name; });
    return o.kind === 'contains'
      ? o.a.name + ' already contains ' + list(names) + '. Run them on the same account and some trades are taken twice.'
      : o.a.name + ' and ' + names[0] + ' share strategies. Do not run both on the same account.';
  }

  // The plan tip's sentence, in the panel and in the bar
  function cheaperText(c) {
    var saved = total() - c.price;
    return c.name + ' includes ' + (cart.length > 1 ? 'all of these' : 'it') + ' for ' + money(c.price) + ' a month' + (saved > 0 ? ', ' + money(saved) + ' less' : '') + '.';
  }
  // Meta: one AddToCart for each item that goes into the cart, with its price and the kind of item it is (a plan, a
  // strategy, Lifetime). No strategy's name is sent. tracking.js sends nothing where the pixel is off or the visit is
  // excluded.
  function addEvent(it) {
    try {
      if (typeof window.aftTrack === 'function') window.aftTrack('AddToCart', { content_name: it.t === 'strat' ? 'bots-strategy' : (it.t === 'life' ? 'bots-lifetime' : 'bots-plan'), content_category: 'bots', value: it.price, currency: 'USD' });
    } catch (e) { /* ignore */ }
  }

  var note = '', ask = null;     // the one line about the last change; a pending question (Lifetime)
  var said = '';                 // the plan tip after the last add, for the bar at the bottom of the page, until the next change or until the cart is opened
  function add(it, fromPanel) {
    it = fresh(it);
    if (it.t === 'tier' && closedTier(it.id)) return;   // not open yet: nothing is added
    note = ''; ask = null; said = '';
    if (it.t === 'strat') {
      if (has('strat', it.id)) { open(); return; }
      var h = lifeIn() ? '' : holder(it.id);   // Lifetime holds every strategy too, but the rule for it is to ask (below)
      if (h) { note = it.name + ' is already in ' + h + ', in your cart.'; open(); return; }
    }
    if (!multi()) {
      if (cart.length && !(cart.length === 1 && cart[0].t === it.t && cart[0].id === it.id)) note = 'Checkout takes one item at a time for now, so ' + it.name + ' replaced ' + cart[0].name + '.';
      cart = [it];
    } else if (it.t === 'life') {
      if (cart.length) note = 'Lifetime is checked out on its own, so it replaced the rest of your cart.';
      cart = [it];
    } else if (lifeIn()) {
      ask = it;
      open();
      return draw();
    } else if (it.t === 'tier') {
      var old = tierIn(), out = cart.filter(function (x) { return x.t === 'strat' && rankOf(x) <= rankOf(it); });
      var parts = [];
      if (old && old.id !== it.id) parts.push(it.name + ' replaced ' + old.name + ': one plan at a time');
      if (out.length) parts.push(it.name + ' includes ' + list(out.map(function (x) { return x.name; })) + ', so ' + (out.length > 1 ? 'they came' : 'it came') + ' out of your cart');
      if (parts.length) note = parts.join('. ') + '.';
      cart = cart.filter(function (x) { return x.t !== 'tier' && out.indexOf(x) < 0; }).concat([it]);
    } else {
      cart.push(it);
    }
    write();
    // Adding is never refused. The panel opens with what the buyer must read before checkout: a note (an item that was
    // replaced or came out of the cart) or an overlap (two items that take the same trades, with its two buttons). A plain
    // add leaves it shut. So does a plan that costs less than the items: where the page has the bar at the bottom (the
    // plans page, the Strategy Library) the bar says that one line beside its View cart button, and the panel shows it
    // with its Switch button when it is opened.
    var ov = overlap(), tip = ov.length ? null : cheaper(), hasBar = !!$('#bar');
    if (!fromPanel && hasBar && !note && !ov.length && tip) said = cheaperText(tip);
    draw();
    announce(it.name + ' added to your cart.' + (ov.length ? ' ' + overlapText(ov[0]) : ''));
    addEvent(it);
    if (fromPanel || note || ov.length) open();
    else bump();
  }
  function remove(i) { note = ''; ask = null; said = ''; cart.splice(i, 1); write(); draw(); }
  function clear() { cart = []; kept = []; note = ''; ask = null; said = ''; write(); draw(); }

  /* ---------- the count in the top bar ---------- */
  var ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M6 7h12l-1.2 12.2a1 1 0 0 1-1 .8H8.2a1 1 0 0 1-1-.8L6 7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var tb = $('.tbn .tbn-in'), countBtn = null;
  if (tb) {
    tb.classList.add('has-cart');
    var menu = $('.tbn-btn', tb);   // before the Menu button, so under 1040 px it sits beside it at the right
    (menu || tb).insertAdjacentHTML(menu ? 'beforebegin' : 'beforeend', '<button class="tbn-cart" type="button" aria-haspopup="dialog" aria-controls="crt-panel" aria-label="Cart">' + ICON + '<span class="tbn-cart-n" aria-hidden="true">0</span></button>');
    countBtn = $('.tbn-cart', tb);
    countBtn.addEventListener('click', function () { open(countBtn); });
    // From 1040 px the count is drawn after the links (cart.css), so there it also comes after them in the page, and Tab
    // reaches it in the order the eye does. Under 1040 px it stays before the Menu button, which must stand right
    // before its links (nav.css).
    var wideBar = window.matchMedia ? window.matchMedia('(min-width:1040px)') : null, links = $('.tbn-links', tb);
    var place = function () {
      var had = document.activeElement === countBtn, last = !!(wideBar && wideBar.matches && links);
      if (last && links.nextElementSibling !== countBtn) links.insertAdjacentElement('afterend', countBtn);
      else if (!last && menu && menu.previousElementSibling !== countBtn) menu.insertAdjacentElement('beforebegin', countBtn);
      else return;
      if (had) countBtn.focus({ preventScroll: true });
    };
    place();
    if (wideBar && wideBar.addEventListener) wideBar.addEventListener('change', place);
    else if (wideBar && wideBar.addListener) wideBar.addListener(place);
  }
  function bump() {
    if (!countBtn) return;
    countBtn.classList.remove('is-bump');
    void countBtn.offsetWidth;
    countBtn.classList.add('is-bump');
  }

  /* ---------- the panel ---------- */
  document.body.insertAdjacentHTML('beforeend',
    '<div class="crt-back" id="crt-back" hidden></div>' +
    '<aside class="crt" id="crt-panel" role="dialog" aria-modal="true" aria-labelledby="crt-h" hidden>' +
      '<div class="crt-head"><h2 class="crt-h" id="crt-h" tabindex="-1">Your cart</h2>' +
      '<button class="crt-x" type="button" id="crt-x" aria-label="Close the cart"><span aria-hidden="true">&times;</span></button></div>' +
      '<div class="crt-body" id="crt-body"></div>' +
    '</aside>' +
    '<p class="crt-vh" id="crt-live" aria-live="polite"></p>');
  var panel = $('#crt-panel'), back = $('#crt-back'), body = $('#crt-body'), live = $('#crt-live');
  var opener = null, mode = 'cart';
  function announce(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }
  // While the cart is open the page behind it is inert: the skip link, the top bar, the main part, the footer, and on the
  // bots pages an open strategy's view and the bar at the bottom. The cart gives back only what it made inert itself:
  // under an open strategy's view the page is inert already (bots.js), and stays so when the cart closes.
  var BEHIND = 'a.skip,header.tbn,main,footer,#sheet,#bar', madeInert = [];
  function setBehind(on) {
    if (on) $$(BEHIND).forEach(function (x) { if (!x.hasAttribute('inert')) { x.setAttribute('inert', ''); madeInert.push(x); } });
    else { madeInert.forEach(function (x) { x.removeAttribute('inert'); }); madeInert = []; }
  }
  function open(from) {
    if (from && from.nodeType === 1) opener = from;
    else if (!opener) opener = document.activeElement;
    said = '';   // the panel says it in full
    data().then(draw);
    panel.hidden = false; back.hidden = false;
    document.documentElement.classList.add('crt-lock');
    setBehind(true);
    $('#crt-h').focus({ preventScroll: true });
  }
  function close() {
    if (panel.hidden) return;
    takeDown();
    panel.hidden = true; back.hidden = true;
    document.documentElement.classList.remove('crt-lock');
    setBehind(false);   // before focus goes back to the control that opened the cart
    note = ''; ask = null; draw();
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    opener = null;
  }
  $('#crt-x').addEventListener('click', close);
  // A link in the panel to a part of this same page closes the cart, and the page goes there (focus with it, not back to
  // the control that opened the cart)
  panel.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || !a.hash || a.pathname !== location.pathname || e.ctrlKey || e.metaKey || e.shiftKey) return;
    opener = null;
    close();
  });
  back.addEventListener('click', close);
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); close(); }
  }, true);
  // While the cart is open, keyboard focus stays in it. Tab from its last control goes to its first and Shift+Tab
  // from its first (or its heading) to its last; focus that lands outside it (out of Whop's checkout frame, say) comes back
  // to its first control. Closing it returns focus to the control that opened it (close(), above).
  var STOPS = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),iframe,[tabindex]:not([tabindex="-1"])';
  function stops() { return $$(STOPS, panel).filter(function (x) { return x.getClientRects().length > 0 && !x.closest('[hidden]'); }); }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || panel.hidden) return;
    var s = stops(), a = document.activeElement, h = $('#crt-h');
    if (!s.length) { e.preventDefault(); h.focus({ preventScroll: true }); return; }
    if (e.shiftKey && (a === s[0] || a === h || !panel.contains(a))) { e.preventDefault(); s[s.length - 1].focus({ preventScroll: true }); }
    else if (!e.shiftKey && (a === s[s.length - 1] || !panel.contains(a))) { e.preventDefault(); s[0].focus({ preventScroll: true }); }
  });
  document.addEventListener('focusin', function (e) {
    if (panel.hidden || panel.contains(e.target)) return;
    var s = stops();
    (s[0] || $('#crt-h')).focus({ preventScroll: true });
  });

  function itemSub(x) {
    if (x.t === 'life') return 'Every strategy in every plan, paid once';
    if (x.t === 'tier') return 'Monthly plan';   // the catalog's line named tiers
    var tr = tierById(tierOf(strat(x.id)));
    return 'Strategy' + (tr ? ' · ' + tr.name : '');   // the plan it comes in; the plan alone
  }
  // The fine print by the checkout button is HTML: fixed words and the cart's own sum, with its two legal phrases linked to
  // the bots terms and the risk disclosure on /legal/ (a new tab, so the cart and an open checkout stay as they are).
  // A link that opens a new tab says so in its name (hidden words, cart.css .crt-vh).
  var NEW_TAB = '<span class="crt-vh"> (opens in a new tab)</span>';
  var NO_REFUNDS = '<a href="/legal/#bots-terms" target="_blank" rel="noopener">No refunds once charged' + NEW_TAB + '</a>';
  var RISK = '<a href="/legal/#risk" target="_blank" rel="noopener">substantial risk of loss' + NEW_TAB + '</a>';
  var BILLING = {
    month: 'Billed monthly through Whop. You can cancel any time in your Whop account. ' + NO_REFUNDS + '.',
    life: 'Lifetime is one payment by bank transfer or wire through Whop (no card). "For life" means for as long as All Fluence Trading offers the bots. ' + NO_REFUNDS + '.',
    risk: 'Every figure on these pages is a hypothetical backtest. Trading futures involves ' + RISK + ': you can lose more than you put in.'
  };
  // By the checkout button, two short paragraphs: the terms, then the risk. A monthly cart's terms are the full trial
  // statement with the cart's own monthly sum (where to cancel stands in the list over it; while paying, when that list is not shown, here); a Lifetime cart keeps its own words (it has no trial)
  function terms(paying) {
    var d = trialDays(), t = lifeIn() ? BILLING.life : (!d ? BILLING.month
      : d + '-day free trial. Cancel inside the ' + d + ' days and you\'re never charged. After that, ' + esc(money(total())) + ' a month until you cancel. ' + NO_REFUNDS + '.' + (paying ? ' You can cancel any time in your Whop account.' : ''));
    return '<p class="crt-fine">' + t + '</p><p class="crt-fine">' + BILLING.risk + '</p>';
  }
  // About when a trial that starts today ends: today plus the trial's days, on the buyer's own calendar
  function trialEnd(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }
  // Right above the Checkout button: when the free days start, what to have ready before they do, and when to start the
  // two free trials of other companies, which end on their own dates (the same as the thanks page and the setup guide).
  // Lifetime has no free days of its own.
  function first(life) {
    return '<p class="crt-also crt-fine" style="margin-top:10px">' + (life ? '' : 'Your ' + trialDays() + ' days start at checkout. ') + '<a href="/trading-bots/setup/#get-these" target="_blank" rel="noopener">Have your TradingView plan with real-time futures data ready first' + NEW_TAB +
      '</a>. Start the CrossTrade trial and the Tradovate demo on the day your strategy appears.</p>';
  }
  // Under the Checkout button: who takes the payment and what the buyer does after it. Every
  // sentence is one the pages already state (/legal/, the bots page's "What do I need", the setup guide, the thanks page).
  // The first line says access can take a while to appear after the username is submitted; it gives no time and names
  // no way access is given (the same sentence as the thanks page and the setup guide).
  function after(life) {
    var many = cart.length > 1 || cart.some(function (x) { return x.t !== 'strat'; });   // a plan, Lifetime or several strategies: one entry each in Whop
    var c = cfg() || {}, g = c.setupGuide !== false && typeof c.setupGuideUrl === 'string' && c.setupGuideUrl.charAt(0) === '/' ? c.setupGuideUrl : '';
    var guide = g ? '<a href="' + esc(g) + '" target="_blank" rel="noopener">eight-step setup guide' + NEW_TAB + '</a>' : 'eight-step setup guide';
    return '<p class="crt-pay">Payment is taken by Whop. AFT does not receive your ' + (life ? 'bank' : 'card') + ' details.</p>' +
      '<div class="crt-next"><p class="crt-next-h" id="crt-next-h">After checkout</p><ol aria-labelledby="crt-next-h">' +
      '<li>' + (life ? 'When Whop confirms the transfer, enter your TradingView username in Whop' : 'Enter your TradingView username in Whop') + (many ? ', first for the strategy you will start with' : '') + '. Access can take a while to appear after you submit your username.</li>' +
      '<li>Follow the ' + guide + ', on a demo account first.</li>' +
      (life ? '' : '<li><a href="/trading-bots/billing/" target="_blank" rel="noopener">Cancel any time' + NEW_TAB + '</a> in your Whop account.</li>') + '</ol></div>';
  }
  // Each link's event name says a plan's name or "item" for a strategy: no strategy's name reaches the pixel
  function fallback() {
    return '<div class="crt-fb" id="crt-fb" hidden><p>Checkout did not load here. Check out each item on Whop instead:</p><ul>' +
      cart.map(function (x) {
        return '<li><a class="crt-fb-a" href="' + esc(link(x)) + '" data-ev="checkout" data-kind="purchase" data-name="bots-cart-whop-' + esc(x.t === 'life' ? 'lifetime' : (x.t === 'strat' ? 'item' : x.id)) + '" data-value="' + x.price + '" rel="noopener" target="_blank">' +
          esc(x.name) + ' · ' + esc(money(x.price) + per(x)) + NEW_TAB + '</a></li>';
      }).join('') + '</ul></div>';
  }
  function draw() {
    var n = cart.length;
    if (countBtn) {
      $('.tbn-cart-n', countBtn).textContent = String(n);
      countBtn.setAttribute('aria-label', 'Cart, ' + n + (n === 1 ? ' item' : ' items'));
      countBtn.classList.toggle('has-items', n > 0);
    }
    marks();
    bar();
    // the Strategy Library keeps the bar on screen while the cart holds something (strategies.js listens for this)
    try { document.dispatchEvent(new CustomEvent('aft:cart', { detail: { n: n } })); } catch (e) { /* no CustomEvent: the bar keeps its own rule */ }
    if (mode === 'checkout') return;
    var h = '';
    if (note) h += '<p class="crt-note" role="status">' + esc(note) + '</p>';
    if (ask) h += '<div class="crt-ask" role="alert"><p>Lifetime already includes ' + esc(ask.name) + ', and it is checked out on its own. Replace Lifetime with ' + esc(ask.name) + '?</p>' +
      '<p class="crt-ask-b"><button class="crt-btn crt-btn-red" type="button" data-crt="replace">Replace Lifetime</button><button class="crt-btn" type="button" data-crt="keep">Keep Lifetime</button></p></div>';
    if (!multi() && !note) h += '<p class="crt-one">Checkout takes one item at a time for now.</p>';
    if (!n) {
      body.innerHTML = h + '<p class="crt-empty">' + (anyOpen() ? 'Your cart is empty. Add a plan or a strategy.' : 'Checkout is opening soon.') + '</p>' +
        '<p class="crt-links"><a href="/trading-bots/#plans">See the plans</a><a href="/trading-bots/strategies/">Strategy Library</a></p>';
      return;
    }
    h += '<ul class="crt-items">' + cart.map(function (x, i) {
      return '<li class="crt-item"><div class="crt-item-t"><b>' + esc(x.name) + '</b><small>' + esc(itemSub(x)) + '</small></div>' +
        '<span class="crt-item-p">' + esc(money(x.price)) + '<small>' + esc(per(x)) + '</small></span>' +
        '<button class="crt-rm" type="button" data-crt="rm" data-i="' + i + '" aria-label="Remove ' + esc(x.name) + '">Remove</button></li>';
    }).join('') + '</ul>';
    // an overlap note: what already holds what, a button that takes the extra one out and one that keeps both. While one
    // is open the plan tip below is not drawn (it would sell a dearer plan for strategies one item already holds).
    var ov = overlap();
    ov.forEach(function (o) {
      var names = o.others.map(function (s) { return s.name; }), ids = o.others.map(function (s) { return s.slug; });
      h += '<div class="crt-tip crt-warn crt-ov" role="note"><p>' + esc(overlapText(o)) + '</p><p class="crt-ov-b">' +
        '<button class="crt-btn crt-btn-amber" type="button" data-crt="ov-rm" data-ids="' + esc(ids.join(',')) + '">Remove ' + esc(list(names)) + '</button>' +
        '<button class="crt-btn" type="button" data-crt="ov-keep" data-pairs="' + esc(ids.map(function (id) { return pairKey(o.a.slug, id); }).join(',')) + '">' + (names.length > 1 ? 'Keep all' : 'Keep both') + '</button></p></div>';
    });
    var c = ov.length ? null : cheaper();
    if (c) {
      h += '<div class="crt-tip"><p>' + esc(cheaperText(c)) + '</p>' +
        '<button class="crt-btn" type="button" data-crt="switch" data-id="' + esc(c.id) + '">Switch to ' + esc(c.name) + '</button></div>';
    }
    var life = lifeIn(), td = life ? 0 : trialDays();
    // a plan with no released strategy that can still be bought (sellUnreleasedTiers): say what the buyer would pay for
    cart.forEach(function (x) {
      if (x.t !== 'tier' || !emptyTier(x.id)) return;
      h += '<div class="crt-tip crt-warn" role="note"><p>' + esc(x.name + ' has no released strategy yet. ' + (td ? 'After the ' + td + ' days you' : 'You') +
        ' would pay ' + money(x.price) + ' a month for strategies that are not available yet.') + '</p></div>';
    });
    // a monthly cart starts with the free trial: $0 is due today, and the monthly sum is charged after the trial
    h += (td ? '<p class="crt-total crt-today"><span>Due today</span><b>' + esc(money(0)) + '</b></p>' +
        '<p class="crt-total crt-after"><span>After the ' + td + ' days<small class="crt-when">around ' + esc(trialEnd(td)) + ', if this is your first trial of ' + (n > 1 ? 'each' : 'it') + '</small></span><b>' + esc(money(total())) + '<small> a month</small></b></p>'
      : '<p class="crt-total"><span>' + (life ? 'Total' : 'Monthly total') + '</span><b>' + esc(money(total())) + '<small>' + (life ? ' once' : ' a month') + '</small></b></p>') +
      // every bots plan and Lifetime collects tax on top of its price (Whop, exclusive tax)
      '<p class="crt-sum">Prices do not include sales tax. Whop adds any tax that applies and shows the final amount before you pay.</p>' + first(!td) +
      '<a class="crt-btn crt-btn-red crt-go" href="' + esc(link(cart[0])) + '" data-ev="checkout" data-kind="purchase" data-name="bots-cart-checkout" data-value="' + total() + '" role="button">Checkout</a>' +
      after(life) + terms();
    body.innerHTML = h;
  }

  /* ---------- Whop's embedded checkout ---------- */
  var handle = null, el = null, failTimer = null, whopLoad = null;
  function whop() {
    if (window.WhopElements) return Promise.resolve(window.WhopElements);
    if (!whopLoad) whopLoad = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = WHOP_JS; s.setAttribute('data-whop-elements', '');
      s.onerror = function () { whopLoad = null; no(new Error('script')); };
      s.onload = function () {
        var n = 0;
        (function wait() { if (window.WhopElements) ok(window.WhopElements); else if (++n > 100) no(new Error('no WhopElements')); else setTimeout(wait, 100); })();
      };
      document.head.appendChild(s);
    });
    return whopLoad;
  }
  function takeDown() {
    clearTimeout(failTimer);
    try { if (el) el.destroy(); } catch (e) { /* gone */ }
    try { if (handle) handle.destroy(); } catch (e) { /* gone */ }
    el = handle = null;
    if (mode === 'checkout') { mode = 'cart'; panel.classList.remove('is-pay'); $('#crt-h').textContent = 'Your cart'; }
  }
  function fail() {
    clearTimeout(failTimer);
    var fb = $('#crt-fb'), ld = $('#crt-load');
    if (fb) fb.hidden = false;
    if (ld) ld.hidden = true;
  }
  function pay() {
    if (!cart.length) return;
    var items = cart.map(function (x) { return { plan: plan(x), quantity: 1 }; });
    if (items.some(function (x) { return !x.plan; })) return;
    // what this checkout is for, so the thanks page can name it: names and types only, read once there
    try { localStorage.setItem(LAST, JSON.stringify({ items: cart.map(function (x) { return { t: x.t, name: x.name }; }), ts: Date.now() })); } catch (e) { /* ignore */ }
    mode = 'checkout';
    panel.classList.add('is-pay');
    body.innerHTML = '<p class="crt-paybar"><button class="crt-back-b" type="button" data-crt="back">‹ Back to cart</button><span>' + cart.length + (cart.length === 1 ? ' item' : ' items') + ' · ' + esc(lifeIn() ? money(total()) + ' once' : (trialDays() ? trialDays() + ' days free, then ' : '') + money(total()) + ' a month') + '</span></p>' +
      '<p class="crt-load" id="crt-load">Loading Whop’s secure checkout…</p>' +
      '<div class="crt-embed" id="crt-embed"></div>' + fallback() + terms(true);
    $('#crt-h').textContent = 'Checkout';
    failTimer = setTimeout(fail, 25000);
    var life = lifeIn();   // fixed with the checkout's items
    whop().then(function (W) {
      if (mode !== 'checkout') return;
      handle = W({ appearance: { theme: { appearance: 'dark', accentColor: 'red' } } }).checkout.create({
        items: items,
        // Lifetime is paid by bank wire, so a finished Lifetime checkout has paid nothing yet: the thanks
        // page is told the order is pending (its wire block); a monthly cart is paid.
        returnUrl: location.origin + THANKS + (life ? '?status=pending' : ''),
        onComplete: function (p) {
          // Whop's docs name the results that stand when a checkout completes (payment,
          // waitlist_entry, setup) and none for the start of a free trial, which takes no payment. So every completion
          // leaves the cart, whatever its result, unless that result is an error or a cancel (the docs fire onComplete
          // only for a result that stands; the guard is for a result they do not list).
          var res = p && p.result != null ? String(p.result) : '';
          if (/^(error|failed|cancel|canceled|cancelled)$/i.test(res)) return;
          // a placed order leaves the cart either way, so a Lifetime order is not an unpaid item on a later visit.
          // A Lifetime order also leaves its time (PLACED) for the thanks page, which shows the wire block from it once.
          // Whop calls this before it takes the tab to returnUrl (docs.whop.com, the embedded checkout's onComplete).
          if (life) { try { localStorage.setItem(PLACED, String(Date.now())); } catch (e) { /* ignore */ } }
          clear();
          // Whop takes the tab to returnUrl itself; this only covers a checkout that stays on its own success view
          setTimeout(function () { location.assign(THANKS + (life ? '?status=pending' : '?status=succeeded')); }, 4000);
        }
      });
      el = handle.create('checkout', {
        onReady: function () { clearTimeout(failTimer); var ld = $('#crt-load'); if (ld) ld.hidden = true; },
        onError: function () { fail(); }
      });
      el.mount('#crt-embed');
    }).catch(fail);
  }

  /* ---------- clicks: the panel, and every Add to cart on the pages ---------- */
  function itemFrom(b) { return itemOf(b.getAttribute('data-crt-t'), b.getAttribute('data-crt-id')); }
  function itemOf(t, id) {
    if (t === 'strat') { var s = strat(id); return s && sellable(s) ? { t: 'strat', id: id, name: s.name, price: s.price } : null; }
    if (t === 'tier') { var tr = tierById(id); return tr && link({ t: 'tier', id: id }) ? { t: 'tier', id: id, name: tr.name, price: tr.price } : null; }
    if (t === 'life') { var card = $('.bx-plan[data-plan="lifetime"]'), p = card ? Number(card.getAttribute('data-price')) : NaN; return p > 0 && link({ t: 'life' }) ? { t: 'life', id: 'lifetime', name: 'Lifetime', price: p } : null; }
    return null;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-crt],.bx-choose,#bar-btn[data-act^="cart"],#bar-alt[data-act^="cart"]') : null;
    if (!b) return;
    // the tier cards' buttons and the bar's cart buttons are the cart's: bots.js's own listeners on them do not run
    if (b.classList.contains('bx-choose')) {
      var id = b.getAttribute('data-choose'), it = itemOf(id === 'lifetime' ? 'life' : 'tier', id);
      if (!it) return;   // no checkout link for it: bots.js keeps the button as it was
      e.preventDefault(); e.stopPropagation();
      if (inCart(it)) open(b); else { opener = b; add(it); }
      return;
    }
    if (b.id === 'bar-btn' || b.id === 'bar-alt') {
      e.preventDefault(); e.stopPropagation();
      if (b.getAttribute('data-act') === 'cart') open(b);
      else { var bi = itemFrom(b); if (bi) { opener = b; add(bi); } }
      return;
    }
    var act = b.getAttribute('data-crt');
    if (act === 'add') {
      e.preventDefault();
      var ai = itemFrom(b);
      if (ai) { if (inCart(ai)) open(b); else { opener = b; add(ai); } }
    } else if (act === 'rm') { remove(Number(b.getAttribute('data-i'))); $('#crt-h').focus({ preventScroll: true }); }
    else if (act === 'switch') { var st = tierById(b.getAttribute('data-id')); if (st) add({ t: 'tier', id: st.id, name: st.name, price: st.price }, true); }
    else if (act === 'replace') { var r = ask; ask = null; cart = []; if (r) add(r, true); }
    else if (act === 'keep') { ask = null; note = ''; draw(); }
    else if (act === 'ov-rm') {
      var ids = (b.getAttribute('data-ids') || '').split(','), gone = cart.filter(function (x) { return x.t === 'strat' && ids.indexOf(x.id) >= 0; });
      cart = cart.filter(function (x) { return gone.indexOf(x) < 0; });
      note = ''; write(); draw();
      if (gone.length) announce(list(gone.map(function (x) { return x.name; })) + ' removed from your cart.');
      $('#crt-h').focus({ preventScroll: true });
    } else if (act === 'ov-keep') {
      (b.getAttribute('data-pairs') || '').split(',').forEach(function (k) { if (k && kept.indexOf(k) < 0) kept.push(k); });
      write(); draw();
      $('#crt-h').focus({ preventScroll: true });
    }
    else if (act === 'back') { takeDown(); draw(); $('#crt-h').focus({ preventScroll: true }); }
  }, true);
  // Checkout: the link opens the hosted checkout of the first item only if this script is not running; here it mounts the embed
  document.addEventListener('click', function (e) {
    var g = e.target.closest ? e.target.closest('a.crt-go') : null;
    if (!g) return;
    e.preventDefault();
    pay();
  });
  // Checkout has role="button", so Space presses it as Enter does
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Spacebar') return;
    var g = e.target.closest ? e.target.closest('a.crt-go') : null;
    if (!g) return;
    e.preventDefault();
    g.click();
  });
  function inCart(it) { return it.t === 'life' ? lifeIn() : has(it.t, it.id); }

  /* ---------- the Add to cart buttons on the pages ---------- */
  function addBtn(s, cls) {
    return '<button class="crt-add ' + cls + '" type="button" data-crt="add" data-crt-t="strat" data-crt-id="' + esc(s.slug) + '"></button>';
  }
  function label(b) {
    var t = b.getAttribute('data-crt-t'), id = b.getAttribute('data-crt-id'), s = strat(id), small = b.classList.contains('crt-add-sm');
    if (t !== 'strat' || !s) return;
    var h = holder(id), inc = has('strat', id);
    b.classList.toggle('is-in', inc || !!h);
    // The name a screen reader and voice control get starts with the words on the button, then says which strategy
    var text = inc ? 'In cart ✓' : (h ? 'In ' + h + ' ✓' : (small ? 'Add to cart' : 'Add to cart · ' + money(s.price) + ' a month'));
    put(b, text, text + ': ' + s.name + (inc || h ? '. Open the cart' : (small ? ', ' + money(s.price) + ' a month' : '')));
  }
  // writes only what changed, so the Library's watcher on its table is not woken by these writes
  function put(b, text, aria) {
    if (b.textContent !== text) b.textContent = text;
    if (b.getAttribute('aria-label') !== aria) b.setAttribute('aria-label', aria);
  }
  function marks() {
    $$('.crt-add[data-crt-t="strat"]').forEach(label);
    $$('.bx-choose').forEach(function (b) {
      var id = b.getAttribute('data-choose'), it = id === 'lifetime' ? { t: 'life' } : { t: 'tier', id: id };
      var on = inCart(it), card = b.closest('.bx-plan');
      if (it.t === 'tier' && !link(it)) return;
      if (it.t === 'life' && !link(it)) return;
      var nm = id === 'lifetime' ? 'Lifetime' : (tierById(id) || {}).name;
      put(b, on ? 'In cart ✓' : 'Add to cart', on ? 'In cart ✓: ' + nm + '. Open the cart' : 'Add to cart: ' + nm);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (card) card.classList.toggle('is-chosen', on);
    });
  }
  // The bots page's strategy cards: each card is a link, so its button sits under it in a wrapper of its own
  function decorateGrid() {
    $$('#strat-grid > a.bx-strat[data-slug]').forEach(function (a) {
      var s = strat(a.getAttribute('data-slug'));
      var w = document.createElement('div');
      w.className = 'crt-cardw';
      if (a.hasAttribute('data-more')) w.setAttribute('data-more', '');   // out of sight until the grid shows every released card (bots.css)
      a.parentNode.insertBefore(w, a);
      w.appendChild(a);
      if (sellable(s)) w.insertAdjacentHTML('beforeend', addBtn(s, 'crt-add-card'));
    });
  }
  // The Strategy Library: a button under each line's price and in each open card (strategies.js redraws both)
  function decorateLibrary() {
    $$('#rows tr.bx-row[data-slug]').forEach(function (tr) {
      var td = $('.bx-c-price', tr), s = strat(tr.getAttribute('data-slug')), slot = td && $('.crt-slot', td);
      if (slot) slot.parentNode.removeChild(slot);   // the room strategies.js kept for the button
      if (td && sellable(s) && !$('.crt-add', td)) td.insertAdjacentHTML('beforeend', addBtn(s, 'crt-add-sm'));
    });
    $$('#rows .bx-c-buy').forEach(function (box) {
      var tr = box.closest('tr.bx-det'), row = tr && tr.previousElementSibling, s = row && strat(row.getAttribute('data-slug'));
      if (sellable(s) && !$('.crt-add', box)) box.innerHTML = addBtn(s, 'crt-add-open');
    });
    marks();
  }

  /* ---------- the bar at the bottom of the bots page and the Library ---------- */
  // The bar of an empty cart is out of the way until there is something in the cart or an open strategy, and on the plans
  // page once the visitor has scrolled below the plans, where its button leads back to them. The class is bots.css's.
  var past = false, plansEl = document.body.getAttribute('data-page') === 'strategies' ? null : $('#plans');
  if (plansEl && $('#bar') && 'IntersectionObserver' in window) new IntersectionObserver(function (es) {
    var now = !es[es.length - 1].isIntersecting;
    if (now !== past) { past = now; bar(); }
  }, { rootMargin: '-33% 0px 1000000px 0px' }).observe(plansEl);   // out of an area that reaches down without end: the plans' foot has gone up into the top third of the screen
  else if (plansEl) past = true;
  function setBar(btn, act, text, slug) {
    btn.textContent = text;
    btn.setAttribute('data-act', act);
    btn.removeAttribute('aria-disabled');
    btn.removeAttribute('rel');
    if (slug) { btn.setAttribute('data-crt-t', 'strat'); btn.setAttribute('data-crt-id', slug); }
    else { btn.removeAttribute('data-crt-t'); btn.removeAttribute('data-crt-id'); }
    btn.removeAttribute('aria-label');
    if (btn.tagName === 'A') { btn.setAttribute('href', act === 'tiers' ? '#plans' : '#cart'); btn.setAttribute('role', 'button'); }
  }
  // The open strategy is not released: the button is an email to support that asks to be told (bots.js tellHref)
  function setTell(btn, s) {
    setBar(btn, 'tell', 'Tell me when it opens');
    btn.removeAttribute('role');
    btn.setAttribute('href', window.AFT_BOTS.tellHref(s.name));
    btn.setAttribute('aria-label', 'Tell me when it opens: ' + s.name + ', by email');
  }
  var openSlug = null;
  function bar(slug) {
    if (arguments.length) { if ((slug || null) !== openSlug) said = ''; openSlug = slug || null; }   // another strategy opened or closed: its own line shows
    var b = $('#bar'), plan = $('#bar-plan'), det = $('#bar-detail'), price = $('#bar-price'), main = $('#bar-btn'), alt = $('#bar-alt');
    if (!b || !plan || !main || !alt) return;
    var n = cart.length, s = openSlug ? strat(openSlug) : null, two = false;
    var canAdd = s && sellable(s) && !has('strat', s.slug) && !holder(s.slug);
    var later = !!s && s.coming_soon === true && !!(window.AFT_BOTS && window.AFT_BOTS.tellHref);   // open, and not released yet
    b.classList.toggle('has-sel', n > 0);
    b.classList.toggle('is-away', !n && !openSlug && !past);
    alt.hidden = true;
    if (n) {
      plan.textContent = list(cart.map(function (x) { return x.name; }));
      price.hidden = false;
      price.innerHTML = esc(money(total())) + '<small>' + (lifeIn() ? 'once' : 'a month') + '</small>';
    } else {
      plan.textContent = s && (later || sellable(s)) ? s.name : 'Your cart is empty';
      price.hidden = true;
    }
    if (s && sellable(s)) {
      var td = trialDays();   // the open strategy's line says its free trial with its price: "Polaris · 14 days free, then $1,012 a month"
      det.textContent = has('strat', s.slug) ? '✓ ' + s.name + ' is in your cart'
        : (holder(s.slug) ? '✓ ' + s.name + ' is in ' + holder(s.slug) + ', in your cart' : (n ? s.name + ' · ' : '') + (td ? td + ' days free, then ' : '') + money(s.price) + ' a month');
    } else if (later && !n) {
      det.textContent = 'Coming soon, with no release date';
    } else {
      det.textContent = n ? n + (n === 1 ? ' item' : ' items') + ' · ' + money(total()) + (lifeIn() ? ' once' : ' a month') : (anyOpen() ? 'Add a plan or a strategy' : 'Checkout is opening soon');
    }
    if (said && n) det.textContent = said;   // the plan tip after the last add (add(), above)
    if (canAdd) {
      setBar(main, 'cart-add', 'Add to cart', s.slug);
      if (n) { setBar(alt, 'cart', 'View cart'); alt.hidden = false; two = true; }
    } else if (n) {
      setBar(main, 'cart', 'View cart');
    } else if (later) {
      setTell(main, s);
    } else {
      setBar(main, 'tiers', 'See plans');   // as before: bots.js scrolls to the plans
    }
    document.body.classList.toggle('bx-bar-two', two);
  }

  /* ---------- the address: ?add=<plan or strategy slug>, #cart ---------- */
  // ?add= takes a plan's id (supreme, ultimate, lifetime) or a strategy's slug and does what its Add to cart button does,
  // with the same rules. What is not on sale, or not known, adds nothing; a coming-soon one is named. The word is taken
  // out of the address at once, the rest of the address stays.
  function fromAddress() {
    var open1 = location.hash === '#cart', m = /[?&]add=([a-z0-9-]+)(?=&|$)/i.exec(location.search), id = m ? m[1].toLowerCase() : '', it = null;
    if (!m && !open1) return;
    var rest = location.search.replace(/([?&])add=[^&]*(&|$)/gi, function (x, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
    try { history.replaceState(null, '', location.pathname + rest + (open1 ? '' : location.hash)); } catch (e) { /* the address stays */ }
    if (id) {
      it = itemOf(id === 'lifetime' ? 'life' : tierById(id) ? 'tier' : 'strat', id);
      if (it && !inCart(it)) add(it);
      else if (!it && !note) {
        var s = strat(id), t = tierById(id);
        if (t || (s && s.name && (s.named === true || s.coming_soon === true))) note = (t || s).name + ' is not on sale yet.';
      }
    }
    if (open1) open();
  }

  /* ---------- start ---------- */
  // refresh: a page that adds an Add to cart button later (the calculator) calls it to have the button labelled
  window.AFT_CART = { bar: bar, add: add, open: open, clear: clear, refresh: draw };
  read();
  // The pages' own sentences carry the trial's length in <span data-trial-days>, set here from bots-config.js
  function fillTrial() { var d = trialDays(); if (d) $$('[data-trial-days]').forEach(function (el) { if (el.textContent !== String(d)) el.textContent = String(d); }); }
  data().then(function () {
    fillTrial();
    read();
    if ($('#strat-grid')) decorateGrid();
    var rows = $('#rows');
    if (rows) {
      decorateLibrary();
      if (window.MutationObserver) new MutationObserver(function () { decorateLibrary(); }).observe(rows, { childList: true, subtree: true });
    }
    var sh = $('#sheet');
    if (sh && !sh.hidden) { try { openSlug = decodeURIComponent(location.hash.slice(1)) || null; } catch (e) { openSlug = null; } }
    draw();
    fromAddress();
  });
  draw();
  // another tab changed the cart
  window.addEventListener('storage', function (e) { if (e.key === KEY) { said = ''; read(); takeDown(); draw(); } });
})();
