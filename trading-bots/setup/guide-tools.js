/* AFT setup guides: the tools on the bot setup guide and the copy trading guide.
   1. Tick lines. Every action line (.do > li) gets a real checkbox. The ticks are kept in this browser's localStorage,
      under the key the page names in data-ticks, as a list of line ids ("step-2:3"). Nothing a reader types, pastes or
      copies is read or kept.
   2. The strategy picker. It fills the guide in for one released strategy, from /trading-bots/data/catalog.js: names and
      markets only. The choice lives in the address (?s=slug); the page saves nothing.
   3. The contract code writer. It joins the market, month and year the reader chooses; it never proposes a month.
   4. Two calendar reminders, written as .ics files in the browser. Nothing is sent anywhere.
   5. From 900 px, a one-line bar under the top bar while the eight steps are on screen.
   Each part is switched on here and is marked hidden in the page, so without JavaScript the pages read as written. */
(function () {
  'use strict';
  var d = document;
  var V = '?v=64';   // the site's cache token (README.md, "Cache token"), for the one file this script may load itself
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function squash(t) { return String(t).replace(/\s+/g, ' ').trim(); }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  // The tools change the height of the page after the browser has gone to the address's fragment. Until the reader moves
  // the page themselves, settle() puts the fragment's target back in place.
  var moved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { window.addEventListener(t, function () { moved = true; }, { capture: true, passive: true }); });
  function settle() {
    if (moved || location.hash.length < 2) return;
    var t = null;
    try { t = d.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* ignore */ }
    if (!t || !t.getClientRects().length) return;
    try { t.scrollIntoView({ behavior: 'instant', block: 'start' }); } catch (e) { t.scrollIntoView(); }
  }
  function changed(e) { var ev; try { ev = new Event('change', { bubbles: true }); } catch (x) { ev = d.createEvent('Event'); ev.initEvent('change', true, true); } e.dispatchEvent(ev); }

  /* ---------- 1. tick lines ---------- */
  var ticks = null;   // read by the step bar: done(id) and onpaint
  (function () {
    var box = $('[data-ticks]');
    if (!box) return;
    var KEY = box.getAttribute('data-ticks'), store = null, lines = [], known = {}, groups = {}, on = {};
    try { store = window.localStorage; store.setItem(KEY + '-probe', '1'); store.removeItem(KEY + '-probe'); } catch (e) { store = null; }

    // A line's id is its list's place, then its number in that place: the nearest h3 with an id above the list
    // ("contract:2"), or else the section the list is in ("step-2:3").
    function groupOf(ul) {
      for (var p = ul.previousElementSibling; p; p = p.previousElementSibling) { if (p.tagName === 'H3' && p.id) return p.id; }
      var s = ul.closest('section[id]');
      return s ? s.id : '';
    }
    // the line's own words, without its notes, for the checkbox's name
    function words(li) {
      var t = '';
      for (var n = li.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) t += n.nodeValue;
        else if (n.nodeType === 1 && !/^(SMALL|DIV|DETAILS|BUTTON)$/.test(n.tagName)) t += n.textContent;
      }
      t = squash(t);
      return t.length > 140 ? t.slice(0, 137).replace(/\s+\S*$/, '') + '\u2026' : t;
    }
    $$('.do').forEach(function (ul) {
      var g = groupOf(ul);
      if (!g) return;
      if (!groups[g]) groups[g] = [];
      Array.prototype.forEach.call(ul.children, function (li) {
        if (li.tagName !== 'LI') return;
        var line = { id: g + ':' + (groups[g].length + 1), li: li, b: el('button', 'tkb') };
        line.b.type = 'button';
        line.b.setAttribute('role', 'checkbox');
        line.b.setAttribute('aria-checked', 'false');
        line.b.setAttribute('aria-label', words(li));
        line.b.addEventListener('click', function () { if (on[line.id]) delete on[line.id]; else on[line.id] = true; save(); paint(); });
        li.insertBefore(line.b, li.firstChild);
        li.classList.add('tk');
        groups[g].push(line); lines.push(line); known[line.id] = true;
      });
    });
    if (!lines.length) return;

    // each row of the list of steps, and each section's kicker
    var rows = $$('ol a[href^="#"]', box).map(function (a) {
      var id = a.getAttribute('href').slice(1), row = { id: id, a: a, name: squash(a.textContent), lines: groups[id] || [], st: null };
      if (row.lines.length) { row.st = el('span', 'st'); a.appendChild(d.createTextNode(' ')); a.appendChild(row.st); a.classList.add('st-on'); }
      return row;
    });
    var kickers = Object.keys(groups).map(function (g) {
      var s = d.getElementById(g), k = null;
      if (s && s.tagName === 'SECTION') { for (var c = s.firstElementChild; c; c = c.nextElementSibling) { if (c.classList.contains('kicker')) { k = c; break; } } }
      if (!k) return null;
      var out = el('span', 'tkc');
      k.appendChild(out);
      return { lines: groups[g], out: out };
    }).filter(Boolean);
    var resume = $('#tk-r'), where = $('#tk-w'), clear = $('#tk-c'), note = $('#tk-n');

    function count(a) { return a.filter(function (l) { return on[l.id]; }).length; }
    function load() {
      on = {};
      if (!store) return;
      try { var v = JSON.parse(store.getItem(KEY) || '[]'); if (Array.isArray(v)) v.forEach(function (id) { if (typeof id === 'string' && known[id]) on[id] = true; }); } catch (e) { /* ignore */ }
    }
    function save() {
      if (!store) return;
      try {
        var ids = lines.filter(function (l) { return on[l.id]; }).map(function (l) { return l.id; });
        if (ids.length) store.setItem(KEY, JSON.stringify(ids)); else store.removeItem(KEY);
      } catch (e) { /* ignore */ }
    }
    function paint() {
      lines.forEach(function (l) { var v = !!on[l.id]; l.b.setAttribute('aria-checked', v ? 'true' : 'false'); l.li.classList.toggle('on', v); });
      kickers.forEach(function (k) {
        var n = count(k.lines), all = n === k.lines.length;
        k.out.textContent = !n ? '' : all ? ' \u00b7 done' : ' \u00b7 ' + n + ' of ' + k.lines.length + ' lines ticked';
        k.out.classList.toggle('ok', all);
      });
      var next = null;
      rows.forEach(function (r) {
        if (!r.st) return;
        var n = count(r.lines), all = n === r.lines.length;
        r.st.className = 'st' + (all ? ' ok' : '');
        r.st.textContent = n && !all ? n + ' of ' + r.lines.length : '';
        if (all) r.st.appendChild(el('span', 'vh', 'every line ticked'));
        if (!all && !next) next = r;
      });
      if (resume && where) {
        var any = count(lines) > 0;
        where.textContent = '';
        if (any && next) {
          var m = /^step-(\d+)$/.exec(next.id), a = el('a', null, m ? 'step ' + m[1] : next.name);
          a.href = '#' + next.id;
          where.appendChild(d.createTextNode('Pick up where you left off: '));
          where.appendChild(a);
        } else if (any) where.textContent = 'Every step is ticked.';
        resume.hidden = !any;
      }
      if (ticks && ticks.onpaint) ticks.onpaint();
    }
    if (clear) {
      var label = clear.textContent, armed = 0;
      clear.addEventListener('click', function () {
        if (!armed) { clear.textContent = 'Clear every tick? Click again'; armed = setTimeout(function () { armed = 0; clear.textContent = label; }, 4000); return; }
        clearTimeout(armed); armed = 0; clear.textContent = label;
        on = {}; save(); paint();
        if (rows.length) rows[0].a.focus();
      });
    }
    if (note) {
      if (!store) note.textContent = 'This browser is not saving your ticks: they last until this page is closed or loaded again. Nothing you type or copy is stored by this page.';
      note.hidden = false;
    }
    window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { load(); paint(); } });
    ticks = { onpaint: null, done: function (id) { var g = groups[id]; return !!g && g.length > 0 && count(g) === g.length; } };
    load(); paint();
  })();

  /* ---------- 2. the strategy picker ---------- */
  (function () {
    var pick = $('#su-pick'), sel = $('#pk-s');
    if (!pick || !sel) return;
    var GUIDES = ['/trading-bots/setup/', '/trading-bots/setup/copy-trading/'];
    function catalog(cb) {
      var done = false, go = function () { if (!done && window.AFT_BOTS_CATALOG) { done = true; cb(window.AFT_BOTS_CATALOG); } };
      go();
      if (done) return;
      var s = $('script[src*="/trading-bots/data/catalog.js"]');   // cart.js loads it on every Trading Bots page
      if (!s) { s = d.createElement('script'); s.src = '/trading-bots/data/catalog.js' + V; d.head.appendChild(s); }
      s.addEventListener('load', go);
    }
    catalog(function (cat) {
      // released strategies only: named, with a TradingView page, not coming soon
      var all = (cat && Array.isArray(cat.strategies) ? cat.strategies : []).filter(function (s) {
        return s && s.named === true && s.coming_soon !== true &&
          typeof s.slug === 'string' && /^[a-z0-9-]+$/.test(s.slug) && typeof s.name === 'string' && s.name &&
          typeof s.chip === 'string' && /^[A-Z0-9]{2,5}$/.test(s.chip) &&
          typeof s.tv_url === 'string' && /^https:\/\/www\.tradingview\.com\/script\/[A-Za-z0-9_\/-]+$/.test(s.tv_url);
      });
      if (!all.length) return;
      var order = ['MNQ', 'MES', 'MGC', 'MBT', 'MYM', 'M2K'], by = {};
      all.forEach(function (s) { (by[s.chip] = by[s.chip] || []).push(s); if (order.indexOf(s.chip) < 0) order.push(s.chip); });
      order.forEach(function (root) {
        var g = by[root];
        if (!g) return;
        g.sort(function (a, b) { return a.name.localeCompare(b.name); });
        var og = d.createElement('optgroup');
        og.label = typeof g[0].market_line === 'string' && g[0].market_line ? g[0].market_line : root;
        g.forEach(function (s) { var o = el('option', null, s.name); o.value = s.slug; og.appendChild(o); });
        sel.appendChild(og);
      });
      function find(slug) { return all.filter(function (s) { return s.slug === slug; })[0] || null; }
      function market(s) { var m = String(s.market_line || '').split(' \u00b7 ')[1]; return m ? m + ' (' + s.chip + ')' : s.chip; }

      function apply(s) {
        sel.value = s ? s.slug : '';
        $$('[data-pk="any"]').forEach(function (e) { e.hidden = !!s; });
        $$('[data-pk="one"]').forEach(function (e) { e.hidden = !s; });
        if (s) $$('[data-pk-t]').forEach(function (e) { var k = e.getAttribute('data-pk-t'); e.textContent = k === 'name' ? s.name : k === 'root' ? s.chip : k === 'market' ? market(s) : ''; });
        // a table of markets shows the chosen market's row alone
        $$('.panel').forEach(function (p) {
          var rs = $$('.row[data-root]', p);
          if (!rs.length) return;
          var hit = !!s && rs.some(function (r) { return r.getAttribute('data-root') === s.chip; });
          rs.forEach(function (r) { r.hidden = hit && r.getAttribute('data-root') !== s.chip; });
          p.classList.toggle('one', hit);
        });
        // the two buttons in step 4: the strategy's TradingView page, and the chart link the page already has for its market
        var chart = s ? $('#step-4 .row[data-root="' + s.chip + '"] a[href]') : null;
        $$('[data-pk-h]').forEach(function (a) {
          var k = a.getAttribute('data-pk-h'), h = !s ? '' : k === 'tv' ? s.tv_url : k === 'chart' && chart ? chart.href : '';
          if (h) a.setAttribute('href', h); else a.removeAttribute('href');
          a.hidden = !!s && !h;
        });
        // which of the two start-up lines is this strategy's: the first names its strategies, the second is every other one
        var named = $('[data-nv="named"]'), other = $('[data-nv="other"]');
        if (named && other) {
          $$('.nvt').forEach(function (t) { t.parentNode.removeChild(t); });
          named.classList.remove('nv-off'); other.classList.remove('nv-off');
          var st = $('strong', named);
          // a script that combines several strategies gets no tag: its parts may start up either way, so both lines read as written
          if (s && st && !(Array.isArray(s.contains) && s.contains.length)) {
            var mine = squash(st.textContent).split(/\s*,\s*|\s+and\s+/).indexOf(s.name) >= 0, yes = mine ? named : other;
            yes.insertBefore(el('span', 'nvt', 'Applies to ' + s.name), yes.firstChild);
            (mine ? other : named).classList.add('nv-off');
          }
        }
        // the market boxes of the code writer and the weekly reminder start on this market
        if (s) ['#cb-root', '#rr-root'].forEach(function (q) { var e = $(q); if (e && $('option[value="' + s.chip + '"]', e)) { e.value = s.chip; changed(e); } });
        // the choice lives in the address, and in the links between the two guides
        try {
          var u = new URL(location.href);
          if (s) u.searchParams.set('s', s.slug); else u.searchParams.delete('s');
          if (u.search !== location.search) history.replaceState(history.state, '', u.pathname + u.search + u.hash);
        } catch (e) { /* ignore */ }
        $$('a[href]').forEach(function (a) {
          if (a.getAttribute('href').charAt(0) === '#' || a.host !== location.host || GUIDES.indexOf(a.pathname) < 0) return;
          try { var p = new URLSearchParams(a.search); if (s) p.set('s', s.slug); else p.delete('s'); var q = p.toString(); a.search = q ? '?' + q : ''; } catch (e) { /* ignore */ }
        });
      }
      sel.addEventListener('change', function () { apply(find(sel.value)); });
      var all6 = $('#pk-x');
      if (all6) all6.addEventListener('click', function () { apply(null); sel.focus(); });
      pick.hidden = false;
      var q = '';
      try { q = new URLSearchParams(location.search).get('s') || ''; } catch (e) { /* ignore */ }
      var first = find(q);
      if (first) apply(first);
      settle();
    });
  })();

  /* ---------- 3. the contract code writer ---------- */
  function copy(btn, text, from) {
    var label = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', label);
    function done(ok) {
      if (!ok && from) { var r = d.createRange(); r.selectNodeContents(from); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
      btn.textContent = ok ? 'Copied' : 'Selected: now copy it';
      setTimeout(function () { btn.textContent = label; }, 2500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }
  (function () {
    var cb = $('#cb'), root = $('#cb-root'), month = $('#cb-month'), year = $('#cb-year'), out = $('#cb-out'), msg = $('#cb-msg'), btn = $('#cb-copy');
    if (!cb || !root || !month || !year || !out || !msg || !btn) return;
    var y = new Date().getFullYear();
    [y, y + 1].forEach(function (v) { var o = el('option', null, String(v)); o.value = String(v); year.appendChild(o); });
    function draw() {
      var ro = root.options[root.selectedIndex], only = (ro && ro.getAttribute('data-only')) || '', main = (ro && ro.getAttribute('data-main')) || '';
      var bad = !!(root.value && month.value && only && only.split(',').indexOf(month.value) < 0);
      var soft = !!(root.value && month.value && main && main.split(',').indexOf(month.value) < 0);
      var ok = !!(root.value && month.value && year.value) && !bad;
      msg.textContent = bad ? cb.getAttribute('data-only') : soft ? cb.getAttribute('data-main') : '';
      out.textContent = ok ? root.value + month.value + year.value.slice(-1) : bad ? cb.getAttribute('data-bad') : cb.getAttribute('data-empty');
      out.classList.toggle('off', !ok);
      btn.disabled = !ok;
    }
    [root, month, year].forEach(function (e) { e.addEventListener('change', draw); });
    btn.addEventListener('click', function () { if (!btn.disabled) copy(btn, out.textContent, out); });
    draw();
    cb.hidden = false;
  })();

  /* ---------- 4. calendar reminders: an .ics file written here and handed to the browser as a download ---------- */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(x) { return '' + x.getFullYear() + two(x.getMonth() + 1) + two(x.getDate()); }
  function longDay(x) { return DAYS[x.getDay()] + ', ' + MONTHS[x.getMonth()] + ' ' + x.getDate() + ', ' + x.getFullYear(); }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function page(hash) { var c = $('link[rel="canonical"]'); return (c && c.href ? c.href : location.origin + location.pathname) + hash; }
  // ev: uid, day (a Date, the first day), rrule (optional), title, text, url. An all-day event with one notice at 09:00.
  function ics(ev) {
    var n = new Date(), stamp = '' + n.getUTCFullYear() + two(n.getUTCMonth() + 1) + two(n.getUTCDate()) + 'T' + two(n.getUTCHours()) + two(n.getUTCMinutes()) + two(n.getUTCSeconds()) + 'Z';
    var end = new Date(ev.day.getFullYear(), ev.day.getMonth(), ev.day.getDate() + 1);
    var esc = function (t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); };
    var fold = function (l) { var o = ''; while (l.length > 70) { o += l.slice(0, 70) + '\r\n '; l = l.slice(70); } return o + l; };
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//All Fluence Trading//AFT setup guide//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + ev.uid + '-' + stamp + '@allfluencetrading.com', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(ev.day), 'DTEND;VALUE=DATE:' + ymd(end)];
    if (ev.rrule) L.push('RRULE:' + ev.rrule);
    L.push('SUMMARY:' + esc(ev.title), 'DESCRIPTION:' + esc(ev.text + '\n' + ev.url), 'URL:' + ev.url, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(ev.title), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function download(name, text) {
    try {
      var url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' })), a = d.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      d.body.appendChild(a); a.click();
      setTimeout(function () { d.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
      return true;
    } catch (e) { return false; }
  }
  var SENT = 'The calendar file is downloading. Open it to add the event. If no file arrives, add the event above to your calendar by hand.';
  var NOFILE = 'This browser did not make the file. Add the event above to your calendar by hand.';

  // 4a. step 6: three days before the day the alert expires
  (function () {
    var box = $('#rx'), when = $('#rx-d'), btn = $('#rx-b'), show = $('#rx-t'), msg = $('#rx-m');
    if (!box || !when || !btn || !show || !msg) return;
    function event() {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(when.value);
      if (!m) return null;
      var exp = new Date(+m[1], +m[2] - 1, +m[3]), day = new Date(+m[1], +m[2] - 1, +m[3] - 3);
      if (isNaN(exp.getTime())) return null;
      return { uid: 'aft-alert-expiry-' + ymd(exp), exp: exp, day: day, title: box.getAttribute('data-title'),
        text: 'Your TradingView alert expires on ' + longDay(exp) + '. ' + box.getAttribute('data-text'), url: page('#step-6') };
    }
    function draw() {
      var ev = event(), late = !!ev && ev.day < today();
      msg.textContent = late ? 'That date is less than three days away: a reminder three days before it would be in the past.' : '';
      show.hidden = !ev || late;
      if (ev && !late) show.textContent = ev.title + '\n' + longDay(ev.day) + ' (all day)\n' + ev.text + '\n' + ev.url;
      return ev && !late ? ev : null;
    }
    when.addEventListener('input', draw);
    when.addEventListener('change', draw);
    btn.addEventListener('click', function () {
      if (!when.value) { msg.textContent = 'Choose the date first.'; when.focus(); return; }
      var ev = draw();
      if (ev) msg.textContent = download('aft-alert-reminder.ics', ics(ev)) ? SENT : NOFILE;
    });
    box.hidden = false;
  })();

  // 4b. the contract month: one day a week, in the months the page says that market's contract changes
  (function () {
    var box = $('#rr'), root = $('#rr-root'), wd = $('#rr-day'), btn = $('#rr-b'), show = $('#rr-t'), msg = $('#rr-m'), when = $('#rr-w');
    if (!box || !root || !wd || !btn || !show || !msg || !when) return;
    var CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    function event() {
      var o = root.options[root.selectedIndex];
      if (!root.value || !o) return null;
      var months = (o.getAttribute('data-months') || '').split(',').map(Number).filter(function (n) { return n >= 1 && n <= 12; });
      var day = today(), w = +wd.value, i;
      for (i = 0; i < 400; i++) { if (day.getDay() === w && (!months.length || months.indexOf(day.getMonth() + 1) >= 0)) break; day.setDate(day.getDate() + 1); }
      if (i === 400) return null;
      var steps = $$('#roll ol > li').map(function (li, n) { return (n + 1) + '. ' + squash(li.textContent); }).join('\n');
      return { uid: 'aft-contract-check-' + root.value.toLowerCase(), day: day, title: box.getAttribute('data-title'),
        rrule: 'FREQ=WEEKLY;BYDAY=' + CODES[w] + (months.length ? ';BYMONTH=' + months.join(',') : ''),
        every: 'Every ' + DAYS[w] + (months.length ? ' in ' + list(months.map(function (n) { return MONTHS[n - 1]; })) : ', all year'),
        text: 'Market: ' + root.value + '.' + (steps ? '\n' + steps : ''), url: page('#roll') };
    }
    function draw() {
      var ev = event();
      when.textContent = ev ? ev.every + '. The first one is ' + longDay(ev.day) + '.' : '';
      show.hidden = !ev;
      if (ev) show.textContent = ev.title + '\n' + ev.every + ' (all day)\n' + ev.text + '\n' + ev.url;
      msg.textContent = '';
      return ev;
    }
    root.addEventListener('change', draw);
    wd.addEventListener('change', draw);
    btn.addEventListener('click', function () {
      var ev = draw();
      if (!ev) { msg.textContent = 'Choose the market first.'; root.focus(); return; }
      msg.textContent = download('aft-contract-check-' + root.value.toLowerCase() + '.ics', ics(ev)) ? SENT : NOFILE;
    });
    draw();
    box.hidden = false;
  })();

  /* ---------- 5. the step bar ---------- */
  (function () {
    var steps = $$('section[id]').filter(function (s) { return /^step-\d+$/.test(s.id); }), n = steps.length;
    if (n < 2 || !window.matchMedia) return;
    var wide = window.matchMedia('(min-width:900px)'), head = $('header.tbn');
    var titles = steps.map(function (s) { var h = $('h2', s); return h ? squash(h.textContent) : ''; });
    var bar = el('nav', 'sbar'), inn = el('div', 'sbar-in'), title = el('span', 'sbar-t'), seg = el('span', 'sbar-seg'), prev = el('a', 'sbar-a sbar-p'), next = el('a', 'sbar-a sbar-n');
    var segs = steps.map(function () { return seg.appendChild(el('i')); });
    bar.setAttribute('aria-label', 'Where you are in the steps');
    seg.setAttribute('aria-hidden', 'true');
    bar.hidden = true;
    inn.appendChild(title); inn.appendChild(seg); inn.appendChild(prev); inn.appendChild(next);
    bar.appendChild(inn);
    d.body.appendChild(bar);
    d.documentElement.classList.add('has-sbar');
    var cur = -1, queued = false;
    function arrow(a, i, word) {
      if (i < 0 || i >= n) { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.setAttribute('aria-label', word + ' step: none'); }
      else { a.setAttribute('href', '#' + steps[i].id); a.removeAttribute('aria-disabled'); a.setAttribute('aria-label', word + ': step ' + (i + 1) + ', ' + titles[i]); }
    }
    function draw() {
      queued = false;
      var top = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0, line = top + 36, h = $('h2', steps[0]) || steps[0];
      // shown once step 1's heading has gone under the bar's place, until the last step has scrolled past
      var show = wide.matches && h.getBoundingClientRect().bottom < line && steps[n - 1].getBoundingClientRect().bottom > line + 40;
      if (show) {
        var c = 0, i;
        for (i = 0; i < n; i++) { if (steps[i].getBoundingClientRect().top < line + 90) c = i; }
        bar.style.top = top + 'px';
        if (c !== cur) { cur = c; title.textContent = 'Step ' + (c + 1) + ' of ' + n + ' \u00b7 ' + titles[c]; arrow(prev, c - 1, 'Previous'); arrow(next, c + 1, 'Next'); }
        segs.forEach(function (s, j) { s.className = (ticks && ticks.done(steps[j].id) ? 'done' : '') + (j === c ? ' cur' : ''); });
      }
      if (bar.hidden === show) bar.hidden = !show;
    }
    function queue() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(draw); } }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    if (wide.addEventListener) wide.addEventListener('change', queue); else if (wide.addListener) wide.addListener(queue);
    if (ticks) ticks.onpaint = queue;
    draw();
  })();

  settle();
})();
