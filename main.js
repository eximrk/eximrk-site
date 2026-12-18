document.documentElement.classList.add('js');
// Menu on small screens
var menu = document.querySelector('.menu'), nav = document.getElementById('nav');
function setMenu(open) { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); }
menu.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
// Lifecycle stages on the home page
var tabs = [].slice.call(document.querySelectorAll('[role=tab]'));
function pick(n, focus) {
  tabs.forEach(function (t, i) {
    t.setAttribute('aria-selected', i === n);
    t.tabIndex = i === n ? 0 : -1;
    t.classList.toggle('done', i < n);
    document.getElementById(t.getAttribute('aria-controls')).hidden = i !== n;
  });
  if (focus) tabs[n].focus();
}
tabs.forEach(function (t, i) {
  t.addEventListener('click', function () { pick(i); });
  t.addEventListener('keydown', function (e) {
    var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick((to + tabs.length) % tabs.length, true);
  });
});
if (tabs.length) pick(3);
// The enquiry form opens a ready-to-send email in the visitor's own email app
var form = document.getElementById('enquiry');
if (form) form.addEventListener('submit', function (e) {
  e.preventDefault();
  var d = new FormData(form), lines = [];
  d.forEach(function (v, k) { if (String(v).trim()) lines.push(k + ': ' + String(v).trim()); });
  location.href = 'mailto:rkcompliances@eximrk.in?subject=' + encodeURIComponent('Consultation request: ' + d.get('Topic')) +
    '&body=' + encodeURIComponent(lines.join('\r\n'));
});
// Latest DGFT notices from data/notices.json, which a scheduled job refreshes from dgft.gov.in
var boxes = document.querySelectorAll('[data-notices]');
function day(d) { return new Date(d + 'T00:00:00+05:30').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }); }
if (boxes.length) fetch('/data/notices.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
  if (!d.items || !d.labels) return;
  boxes.forEach(function (box) {
    var kind = box.getAttribute('data-notices'), n = +box.getAttribute('data-count') || 10, list = [];
    Object.keys(d.items).forEach(function (k) {
      if (kind === 'all' || kind === k) d.items[k].forEach(function (x) { list.push({ type: d.labels[k], number: x.number, title: x.title, date: x.date, url: x.url }); });
    });
    list = list.filter(function (x) { return /^https:\/\/content\.dgft\.gov\.in\//.test(x.url); });
    list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    if (!list.length) return;
    var ul = document.createElement('ul');
    ul.className = 'feed';
    list.slice(0, n).forEach(function (x) {
      var li = document.createElement('li'), meta = document.createElement('p'), a = document.createElement('a');
      meta.textContent = x.type + (x.number ? ' ' + x.number : '') + ', ' + day(x.date);
      a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = x.title;
      li.append(meta, a);
      ul.append(li);
    });
    box.replaceChildren(ul);
  });
  if (d.updated) document.querySelectorAll('[data-notices-updated]').forEach(function (p) {
    p.textContent = 'Last new item picked up ' + new Date(d.updated).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST.';
  });
}).catch(function () {});
// Export realisation calculator
var calc = document.getElementById('calc');
if (calc) calc.addEventListener('submit', function (e) {
  e.preventDefault();
  var out = document.getElementById('calc-out'), v = calc.ship.value;
  out.textContent = '';
  if (!v) { out.textContent = 'Enter the date of shipment.'; return; }
  var p = v.split('-').map(Number), ship = Date.UTC(p[0], p[1] - 1, p[2]);
  if (ship < Date.UTC(2026, 9, 1)) {
    out.textContent = 'This calculator covers goods shipped on or after 1 October 2026. For an earlier shipment, check the rule that applied on the shipment date with your bank.';
    return;
  }
  var months = +calc.querySelector('input[name=cur]:checked').value;
  var last = new Date(Date.UTC(p[0], p[1] - 1 + months + 1, 0)).getUTCDate();
  var due = Date.UTC(p[0], p[1] - 1 + months, Math.min(p[2], last));
  var t = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).split('-').map(Number);
  var days = Math.round((due - Date.UTC(t[0], t[1] - 1, t[2])) / 864e5);
  var fmt = new Date(due).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  var a = document.createElement('p'), b = document.createElement('p'), c = document.createElement('p');
  a.textContent = 'Realise the full export value by';
  b.className = 'due'; b.textContent = fmt;
  c.textContent = months + ' months from shipment. ' + (days > 30 ? days + ' days from today.' :
    days >= 0 ? 'Only ' + days + (days === 1 ? ' day' : ' days') + ' left. Follow up with your buyer and bank now.' :
    'This date passed ' + -days + (days === -1 ? ' day' : ' days') + ' ago. Speak to your AD bank about the open bill.');
  if (days < 0) b.className += ' late';
  out.append(a, b, c);
});
// Glossary search
var gfind = document.getElementById('gfind');
if (gfind) gfind.addEventListener('input', function () {
  var q = gfind.value.trim().toLowerCase(), shown = 0;
  document.querySelectorAll('.gloss > div').forEach(function (d) {
    var hit = !q || d.textContent.toLowerCase().indexOf(q) > -1;
    d.hidden = !hit; if (hit) shown++;
  });
  document.getElementById('gnone').hidden = shown > 0;
});
