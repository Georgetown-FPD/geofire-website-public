// Recruitment pages: show only the pages and buttons the signed-in person can use (Access page roles). The APIs
// check permissions themselves; this just keeps people from clicking into things they can't do.
(function () {
  'use strict';
  var NEED = { '/manage/applications/': 'applications.view', '/manage/postings/': 'postings.manage', '/manage/careers-page/': 'postings.manage', '/manage/templates/': 'templates.manage', '/manage/stats/': 'stats.view', '/manage/access/': 'access.manage' };
  window.RECME = fetch('/api/me', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) {
    var has = function (p) { return (m.perms || []).indexOf(p) >= 0; };
    m.can = has;
    document.querySelectorAll('.adm-head nav a').forEach(function (a) {
      var need = NEED[new URL(a.href, location.href).pathname]; if (need && !has(need)) a.hidden = true;
    });
    document.querySelectorAll('[data-perm]').forEach(function (e) { if (!e.dataset.perm.split(' ').some(has)) e.hidden = true; });
    if (location.pathname === '/manage/' || location.pathname === '/manage') {   // the front door: the first page this person can use
      var first = Object.keys(NEED).find(function (p) { return has(NEED[p]); });
      if (first) location.replace(first + location.hash); else { var d = document.getElementById('denied'); if (d) d.hidden = false; }
    }
    return m;
  }).catch(function () { return { perms: [], can: function () { return false; } }; });
})();
