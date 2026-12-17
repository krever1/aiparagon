// v12.82 tests for E-&-G-Home-Inc.html (#2, the care portal), Dec 17. Erica: get Google's verification done and tell people to
// pick Select all. 1. The heads-up and the tips say Select all; once Google approves, the heads-up keeps only that step.
// 2. After connecting, what Google granted is read from its answer: the events box left unticked gets a note in Choose
//    your Google calendars with Connect again; the list box left unticked keeps Choose's own note, now saying Select all.
// 3. About, Privacy and Terms links on the sign-in page and in the sidebar, and the three public pages themselves.
// Signed in to a stub team; np-gcal and Google are answered by the suite. See tests/README.md.
// Usage: node tests/portal-v1282.test.js [baseline.html]
const H = require('./lib/portal-harness');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const NOW = new Date(Date.UTC(2026, 11, 11, 17, 0, 0));                // Fri Dec 11 2026, 9:00 Pacific
const at = (d, h) => new Date(Date.UTC(2026, 11, d, h, 0)).toISOString();
const A1 = { id: 'a1111111111111111', email: 'erica@gmail.test' };
const OWNED = 'https://www.googleapis.com/auth/calendar.events.owned';
const LIST = 'https://www.googleapis.com/auth/calendar.calendarlist.readonly';
const EVRO = 'https://www.googleapis.com/auth/calendar.events.readonly';
const ENG = 'eng-home@group.calendar.google.com', COH = 'cohort-2020@group.calendar.google.com', SIB = 'sibling-pr@group.calendar.google.com';

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  const dir = 'erica@maple.test';
  const S = { email: dir, password: 'Qa-pass-1234', role: 'director',
    program: [{ key: 'users', value: { map: { [dir]: { name: 'Erica Director', role: 'director', title: 'Executive Director' } } } },
      { key: 'hidesample', value: { v: true } },
      { key: 'pilot', value: { signatures: { ['u:' + dir]: { by: 'Erica Director', at: 'Oct 1, 2026', role: 'Director' } } } }] };

  const NG = { connected: true, n: 0, calls: [] };
  const tokenBody = () => { const m = { id: A1.id, email: A1.email, access_token: 'tok-' + (++NG.n), expires_in: 3600 };
    return { ready: true, multi: true, max: 5, connected: true, accounts: [m], account: m.id, email: m.email, access_token: m.access_token, expires_in: 3600 }; };
  const relayed = [];
  const rest = async ({ method, path, body }) => {
    if (path.startsWith('/auth/v1/token?grant_type=refresh_token')) return { status: 200, body: { access_token: 'qa-access-token', refresh_token: 'qa-refresh-token', expires_in: 3600, token_type: 'bearer', user: { id: 'qa-user', email: dir } } };
    if (path.startsWith('/auth/v1/user')) return { status: 200, body: { id: 'qa-user', email: dir } };
    if (path.startsWith('/functions/v1/np-relay')) { relayed.push(body); return { status: 200, body: { ok: true } }; }
    if (path.startsWith('/functions/v1/np-ical')) return { status: 200, body: { ok: true, cals: [], events: [] } };
    if (path.startsWith('/functions/v1/np-gcal')) {
      if (method !== 'POST') return { status: 204, body: '' };
      const b = JSON.parse(body || '{}'); NG.calls.push(b.action);
      if (b.action === 'token' && NG.connected) return { status: 200, body: tokenBody() };
      if (b.action === 'connect') { NG.connected = true; return { status: 200, body: tokenBody() }; }
      return { status: 200, body: { ready: true, connected: false } };
    }
    return null;
  };
  // Google: the main calendar, Erica's own ENG Home and Sibling calendars, and a cohort calendar shared with her
  const G = { list: 'ok', delay: 0, asked: [], writes: [] };
  const ev = (id, title, d, h) => ({ id, status: 'confirmed', summary: title, start: { dateTime: at(d, h) }, end: { dateTime: at(d, h + 1) }, htmlLink: 'https://www.google.com/calendar/event?eid=' + id });
  const google = async (route) => {
    const req = route.request(), u = new URL(req.url()), method = req.method();
    const send = (status, b) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname.endsWith('/users/me/calendarList')) {
      G.asked.push('list');
      if (G.delay) await new Promise((r) => setTimeout(r, G.delay));
      if (G.list === '403') return send(403, { error: { code: 403, message: 'Request had insufficient authentication scopes.' } });
      if (G.list === '500') return send(500, { error: { code: 500, message: 'Backend Error' } });
      return send(200, { items: [{ id: A1.email, summary: A1.email, backgroundColor: '#4285f4', accessRole: 'owner', primary: true },
        { id: SIB, summary: 'Sibling Transformation Program', backgroundColor: '#d50000', accessRole: 'owner' },
        { id: ENG, summary: 'ENG Home', backgroundColor: '#33b679', accessRole: 'owner' },
        { id: COH, summary: '2020 Cohort Schedule', backgroundColor: '#4285f4', accessRole: 'reader' },
        { id: 'en.usa#holiday@group.v.calendar.google.com', summary: 'Holidays in United States', backgroundColor: '#0b8043', accessRole: 'reader' },
        { id: 'x"><img src=x onerror=alert(1)>', summary: '<b>not an id</b>', accessRole: 'reader' }] });
    }
    const m = u.pathname.match(/\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/);
    if (!m) return send(404, {});
    const cal = decodeURIComponent(m[1]), eid = m[2] ? decodeURIComponent(m[2]) : '';
    if (method === 'GET' && !eid) {
      G.asked.push(cal);
      if (cal === 'primary') return send(200, { summary: '', items: [ev('p1', 'Dentist (personal)', 11, 20)] });
      if (cal === ENG) return send(200, { summary: 'ENG Home', items: [ev('e1', 'House meeting', 11, 21)] });
      if (cal === COH) return send(200, { summary: '2020 Cohort Schedule', items: [ev('c1', 'Cohort call', 11, 22)] });
      if (cal === SIB) return send(200, { summary: 'Sibling Transformation Program', items: [] });
      return send(404, { error: { message: 'Not Found' } });
    }
    if (method === 'POST' && !eid) { G.writes.push(cal); return send(200, { id: 'new' + G.writes.length }); }
    return send(200, {});
  };

  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const signedIn = async (opts) => {
    opts = opts || {};
    const { ctx, page } = await H.newPage(env, Object.assign({ session: S, bucket: errors, rest, viewport: opts.viewport || { width: 1440, height: 1000 } }, opts.h || {}));
    await page.clock.setFixedTime(NOW);
    await page.route('https://www.googleapis.com/calendar/**', google);
    await page.goto(env.BASE + '/portal.html' + (opts.q || ''), { waitUntil: 'load' }); await booted(page);
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on'), null, { timeout: 20000 });
    if (NG.connected) await page.waitForFunction(() => GCAL.connected && !GCAL.loading, null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { window.__toasts = []; const o = window.toast; window.toast = function (m) { window.__toasts.push(String(m)); return o.apply(this, arguments); }; closeAll(); go('calendar'); });
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  const lastToast = (page) => page.evaluate(() => (window.__toasts || []).slice(-1)[0] || '');
  const saved = (k) => { const r = S.program.find((x) => x.key === 'usersettings'); return r && r.value && r.value.map && r.value.map[dir] ? r.value.map[dir][k] : undefined; };
  const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#modal .v1243-pk')].map((l) => l.innerText.replace(/\s+/g, ' ').trim()));
  const choose = async (page) => { await page.evaluate(() => { closeAll(); gcalChoose(); }); await page.waitForFunction(() => !document.querySelector('#modal .v1267-load'), null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(150); };
  const scopes = (page, add) => page.evaluate((a) => {
    const seen = [], prev = window.google;
    window.google = { accounts: { oauth2: { initCodeClient: (c) => { seen.push(c.scope); return { requestCode() {} }; }, initTokenClient: (c) => { seen.push(c.scope); return { requestAccessToken() {} }; }, revoke() {} } } };
    const r = GCAL.ready, l = GCAL.loading; GCAL.loading = false; GCAL.ready = null; gcalConnect(a); GCAL.ready = r; GCAL.loading = l; window.google = prev; return seen;
  }, !!add);


  const fs = require('fs'), path = require('path');
  const PUB = path.join(__dirname, '..', 'public');
  // connect once, with Google granting what `granted` says (null: Google's answer carries no scope)
  const connectWith = async (page, granted) => {
    await page.evaluate((g) => { window.google = { accounts: { oauth2: { initCodeClient: (c) => ({ requestCode() { setTimeout(() => c.callback(g === null ? { code: 'qa-code' } : { code: 'qa-code', scope: g }), 20); } }), revoke() {} } } }; }, granted);
    await page.evaluate(() => { closeAll(); window._gch = null; GCAL.loading = false; GCAL.miss = {}; window._gcalReopen = true; gcalConnect(true); });
    await page.waitForFunction(() => el('modal').classList.contains('on') && el('mdTitle').textContent === 'Choose your Google calendars' && !document.querySelector('#modal .v1267-load'), null, { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(200);
    return page.evaluate(() => ({ miss: [...document.querySelectorAll('#modal .v1282-miss')].map((n) => n.innerText.replace(/\s+/g, ' ').trim()), scopeNote: (document.querySelector('#modal .v1267-gnote:not(.v1282-miss)') || {}).innerText || '', rows: document.querySelectorAll('#modal .v1243-pk').length }));
  };

  // ======================= 1. Select all =======================
  NG.connected = false;
  let { ctx, page } = await signedIn({ h: { gcalHeads: true } });
  await page.evaluate(() => { window.__asked = []; window.google = { accounts: { oauth2: { initCodeClient: (c) => { window.__asked.push(c.scope); return { requestCode() {} }; }, revoke() {} } } }; });
  check('1-pre this host has no privacy page (the suite’s server serves only the portal): the legal links stay hidden', await page.evaluate(() => window.__npLegal === false && [...document.querySelectorAll('[data-legal]')].every((a) => a.hidden && a.offsetParent === null)));
  await page.evaluate(() => { window.__npLegal = true; });
  await page.click('#view .page-acts button:has-text("Connect Google Calendar")'); await page.waitForTimeout(200);
  let hd = await page.evaluate(() => ({ t: el('mdTitle').textContent, b: el('modal').innerText, link: (document.querySelector('#modal .v1282-steps a[href="/privacy.html"]') || {}).textContent || '', n: document.querySelectorAll('#modal .v1282-steps ol li').length, asked: window.__asked.length }));
  check('1a the heads-up says Google may warn it hasn’t verified the app (Advanced, then Go to), then to click Select all and Continue', hd.t === 'Connect Google Calendar' && /Google hasn’t verified this app/.test(hd.b) && /Advanced/.test(hd.b) && /Click Select all, then Continue/.test(hd.b) && hd.n === 2 && hd.asked === 0, JSON.stringify(hd));
  check('1b ...it says why: with all three ticked, you choose which calendars show, including shared ones', /choose here, in the portal, which of your calendars show, including ones shared with you/.test(hd.b), hd.b);
  check('1c ...and links How we use your Google data to the privacy policy', hd.link === 'How we use your Google data', hd.link);
  check('1d the heads-up, Choose and the tips never say “tick every box” or “tick the box” (with the list off, the older note keeps “tick the box for Google Calendar”: one box)', await page.evaluate(() => !/[Tt]ick (every|the) box/.test([gcalHeads, gcalChooseErr, gcalChooseList].map(String).join(' ') + GCAL_TIP_LIST + GCAL_SCOPE_TOAST)));
  await page.evaluate(() => { closeAll(); window.__gcalVerified = true; gcalHeads(false); });
  hd = await page.evaluate(() => ({ b: el('modal').innerText, n: document.querySelectorAll('#modal .v1282-steps ol li').length }));
  check('1e once Google approves the app, the heads-up still shows once, with only the Select all step (no unverified warning)', hd.n === 1 && !/hasn’t verified/.test(hd.b) && /One thing to know/.test(hd.b) && /Click Select all/.test(hd.b), JSON.stringify(hd));
  await page.evaluate(() => { closeAll(); delete window.__gcalVerified; });
  check('1f the Connect tips say Click Select all, then Continue', await page.evaluate(() => gcalTip() === 'Google asks which permissions to allow. Click Select all, then Continue.'));
  check('1g Google giving no calendar access at all: the toast says to click Select all', await page.evaluate(() => /click Select all, then Continue/.test(GCAL_SCOPE_TOAST)));
  check('1h ...and the note on the Calendar page says the same', await page.evaluate(() => { GCAL.scopeMiss = true; const h = gcalScopeNote('cal'); GCAL.scopeMiss = false; return /Click Connect again, click Select all, then click Continue/.test(h); }));
  await page.evaluate(() => localStorage.setItem('np_gcal_heads', '1'));

  // ======================= 2. what Google granted =======================
  let r = await connectWith(page, ['openid', OWNED, LIST, EVRO].join(' '));
  check('2a all three boxes ticked: Choose lists every calendar, with no note', r.miss.length === 0 && r.scopeNote === '' && r.rows === 5, JSON.stringify(r));
  r = await connectWith(page, ['openid', OWNED, LIST].join(' '));
  check('2b “View events on all your calendars” left unticked: a note says calendars shared with you won’t show their events, with Connect again', r.miss.length === 1 && /Calendars shared with you won’t show their events/.test(r.miss[0]) && /View events on all your calendars/.test(r.miss[0]) && /Connect again and click Select all/.test(r.miss[0]) && r.rows === 5, JSON.stringify(r));
  check('2c ...its Connect again asks Google again and Choose opens again', await (async () => { await page.evaluate(() => { window.__again = 0; window.google = { accounts: { oauth2: { initCodeClient: (c) => ({ requestCode() { window.__again++; setTimeout(() => c.callback({ code: 'q', scope: 'openid https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.readonly' }), 20); } }), revoke() {} } } }; });
    await page.click('#modal .v1282-miss button:has-text("Connect again")');
    await page.waitForFunction(() => window.__again === 1 && el('mdTitle').textContent === 'Choose your Google calendars' && !document.querySelector('#modal .v1267-load') && !document.querySelector('#modal .v1282-miss'), null, { timeout: 6000 }).catch(() => {});
    return page.evaluate(() => window.__again === 1 && !document.querySelector('#modal .v1282-miss')); })());
  G.list = '403';
  r = await connectWith(page, ['openid', OWNED].join(' '));
  check('2d both list boxes left unticked: Choose’s own note (Connect again, click Select all), and no second note', r.miss.length === 0 && /To list every calendar here, connect Google again/.test(r.scopeNote) && /click Select all, then Continue/.test(r.scopeNote), JSON.stringify(r));
  G.list = 'ok';
  r = await connectWith(page, null);
  check('2e Google’s answer without a scope: nothing is assumed, no note', r.miss.length === 0 && r.scopeNote === '', JSON.stringify(r));
  check('2f the asked scopes are unchanged: openid, events on calendars you own, the calendar list, events read only', (await scopes(page))[0] === ['openid', OWNED, LIST, EVRO].join(' '));
  await page.evaluate(() => { window._gch = null; closeAll(); });
  await ctx.close();
  NG.connected = true;

  // ======================= 3. links and the public pages =======================
  const PRIV = fs.existsSync(path.join(PUB, 'privacy.html')) ? fs.readFileSync(path.join(PUB, 'privacy.html'), 'utf8') : '<!doctype html><title>Privacy Policy · Spectrum Care Advisory OS</title><h1>Privacy Policy</h1>';
  ({ ctx, page } = await H.newPage(env, { bucket: errors, rest, viewport: { width: 1440, height: 1000 } }));
  await page.route('**/privacy.html', (rt) => rt.fulfill({ status: 200, contentType: 'text/html', body: PRIV }));
  await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(page);
  await page.waitForFunction(() => window.__npLegal === true, null, { timeout: 5000 }).catch(() => {});
  check('3-pre with the privacy page there, the legal links show', await page.evaluate(() => window.__npLegal === true && [...document.querySelectorAll('#login .lg-foot [data-legal]')].every((a) => !a.hidden && a.offsetParent !== null)));
  {
    const { ctx: c3, page: p3 } = await H.newPage(env, { bucket: errors, rest, viewport: { width: 1440, height: 1000 } });
    await p3.route('**/privacy.html', (rt) => rt.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Spectrum Care Advisory OS</title><p>the portal, served for any address</p>' }));
    await p3.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(p3); await p3.waitForTimeout(500);
    check('3-pre2 a host that answers /privacy.html with the portal itself (a catchall) keeps the links hidden', await p3.evaluate(() => window.__npLegal === false && [...document.querySelectorAll('[data-legal]')].every((a) => a.hidden)));
    await c3.close();
  }
  const lk = await page.evaluate(() => [...document.querySelectorAll('#login .lg-foot nav a')].map((a) => a.textContent + '=' + a.getAttribute('href')));
  check('3a the sign-in page’s footer has About, Privacy, Terms and Support', lk.join('|') === 'About=/about.html|Privacy=/privacy.html|Terms=/terms.html|Support=mailto:support@aiparagonconsulting.com', JSON.stringify(lk));
  check('3b the sidebar footer has Privacy and Terms, opening in a new tab', await page.evaluate(() => { const a = [...document.querySelectorAll('.sf-links a')].filter((x) => /privacy|terms/.test(x.getAttribute('href') || '')); return a.length === 2 && a.every((x) => x.target === '_blank' && /noopener/.test(x.rel)); }));
  await page.setViewportSize({ width: 360, height: 760 });
  check('3c on a phone the sign-in footer doesn’t scroll sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await ctx.close();

  if (!fs.existsSync(path.join(PUB, 'privacy.html'))) console.log('SKIP 3d-3l: the public pages are not in this repo (they live in krever1/spectrum-care-portal, public/)');
  else {
  const css = fs.readFileSync(path.join(PUB, 'legal.css'), 'utf8');
  const pages = {};
  for (const n of ['about', 'privacy', 'terms']) pages[n] = fs.readFileSync(path.join(PUB, n + '.html'), 'utf8');
  const P = pages.privacy;
  check('3d the privacy policy names each permission the portal asks Google for', [OWNED, LIST, EVRO].every((s) => P.includes(s.split('/auth/')[1])) && /openid/.test(P));
  check('3e ...has Google’s Limited Use statement, word for word, with the policy link', P.includes('Spectrum Care Advisory OS’s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.'));
  check('3f ...says no AI model training, no selling, no ads, and when a person may read it', /do not use it to develop, improve or train generalized AI or machine learning models/.test(P) && /do not sell it/.test(P) && /advertising/.test(P) && /No person at AI Paragon reads it/.test(P));
  check('3g ...says Google events reach the AI assistant only when asked, and who answers', /Ask Spectrum/.test(P) && /up to 20 of your upcoming events/.test(P) && /Anthropic/.test(P) && /Vapi/.test(P) && /only when you ask/.test(P));
  check('3h ...says how to stop (Disconnect, Google’s permissions page) and how to ask for deletion', /myaccount\.google\.com\/permissions/.test(P) && /support@aiparagonconsulting\.com/.test(P) && /Disconnect/.test(P));
  check('3i every page links About, Privacy, Terms and Sign in, uses the company logo as its icon, and loads no scripts', Object.values(pages).every((h) => ['/about.html', '/privacy.html', '/terms.html', 'href="/"'].every((x) => h.includes(x)) && /rel="icon" href="https:\/\/www\.aiparagonconsulting\.com\/logo\.png"/.test(h) && !/<script/i.test(h)));
  check('3j the about page describes the portal and its Google Calendar use, and links the privacy policy', /One shared workspace for your care team/.test(pages.about) && /Google Calendar/.test(pages.about) && /Privacy Policy<\/a>/.test(pages.about));
  check('3k no em dashes in the public pages', Object.values(pages).every((h) => !h.includes('\u2014')));
  for (const [n, w] of [['privacy', 390], ['privacy', 1280], ['about', 390], ['about', 1280], ['terms', 390]]) {
    const { ctx: c2, page: p2 } = await H.newPage(env, { bucket: errors, rest, viewport: { width: w, height: 900 } });
    await p2.route('**/legal.css', (rt) => rt.fulfill({ status: 200, contentType: 'text/css', body: css }));
    await p2.route('**/' + n + '.html', (rt) => rt.fulfill({ status: 200, contentType: 'text/html', body: pages[n] }));
    await p2.goto(env.BASE + '/' + n + '.html', { waitUntil: 'load' });
    const m = await p2.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, styled: getComputedStyle(document.body).backgroundColor, h1: document.querySelector('h1').textContent }));
    check(`3l ${n}.html at ${w}px: styled, a heading, no sideways scroll`, m.sw <= m.iw + 1 && m.styled === 'rgb(247, 245, 239)' && m.h1.length > 5, JSON.stringify(m));
    if (n === 'privacy' && w === 1280 && process.env.SHOT) await p2.screenshot({ path: process.env.SHOT, fullPage: true });
    await c2.close();
  }

  }
  check('no page errors', errors.length === 0, errors.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n - ' + failures.join('\n - '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
