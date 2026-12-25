/* AFT Trading Bots: calendar files (.ics), written in the browser and handed over as a download. Nothing is sent
   anywhere. The bot setup guide's two reminders (guide-tools.js) and the trial reminder on /trading-bots/thanks/ use it.
   window.AFT_CAL:
   ymd(day) "20270105" · longDay(day) "Tuesday, January 5, 2027" · today() the start of today · MONTHS, DAYS the names
   ics(ev) the file's text · save(name, ev) downloads it and gives back the line to show the reader.
   ev: uid, day (a Date, the first day), rrule (optional), title, text, url. An all-day event with one notice at 09:00. */
(function () {
  'use strict';
  var d = document;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(x) { return '' + x.getFullYear() + two(x.getMonth() + 1) + two(x.getDate()); }
  function longDay(x) { return DAYS[x.getDay()] + ', ' + MONTHS[x.getMonth()] + ' ' + x.getDate() + ', ' + x.getFullYear(); }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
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
  function save(name, ev) {
    try {
      var url = URL.createObjectURL(new Blob([ics(ev)], { type: 'text/calendar;charset=utf-8' })), a = d.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      d.body.appendChild(a); a.click();
      setTimeout(function () { d.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
      return 'The calendar file is downloading. Open it to add the event. If no file arrives, add the event above to your calendar by hand.';
    } catch (e) { return 'This browser did not make the file. Add the event above to your calendar by hand.'; }
  }
  window.AFT_CAL = { MONTHS: MONTHS, DAYS: DAYS, ymd: ymd, longDay: longDay, today: today, ics: ics, save: save };
})();
