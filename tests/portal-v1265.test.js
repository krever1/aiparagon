// v12.65 tests for E-&-G-Home-Inc.html (#2, the care portal): reading Google Calendar (Ezra, Dec 10: "no events found in
// the next 45 days" right after connecting). Google hands a window's events over a page at a time, and deleted events
// count toward each page; the page read the first page only (100 entries), so a calendar with many deleted entries could
// look empty. Now every page is read (up to 8), for the main calendar, the person's other Google accounts and the
// calendars added by ID. And "no events" says which calendars and which days were read, and how to add another
// calendar. Signed in to a stub team; np-gcal and Google are answered by the suite. See tests/README.md.
// Usage: node tests/portal-v1265.test.js [baseline.html]
const H = require('./lib/portal-harness');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const NOW = new Date(2026, 11, 10, 9, 0, 0);                           // Thu Dec 10 2026, 9:00 on the page's clock
const at = (d, h) => new Date(2026, 11, d, h, 0).toISOString();
const A1 = { id: 'a1111111111111111', email: 'ezra@gmail.test', tok: 'tokA' };
const A2 = { id: 'a2222222222222222', email: 'ezra@work.test', tok: 'tokB' };
const OWN = 'eg-home@group.calendar.google.com';

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  const dir = 'ezra@maple.test';
  const S = { email: dir, password: 'qa-pass-1234', role: 'director',
    program: [{ key: 'users', value: { map: { [dir]: { name: 'Ezra Director', role: 'director', title: 'Executive Director' } } } },
      { key: 'hidesample', value: { v: true } },
      { key: 'pilot', value: { signatures: { ['u:' + dir]: { by: 'Ezra Director', at: 'Oct 1, 2026', role: 'Director' } } } }] };

  // np-gcal v5, one or two Google accounts
  const NG = { accts: [A1], n: 0 };
  const base = () => ({ ready: true, multi: true, max: 5 });
  const minted = (a) => ({ id: a.id, email: a.email, access_token: a.tok + '-' + (++NG.n), expires_in: 3600 });
  const rest = async ({ method, path, body }) => {
    if (path.startsWith('/auth/v1/token?grant_type=refresh_token')) return { status: 200, body: { access_token: 'qa-access-token', refresh_token: 'qa-refresh-token', expires_in: 3600, token_type: 'bearer', user: { id: 'qa-user', email: dir } } };
    if (path.startsWith('/auth/v1/user')) return { status: 200, body: { id: 'qa-user', email: dir } };
    if (!path.startsWith('/functions/v1/np-gcal')) return null;
    if (method !== 'POST') return { status: 204, body: '' };
    const b = JSON.parse(body || '{}');
    if (b.action === 'token') {
      if (b.all) { const out = NG.accts.map(minted); return { status: 200, body: { ...base(), connected: true, accounts: out, account: out[0].id, email: out[0].email, access_token: out[0].access_token, expires_in: 3600 } }; }
      const a = NG.accts.find((x) => x.id === b.account) || NG.accts[0]; const m = minted(a);
      return { status: 200, body: { ...base(), connected: true, account: a.id, email: a.email, access_token: m.access_token, expires_in: 3600 } };
    }
    return { status: 400, body: { error: 'Unknown action.' } };
  };
  // Google: what each calendar holds, a page at a time; G.mode picks the case
  const G = { mode: 'pages', asked: [] };
  const cancelled = (n, who) => Array.from({ length: n }, (_, i) => ({ id: who + '-x' + i, status: 'cancelled' }));
  const ev = (id, title, d, h) => ({ id, status: 'confirmed', summary: title, start: { dateTime: at(d, h) }, end: { dateTime: at(d, h + 1) }, htmlLink: 'https://www.google.com/calendar/event?eid=' + id });
  const google = async (route) => {
    const req = route.request(), u = new URL(req.url());
    const who = String(req.headers().authorization || '').replace('Bearer ', '').split('-')[0];
    const page = u.searchParams.get('pageToken') || '';
    const m = u.pathname.match(/\/calendar\/v3\/calendars\/([^/]+)\/events$/);
    G.asked.push({ who, cal: m ? decodeURIComponent(m[1]) : '', page, max: u.searchParams.get('maxResults') });
    const send = (status, b) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (!m) return send(404, {});
    const cal = decodeURIComponent(m[1]);
    if (G.mode === 'error') return send(403, { error: { code: 403, message: 'The caller does not have permission' } });
    if (G.mode === 'empty') return send(200, { summary: '', items: [] });
    if (G.mode === 'endless') return send(200, { summary: '', items: [], nextPageToken: 'p' + (Number(page.slice(1) || 0) + 1) });
    if (cal === 'primary' && who === 'tokA') {                         // a page of deleted entries, then the real ones
      if (!page) return send(200, { summary: '', items: cancelled(250, 'a'), nextPageToken: 'p1' });
      if (page === 'p1') return send(200, { summary: '', items: cancelled(40, 'b').concat([ev('e1', 'Regional center meeting', 14, 10)]), nextPageToken: 'p2' });
      if (page === 'p2') return send(200, { summary: '', items: [ev('e2', 'Staff training', 16, 13)] });
    }
    if (cal === 'primary' && who === 'tokB') {
      if (!page) return send(200, { summary: '', items: cancelled(250, 'c'), nextPageToken: 'q1' });
      return send(200, { summary: '', items: [ev('w1', 'Work call', 15, 9)] });
    }
    if (cal === OWN) {
      if (!page) return send(200, { summary: 'E & G Home', items: [ev('o1', 'House meeting', 11, 18)], nextPageToken: 'r1' });
      return send(200, { summary: 'E & G Home', items: [ev('o2', 'Fire drill', 17, 8)] });
    }
    return send(200, { summary: '', items: [] });
  };

  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const signedIn = async (viewport) => {
    const { ctx, page } = await H.newPage(env, { session: S, bucket: errors, rest, viewport: viewport || { width: 1440, height: 1000 } });
    await page.clock.setFixedTime(NOW);
    await page.route('https://www.googleapis.com/calendar/**', google);
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(page);
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on'), null, { timeout: 20000 });
    await page.waitForFunction(() => GCAL.connected && !GCAL.loading, null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { window.__toasts = []; const o = window.toast; window.toast = function (m) { window.__toasts.push(String(m)); return o.apply(this, arguments); }; closeAll(); go('calendar'); });
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  const refresh = async (page) => { await page.evaluate(async () => { window.__toasts = []; await gcalFetch(); }); await page.waitForTimeout(200); };
  const titles = (page) => page.evaluate(() => GCAL.events.map((e) => e.title).sort());
  const toasts = (page) => page.evaluate(() => window.__toasts.slice());
  const setMine = (page, list) => page.evaluate((l) => { const k = userKey(); USER_SET[k] = Object.assign({}, USER_SET[k] || {}, { gcals: l }); }, list);

  const { ctx, page } = await signedIn();

  // ---------------- 1. the main calendar, read past a page of deleted entries ----------------
  check('1a the version is v12.65 or later', await page.evaluate(() => /^v12\.(6[5-9]|[7-9]\d)(\.\d+)? beta$/.test(APP_VERSION)));
  G.asked = [];
  await refresh(page);
  const t1 = await titles(page);
  check('1b Refresh Google reads every page: both events after 290 deleted entries come in', t1.join('|') === 'Regional center meeting|Staff training', JSON.stringify(t1));
  const pages1 = G.asked.filter((x) => x.cal === 'primary').map((x) => x.page);
  check('1c it asked for the first page, then each next one', pages1.join(',') === ',p1,p2', JSON.stringify(pages1));
  check('1d pages of 250', G.asked.filter((x) => x.cal === 'primary').every((x) => x.max === '250'), JSON.stringify(G.asked.slice(0, 3)));
  const to1 = await toasts(page);
  check('1e the toast counts them', to1.some((x) => /^2 Google Calendar events loaded/.test(x)), JSON.stringify(to1));
  await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(300);
  check('1f and they are on the calendar', await page.evaluate(() => /Regional center meeting/.test(document.querySelector('#view').innerText) || GCAL.events.some((e) => e.title === 'Regional center meeting')));

  // ---------------- 2. a calendar added by ID, read page by page too ----------------
  await setMine(page, [{ id: OWN, name: 'E & G Home', color: '#0B8043', acct: A1.id }]);
  await refresh(page);
  const t2 = await titles(page);
  check('2a a calendar added by ID gives both of its pages', t2.includes('House meeting') && t2.includes('Fire drill'), JSON.stringify(t2));

  // ---------------- 3. "no events" says what was read ----------------
  await setMine(page, []);
  G.mode = 'empty';
  await refresh(page);
  const t3 = (await toasts(page)).slice(-1)[0] || '';
  check('3a no events: it names the main calendar and its address', /^No events from Dec 3 to Jan 24 on your main Google calendar \(ezra@gmail\.test\)\./.test(t3), t3);
  check('3b ...and says how to add another calendar', /If your events are on another Google calendar, add it: ＋ \(Add calendar\) > Add a Google calendar\.$/.test(t3), t3);
  check('3c ...not the old “in the next 45 days”', !/next 45 days/.test(t3), t3);
  await setMine(page, [{ id: OWN, name: 'E & G Home', color: '#0B8043', acct: A1.id }]);
  await refresh(page);
  const t3b = (await toasts(page)).slice(-1)[0] || '';
  check('3d with a calendar added, it says that one was read too', /on your main Google calendar \(ezra@gmail\.test\) or the other calendar you added\./.test(t3b), t3b);
  await setMine(page, []);

  // ---------------- 4. a page that never ends stops; an error is said as before ----------------
  G.mode = 'endless'; G.asked = [];
  await refresh(page);
  const n4 = G.asked.filter((x) => x.cal === 'primary').length;
  check('4a pages that never end stop at 8', n4 === 8, String(n4));
  G.mode = 'error';
  await refresh(page);
  const t4 = (await toasts(page)).slice(-1)[0] || '';
  check('4b Google refusing says so, as before', /^Google Calendar error: The caller does not have permission/.test(t4), t4);
  await ctx.close();

  // ---------------- 5. two Google accounts ----------------
  {
    G.mode = 'pages'; NG.accts = [A1, A2];
    const { ctx: c2, page: p2 } = await signedIn();
    await refresh(p2);
    const t5 = await titles(p2);
    check('5a the other account’s main calendar is read past its deleted page too', t5.includes('Work call') && t5.includes('Staff training'), JSON.stringify(t5));
    G.mode = 'empty';
    await refresh(p2);
    const t5b = (await toasts(p2)).slice(-1)[0] || '';
    check('5b no events with two accounts names both', /^No events from Dec 3 to Jan 24 on the main calendars of your 2 Google accounts\./.test(t5b), t5b);
    await c2.close();
  }

  check('6 no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
