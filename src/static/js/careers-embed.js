/* Georgetown Fire careers page, drawn from apply.geofire.org.
   geofire.org's Careers and Volunteer pages hold only this snippet:

     <div id="geo-careers" data-tab="paid"></div>             (data-tab: paid | volunteer, the tab it opens on)
     <script src="https://apply.geofire.org/js/careers-embed.js" defer></script>

   Two tabs, Open Positions and Volunteer Firefighter. The postings (pay, dates, duties, benefits, Apply buttons) come
   from /manage/postings via /api/positions; the fixed text and photos from /api/careers-page. A new, changed or closed
   posting shows up with nothing pasted again. Apply buttons always carry the posting id. Styles are scoped under .geoc. */
(function () {
  'use strict';
  var BASE = 'https://apply.geofire.org', IMG = BASE + '/img/careers/';
  var host = document.getElementById('geo-careers');
  if (!host) return;
  var start = (location.hash === '#volunteer' ? 'volunteer' : location.hash === '#positions' ? 'paid' : (host.getAttribute('data-tab') || 'paid')).toLowerCase();

  var C = '#7a1d21', R = '#b3282d', SAND = '#f1ebe7', PALE = '#faf7f5';
  var css = [
    '.geoc{font-family:Raleway,Arial,sans-serif;color:#2b2b2b;line-height:1.55;font-size:16px}', '.geoc *{box-sizing:border-box}',
    '.geoc img{max-width:100%;display:block}', '.geoc a{color:' + C + '}',
    '.geoc-tabs{display:flex;flex-wrap:wrap;gap:8px;border-bottom:4px solid ' + C + ';margin:0 0 28px}',
    '.geoc-tab{border:0;cursor:pointer;padding:12px 24px;font:700 16px Raleway,Arial,sans-serif;border-radius:6px 6px 0 0;background:' + SAND + ';color:#5a1417}',
    '.geoc-tab[aria-selected=true]{background:' + C + ';color:#fff}',
    '.geoc-hero{border-radius:6px;overflow:hidden;margin:0 0 28px}', '.geoc-hero img{width:100%;max-height:460px;object-fit:cover;object-position:center 60%}',
    '.geoc-center{text-align:center;margin:0 0 28px}',
    '.geoc h1{margin:0 0 6px;color:' + C + ';font-size:38px;line-height:1.15;text-transform:uppercase}',
    '.geoc-sub{margin:0 0 18px;font-size:20px;font-weight:600}',
    '.geoc-intro{max-width:820px;margin:0 auto;background:' + PALE + ';border-left:4px solid ' + R + ';padding:16px 20px;text-align:left;font-size:17px}',
    '.geoc-box{background:' + SAND + ';border-top:4px solid ' + C + ';padding:24px;margin:0 0 28px;text-align:center;border-radius:6px}',
    '.geoc-box h2{margin:0 0 10px;color:' + C + ';font-size:24px;letter-spacing:1px;text-transform:uppercase}', '.geoc-box p{margin:0 0 12px;color:#5c5c5c}',
    '.geoc-pick{display:inline-block;margin:4px;padding:10px 18px;border-radius:6px;border:2px solid ' + C + ';background:#fff;color:' + C + ';font:700 15px Raleway,Arial,sans-serif;cursor:pointer}',
    '.geoc-pick[aria-pressed=true]{background:' + C + ';color:#fff}',
    '.geoc-panel{border:1px solid #e5ddd8;border-radius:8px;overflow:hidden;margin:0 0 32px;background:#fff}',
    '.geoc-ptop{background:' + C + ';color:#fff;padding:18px 24px;position:relative;padding-right:120px}', '.geoc-x{position:absolute;top:16px;right:16px;border:2px solid #fff;background:none;color:#fff;border-radius:6px;padding:6px 12px;font:700 14px Raleway,Arial,sans-serif;cursor:pointer}', '.geoc-x:hover{background:#fff;color:' + C + '}', '.geoc-ptop h3{margin:0;font-size:24px;color:#fff}', '.geoc-ptop div{opacity:.9;font-size:15px}',
    '.geoc-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;padding:20px 24px 4px}',
    '.geoc-facts>div{background:' + PALE + ';border-radius:6px;padding:10px 12px}', '.geoc-facts b{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:' + C + '}',
    '.geoc-note{color:#5c5c5c;font-size:14px}',
    '.geoc-stabs{display:flex;gap:6px;padding:16px 24px 0;border-bottom:1px solid #e5ddd8}',
    '.geoc-stab{border:0;background:none;cursor:pointer;padding:10px 14px;font:700 15px Raleway,Arial,sans-serif;color:#5c5c5c;border-bottom:3px solid transparent}',
    '.geoc-stab[aria-selected=true]{color:' + C + ';border-bottom-color:' + C + '}',
    '.geoc-text{padding:8px 24px 4px}', '.geoc-text h4,.geoc-text h5{color:' + C + ';margin:18px 0 4px}',
    '.geoc-text details{border-top:1px solid #eee;padding:8px 0}', '.geoc-text summary{cursor:pointer;font-weight:700;color:' + C + ';font-size:17px;padding:4px 0}',
    '.geoc-btn{display:inline-block;background:' + R + ';color:#fff !important;text-decoration:none;font-weight:700;padding:12px 26px;border-radius:6px;margin:4px}',
    '.geoc-btn:hover{background:' + C + '}', '.geoc-actions{padding:16px 24px 22px}',
    '.geoc-sec{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;align-items:center;margin:0 0 32px}',
    '.geoc-sec img{border-radius:6px;width:100%;max-height:380px;object-fit:cover}',
    '.geoc-sec h2,.geoc-band h2,.geoc-why h2{color:' + C + ';text-transform:uppercase;letter-spacing:1px;font-size:24px;margin:0 0 8px}',
    '.geoc-strip{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 0 10px;margin:0 0 32px}',
    '.geoc-strip img{flex:0 0 min(80%,420px);height:260px;object-fit:cover;border-radius:6px;scroll-snap-align:start}',
    '.geoc-band{position:relative;border-radius:6px;overflow:hidden;margin:0 0 32px;color:#fff}',
    '.geoc-band img{width:100%;max-height:420px;object-fit:cover;filter:brightness(.55)}',
    '.geoc-band div{position:absolute;inset:auto 0 0 0;padding:24px}', '.geoc-band h2{color:#fff}',
    '.geoc-close{background:' + C + ';color:#fff;border-radius:6px;padding:26px 24px;text-align:center;margin:0 0 20px}',
    '.geoc-close h2{margin:0 0 4px;color:#fff;font-size:26px}', '.geoc-close p{margin:0 0 14px;opacity:.92}',
    '.geoc-close .geoc-btn{background:#fff;color:' + C + ' !important}',
    '.geoc-why{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;margin:0 0 32px}',
    '.geoc-why>div{background:' + PALE + ';border-top:3px solid ' + R + ';border-radius:6px;padding:16px;overflow:hidden}', '.geoc-why img{width:calc(100% + 32px);max-width:none;margin:-16px -16px 14px;height:200px;object-fit:cover}',
    '@media (min-width:700px){.geoc-flip>img{order:2}}', '.geoc-why h3{margin:0 0 6px;color:' + C + '}',
    '.geoc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:0 0 32px}', '.geoc-grid img{width:100%;height:200px;object-fit:cover;border-radius:6px}',
    '.geoc-kicker{display:inline-block;background:' + R + ';color:#fff;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:13px;padding:5px 12px;border-radius:999px;margin:0 0 10px}',
    '.geoc-vol{max-width:860px;margin:0 auto 32px}', '.geoc-vol h1{font-size:32px}', '.geoc-vol ul{padding-left:1.2em}', '.geoc-vol li{margin:0 0 6px}',
    '.geoc-contact{text-align:center;color:#5c5c5c;font-size:15px;margin:8px 0 0}',
    '.geoc-empty{background:' + PALE + ';border-left:4px solid ' + R + ';padding:16px 20px;margin:0 0 28px}',
    '@media (max-width:600px){.geoc h1{font-size:28px}.geoc-tab{padding:10px 14px;font-size:15px}.geoc-facts,.geoc-text,.geoc-actions{padding-left:16px;padding-right:16px}}'
  ].join('');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var OK = { P: 1, H3: 1, H4: 1, H5: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, EM: 1, B: 1, I: 1, BR: 1, A: 1, DIV: 1, DETAILS: 1, SUMMARY: 1 };
  function clean(html) {   // posting text is simple HTML from the portal: keep formatting tags only
    var doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html'), root = doc.body.firstChild;
    (function walk(n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 1) {
          if (!OK[c.tagName]) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED)$/.test(c.tagName)) { c.remove(); return; } walk(c); while (c.firstChild) n.insertBefore(c.firstChild, c); c.remove(); return; }
          var href = c.tagName === 'A' ? c.getAttribute('href') : null;
          Array.prototype.slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
          if (href && /^(https?:|mailto:)/i.test(href)) { c.setAttribute('href', href); c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); }
          walk(c);
        } else if (c.nodeType !== 3) { c.remove(); }
      });
    })(root);
    return root.innerHTML;
  }
  function closes(d) { if (!d) return 'Open until filled'; var t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
  function applyUrl(p, src) { return BASE + '/apply/?positionId=' + encodeURIComponent(p.id) + '&src=' + src; }
  function img(name, alt) {   // u-<hash>.jpg = uploaded on /manage/careers-page/, anything else ships with the site
    var src = /^u-/.test(name) ? BASE + '/api/careers-img?n=' + encodeURIComponent(name) : IMG + encodeURIComponent(name);
    return '<img src="' + src + '" alt="' + esc(alt) + '" loading="lazy">';
  }
  function contact(pg) { return pg.contact ? '<p class="geoc-contact">' + esc(pg.contact).replace(/([\w.+-]+@[\w.-]+\.\w+)/, '<a href="mailto:$1">$1</a>') + '</p>' : ''; }

  function panel(p) {
    return '<div class="geoc-panel"><div class="geoc-ptop"><button type="button" class="geoc-x" data-close>Close &#10005;</button><h3>' + esc(p.title) + '</h3><div>Georgetown Fire Protection District</div></div>' +
      '<div class="geoc-facts"><div><b>Salary</b>' + esc(p.salary || '') + (p.salary_note ? '<div class="geoc-note">' + esc(p.salary_note) + '</div>' : '') + '</div>' +
      '<div><b>Job type</b>' + esc(p.job_type || '') + '</div>' + (p.location ? '<div><b>Location</b>' + esc(p.location) + '</div>' : '') +
      '<div><b>Closing date</b>' + esc(closes(p.closes)) + '</div></div>' +
      (p.description || p.benefits ? '<div class="geoc-stabs" role="tablist">' + (p.description ? '<button type="button" class="geoc-stab" role="tab" aria-selected="true" data-s="d">Description</button>' : '') +
        (p.benefits ? '<button type="button" class="geoc-stab" role="tab" aria-selected="' + !p.description + '" data-s="b">Benefits</button>' : '') + '</div>' +
        (p.description ? '<div class="geoc-text" data-sp="d">' + clean(p.description) + '</div>' : '') +
        (p.benefits ? '<div class="geoc-text" data-sp="b"' + (p.description ? ' hidden' : '') + '>' + clean(p.benefits) + '</div>' : '') : '') +
      '<div class="geoc-actions"><a class="geoc-btn" href="' + esc(applyUrl(p, 'careers')) + '">Apply for ' + esc(p.title) + '</a></div></div>';
  }
  function paidTab(pg, list) {
    var P = pg.paid || {}, h = '';
    if (P.hero) h += '<div class="geoc-hero">' + img(P.hero.img, P.hero.alt) + '</div>';
    h += '<div class="geoc-center"><h1>' + esc(P.title) + '</h1><div class="geoc-sub">' + esc(P.subtitle) + '</div>' + (P.intro ? '<div class="geoc-intro">' + esc(P.intro) + '</div>' : '') + '</div>';
    if (!list.length) h += '<div class="geoc-empty">' + esc(P.none) + ' <a href="#volunteer" data-go="volunteer">Volunteer Firefighter</a></div>';
    else {
      h += '<div class="geoc-box"><h2>Current employment opportunities</h2>' + '<p>Choose a position to see pay, duties and benefits, and to apply.</p>' +
        list.map(function (p, i) { return '<button type="button" class="geoc-pick" data-i="' + i + '" aria-pressed="false">' + esc(p.title) + '</button>'; }).join('') + '</div>';
      h += list.map(function (p, i) { return '<div data-card="' + i + '" hidden>' + panel(p) + '</div>'; }).join('');
    }
    (P.cards || []).forEach(function (s, i) {   // card 1 and 2: photo beside text (2 flipped, then the photo strip); card 3: text over the photo
      var t = '<div><h2>' + esc(s.title) + '</h2><p>' + esc(s.text) + '</p></div>';
      if (i === 2) h += '<div class="geoc-band">' + img(s.img, s.alt) + t + '</div>';
      else h += '<div class="geoc-sec' + (i === 1 ? ' geoc-flip' : '') + '">' + img(s.img, s.alt) + t + '</div>';
      if (i === 1 && (P.photos || []).length) h += '<div class="geoc-strip">' + P.photos.map(function (g) { return img(g.img, g.alt); }).join('') + '</div>';
    });
    var c = P.closing || {};
    h += '<div class="geoc-close"><h2>' + esc(c.title) + '</h2><p>' + esc(c.subtitle) + '</p>' + (list.length ? '<h2 style="font-size:20px;margin-top:14px">' + esc(c.ready) + '</h2><p>' + esc(c.readyText) + '</p>' +
      list.map(function (p) { return '<a class="geoc-btn" href="' + esc(applyUrl(p, 'careers')) + '">Apply: ' + esc(p.title) + '</a>'; }).join('') : '') + '</div>';
    return h + contact(pg);
  }
  function volTab(pg, list) {
    var V = pg.volunteer || {}, h = '';
    if (V.hero) h += '<div class="geoc-hero">' + img(V.hero.img, V.hero.alt) + '</div>';
    if (!list.length) h += '<div class="geoc-empty">' + esc(V.none) + '</div>';
    list.forEach(function (p) {
      h += '<div class="geoc-vol">' + (V.kicker ? '<span class="geoc-kicker">' + esc(V.kicker) + '</span>' : '') + '<h1>' + esc(p.headline || p.title) + '</h1>' +
        (p.description ? clean(p.description) : '<p>' + esc(p.summary || '') + '</p>') +
        '<p><a class="geoc-btn" href="' + esc(applyUrl(p, 'volunteer-page')) + '">Apply Now</a>' + (p.doc_url ? ' &nbsp;<a href="' + esc(p.doc_url) + '" target="_blank" rel="noopener">' + esc(p.doc_label || 'Job description') + '</a>' : '') + '</p></div>';
    });
    if ((V.cards || []).length) h += (V.cardsTitle ? '<div class="geoc-center"><h2 style="color:' + C + ';text-transform:uppercase;letter-spacing:1px">' + esc(V.cardsTitle) + '</h2></div>' : '') + '<div class="geoc-why">' +
      V.cards.map(function (w) { return '<div>' + (w.img ? img(w.img, w.alt) : '') + '<h3>' + esc(w.title) + '</h3><p>' + esc(w.text) + '</p></div>'; }).join('') + '</div>';
    if ((V.photos || []).length) h += '<div class="geoc-grid">' + V.photos.map(function (g) { return img(g.img, g.alt); }).join('') + '</div>';
    if (V.closing) h += '<div class="geoc-close"><h2>' + esc(V.closing.title) + '</h2><p>' + esc(V.closing.text) + '</p>' +
      list.map(function (p) { return '<a class="geoc-btn" href="' + esc(applyUrl(p, 'volunteer-page')) + '">Apply Now</a>'; }).join('') + '</div>';
    return h + contact(pg);
  }
  function show(tab) {
    host.querySelectorAll('.geoc-tab').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-t') === tab)); });
    host.querySelectorAll('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== tab; });
  }
  function fit() {   // same width as the Streamline careers page: a 1140px block centered on the page, wider than the text column
    var g = host.firstChild; if (!g || host.getAttribute('data-full') === 'off') return;
    g.style.marginLeft = '0'; g.style.width = '';
    var vw = document.documentElement.clientWidth, w = Math.min(1140, vw - 30);
    if (w <= host.getBoundingClientRect().width) return;
    g.style.marginLeft = ((vw - w) / 2 - g.getBoundingClientRect().left) + 'px'; g.style.width = w + 'px';
  }
  function render(pg, all) {
    var paid = all.filter(function (p) { return p.type !== 'Volunteer'; }), vol = all.filter(function (p) { return p.type === 'Volunteer'; });
    host.innerHTML = '<div class="geoc"><div class="geoc-tabs" role="tablist">' +
      '<button type="button" class="geoc-tab" role="tab" data-t="paid">' + esc((pg.paid || {}).tab || 'Open Positions') + '</button>' +
      '<button type="button" class="geoc-tab" role="tab" data-t="volunteer">' + esc((pg.volunteer || {}).tab || 'Volunteer Firefighter') + '</button></div>' +
      '<div data-pane="paid">' + paidTab(pg, paid) + '</div><div data-pane="volunteer">' + volTab(pg, vol) + '</div></div>';
    show(start === 'volunteer' ? 'volunteer' : 'paid');
    fit(); window.addEventListener('resize', fit);
    host.addEventListener('click', function (e) {
      var t = e.target.closest('.geoc-tab, [data-go]'); if (t) { e.preventDefault(); show(t.getAttribute('data-t') || t.getAttribute('data-go')); return; }
      var b = e.target.closest('.geoc-pick');
      if (b || e.target.closest('[data-close]')) {
        var open = b && b.getAttribute('aria-pressed') !== 'true' ? b.getAttribute('data-i') : null;
        host.querySelectorAll('.geoc-pick').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-i') === open)); });
        host.querySelectorAll('[data-card]').forEach(function (c) { c.hidden = c.getAttribute('data-card') !== open; });
        var box = host.querySelector('.geoc-box');
        if (!open && box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      var s = e.target.closest('.geoc-stab');
      if (s) {
        var pnl = s.closest('.geoc-panel');
        pnl.querySelectorAll('.geoc-stab').forEach(function (x) { x.setAttribute('aria-selected', String(x === s)); });
        pnl.querySelectorAll('[data-sp]').forEach(function (x) { x.hidden = x.getAttribute('data-sp') !== s.getAttribute('data-s'); });
      }
    });
  }
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  host.innerHTML = '<div class="geoc"><p class="geoc-note">Loading…</p></div>';
  var j = function (u) { return fetch(BASE + u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
  Promise.all([j('/api/careers-page'), j('/api/positions?full=1')]).then(function (x) { render(x[0], x[1]); }).catch(function () {
    host.innerHTML = '<div class="geoc"><div class="geoc-empty">This page couldn\'t load right now. Please try again, or <a href="' + BASE + '/apply/">apply online</a>.</div></div>';
  });
})();
