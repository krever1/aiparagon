// v12.67 tests for E-&-G-Home-Inc.html (#2, the care portal), Dec 11.
// 1. Google's calendar list is on for everyone before Google has finished reviewing it (Kaeser): connecting asks for the
//    two read-only list permissions too, a heads-up before the first connect says what Google's screen will show, Choose
//    your Google calendars lists every calendar in the account (the person's own and shared ones, shared ones read only),
//    it opens by itself right after connecting, and a connection made before gets Connect again.
// 2. Ask Spectrum takes a photo or screenshot of a binder or folders: the words are read on this device (nothing is sent
//    anywhere), and it answers with the binder, its folders and subfolders and where they would go; Add it makes them,
//    Change it first fixes what the reader got wrong. Signed in to a stub team; np-gcal and Google are answered by the
//    suite, and the word reader is served from tests/.cache. See tests/README.md.
// Usage: node tests/portal-v1267.test.js [baseline.html]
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

  // ======================= 1. the calendar list, on for everyone =======================
  let { ctx, page } = await signedIn();
  check('1a the calendar list is on by default (GCAL_LIST_LIVE), with Google’s review still pending', await page.evaluate(() => GCAL_LIST_LIVE === true && GCAL_LIST_PENDING === true && gcalListOn()));
  const sc = await scopes(page);
  check('1b connecting asks for events on the person’s own calendars and, read only, their list of calendars and events on calendars shared with them', sc[0] === ['openid', OWNED, LIST, EVRO].join(' '), JSON.stringify(sc));
  check('1c never the full calendar permission or calendar.readonly', !sc[0].split(' ').some((x) => /\/calendar(\.readonly)?$|\/calendar\.events$/.test(x)), sc[0]);
  const menu = await page.evaluate(() => { closeAll(); go('calendar'); const b = document.querySelector('#view .v1243-cc .v1245-add'); b.click(); const m = [...document.querySelectorAll('#cxMenu .cx-mi')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()); cxMenuClose(); return m; });
  check('1d the Add calendar menu has Choose your Google calendars (every calendar in the account) and no separate Add a Google calendar', menu.some((x) => /^Choose your Google calendars Every calendar in your Google account: tick which ones show/.test(x)) && !menu.some((x) => /^Add a Google calendar/.test(x)), JSON.stringify(menu));

  // Choose: loading, then every calendar
  G.delay = 600;
  await page.evaluate(() => { closeAll(); gcalChoose(); }); await page.waitForTimeout(150);
  const ld = await page.evaluate(() => ({ load: !!document.querySelector('#modal .v1267-load'), txt: (document.querySelector('#modal .v1267-load') || {}).textContent || '', more: el('gchMore').innerText.trim() }));
  check('1e while Google answers, Choose says it is loading your calendars (and offers no ID box yet)', ld.load && /Loading your calendars from Google/.test(ld.txt) && ld.more === '', JSON.stringify(ld));
  await page.waitForFunction(() => !document.querySelector('#modal .v1267-load'), null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(150);
  G.delay = 0;
  let R = await rows(page);
  check('1f then every calendar in the account, own ones as Yours and shared ones as read only, never the main calendar twice', R.join('|') === 'Main calendar erica@gmail.test|Sibling Transformation Program Yours|ENG Home Yours|2020 Cohort Schedule Shared with you · read only|Holidays in United States Shared with you · read only', JSON.stringify(R));
  check('1g an entry whose ID isn’t a calendar ID is left out, and nothing in a name becomes markup', await page.evaluate(() => !el('modal').innerHTML.includes('<img') && !el('modal').querySelector('#gchList b b') && !/not an id/.test(el('modal').innerText)));
  check('1h nothing new is ticked until the person ticks it', await page.evaluate(() => [...document.querySelectorAll('#modal [data-gch-new]')].every((c) => !c.checked)));
  check('1i the ENG Home hint says to tick it and untick the main calendar, with no ID box', await page.evaluate(() => /tick it, then untick the main calendar/.test(el('gchMore').innerText) && !/Add another Google calendar/.test(el('gchMore').innerText)));
  let opts = await page.evaluate(() => [...el('gchTo').options].map((o) => o.textContent));
  check('1j appointments can go to a calendar the person owns, never a shared one', opts.includes('ENG Home') && opts.includes('Sibling Transformation Program') && !opts.some((o) => /Cohort|Holidays/.test(o)), JSON.stringify(opts));

  // tick ENG Home and the cohort calendar, untick the main calendar, pick ENG Home for appointments
  await page.check(`#modal [data-gch-new="${ENG}"]`); await page.check(`#modal [data-gch-new="${COH}"]`); await page.uncheck(`#modal [data-gch-main="${A1.id}"]`);
  await page.selectOption('#gchTo', 'cal:' + ENG);
  const warn = await page.evaluate(() => el('gchWarn').hidden);
  check('1k with ENG Home picked for appointments, no warning about the main calendar', warn);
  await page.click('#gchSave');
  await page.waitForFunction(() => extEvents().some((e) => e.title === 'Cohort call'), null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(250);
  const g = saved('gcals') || [];
  check('1l saved: ENG Home (theirs) and the cohort calendar (read only), under Google’s names and colours',
    JSON.stringify(g.map((x) => [x.id, x.name, x.color, x.ro || 0])) === JSON.stringify([[ENG, 'ENG Home', '#33b679', 0], [COH, '2020 Cohort Schedule', '#4285f4', 1]]), JSON.stringify(g));
  check('1m saved: the main calendar off, and appointments go to ENG Home', JSON.stringify(saved('gcalNoMain')) === JSON.stringify([A1.id]) && saved('gcalTo') === ENG, JSON.stringify([saved('gcalNoMain'), saved('gcalTo')]));
  const evs = await page.evaluate(() => extEvents().map((e) => e.title).sort());
  check('1n their events show (House meeting, Cohort call), and the personal one on the main calendar doesn’t', evs.includes('House meeting') && evs.includes('Cohort call') && !evs.includes('Dentist (personal)'), JSON.stringify(evs));
  check('1o the toast says how many show and where appointments go', /2 Google calendars show here.*go to ENG Home/.test(await lastToast(page)), await lastToast(page));
  check('1p a shared calendar can never take portal appointments, even if it were picked (gcalTarget skips it)', await page.evaluate((id) => { const was = USER_SET[userKey()].gcalTo; USER_SET[userKey()].gcalTo = id; const t = gcalTarget(); USER_SET[userKey()].gcalTo = was; return t.cal === 'primary'; }, COH));

  // opened again: ticks as saved; picking a calendar for appointments ticks it
  await choose(page);
  R = await page.evaluate(() => [...document.querySelectorAll('#modal input[type=checkbox]')].map((c) => (c.dataset.gchMain ? 'main' : c.dataset.gchCal || c.dataset.gchNew) + ':' + (c.checked ? 1 : 0)));
  check('1q opened again: the main calendar off, ENG Home and the cohort calendar on, Sibling off', R.join('|') === `main:0|${SIB}:0|${ENG}:1|${COH}:1|en.usa#holiday@group.v.calendar.google.com:0`, JSON.stringify(R));
  await page.selectOption('#gchTo', 'cal:' + SIB);
  check('1r picking Sibling Transformation Program for appointments ticks it', await page.evaluate((id) => document.querySelector(`#modal [data-gch-new="${id}"]`).checked, SIB));
  await page.uncheck(`#modal [data-gch-new="${SIB}"]`);
  check('1s unticking the calendar appointments go to puts appointments back on the main calendar', await page.evaluate(() => el('gchTo').value.indexOf('main:') === 0 && !el('gchWarn').hidden && /still go to that main calendar/.test(el('gchWarn').textContent)));
  await page.uncheck(`#modal [data-gch-cal="${COH}"]`); await page.selectOption('#gchTo', 'cal:' + ENG);
  await page.click('#gchSave'); await page.waitForTimeout(300);
  check('1t unticking a shared calendar takes it off', JSON.stringify((saved('gcals') || []).map((x) => x.id)) === JSON.stringify([ENG]) && !(await page.evaluate(() => extEvents().some((e) => e.title === 'Cohort call'))));

  // a connection made before the list permissions: Connect again, then Choose opens again by itself
  G.list = '403';
  await choose(page);
  const ns = await page.evaluate(() => ({ note: (document.querySelector('#modal .v1267-gnote') || {}).innerText || '', more: el('gchMore').innerText, rows: [...document.querySelectorAll('#modal .v1243-pk')].length }));
  check('1u without the list permission: a note says to connect Google again, the calendars chosen stay, and the ID box is offered', /To list every calendar here, connect Google again/.test(ns.note) && /calendars you chose stay/.test(ns.note) && /Add another Google calendar/.test(ns.more) && ns.rows === 2, JSON.stringify(ns));
  G.list = 'ok';
  await page.evaluate(() => { window.google = { accounts: { oauth2: { initCodeClient: (c) => ({ requestCode() { setTimeout(() => c.callback({ code: 'qa-code' }), 20); } }), revoke() {} } } }; });
  await page.click('#modal .v1267-gnote button:has-text("Connect again")');
  await page.waitForFunction(() => el('modal').classList.contains('on') && el('mdTitle').textContent === 'Choose your Google calendars' && !!document.querySelector('#modal [data-gch-new]'), null, { timeout: 6000 }).catch(() => {});
  check('1v Connect again asks Google, then Choose opens again with the whole list', NG.calls.includes('connect') && await page.evaluate(() => el('mdTitle').textContent === 'Choose your Google calendars' && document.querySelectorAll('#modal [data-gch-new]').length === 3));
  check('1w ...and the toast says it connected again (not that the account was already connected)', /^Connected again/.test(await lastToast(page)), await lastToast(page));
  G.list = '500';
  await choose(page);
  check('1x Google not answering: Couldn’t load your list, with Try again', await page.evaluate(() => /Couldn’t load your list of calendars just now/.test(el('modal').innerText) && !!document.querySelector('#modal .v1267-gnote button')));
  G.list = 'ok';
  await page.click('#modal .v1267-gnote button:has-text("Try again")'); await page.waitForTimeout(500);
  check('1y Try again loads it', await page.evaluate(() => document.querySelectorAll('#modal [data-gch-new]').length === 3 && !document.querySelector('#modal .v1267-gnote')));
  await page.evaluate(() => { window._gch = null; closeAll(); });
  await ctx.close();

  // the heads-up before the first connect, and Choose right after a first connect
  NG.connected = false;
  ({ ctx, page } = await signedIn({ h: { gcalHeads: true } }));
  await page.evaluate(() => { window.__asked = []; window.google = { accounts: { oauth2: { initCodeClient: (c) => { window.__asked.push(c.scope); return { requestCode() { setTimeout(() => c.callback({ code: 'qa-code-2' }), 20); } }; }, revoke() {} } } }; });
  await page.click('#view .page-acts button:has-text("Connect Google Calendar")'); await page.waitForTimeout(200);
  const hd = await page.evaluate(() => ({ t: el('mdTitle').textContent, b: el('modal').innerText, asked: window.__asked.length }));
  check('2a the first Connect opens a heads-up first: Google may say it hasn’t verified the app (Advanced, then Go to), and to tick every box', hd.t === 'Connect Google Calendar' && /Google hasn’t verified this app/.test(hd.b) && /Advanced/.test(hd.b) && /Go to/.test(hd.b) && /(Tick every box for Google Calendar|Click Select all)/.test(hd.b) && hd.asked === 0, JSON.stringify(hd));
  await page.click('#mdFoot button:has-text("Cancel")'); await page.waitForTimeout(150);
  check('2b Cancel asks Google nothing and the heads-up shows again next time', await page.evaluate(() => window.__asked.length === 0 && localStorage.getItem('np_gcal_heads') === null));
  await page.click('#view .page-acts button:has-text("Connect Google Calendar")'); await page.waitForTimeout(150);
  await page.click('#gcHeadsGo');
  await page.waitForFunction(() => GCAL.connected, null, { timeout: 6000 }).catch(() => {});
  await page.waitForFunction(() => el('modal').classList.contains('on') && el('mdTitle').textContent === 'Choose your Google calendars', null, { timeout: 6000 }).catch(() => {});
  check('2c Continue to Google asks Google (with the list permissions) and is remembered on this device', await page.evaluate((s) => window.__asked.length === 1 && window.__asked[0] === s && localStorage.getItem('np_gcal_heads') === '1', ['openid', OWNED, LIST, EVRO].join(' ')));
  check('2d right after connecting, Choose your Google calendars opens with the whole list', await page.evaluate(() => el('mdTitle').textContent === 'Choose your Google calendars') && (await rows(page)).length === 5, JSON.stringify(await rows(page)));
  await page.evaluate(() => { window._gch = null; closeAll(); window.__asked = []; });
  await page.evaluate(() => gcalConnect(true)); await page.waitForTimeout(150);
  check('2e after that, Connect goes straight to Google (no heads-up)', await page.evaluate(() => window.__asked.length === 1 && el('mdTitle').textContent !== 'Connect Google Calendar'));
  await page.evaluate(() => { window._gch = null; closeAll(); });
  check('2f the Calendar settings tip says to tick every box', await page.evaluate(() => gcalTip() === GCAL_TIP_LIST && /(Tick every box for Google Calendar|Click Select all)/.test(GCAL_TIP_LIST)));
  check('2g with the heads-up not seen on this device, the next Connect shows it again (v12.82: once Google approves, it keeps only the Select all step, checked in the v12.82 suite)', await page.evaluate(() => { localStorage.removeItem('np_gcal_heads'); return gcalHeadsNeeded() === true; }));
  await ctx.close();
  NG.connected = true;

  // ?gcallist=0 on a device: as before
  ({ ctx, page } = await signedIn({ q: '?gcallist=0' }));
  const askedBefore = G.asked.length;
  check('3a ?gcallist=0 turns the list off on this device: connecting asks only for events on the person’s own calendars', (await scopes(page))[0] === 'openid ' + OWNED && await page.evaluate(() => localStorage.getItem('np_gcal_list') === '0'));
  await page.evaluate(() => { closeAll(); gcalChoose(); }); await page.waitForTimeout(200);
  check('3b ...and Choose shows the calendars added and the ID box, without asking Google for the list', await page.evaluate(() => /Add another Google calendar/.test(el('gchMore').innerText)) && !G.asked.slice(askedBefore).includes('list'));
  await page.evaluate(() => { window._gch = null; closeAll(); });
  await ctx.close();

  // ======================= 4. Ask Spectrum: a picture of a binder or folders =======================
  ({ ctx, page } = await signedIn());
  const net = [], bodies = [];
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(env.BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) { net.push(r.method() + ' ' + u.split('?')[0]); const b = r.postData(); if (b) bodies.push(b); } });
  await page.evaluate(() => { closeAll(); go('home'); if (!el('askPanel').classList.contains('on')) toggleAsk(); });
  check('4a a director sees the picture button in Ask Spectrum', await page.evaluate(() => el('askPic').style.display !== 'none' && el('askPic').getAttribute('aria-label') === 'Add a photo or screenshot of a binder or folders'));
  // the pictures, drawn in the page
  const png = (kind) => page.evaluate((k) => {
    const c = document.createElement('canvas'), W = k === 'tabs' ? 1200 : 980, Hh = k === 'tabs' ? 900 : 460; c.width = W; c.height = Hh;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#202124';
    if (k === 'folders') {
      g.font = 'bold 34px Arial'; g.fillText('Vehicle binder', 40, 60); g.font = '18px Arial';
      [['Insurance', 0], ['Registration', 0], ['2026', 1], ['Maintenance', 0], ['Oil changes', 1], ['Tires', 1], ['Mileage logs', 0]]
        .forEach(([n, l], i) => { const y = 120 + i * 44; g.fillText(n, 60 + l * 44, y); g.fillText('10/12/2026 3:04 PM', 540, y); g.fillText('File folder', 780, y); });
    } else if (k === 'medical') {
      g.font = '18px Arial'; ['Face sheet', 'Hospital visits', 'Dental'].forEach((n, i) => g.fillText(n, 60, 80 + i * 44));
    } else if (k === 'tabs') {
      g.fillStyle = '#9a9a92'; g.fillRect(0, 0, W, Hh); g.save(); g.translate(600, 450); g.rotate(-0.03); g.fillStyle = '#f4f1e8'; g.fillRect(-420, -380, 840, 760);
      g.fillStyle = '#222'; g.font = 'bold 40px Georgia'; g.fillText('Behavior binder', -360, -300);
      ['Behavior plans', 'Data sheets', 'Team meetings'].forEach((t, i) => { g.fillStyle = '#333'; g.font = '30px Georgia'; g.fillText((i + 1) + '. ' + t, -330, -198 + i * 90); });
      g.restore();
    }
    return c.toDataURL('image/png').split(',')[1];
  }, kind);
  const attach = async (kind, name) => { const b64 = kind === 'blank' ? await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 300); return c.toDataURL('image/png').split(',')[1]; }) : await png(kind);
    await page.setInputFiles('#askPicIn', { name: name || (kind + '.png'), mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }); await page.waitForTimeout(150); };
  const send = async (text) => { if (text) await page.fill('#askInput', text); await page.click('.ask-in button[aria-label="Send"]');
    await page.waitForFunction(() => !document.querySelector('#askLog [id^="v67w"]'), null, { timeout: 90000 }).catch(() => {}); await page.waitForTimeout(150); };
  const lastBot = () => page.evaluate(() => { const b = [...document.querySelectorAll('#askLog .msg.bot')].slice(-1)[0]; return b ? { t: b.innerText.replace(/\s+/g, ' ').trim(), id: b.id, card: b.classList.contains('v1267-card') } : {}; });

  await attach('folders', 'Vehicle folders.png');
  const att = await page.evaluate(() => ({ hidden: el('askAtt').hidden, t: el('askAtt').innerText.trim(), img: !!el('askAtt').querySelector('img'), ph: el('askInput').placeholder }));
  check('4b the picture waits above the message box, with its name, a thumbnail and ✕', !att.hidden && /Vehicle folders\.png/.test(att.t) && att.img && /Say where it goes, or just press send/.test(att.ph), JSON.stringify(att));
  await page.click('#askAtt button'); await page.waitForTimeout(100);
  check('4c ✕ takes it off', await page.evaluate(() => el('askAtt').hidden && !V1267.pic));
  await attach('folders', 'Vehicle folders.png');
  const relayBefore = relayed.length;
  await send('');
  let B = await lastBot();
  check('4d the answer: a binder called Vehicle binder with its folders and subfolders, and where it goes', B.card && /I read a binder called “Vehicle binder” with 4 folders and 3 subfolders/.test(B.t) && /Where it goes Documents › Agency binders › Vehicle binder/i.test(B.t), JSON.stringify(B));
  const tree = await page.evaluate((id) => [...document.querySelectorAll('#' + id + ' .v1267-tree li')].map((l) => (l.classList.contains('sub') ? '  ' : '') + l.textContent), B.id);
  check('4e the folders as read, subfolders set in, and the date and type columns left out', JSON.stringify(tree) === JSON.stringify(['Insurance', 'Registration', '  2026', 'Maintenance', '  Oil changes', '  Tires', 'Mileage logs']), JSON.stringify(tree));
  check('4f the picture went nowhere: no relay call, no other host but the word reader and the team’s own records, and no picture in anything sent', relayed.length === relayBefore
    && net.every((u) => /cdn\.jsdelivr\.net\/npm\/(tesseract|@tesseract)/.test(u) || /googleapis\.com\/calendar/.test(u) || /supabase\.co\/rest\/v1\/(np_demo_program|np_demo_audit_log|np_presence|np_demo_presence)/.test(u))
    && !bodies.some((b) => /iVBORw0KGgo|data:image|blob:/.test(b)), JSON.stringify(net.filter((u) => !/jsdelivr|googleapis/.test(u))));
  check('4g it says so on the answer', /Read on this device\. The picture wasn’t sent anywhere/.test(B.t));
  check('4h your message shows the picture', await page.evaluate(() => { const m = [...document.querySelectorAll('#askLog .msg.me')].slice(-1)[0]; return !!(m && m.querySelector('img.v1267-thumb')); }));
  await page.click('#' + B.id + ' button:has-text("Add it")'); await page.waitForTimeout(300);
  const made = await page.evaluate(() => { const b = CUSTOM_BINDERS.find((x) => x.name === 'Vehicle binder'); return b ? { b, subs: SUB_BINDERS[b.key] } : null; });
  check('4i Add it makes the binder on Documents (a card on the shelf, not a section)', made && made.b.section === false && !made.b.for, JSON.stringify(made));
  check('4j ...with each folder, and each subfolder under its folder, in order', made && JSON.stringify(made.subs) === JSON.stringify(['Insurance', 'Registration', 'Registration › 2026', 'Maintenance', 'Maintenance › Oil changes', 'Maintenance › Tires', 'Mileage logs']), JSON.stringify(made && made.subs));
  const wb = S.program.find((r) => r.key === 'binders'), ws = S.program.find((r) => r.key === 'subbinders');
  check('4k saved for the team (the binders and folders rows)', wb && wb.value.items.some((x) => x.name === 'Vehicle binder') && ws && made && JSON.stringify(ws.value.map[made.b.key]) === JSON.stringify(made.subs));
  B = await page.evaluate((id) => el(id).innerText.replace(/\s+/g, ' ').trim(), B.id);
  check('4l the answer says it was added, with Open it', /✓ Added\. Vehicle binder is on Documents, with 4 folders and 3 subfolders\./.test(B) && /Open it/.test(B), B);
  check('4m the change log has it', await page.evaluate(() => AUDIT.slice(0, 5).some((a) => /Created binder from a picture/.test(a.action || a.a || JSON.stringify(a)))));
  await page.click('#askLog .v1267-done button:has-text("Open it")'); await page.waitForTimeout(300);
  check('4n Open it opens the binder’s page on Documents', await page.evaluate((k) => state.view === 'documents' && state.openBinder === k, made.b.key));
  const hist = await page.evaluate(() => ASK_CUR.msgs.map((m) => m.who + ':' + m.text).join(' | '));
  check('4o the chat keeps it: [Picture], what was read and where it went, and that it was added', /me:\[Picture\] Set this up in the dashboard/.test(hist) && /bot:I read a binder called “Vehicle binder”.*Where it goes: Documents › Agency binders › Vehicle binder/.test(hist) && /bot:Added\. Vehicle binder is on Documents, with 4 folders and 3 subfolders/.test(hist), hist);

  // more folders for a binder the team has: the request names it
  await page.evaluate(() => { if (!el('askPanel').classList.contains('on')) toggleAsk(); });
  await page.evaluate(() => { SUB_BINDERS.Medical = ['Face sheet', 'Physician visits']; });
  await attach('medical'); await send('add these to the Medical binder');
  B = await lastBot();
  check('4p naming a binder the team has: more folders for it', /I read 3 folders for Medical binder/.test(B.t) && /Documents › Medical binder: more folders in a binder you have/i.test(B.t), JSON.stringify(B));
  await page.click('#' + B.id + ' button:has-text("Add it")'); await page.waitForTimeout(300);
  check('4q a folder it already has is left as it is; the new ones go after', await page.evaluate(() => JSON.stringify(SUB_BINDERS.Medical) === JSON.stringify(['MAR', 'Face sheet', 'Physician visits', 'Hospital visits', 'Dental'])), await page.evaluate(() => JSON.stringify(SUB_BINDERS.Medical)));
  check('4r ...and says so', /2 folders added to Medical binder \(1 already there\)/.test(await page.evaluate((id) => el(id).innerText, B.id)));

  // Change it first: a photo of tab dividers, made a client binder, with fixes
  await attach('tabs', 'binder photo.jpg'); await send('for every client');
  B = await lastBot();
  check('4s a photo of a binder’s tab page: its name, the tabs (numbers left off) and a client binder for every client', /I read a binder called “Behavior binder” with 3 folders/.test(B.t) && /Client binders › Behavior binder, in every client’s files/.test(B.t), JSON.stringify(B));
  await page.click('#' + B.id + ' button:has-text("Change it first")'); await page.waitForTimeout(250);
  let ed = await page.evaluate(() => ({ t: el('mdTitle').textContent, dest: el('v67Dest').value, name: el('v67Name').value, rows: [...document.querySelectorAll('#v67Rows .v1267-row input')].map((i) => i.value), pv: !!document.querySelector('#modal .v1267-pv') }));
  check('4t Change it first: the picture, where it goes, the name and each folder to fix', ed.t === 'Set it up from your picture' && ed.dest === 'clients' && ed.name === 'Behavior binder' && JSON.stringify(ed.rows) === JSON.stringify(['Behavior plans', 'Data sheets', 'Team meetings']) && ed.pv, JSON.stringify(ed));
  await page.fill('#v67Rows .v1267-row[data-i="1"] input', 'ABC data sheets');
  await page.click('#v67Rows .v1267-row[data-i="1"] button[title="Make it a subfolder"]');
  await page.click('#v67Rows .v1267-row[data-i="2"] button[title="Remove"]');
  await page.click('#modal button:has-text("＋ Add a folder")'); await page.keyboard.type('Crisis plan');
  await page.click('#v67Rows .v1267-row[data-i="2"] button[title="Move up"]');
  ed = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#v67Rows .v1267-row')].map((r) => (r.classList.contains('sub') ? '  ' : '') + r.querySelector('input').value), w: el('v67Where').innerText.replace(/\s+/g, ' ') }));
  check('4u rename, set in, remove, add and move: the list and where it goes follow', JSON.stringify(ed.rows) === JSON.stringify(['Behavior plans', 'Crisis plan', '  ABC data sheets']) && /2 folders and 1 subfolder/.test(ed.w), JSON.stringify(ed));
  await page.fill('#v67Name', 'Medical binder'); await page.selectOption('#v67Dest', 'team');
  await page.click('#v67Go'); await page.waitForTimeout(150);
  check('4v a name another binder has is refused, and the window stays open', await page.evaluate(() => el('modal').classList.contains('on') && /There is already a binder called Medical binder/.test(el('v67Err').textContent)));
  await page.fill('#v67Name', ''); await page.click('#v67Go'); await page.waitForTimeout(150);
  check('4w no name is refused too', await page.evaluate(() => /Give the binder a name/.test(el('v67Err').textContent)));
  await page.fill('#v67Name', 'Behavior binder'); await page.selectOption('#v67Dest', 'clients'); await page.click('#v67Go'); await page.waitForTimeout(300);
  const bb = await page.evaluate(() => { const b = CUSTOM_BINDERS.find((x) => x.name === 'Behavior binder'); return b ? { for: b.for, subs: SUB_BINDERS[b.key] } : null; });
  check('4x Add it: a client binder in every client’s files, with the folders as fixed', bb && bb.for === 'clients' && JSON.stringify(bb.subs) === JSON.stringify(['Behavior plans', 'Crisis plan', 'Crisis plan › ABC data sheets']), JSON.stringify(bb));
  check('4y the answer in the chat says so', /✓ Added\. Behavior binder is on Documents, in every client’s files, with 2 folders and 1 subfolder/.test(await page.evaluate((id) => el(id).innerText.replace(/\s+/g, ' '), B.id)));

  // the odd ones
  await attach('blank'); await send('');
  check('4z a picture with no words: it says what to try', /couldn’t find any binder or folder names in that picture.*closer, straight-on photo/.test((await lastBot()).t), (await lastBot()).t);
  await page.evaluate(() => { const f = new File(['hello'], 'notes.txt', { type: 'text/plain' }); v1267SetPic(f); });
  check('4aa a file that isn’t a picture is turned away', /That isn’t a picture/.test(await lastToast(page)) && await page.evaluate(() => !V1267.pic));
  await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 10; c.height = 10; return new Promise((res) => c.toBlob((b) => { const dt = new DataTransfer(); dt.items.add(new File([b], 'pasted.png', { type: 'image/png' })); const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); el('askInput').dispatchEvent(e); res(); })); });
  check('4ab a pasted screenshot waits to go, like a picked one', await page.evaluate(() => !!V1267.pic && V1267.pic.name === 'pasted.png' && !el('askAtt').hidden));
  await page.evaluate(() => v1267Clear());
  const relay2 = relayed.length;
  await page.fill('#askInput', 'Can I add a binder from a photo?'); await page.click('.ask-in button[aria-label="Send"]'); await page.waitForTimeout(250);
  check('4ac asked in words, it says how (the picture button), without sending the question anywhere', /Click the picture button next to the message box/.test((await lastBot()).t) && relayed.length === relay2, (await lastBot()).t);
  check('4ad names are shown as text, never markup', await page.evaluate(() => { const pid = 9999; V1267.props[pid] = { title: '<b>x</b>', items: [{ n: '<img src=x>', lvl: 0 }], dest: 'team' }; const h = v1267CardHtml(pid); delete V1267.props[pid]; const d = document.createElement('div'); d.innerHTML = h; return !d.querySelector('img') && !d.querySelector('.v1267-tree b') && /<img src=x>/.test(d.textContent); }));
  check('4ae the reader’s leftovers are cleaned: bullets, numbering, counts, dates, sizes, headings and menus', await page.evaluate(() => JSON.stringify(['• Face sheet', '1. Goals', 'A) Medical', 'Dental (12)', 'Oct 12, 2026', '12 KB', 'Date modified', 'My Drive', 'me', 'x'].map(v1267Clean)) === JSON.stringify(['Face sheet', 'Goals', 'Medical', 'Dental', '', '', '', '', '', ''])));
  check('4af a subfolder read before any folder becomes a folder, and the same name twice under one folder is one', await page.evaluate(() => JSON.stringify(v1267Tidy([{ n: 'A', lvl: 1 }, { n: 'B', lvl: 1 }, { n: 'b', lvl: 1 }, { n: 'C', lvl: 0 }, { n: 'B', lvl: 1 }])) === JSON.stringify([{ n: 'A', lvl: 0 }, { n: 'B', lvl: 1 }, { n: 'C', lvl: 0 }, { n: 'B', lvl: 1 }])));
  // v12.67.1 (QA of Dec 12): a binder named in the request only as whole words, and a name they give wins
  const dest = await page.evaluate(() => {
    const add = (key, name) => { CUSTOM_BINDERS.push({ key, name, sub: '', section: false }); FOLDER_NAMES[key] = name; };
    add('cb_qa_hr', 'HR'); add('cb_qa_it', 'IT');
    const med = binderKeys().find((k) => /^medical binder$/i.test(FOLDER_NAMES[k] || ''));
    const r = { med,
      through: v1267Dest('set this up so we can go through it', ''), three: v1267Dest('there are three tabs here', ''),
      setItUp: v1267Dest('can you set it up for me', ''), hr: v1267Dest('add these to HR', ''), it: v1267Dest('put them in the IT binder', ''),
      callIt: v1267Dest('make it like the Medical binder but call it Dental binder', 'Dental binder'),
      calledHas: v1267Dest('a binder called HR', 'HR'), into: v1267Dest('add these to the Medical binder', ''), intoShort: v1267Dest('add these into medical', ''),
      callClients: v1267Dest('like the medical binder, for every client, call it Intake', 'Intake') };
    CUSTOM_BINDERS.splice(CUSTOM_BINDERS.findIndex((b) => b.key === 'cb_qa_hr'), 2); delete FOLDER_NAMES.cb_qa_hr; delete FOLDER_NAMES.cb_qa_it;
    return r;
  });
  check('4ag a short binder name (HR, IT) is only picked as its own word, as written: not inside "through", "three" or "set it up"', dest.through === 'team' && dest.three === 'team' && dest.setItUp === 'team' && dest.hr === 'in:cb_qa_hr' && dest.it === 'in:cb_qa_it', JSON.stringify(dest));
  check('4ah "call it Dental binder" makes a new binder even with the Medical binder mentioned; a name a binder has adds to it', dest.callIt === 'team' && dest.calledHas === 'in:cb_qa_hr' && dest.callClients === 'clients', JSON.stringify(dest));
  check('4ai "add these to the Medical binder" and "into medical" still go into the Medical binder', !!dest.med && dest.into === 'in:' + dest.med && dest.intoShort === 'in:' + dest.med, JSON.stringify(dest));
  await ctx.close();

  // staff and families: no picture button; the reader can't be reached
  for (const role of ['staff', 'family']) {
    const P = await H.newPage(env, { bucket: errors });
    await P.page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await P.page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    await P.page.evaluate((r) => signIn(r), role); await P.page.waitForFunction((r) => state.role === r, role);
    await P.page.evaluate(() => { if (!el('askPanel').classList.contains('on')) toggleAsk(); });
    check(`5 ${role}: no picture button, and a picture can’t be added`, await P.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 4; c.height = 4; return new Promise((res) => c.toBlob((b) => { v1267SetPic(new File([b], 'x.png', { type: 'image/png' })); res(el('askPic').style.display === 'none' && !V1267.pic); })); }));
    await P.ctx.close();
  }
  // the word reader blocked: it says so
  {
    const P = await H.newPage(env, { bucket: errors, noOcr: true });
    await P.page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await P.page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    await P.page.evaluate(() => signIn('director')); await P.page.waitForFunction(() => state.role === 'director');
    await P.page.evaluate(() => { if (!el('askPanel').classList.contains('on')) toggleAsk(); });
    await P.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 120; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 120); g.fillStyle = '#000'; g.font = '20px Arial'; g.fillText('Face sheet', 20, 60);
      return new Promise((res) => c.toBlob((b) => { v1267SetPic(new File([b], 'x.png', { type: 'image/png' })); res(); })); });
    await P.page.click('.ask-in button[aria-label="Send"]');
    await P.page.waitForFunction(() => !document.querySelector('#askLog [id^="v67w"]'), null, { timeout: 90000 }).catch(() => {});
    check('6 the word reader can’t be fetched: it says it can’t read the picture right now', await P.page.evaluate(() => /couldn’t start the reader that reads pictures/.test([...document.querySelectorAll('#askLog .msg.bot')].slice(-1)[0].innerText)));
    await P.ctx.close();
  }
  // a phone
  {
    ({ ctx, page } = await signedIn({ viewport: { width: 390, height: 844 } }));
    await page.evaluate(() => { closeAll(); go('home'); if (!el('askPanel').classList.contains('on')) toggleAsk(); });
    await page.evaluate(() => { const pid = 4242; V1267.props[pid] = { title: 'Vehicle binder with a rather long name for a phone', items: [{ n: 'Insurance', lvl: 0 }, { n: 'Registration and title papers', lvl: 0 }, { n: '2026', lvl: 1 }], dest: 'team' };
      el('askLog').insertAdjacentHTML('beforeend', v1267CardHtml(pid)); });
    const fit = await page.evaluate(() => { const c = el('v67c4242'), p = el('askPanel'); const r = c.getBoundingClientRect(), pr = p.getBoundingClientRect(); const btns = [...c.querySelectorAll('.v1267-acts .btn')].map((b) => b.getBoundingClientRect().height);
      return { fits: r.right <= pr.right + 1 && r.left >= pr.left - 1, minH: Math.min(...btns), x: document.documentElement.scrollWidth <= window.innerWidth }; });
    check('7a 390px: the answer fits the panel, its buttons are big enough to tap, and nothing scrolls sideways', fit.fits && fit.minH >= 32 && fit.x, JSON.stringify(fit));
    await page.click('#v67c4242 button:has-text("Change it first")'); await page.waitForTimeout(200);
    const mf = await page.evaluate(() => { const m = el('modal').getBoundingClientRect(); const rows = [...document.querySelectorAll('#v67Rows .v1267-row')].map((r) => r.getBoundingClientRect().right); return { ok: m.right <= window.innerWidth + 1 && rows.every((x) => x <= m.right + 1) }; });
    check('7b 390px: Change it first fits the screen', mf.ok, JSON.stringify(mf));
    await page.evaluate(() => closeAll());
    await ctx.close();
  }

  // 8. v12.69.1: a phone photo of a binder's contents sheet (Kaeser, Dec 14). The reader read the table under the binder
  //    as folders, nested the list under them, kept Word's "o" bullets and cut the names that run on to a second line.
  {
    ({ ctx, page } = await signedIn());
    const out8 = [], body8 = [];
    page.on('request', (r) => { const u = r.url(); if (!u.startsWith(env.BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) { out8.push(r.method() + ' ' + u.split('?')[0]); const b = r.postData(); if (b) body8.push(b); } });
    await page.evaluate(() => { closeAll(); go('home'); if (!el('askPanel').classList.contains('on')) toggleAsk(); });
    const photo = await page.evaluate(() => {
  const W = 1500, H = 2000, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#2c2a2b'; g.fillRect(0, 0, W, H);                                     // a dark marble table
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(230,225,220,${0.15 + rnd() * 0.5})`; g.lineWidth = 1 + rnd() * 5; g.beginPath(); let x = rnd() * W, y = rnd() * H; g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 300; y += (rnd() - 0.3) * 260; g.quadraticCurveTo(x + (rnd() - 0.5) * 120, y + (rnd() - 0.5) * 120, x, y); } g.stroke(); }
  g.fillStyle = 'rgba(235,230,225,0.55)'; g.font = 'bold 34px Arial';                  // veins the reader takes for letters
  [['AS iy', 120, 90], ['Lat Kk', 60, 230], ['Fy', 70, 380], ['SRE', 190, 1960], ['Ae', 10, 320]].forEach(([t, x, y]) => { g.save(); g.translate(x, y); g.rotate((rnd() - 0.5) * 0.4); g.fillText(t, 0, 0); g.restore(); });
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.012); g.transform(1, 0.008, 0, 1, 0, 0);   // the binder, a little askew
  g.fillStyle = '#1b1b1b'; g.fillRect(-720, -650, 1440, 1310);
  g.fillStyle = '#66c21f'; g.fillRect(-700, -640, 1380, 1290);
  [['#d8f04a', 'Grievance', -480], ['#bfe85a', 'Personal rights', -300], ['#22d1a8', 'House rules', -120], ['#4fb0f0', 'Information', 40], ['#2f86e8', 'Property', 230], ['#ff2b4f', 'Quality of Life', 420]].forEach(([col, t, y]) => {
    g.fillStyle = col; g.fillRect(678, y, 46, 170); g.save(); g.translate(708, y + 10); g.rotate(Math.PI / 2); g.fillStyle = '#1a1a1a'; g.font = '20px Arial'; g.fillText(t, 0, 0); g.restore(); });
  const sx = -560, sy = -600, sw = 1120, sh = 1450;                                     // the sheet in the sleeve
  const gr = g.createLinearGradient(sx, sy, sx + sw, sy + sh); gr.addColorStop(0, '#f4f4f2'); gr.addColorStop(1, '#dedede'); g.fillStyle = gr; g.fillRect(sx, sy, sw, sh);
  const items = [['Face sheet'], ['Emergency Information'], ['Insurance'], ['Physical Report Community Care Facilities'], ['IPP'], ['Quarterly'], ['SIR'], ['Placement Packet'],
    ['Grievance/ Grievance Acknowledgement'], ['Acknowledgement of Personal Rights/ Exit', 'Criteria/ House Rules'], ['HCBS Survey/ Acknowledgement'], ['Release of Information'],
    ['Personal Property'], ['Quality of Life Questionnaire'], ['Rights of Individuals with Developmental', 'Disabilities']];
  let y = sy + 170; g.fillStyle = '#2b2b2b';
  items.forEach((lines) => { g.font = '26px "Courier New", monospace'; g.fillText('o', sx + 230, y - 2); g.font = '31px Arial';
    lines.forEach((t, i) => { g.fillText(t, sx + 268, y); y += 48; }); });
  g.restore();
  const im = g.getImageData(0, 0, W, H), d = im.data;                                  // a camera's grain
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/jpeg', 0.86).split(',')[1];
});
    const shot = async (text) => {
      await page.setInputFiles('#askPicIn', { name: 'IMG_4721.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo, 'base64') }); await page.waitForTimeout(150);
      if (text) await page.fill('#askInput', text); await page.click('.ask-in button[aria-label="Send"]');
      await page.waitForFunction(() => !document.querySelector('#askLog [id^="v67w"]'), null, { timeout: 120000 }).catch(() => {}); await page.waitForTimeout(150);
      return page.evaluate(() => { const b = [...document.querySelectorAll('#askLog .msg.bot')].slice(-1)[0]; const pid = Math.max(...Object.keys(V1267.props).map(Number));
        const R = V1267.props[pid] || {}; return { t: b ? b.innerText.replace(/\s+/g, ' ').trim() : '', pid, items: (R.items || []).map((x) => (x.lvl ? '  ' : '') + x.n), title: R.title, dest: R.dest,
          had: b ? b.querySelectorAll('.v12691-had').length : 0, btns: b ? [...b.querySelectorAll('.v1267-acts .btn')].map((x) => x.textContent.trim()) : [] }; });
    };
    const SHEET = ['Face sheet', 'Emergency Information', 'Insurance', 'Physical Report Community Care Facilities', 'IPP', 'Quarterly', 'SIR', 'Placement Packet',
      'Grievance / Grievance Acknowledgement', 'Acknowledgement of Personal Rights / Exit Criteria / House Rules', 'HCBS Survey / Acknowledgement', 'Release of Information',
      'Personal Property', 'Quality of Life Questionnaire', 'Rights of Individuals with Developmental Disabilities'];
    const stock = await page.evaluate(() => subsOf('Agency').slice());
    let r8 = await shot('call it agency and put in each entry as a sub binder for the image I sent');
    check('8a a phone photo of a binder’s contents sheet: the 15 names on the sheet, in order, as folders, with no bullets, nothing from the table under it, and the names that run on to a second line whole', JSON.stringify(r8.items) === JSON.stringify(SHEET), JSON.stringify(r8.items));
    check('8b "call it agency and put in each entry…" is the Agency binder (not a binder named after the rest of the sentence)', r8.dest === 'in:Agency' && /Where it goes Documents › Agency binder: more folders in a binder you have/i.test(r8.t), JSON.stringify({ dest: r8.dest, title: r8.title, t: r8.t }));
    check('8c the Agency binder has them all: it says so, marks each one, and offers Open it instead of Add it', /I read 15 folders for Agency binder\. All of them are there already\./.test(r8.t) && r8.had === 14 && JSON.stringify(r8.btns) === JSON.stringify(['Open it', 'Change it first', 'Cancel']) && stock.length === 15, JSON.stringify({ t: r8.t, had: r8.had, btns: r8.btns, stock: stock.length }));
    await page.evaluate(() => { SUB_BINDERS.Agency = subsOf('Agency').filter((x) => x !== 'SIR' && x !== 'Personal Property'); });
    r8 = await shot('add these to the agency binder');
    check('8d two of them taken off the binder: 13 there already, 2 new, and Add it is back', /I read 15 folders for Agency binder\. 13 are there already, so 2 are new\./.test(r8.t) && r8.had === 12 && r8.btns[0] === 'Add it', JSON.stringify({ t: r8.t, had: r8.had, btns: r8.btns }));
    await page.click(`#v67c${r8.pid} button:has-text("Add it")`); await page.waitForTimeout(300);
    const ag = await page.evaluate(() => subsOf('Agency').slice());
    check('8e Add it puts back only the two that were missing', ag.length === 15 && ag.includes('SIR') && ag.includes('Personal Property') && /2 folders added to Agency binder \(13 already there\)/.test(await lastToast(page)), JSON.stringify({ ag, toast: await lastToast(page) }));
    r8 = await shot('');
    check('8f with nothing said: the same 15 folders for a new binder, which it asks you to name', JSON.stringify(r8.items) === JSON.stringify(SHEET) && r8.dest === 'team' && /I read 15 folders\. Give the binder a name, then add it\./.test(r8.t), JSON.stringify({ t: r8.t, items: r8.items }));
    check('8g the photo never left the page (only the word reader is fetched, and the team’s settings saved)', out8.every((u) => /cdn\.jsdelivr\.net\/npm\/(tesseract|@tesseract)/.test(u) || /supabase\.co\/rest\/v1\/(np_demo_program|np_demo_audit_log|np_presence|np_demo_presence)/.test(u))
      && !body8.some((b) => /\/9j\/|iVBORw0KGgo|data:image|blob:/.test(b)), JSON.stringify(out8.filter((u) => !/jsdelivr/.test(u))));
    const u8 = await page.evaluate(() => ({
      names: ['agency and put in each entry as a sub binder for the image I', 'Health and Safety binder', 'Dental, thanks', 'Intake then add the tabs', 'medical forms for the clients'].map(v12691Name),
      clean: ['o Face sheet', 'Grievance/ Grievance Acknowledgement', 'Rights /Exit', 'Notes and/or plans', 'o', 'Ombudsman reports'].map(v1267Clean),
      shot: (() => { const c = document.createElement('canvas'); c.width = 980; c.height = 460; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 980, 460); g.fillStyle = '#202124'; g.font = '18px Arial'; g.fillText('Insurance', 60, 120); return v12691IsPhoto(c, { type: 'image/jpeg' }); })() }));
    check('8h a name given stops where the sentence goes on ("…and put", ", thanks", "then", "for the"), keeps an "and" inside the name, and starts with a capital', JSON.stringify(u8.names) === JSON.stringify(['Agency', 'Health and Safety binder', 'Dental', 'Intake', 'Medical forms']), JSON.stringify(u8.names));
    check('8i Word’s "o" bullet comes off and a slash with a space reads as " / " (as the binders write it); "and/or" and a name starting with O stay', JSON.stringify(u8.clean) === JSON.stringify(['Face sheet', 'Grievance / Grievance Acknowledgement', 'Rights / Exit', 'Notes and/or plans', '', 'Ombudsman reports']), JSON.stringify(u8.clean));
    check('8j a screenshot, even saved as a JPEG, is read whole (only a camera photo is cut to its sheet)', u8.shot === false);
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n - ' + failures.join('\n - '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
