// Georgetown Fire application: 5 steps, saves progress in this browser, uploads files straight to storage, then submits the answers.
(function () {
  const form = document.getElementById('app'), sets = [...form.querySelectorAll('fieldset')], stepsEl = [...document.querySelectorAll('#steps li')];
  const next = document.getElementById('next'), back = document.getElementById('back'), saved = document.getElementById('saved');
  const KEY = 'geoApplyDraft', MAX = 25 * 1024 * 1024;
  const files = { resume: [], certs: [] };  // items are either a File (new upload) or {name, blob} (already stored, kept on edit)
  let step = 0;
  let editToken = null, editId = null, editPosition = null;  // set when opened from a confirmation-email edit link
  const isExisting = f => f && !(f instanceof File) && f.blob;
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } },
                  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } },
                  clear() { try { localStorage.removeItem(KEY); } catch (e) {} } };
  // --- lightweight, non-sensitive usage metrics (see privacy notice); no answer values are sent ---
  const M = (function () {
    let sid = ''; try { sid = sessionStorage.getItem('geoMetricSid') || ''; } catch (e) {}
    if (!sid) { sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('geoMetricSid', sid); } catch (e) {} }
    const d = { sid: sid, startedAt: new Date().toISOString(), steps: {}, backNav: 0, stepsReached: 0,
      resume: { uploaded: false, size: 0, autofillTried: false, filled: 0, conflicts: 0, fields: [], tooLarge: false },
      certs: 0, errValidation: 0, errSubmit: 0, completeness: 0, submitted: false, edit: false, events: [],
      device: { w: window.innerWidth || 0, mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') } };
    // where they came from: referring page, link tags (src/utm), ad click ids, in-app browser, first visit vs returning
    try { d.source = (function () {
      const q = new URLSearchParams(location.search), ua = navigator.userAgent || '', ref = document.referrer || '';
      let host = ''; try { host = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch (e) {}
      const tags = {}; ['src', 'ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'positionId'].forEach(k => { if (q.get(k)) tags[k] = q.get(k).slice(0, 80); });
      const clicks = ['fbclid', 'gclid', 'msclkid', 'li_fat_id', 'ttclid', 'twclid'].filter(k => q.has(k));
      const app = /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook app' : /Instagram/.test(ua) ? 'Instagram app' : /LinkedInApp/.test(ua) ? 'LinkedIn app'
        : /Snapchat/.test(ua) ? 'Snapchat app' : /musical_ly|TikTok|BytedanceWebview/.test(ua) ? 'TikTok app' : /Twitter/.test(ua) ? 'X app'
        : /\bGSA\//.test(ua) ? 'Google app' : /\bLine\//.test(ua) ? 'LINE app' : /\bwv\)/.test(ua) ? 'Android app (webview)' : '';
      const HOSTS = [[/indeed\./, 'Indeed'], [/(^|\.)facebook\.com$|fb\.me$/, 'Facebook'], [/instagram\.com$/, 'Instagram'], [/linkedin\.com$|lnkd\.in$/, 'LinkedIn'],
        [/^t\.co$|(^|\.)x\.com$|twitter\.com$/, 'X'], [/mail\.google\.com$/, 'Gmail (web)'], [/outlook\.(live|office|office365)\.com$/, 'Outlook (web)'], [/mail\.yahoo\.com$/, 'Yahoo Mail'],
        [/(^|\.)google\./, 'Google search'], [/bing\.com$/, 'Bing search'], [/duckduckgo\.com$/, 'DuckDuckGo'], [/yahoo\.com$/, 'Yahoo search'],
        [/governmentjobs\.com$|calcareers\.ca\.gov$|caljobs\.ca\.gov$|firerecruit|ziprecruiter|glassdoor|monster\.com$/, 'Job board'],
        [/geofire\.org$|georgetownfire/, 'GEO website'], [/nextdoor\.com$/, 'Nextdoor'], [/reddit\.com$/, 'Reddit']];
      const hit = HOSTS.find(h => h[0].test(host));
      const tag = tags.src || tags.utm_source || '', label = (tag && tag.charAt(0).toUpperCase() + tag.slice(1)) || (q.get('edit') ? 'Edit link (confirmation email)' : '')
        || (q.has('fbclid') ? 'Facebook' : q.has('gclid') ? 'Google Ads' : q.has('li_fat_id') ? 'LinkedIn' : '')
        || (hit ? hit[1] : host) || (app ? app.replace(' app', '') : '') || 'Direct (typed, bookmark, email app or text)';
      let first = null, visits = 0;
      try { const v = JSON.parse(localStorage.getItem('geoApplyVisits') || 'null') || { first: new Date().toISOString(), n: 0, src: { label: label, ref: ref.slice(0, 300) } };
        v.n++; localStorage.setItem('geoApplyVisits', JSON.stringify(v)); first = v; visits = v.n; } catch (e) {}
      const c = navigator.connection || {};
      return { label: label, ref: ref.slice(0, 300), host: host, tags: tags, clicks: clicks, app: app, landing: location.pathname,
        visit: visits, firstSeen: first && first.first, firstSource: first && first.src,
        tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''), localTime: new Date().toString().slice(0, 24),
        langs: (navigator.languages || [navigator.language]).slice(0, 4).join(','), platform: navigator.platform || '',
        ua: ua.slice(0, 300), screen: `${screen.width}x${screen.height}@${window.devicePixelRatio || 1}x`,
        touch: (navigator.maxTouchPoints || 0) > 0, dark: !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches),
        net: c.effectiveType ? `${c.effectiveType}${c.downlink ? ' ' + c.downlink + ' Mbps' : ''}${c.saveData ? ' data-saver' : ''}` : '',
        mem: navigator.deviceMemory || 0, cores: navigator.hardwareConcurrency || 0,
        history: history.length, standalone: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) };
    })(); } catch (e) { d.source = { label: 'unknown' }; }
    let cur = null, enter = 0, done = false; const t0 = Date.now();
    // timeline for the IT admin page: what happened and when (field NAMES, file types and sizes, result codes; never answers)
    function ev(k, detail) { try { d.events.push({ t: Date.now() - t0, k: k, d: String(detail == null ? '' : detail).slice(0, 200) });
      if (d.events.length > 3000) d.events.splice(50, d.events.length - 3000); } catch (e) {} }
    function accrue() { if (cur !== null) { d.steps[cur] = (d.steps[cur] || 0) + Math.max(0, Date.now() - enter); } }
    function post() { try { d.closedAt = new Date().toISOString(); const body = JSON.stringify(d);
      if (navigator.sendBeacon) navigator.sendBeacon('/api/apply-metrics', new Blob([body], { type: 'application/json' }));
      else fetch('/api/apply-metrics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }); } catch (e) {} }
    try {
      setInterval(function () { if (!done && document.visibilityState === 'visible') { accrue(); if (cur !== null) enter = Date.now(); post(); } }, 60000);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && !done) { accrue(); post(); } });
      window.addEventListener('pagehide', function () { if (!done) { accrue(); post(); } });
    } catch (e) {}
    return {
      sid: sid, ev: ev, source: d.source,
      pos: function (id) { try { if (id && !done) d.positionId = id; } catch (e) {} },    // which posting, even if they never send it
      qstop: function () { try { d.qualStop = true; } catch (e) {} },
      flush: function () { try { accrue(); if (cur !== null) enter = Date.now(); post(); } catch (e) {} },   // send now (after an error), keep going
      step: function (n) { try { ev('step', ['About you', 'Position', 'Experience', 'Documents', 'Review & sign'][n] || n); accrue(); if (cur !== null && n < cur) d.backNav++; cur = n; enter = Date.now(); if (n + 1 > d.stepsReached) d.stepsReached = n + 1; } catch (e) {} },
      resume: function (info) { try { Object.assign(d.resume, info || {}); } catch (e) {} },
      err: function (k) { try { if (k === 'validation') d.errValidation++; else if (k === 'submit') d.errSubmit++; } catch (e) {} },
      finish: function (reference, ans, pct, certs, edit) { try { accrue(); done = true; d.submitted = true; d.reference = reference || '';
        d.completeness = pct || 0; d.certs = certs || 0; d.edit = !!edit; d.positionId = (ans && ans.positionId) || '';
        d.type = (window.POSITIONS && (window.POSITIONS.find(function (p) { return p.id === d.positionId; }) || {}).type) || '';
        d.name = (((ans && ans.firstName) || '') + ' ' + ((ans && ans.lastName) || '')).trim(); post(); } catch (e) {} }
    };
  })();
  const pos = () => POSITIONS.find(p => p.id === form.positionId.value);
  const type = () => (pos() || {}).type || '';
  function strength(d, f, ty) {
    const has = k => { const v = d[k]; return Array.isArray(v) ? v.length > 0 : (v != null && String(v).trim() !== ''); };
    const rows = [
      [9, has('firstName') && has('lastName'), 'all', 'your name'],
      [7, has('email'), 'all', 'your email'],
      [7, has('phone'), 'all', 'a phone number'],
      [8, has('positionId'), 'all', 'the position'],
      [13, has('signature') && has('certifyTrue') && has('backgroundConsent'), 'all', 'the sign-off on the last step'],
      [14, f.resume.length > 0, 'all', 'your resume'],
      [7, f.certs.length > 0 || has('certs'), 'all', 'your certifications or licenses'],
      [5, has('city') || has('street'), 'all', 'your address'],
      [6, has('ref1Name') && has('ref1Phone'), 'all', 'a reference'],
      [10, has('employer') && has('jobTitle'), 'Paid', 'your most recent job'],
      [5, has('education'), 'Paid', 'your education'],
      [10, has('volunteerPath'), 'Volunteer', 'whether you are joining through the academy or already qualified'],
      [9, has('whyVolunteer'), 'Volunteer', 'why you want to volunteer'],
    ];
    let earned = 0, possible = 0; const miss = [];
    for (const [w, ok, scope, label] of rows) { if (scope === 'all' || scope === ty) { possible += w; if (ok) earned += w; else miss.push([w, label]); } }
    miss.sort((a, b) => b[0] - a[0]);
    return { pct: Math.round(earned / possible * 100), next: miss.length ? miss[0][1] : null };
  }
  function updateStrength() {
    const s = strength(values(), files, type());
    const bar = document.getElementById('bar'); if (bar) bar.style.width = s.pct + '%';
    const pct = document.getElementById('strPct'); if (pct) pct.textContent = s.pct + '%';
    const box = document.getElementById('strengthBox'); if (box) box.dataset.level = s.pct >= 80 ? 'hi' : s.pct >= 50 ? 'mid' : 'lo';
    const hint = document.getElementById('strHint');
    if (hint) hint.textContent = s.pct >= 100 ? 'Your application is as complete as it gets - nice work.' : (s.next ? ('Optional: add ' + s.next + ' to strengthen your application.') : '');
  }

  // ---- Minimum qualifications: each posting can list yes/no screening questions (data/positions.json "screening").
  // They show right after the position is chosen; any answer other than the required one stops the application here.
  let screenFor = null, screenSaved = {};
  const screening = () => ((pos() || {}).screening || []);
  function renderScreening() {
    const p = pos(), qs = screening(), box = document.getElementById('screening'), list = document.getElementById('screenQs');
    if ((p && p.id) === screenFor) return; screenFor = p && p.id;
    list.innerHTML = ''; box.hidden = !qs.length;
    qs.forEach(q => {
      const d = document.createElement('div'); d.className = 'q f';
      const lab = document.createElement('span'); lab.className = 'lbl'; lab.textContent = q.question; lab.id = 'lq_' + q.id;
      const ch = document.createElement('div'); ch.className = 'choice'; ch.setAttribute('role', 'radiogroup'); ch.setAttribute('aria-labelledby', lab.id);
      ['Yes', 'No'].forEach(v => { const l = document.createElement('label'); const i = document.createElement('input'); i.type = 'radio'; i.name = 'screen_' + q.id; i.value = v; i.required = true;
        if (screenSaved['screen_' + q.id] === v) i.checked = true; const sp = document.createElement('span'); sp.textContent = v; l.append(i, sp); ch.append(l); });
      d.append(lab, ch); list.append(d);
    });
    checkScreening();
  }
  function screeningFails() {
    return screening().filter(q => { const c = form.querySelector(`input[name="screen_${q.id}"]:checked`); return c && c.value !== q.must; });
  }
  function checkScreening() {
    const bad = screeningFails(), stop = document.getElementById('screenStop'), p = pos();
    if (!bad.length) { stop.hidden = true; stop.innerHTML = ''; return true; }
    stop.hidden = false; stop.innerHTML = ''; try { M.ev('qualification-stop', bad.map(q => q.id).join(', ')); M.qstop(); } catch (e) {}
    const b = document.createElement('b'); b.textContent = "You don't meet the minimum qualifications for this position.";
    const t = document.createElement('p'); t.textContent = `${p ? p.title : 'This position'} requires ${bad.map(q => q.requirement).join(', ')}. We can't accept an application for this posting without ${bad.length > 1 ? 'them' : 'it'}.`;
    const m = document.createElement('p'); m.innerHTML = 'If you answered by mistake, change your answer above. Otherwise, see our other <a href="https://www.geofire.org/careers/">open positions</a>, including volunteer opportunities.';
    stop.append(b, t, m); return false;
  }
  form.addEventListener('change', e => { if (e.target.name && e.target.name.startsWith('screen_')) { screenSaved[e.target.name] = e.target.value; checkScreening(); } });

  function values() {
    const d = {}; new FormData(form).forEach((v, k) => { if (k === 'certs') (d.certs = d.certs || []).push(v); else d[k] = v; });
    if (editPosition) d.positionId = editPosition;  // the position select is locked during an edit, so FormData omits it
    const qs = screening();                         // the questions as asked, with the answers, for the application PDF
    if (qs.length) d.screening = qs.map(q => ({ question: q.question, answer: d['screen_' + q.id] || '', required: q.must }));
    return d;
  }
  function restore() {
    const d = store.get();
    Object.keys(d).forEach(k => { if (k.startsWith('screen_')) screenSaved[k] = d[k]; });
    for (const [k, v] of Object.entries(d)) {
      if (k === 'certs') { form.querySelectorAll('input[name=certs]').forEach(c => c.checked = v.includes(c.value)); continue; }
      const el = form.elements[k]; if (!el) continue;
      if (el instanceof RadioNodeList || (el.type === 'radio')) form.querySelectorAll(`input[name="${k}"]`).forEach(r => r.checked = r.value === v);
      else if (el.type === 'checkbox') el.checked = v === el.value; else el.value = v;
    }
    const q = new URLSearchParams(location.search).get('positionId'); if (q && POSITIONS.some(p => p.id === q)) form.positionId.value = q;
  }
  let t; form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { if (store.set(values())) { saved.textContent = 'Progress saved on this device'; } }, 400); refresh(); });
  form.addEventListener('change', refresh);

  function refresh() {
    const p = pos(), ty = type();
    renderScreening();
    document.querySelectorAll('[data-for]').forEach(e => e.hidden = e.dataset.for !== ty);
    document.querySelectorAll('[data-show]').forEach(e => { const [f, val] = e.dataset.show.split('='); const cur = form.elements[f] ? (form.elements[f].value || '') : ''; e.hidden = cur !== val; });
    document.getElementById('jobFields').hidden = form.noEmployment && form.noEmployment.checked;
    const card = document.getElementById('poscard');
    if (p) { M.pos(p.id); card.hidden = false; card.innerHTML = ''; const b = document.createElement('b'); b.textContent = p.title; const s = document.createElement('span'); s.textContent = p.type === 'Volunteer' ? ' · Volunteer' : ' · ' + p.job_type; card.append(b, s); document.getElementById('ttl').textContent = 'Apply: ' + p.title; }
    updateStrength();
  }
  function required(el) {
    if (el.closest('[hidden]')) return false;
    if (el.required) return true;
    return el.dataset.req && el.dataset.req === type() && !(el.closest('#jobFields') && form.noEmployment.checked);
  }
  function validate() {
    let ok = true, first = null; const fs = sets[step];
    fs.querySelectorAll('.err.v').forEach(e => e.remove()); fs.querySelectorAll('.invalid').forEach(e => e.classList.remove('invalid'));
    const seen = new Set();
    fs.querySelectorAll('input,select,textarea').forEach(el => {
      if (!required(el) || el.type === 'file') return;
      let bad;
      if (el.type === 'radio') { if (seen.has(el.name)) return; seen.add(el.name); bad = !fs.querySelector(`input[name="${el.name}"]:checked`); }
      else if (el.type === 'checkbox') bad = !el.checked;
      else bad = !el.value.trim() || (el.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value));
      if (bad) { ok = false; const host = el.closest('.f, .check') || el; const m = document.createElement('div'); m.className = 'err v'; m.textContent = el.type === 'email' && el.value ? 'Enter a valid email address.' : 'This is needed.'; host.append(m); if (el.type !== 'radio' && el.type !== 'checkbox') el.classList.add('invalid'); first = first || el; }
    });
    if (step === 0) {
      const mkErr = (el, msg) => { ok = false; const h = el.closest('.f') || el; const m = document.createElement('div'); m.className = 'err v'; m.textContent = msg; h.append(m); el.classList.add('invalid'); first = first || el; };
      const zip = form.elements.zip, st = form.elements.state;
      if (zip && zip.value.trim() && !/^\d{5}(-\d{4})?$/.test(zip.value.trim())) mkErr(zip, 'Enter a 5-digit ZIP code.');
      if (st && st.value.trim() && !/^[A-Za-z]{2}$/.test(st.value.trim())) mkErr(st, 'Use the 2-letter state code, like CA.');
    }
    if (step === 1 && !checkScreening()) { ok = false; document.getElementById('screenStop').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (step === 3) document.getElementById('err-resume').textContent = '';
    if (first) (first.closest('.f, .check') || first).scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (!ok) { try { M.err('validation'); M.ev('validation', [...new Set([...fs.querySelectorAll('.invalid, .err.v')].map(x => { const h = x.closest('.f, .check'); const i = h && h.querySelector('input,select,textarea'); return (i && i.name) || (x.id || 'screening'); }))].join(', ')); } catch (e) {} }
    return ok;
  }
  function show(n) {
    M.step(n);
    step = n; sets.forEach((s, i) => s.hidden = i !== n);
    stepsEl.forEach((s, i) => { s.className = i < n ? 'done' : i === n ? 'on' : ''; });
    back.hidden = n === 0; next.textContent = n === sets.length - 1 ? (editToken ? 'Save changes' : 'Send application') : 'Next';
    if (n === sets.length - 1) review();
    window.scrollTo({ top: document.querySelector('.apply').offsetTop - 60, behavior: 'smooth' });
  }
  function review() {
    const d = values(), p = pos(), r = document.getElementById('review'); r.innerHTML = '';
    const sec = (title, rows) => { const h = document.createElement('h3'); h.textContent = title; const dl = document.createElement('dl');
      rows.filter(x => x[1]).forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); }); r.append(h, dl); };
    sec('About you', [['Name', `${d.firstName || ''} ${d.lastName || ''}`], ['Email', d.email], ['Phone', d.phone], ['Address', [d.street, d.city, d.state, d.zip].filter(Boolean).join(', ')]]);
    sec('Minimum qualifications', screening().map(q => [q.question, d['screen_' + q.id]]));
    sec('Position', [['Applying for', p && p.title], ['Heard about us', d.heard], ['Could start', d.availableStart], ['Joining as', d.volunteerPath], ['Academy commitment', d.academyCommitment && 'Yes'], ['Why volunteer', d.whyVolunteer]]);
    sec('Experience', [['Certifications', (d.certs || []).join(', ')], ['Most recent employer', d.noEmployment ? 'None to list' : [d.employer, d.jobTitle, d.employerCity].filter(Boolean).join(' · ')], ['Dates', !d.noEmployment && d.jobFrom ? `${d.jobFrom} to ${d.jobTo || 'present'}` : ''], ['Education', d.education], ['Other experience', d.otherExperience]]);
    sec('References', [['Reference 1', [d.ref1Name, d.ref1Relationship, d.ref1Phone].filter(Boolean).join(' \u00b7 ')], ['Reference 2', [d.ref2Name, d.ref2Relationship, d.ref2Phone].filter(Boolean).join(' \u00b7 ')]]);
    sec('Comments', [['Comments', d.comments]]);
    sec('Documents', [['Resume', files.resume.map(f => f.name).join(', ') || 'None'], ['Certifications', files.certs.map(f => f.name).join(', ') || 'None']]);
  }
  // files
  function addFiles(kind, list) {
    for (const f of list) { try { M.ev('file', `${kind} ${(f.name.split('.').pop() || '').toLowerCase()} ${Math.round(f.size / 1024)} KB${f.size > MAX ? ' (over 25 MB, refused)' : ''}`); } catch (e) {}
      if (f.size > MAX) { alertMsg(`${f.name} is over 25 MB.`); continue; } if (kind === 'resume') { files.resume = [f]; try { M.resume({ uploaded: true, size: f.size }); } catch (e) {} } else if (files.certs.length < 10) files.certs.push(f); }
    draw(kind);
  }
  function alertMsg(m) { const e = document.getElementById('err-resume'); e.textContent = m; }
  function draw(kind) {
    const ul = document.getElementById('list-' + kind); ul.innerHTML = '';
    files[kind].forEach((f, i) => { const li = document.createElement('li'); const s = document.createElement('span'); s.textContent = (f instanceof File) ? `${f.name} (${(f.size / 1048576).toFixed(1)} MB)` : f.name;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Remove'; b.onclick = () => { files[kind].splice(i, 1); draw(kind); }; li.append(s, b); ul.append(li); });
    updateStrength();
  }
  const FIELD_LABELS = { firstName: 'First name', lastName: 'Last name', email: 'Email', phone: 'Phone',
    street: 'Street address', city: 'City', state: 'State', zip: 'ZIP', employer: 'Most recent employer',
    jobTitle: 'Job title', employerCity: 'Employer city and state', education: 'Highest education',
    academyName: 'Fire academy', ref1Name: 'Reference 1 name', ref1Phone: 'Reference 1 phone',
    ref2Name: 'Reference 2 name', ref2Phone: 'Reference 2 phone', otherExperience: 'Other experience' };
  // Fill blank fields from the resume; never overwrite what the applicant already typed. Values that
  // differ from an existing entry come back as conflicts, offered as opt-in suggestions (Ken, 2026-11-30).
  function prefill(fields) {
    const filled = [], conflicts = [];
    for (const [k, v] of Object.entries(fields || {})) {
      if (k === 'certs' && Array.isArray(v)) { form.querySelectorAll('input[name=certs]').forEach(c => { if (v.includes(c.value)) c.checked = true; }); continue; }
      const el = form.elements[k]; if (!el) continue;
      if (el instanceof RadioNodeList || el.type === 'radio') { form.querySelectorAll(`input[name="${k}"]`).forEach(r => { if (r.value === v) r.checked = true; }); continue; }
      if (el.type === 'checkbox') continue;  // leave consents to the applicant
      const cur = (el.value || '').trim(), nv = (v == null ? '' : String(v)).trim();
      if (!nv) continue;
      if (!cur) { el.value = nv; filled.push(k); }
      else if (cur.toLowerCase() !== nv.toLowerCase()) conflicts.push({ k, cur, v: nv });
    }
    refresh(); try { store.set(values()); } catch (e) {}
    return { filled, conflicts };
  }
  function applyOne(k, v) { const el = form.elements[k]; if (el) el.value = v; refresh(); try { store.set(values()); } catch (e) {} }
  function showSuggestions(conflicts) {
    const box = document.getElementById('afSuggest'); if (!box) return;
    box.innerHTML = '';
    if (!conflicts || !conflicts.length) { box.hidden = true; return; }
    box.hidden = false;
    const head = document.createElement('div'); head.className = 'afs-head';
    head.textContent = `Your resume suggests different answers for ${conflicts.length} field${conflicts.length > 1 ? 's' : ''}. Keep what you entered, or switch to the resume value:`;
    box.append(head);
    conflicts.forEach(c => {
      const row = document.createElement('div'); row.className = 'afs-row';
      const info = document.createElement('div'); info.className = 'afs-info';
      const lb = document.createElement('b'); lb.textContent = FIELD_LABELS[c.k] || c.k;
      const cur = document.createElement('span'); cur.className = 'afs-cur'; cur.textContent = 'You entered: ' + c.cur;
      const nw = document.createElement('span'); nw.className = 'afs-new'; nw.textContent = 'Resume: ' + c.v;
      info.append(lb, cur, nw);
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn-line afs-use'; btn.textContent = 'Use resume';
      btn.onclick = () => { applyOne(c.k, c.v); row.remove(); if (!box.querySelector('.afs-row')) box.hidden = true; };
      row.append(info, btn); box.append(row);
    });
    const actions = document.createElement('div'); actions.className = 'afs-actions';
    const all = document.createElement('button'); all.type = 'button'; all.className = 'btn btn-line'; all.textContent = 'Use all from resume';
    all.onclick = () => { try { M.ev('suggestions', `used all ${conflicts.length} from resume: ${conflicts.map(c => c.k).join(', ')}`); } catch (e) {} conflicts.forEach(c => applyOne(c.k, c.v)); box.innerHTML = ''; box.hidden = true; };
    const keep = document.createElement('button'); keep.type = 'button'; keep.className = 'afs-dismiss'; keep.textContent = 'Keep mine';
    keep.onclick = () => { try { M.ev('suggestions', `kept own answers for ${conflicts.map(c => c.k).join(', ')}`); } catch (e) {} box.innerHTML = ''; box.hidden = true; };
    actions.append(all, keep); box.append(actions);
  }
  const afStatus = document.getElementById('afStatus');
  document.getElementById('afResume').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 8 * 1048576) { afStatus.className = 'af-status'; afStatus.textContent = 'That file is large to auto-read, so just fill the form; you can attach it under Documents.'; try { M.resume({ size: f.size, tooLarge: true }); } catch (e) {} return; }
    files.resume = [f]; draw('resume');
    try { M.resume({ uploaded: true, size: f.size, autofillTried: true }); M.ev('autofill-start', `${(f.name.split('.').pop() || '').toLowerCase()} ${f.type || 'no type'} ${Math.round(f.size / 1024)} KB`); } catch (e) {}
    const afT0 = Date.now();
    { const sg = document.getElementById('afSuggest'); if (sg) { sg.innerHTML = ''; sg.hidden = true; } }
    afStatus.className = 'af-status'; afStatus.textContent = 'Reading your resume\u2026';
    try {
      const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
      // one automatic retry: a cold start or a brief AI-service hiccup should not cost the applicant their autofill
      const ask = async () => {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 60000);
        try {
          const resp = await fetch('/api/apply-parse', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Apply-Session': M.sid }, signal: ctl.signal,
            body: JSON.stringify({ name: f.name, contentType: f.type, data: b64 }) });
          if (!resp.ok) throw new Error('parse ' + resp.status);
          return await resp.json();
        } finally { clearTimeout(tm); }
      };
      let j;
      try { j = await ask(); if (j && j.error) throw new Error('parse ' + j.error); }
      catch (e1) { try { M.ev('autofill-retry', `${String((e1 && e1.message) || e1).slice(0, 80)} after ${Date.now() - afT0} ms`); } catch (e) {} afStatus.textContent = 'Still reading your resume\u2026'; await new Promise(r => setTimeout(r, 1500)); j = await ask(); try { M.resume({ retried: true }); } catch (e) {} }
      if (j && j.error) throw new Error('parse ' + j.error);
      const res = prefill(j.fields); const nf = res.filled.length, nc = res.conflicts.length;
      try { M.resume({ filled: nf, conflicts: nc, fields: res.filled }); M.ev('autofill-done', `filled ${nf} (${res.filled.join(', ') || 'none'}), suggestions ${nc}, read ${Object.keys(j.fields || {}).length}${j.note ? ', ' + j.note : ''}, ${Date.now() - afT0} ms`); } catch (e) {}
      showSuggestions(res.conflicts);
      if (nf || nc) {
        afStatus.className = 'af-status ok';
        let m = nf ? `Filled in ${nf} field${nf > 1 ? 's' : ''} from your resume. ` : '';
        m += nc ? `${nc} suggestion${nc > 1 ? 's' : ''} below where your answers differ. ` : 'Please review and correct anything. ';
        afStatus.textContent = m + 'Your resume is attached.';
      } else if (Object.keys(j.fields || {}).length) {
        afStatus.className = 'af-status ok'; afStatus.textContent = "Your resume matches what you entered, and it's attached.";
      } else {
        afStatus.className = 'af-status'; afStatus.textContent = "Couldn't read much from that file, no problem, just fill in the form. Your resume is attached.";
      }
    } catch (err) {
      try { M.resume({ error: String((err && err.message) || err).slice(0, 80) }); M.ev('autofill-failed', `${String((err && err.message) || err).slice(0, 100)} after ${Date.now() - afT0} ms`); M.flush(); } catch (e) {}
      afStatus.className = 'af-status'; afStatus.textContent = "We couldn't read your resume automatically just now, so please fill in the form. Your resume is still attached to your application.";
    }
  });
  document.getElementById('resume').addEventListener('change', e => addFiles('resume', e.target.files));
  document.getElementById('certfiles').addEventListener('change', e => addFiles('certs', e.target.files));
  document.querySelectorAll('.drop').forEach(z => {
    z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
    z.addEventListener('dragleave', () => z.classList.remove('over'));
    z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); addFiles(z.dataset.drop, e.dataTransfer.files); });
  });
  // edit mode: reopen an already-submitted application from the link in the confirmation email
  function applyData(d) {
    Object.keys(d || {}).forEach(k => { if (k.startsWith('screen_')) screenSaved[k] = d[k]; });  // asked once the position is set
    screenFor = null;
    for (const [k, v] of Object.entries(d || {})) {
      if (k === 'certs') { const arr = Array.isArray(v) ? v : [v]; form.querySelectorAll('input[name=certs]').forEach(c => c.checked = arr.includes(c.value)); continue; }
      const el = form.elements[k]; if (!el) continue;
      if (el instanceof RadioNodeList || el.type === 'radio') form.querySelectorAll(`input[name="${k}"]`).forEach(r => r.checked = r.value === v);
      else if (el.type === 'checkbox') el.checked = v != null && v !== false && v !== '' && v !== 'false';
      else el.value = v;
    }
  }
  function showEditError(msg) {
    const f = document.getElementById('app'); if (f) f.hidden = true;
    const st = document.getElementById('steps'); if (st) st.hidden = true;
    const sb = document.getElementById('strengthBox'); if (sb) sb.hidden = true;
    let m = document.getElementById('edit-msg'); if (!m) { m = document.createElement('div'); m.id = 'edit-msg'; m.className = 'err'; (document.querySelector('.apply') || document.body).prepend(m); }
    m.textContent = msg;
  }
  async function enterEditMode(token) {
    next.disabled = true;
    try {
      const r = await fetch('/api/apply-load?token=' + encodeURIComponent(token), { headers: { 'X-Apply-Session': M.sid } });
      if (r.status === 410) { showEditError('This application can no longer be edited because the posting has closed. Contact recruitment@geofire.org if you need help.'); return false; }
      if (!r.ok) { showEditError("That edit link is invalid or has expired. Contact recruitment@geofire.org and we'll help you update your application."); return false; }
      const app = await r.json();
      editToken = token; editId = app.id; editPosition = app.positionId;
      store.clear();
      applyData(app.answers || {});
      if (app.positionId) { form.positionId.value = app.positionId; form.positionId.disabled = true; }
      files.resume = []; files.certs = [];
      (app.files || []).forEach(f => { const item = { name: f.name, blob: f.blob }; if (f.kind === 'resume') files.resume = [item]; else files.certs.push(item); });
      draw('resume'); draw('certs');
      const note = document.getElementById('editnote'); if (note) note.hidden = false;
      const wbx = document.getElementById('withdrawBox'); if (wbx) wbx.hidden = false;
      next.disabled = false; return true;
    } catch (e) {
      showEditError("We couldn't load your application just now. Check your connection and reopen the link from your email."); return false;
    }
  }
  // submit (new application) or save (edit)
  async function send() {
    next.disabled = true; next.textContent = editToken ? 'Saving…' : 'Sending…';
    const sT0 = Date.now(); try { M.ev('submit-start', `${editToken ? 'edit' : 'new'}, ${files.resume.length + files.certs.length} file(s)`); } catch (e) {}
    try {
      const newFiles = [...files.resume.filter(f => f instanceof File).map(f => ['resume', f]), ...files.certs.filter(f => f instanceof File).map(f => ['certification', f])];
      let uploaded = [], newId = null;
      if (!editToken || newFiles.length) {   // a new application always needs an id/upload area; an edit only when adding files
        const start = await fetch('/api/apply-start', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Apply-Session': M.sid },
          body: JSON.stringify({ positionId: form.positionId.value, files: newFiles.map(([k, f]) => ({ kind: k, name: f.name, size: f.size, type: f.type || 'application/octet-stream' })) }) });
        if (!start.ok) throw new Error('start ' + start.status);
        const s = await start.json(); newId = s.id;
        for (let i = 0; i < newFiles.length; i++) {
          next.textContent = `Uploading ${i + 1} of ${newFiles.length}…`;
          const f = newFiles[i][1], u = s.uploads[i];
          const r = await fetch(u.url, { method: 'PUT', headers: { 'x-ms-blob-type': 'BlockBlob', 'x-ms-blob-content-type': f.type || 'application/octet-stream' }, body: f });
          if (!r.ok) throw new Error('upload ' + r.status);
        }
        uploaded = s.uploads.map(u => ({ kind: u.kind, name: u.name, blob: u.blob }));
      }
      next.textContent = editToken ? 'Saving…' : 'Sending…';
      const d = values(); d.signedAt = new Date().toISOString(); d.completenessScore = strength(d, files, type()).pct;
      const tsEl = form.querySelector('[name="cf-turnstile-response"]'); const tsTok = (tsEl && tsEl.value) || (window.turnstile && turnstile.getResponse && turnstile.getResponse()) || '';
      let payload;
      if (editToken) {
        const kept = [...files.resume.filter(isExisting).map(f => ({ kind: 'resume', name: f.name, blob: f.blob })), ...files.certs.filter(isExisting).map(f => ({ kind: 'certification', name: f.name, blob: f.blob }))];
        payload = { editToken: editToken, answers: d, files: [...kept, ...uploaded], turnstileToken: tsTok };
      } else {
        payload = { id: newId, answers: d, files: uploaded, turnstileToken: tsTok };
      }
      const sub = await fetch('/api/apply-submit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Apply-Session': M.sid }, body: JSON.stringify(payload) });
      if (!sub.ok) throw new Error('submit ' + sub.status);
      const res = await sub.json();
      try { M.ev('submit-ok', `${res.reference || ''}${res.updated ? ' (update)' : ''}, ${Date.now() - sT0} ms`); } catch (e) {}
      try { M.finish(res.reference, d, d.completenessScore, files.certs.length, !!editToken); } catch (e) {}
      store.clear(); form.hidden = true; document.getElementById('steps').hidden = true; document.getElementById('strengthBox').hidden = true;
      const doneBox = document.getElementById('done');
      if (res.updated) {
        const h = doneBox.querySelector('h2'); if (h) h.textContent = 'Changes saved';
        const p = doneBox.querySelector('p'); if (p) p.innerHTML = 'Your application has been updated. Your reference number is <b>' + (res.reference || '') + '</b>. You can keep correcting it from the same link while the position is open.';
      } else {
        const refEl = document.getElementById('ref'); if (refEl) refEl.textContent = res.reference;
      }
      doneBox.hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      next.disabled = false; next.textContent = editToken ? 'Save changes' : 'Send application'; saved.textContent = ''; try { M.err('submit'); M.ev('submit-failed', `${String((e && e.message) || e).slice(0, 100)} after ${Date.now() - sT0} ms`); M.flush(); } catch (_) {}
      const prev = document.getElementById('send-err'); if (prev) prev.remove();
      const m = document.createElement('div'); m.className = 'err'; m.id = 'send-err';
      const msg = String((e && e.message) || '');
      if (/submit 409/.test(msg)) m.textContent = "It looks like you've already submitted an application for this position. Check your email (including your spam folder) for your confirmation and the link to update it, or contact recruitment@geofire.org.";
      else if (/(submit|start) 410/.test(msg)) m.textContent = "This posting closed while you were filling out the application, so it can't be submitted. Your answers are saved on this device. See our current openings at geofire.org/careers, or contact recruitment@geofire.org.";
      else if (/submit 404/.test(msg)) m.textContent = "This edit link is no longer valid. Contact recruitment@geofire.org and we'll help you update your application.";
      else if (/submit 403/.test(msg)) m.textContent = "The spam check didn't pass this time. Wait a few seconds and press the button again. If it keeps happening, refresh the page and try again.";
      else if (/submit 422/.test(msg)) m.textContent = "Some required answers are missing. Go back and make sure your name, email, phone, the two checkboxes and your signature are all filled in.";
      else if (/submit 413|file too large|413/.test(msg)) m.textContent = "A file is too large (25 MB max each). Remove or replace it under Documents and try again.";
      else if (/upload/.test(msg)) m.textContent = "One of your files didn't upload. Remove it under Documents and try again, or submit without it.";
      else m.textContent = "We couldn't reach the server. Your answers are saved on this device, so check your connection and press the button again.";
      document.getElementById('navbtns').after(m);
    }
  }
  next.addEventListener('click', () => { if (!validate()) return; if (step < sets.length - 1) show(step + 1); else send(); });
  back.addEventListener('click', () => { if (step > 0) show(step - 1); });
  document.getElementById('sigdate').textContent = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const stEl = form.elements.state; if (stEl) stEl.addEventListener('input', () => { const p = stEl.selectionStart; stEl.value = stEl.value.toUpperCase(); try { stEl.setSelectionRange(p, p); } catch (e) {} });
  const withdrawBtn = document.getElementById('withdrawBtn');
  if (withdrawBtn) withdrawBtn.addEventListener('click', async () => {
    if (!editToken) return;
    const ws = document.getElementById('withdrawStatus');
    withdrawBtn.disabled = true; if (ws) ws.textContent = 'Withdrawing…';
    try {
      const reason = (document.getElementById('withdrawReason').value || '').slice(0, 1000);
      const r = await fetch('/api/apply-withdraw', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Apply-Session': M.sid }, body: JSON.stringify({ editToken: editToken, reason: reason }) });
      if (!r.ok) throw new Error('withdraw ' + r.status);
      form.hidden = true; document.getElementById('steps').hidden = true;
      const sb = document.getElementById('strengthBox'); if (sb) sb.hidden = true;
      const wb = document.getElementById('withdrawBox'); if (wb) wb.hidden = true;
      const done = document.getElementById('done');
      const h = done.querySelector('h2'); if (h) h.textContent = 'Application withdrawn';
      const p = done.querySelector('p'); if (p) p.innerHTML = 'Your application has been withdrawn and our recruitment team has been notified. If you change your mind while the position is open, contact <a href="mailto:recruitment@geofire.org">recruitment@geofire.org</a>.';
      const big = done.querySelector('.big'); if (big) big.textContent = '✓';
      done.hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      withdrawBtn.disabled = false; if (ws) ws.textContent = "Couldn't withdraw just now. Try again, or email recruitment@geofire.org.";
    }
  });
  // ---- Debug-level instrumentation for the IT admin page. Field NAMES, lengths, timings and counts only: the
  // applicant's answers are never recorded, except the qualification answers, position and joining path (needed anyway).
  (function debugLog() {
    const PLAIN = /^(screen_|positionId$|volunteerPath$|heard$|education$|noEmployment$|academyCommitment$)/;   // safe to record the value
    const fld = el => (el && (el.name || el.id)) || '';
    const focus = {};      // name -> {t, edits, pastes, len0}
    let lastAct = Date.now();
    const act = () => { const now = Date.now(); if (now - lastAct > 60000) M.ev('idle', `${Math.round((now - lastAct) / 1000)} s with no activity`); lastAct = now; };
    form.addEventListener('focusin', e => { const n = fld(e.target); if (!n || e.target.type === 'radio' || e.target.type === 'checkbox') return; act();
      focus[n] = { t: Date.now(), edits: 0, pastes: 0, len0: (e.target.value || '').length }; M.ev('focus', n); });
    form.addEventListener('focusout', e => { const n = fld(e.target), f = focus[n]; if (!f) return; delete focus[n];
      const len = (e.target.value || '').length;
      M.ev('leave', `${n}: ${Math.round((Date.now() - f.t) / 100) / 10} s, ${f.edits} edit(s)${f.pastes ? `, ${f.pastes} paste(s)` : ''}, length ${f.len0} -> ${len}${e.target.classList.contains('invalid') ? ', marked invalid' : ''}`); });
    form.addEventListener('input', e => { act(); const f = focus[fld(e.target)]; if (f) f.edits++; });
    form.addEventListener('paste', e => { const n = fld(e.target), f = focus[n]; if (f) f.pastes++; M.ev('paste', n); });
    form.addEventListener('change', e => { const el = e.target, n = fld(el); if (!n) return; act();
      if (el.type === 'radio' || el.type === 'checkbox' || el.tagName === 'SELECT') M.ev('choose', `${n}${PLAIN.test(n) || el.type === 'checkbox' ? ' = ' + (el.type === 'checkbox' ? (el.checked ? 'checked' : 'unchecked') + (n === 'certs' ? ' ' + el.value : '') : el.value) : ''}`); });
    document.addEventListener('click', e => { const b = e.target.closest('button, a'); if (!b) return; act();
      const label = (b.id ? '#' + b.id + ' ' : '') + (b.textContent || '').trim().slice(0, 40); M.ev(b.tagName === 'A' ? 'link' : 'button', label + (b.tagName === 'A' ? ' -> ' + (b.getAttribute('href') || '') : '')); }, true);
    window.addEventListener('error', e => { M.ev('js-error', `${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`); M.flush(); });
    window.addEventListener('unhandledrejection', e => { M.ev('js-error', 'unhandled promise: ' + String((e.reason && (e.reason.stack || e.reason.message)) || e.reason).slice(0, 180)); M.flush(); });
    document.addEventListener('visibilitychange', () => M.ev(document.visibilityState === 'hidden' ? 'tab-hidden' : 'tab-visible', ''));
    window.addEventListener('online', () => M.ev('online', '')); window.addEventListener('offline', () => { M.ev('offline', 'network lost'); });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => M.ev('resize', `${window.innerWidth}x${window.innerHeight}`), 800); });
    window.addEventListener('beforeunload', () => { M.ev('leaving-page', `on step ${step + 1}`); });
    // every API call: path, status, time (the upload PUTs to storage too)
    const of = window.fetch.bind(window);
    window.fetch = async function (u, o) {
      const path = String(u).replace(/^https?:\/\/[^/]+/, '').split('?')[0].slice(0, 80), t = Date.now(), m = (o && o.method) || 'GET';
      if (/apply-metrics/.test(path)) return of(u, o);
      try { const r = await of(u, o); M.ev(r.ok ? 'api' : 'api-error', `${m} ${path} -> ${r.status} in ${Date.now() - t} ms`); return r; }
      catch (err) { M.ev('api-error', `${m} ${path} -> ${err && err.name === 'AbortError' ? 'timed out' : 'network error ' + ((err && err.message) || err)} after ${Date.now() - t} ms`); throw err; }
    };
    try { const s = M.source || {}; M.ev('arrived', `${s.label}${s.ref ? ' via ' + s.ref : ''}${s.app ? ' in ' + s.app : ''}${Object.keys(s.tags || {}).length ? ' tags ' + JSON.stringify(s.tags) : ''}${(s.clicks || []).length ? ' click ' + s.clicks.join(',') : ''}; visit #${s.visit || 1}${s.firstSeen ? ' (first ' + s.firstSeen.slice(0, 16) + ' from ' + ((s.firstSource || {}).label || '?') + ')' : ''}; ${s.tz}`); } catch (e) {}
    M.ev('page', `${location.pathname}${location.search ? ' (query)' : ''}; screen ${screen.width}x${screen.height}, window ${window.innerWidth}x${window.innerHeight}; ${navigator.language || ''}; cookies ${navigator.cookieEnabled ? 'on' : 'off'}`);
  })();
  const editTok = new URLSearchParams(location.search).get('edit');
  try { M.ev(editTok ? 'opened-edit-link' : (Object.keys(store.get()).length ? 'draft-restored' : 'new-session'), (navigator.userAgent || '').slice(0, 120)); } catch (e) {}
  // The postings come live from /api/positions (edited in the /manage/ portal); the list built into the page is the
  // fallback if that call is slow or fails.
  function loadPositions() {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 4000);
    return fetch('/api/positions', { cache: 'no-store', signal: ctl.signal }).then(r => r.ok ? r.json() : null).then(list => {
      clearTimeout(timer);
      if (!Array.isArray(list)) return;
      window.POSITIONS = list;
      const sel = form.positionId, keep = sel.value;
      [...sel.options].slice(1).forEach(o => o.remove());
      list.forEach(p => { const o = document.createElement('option'); o.value = p.id; o.dataset.type = p.type; o.textContent = p.title + (p.type === 'Volunteer' ? ' (volunteer)' : ''); sel.append(o); });
      if (keep && list.some(p => p.id === keep)) sel.value = keep;
    }).catch(() => { clearTimeout(timer); });
  }
  loadPositions().then(() => {
    if (editTok) { enterEditMode(editTok).then(ok => { if (ok) { refresh(); show(0); } }); }
    else { restore(); refresh(); show(0); }
  });
})();
