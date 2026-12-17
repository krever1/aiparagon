// v12.80 tests for E-&-G-Home-Inc.html (#2, the care portal): the bell's System notifications (Erica, Dec 17).
// 1. only this week's notices show (the team's week); last week's and older are retired from the list, and stay
//    in the database;
// 2. a notice opened from the list leaves it; one that opens nothing has a ✕; Clear all clears the rest;
// 3. what was cleared stays cleared after a reload (saved for the person), and a new notice still shows;
// 4. on a phone the ✕ is a 36px target and the panel doesn't scroll sideways.
// Usage: node tests/portal-v1280.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}

(async () => {
  const errors = [];
  const env = await H.start(process.argv[2]);
  async function section(name, fn) { try { await fn(); } catch (e) { check(name + ': ran to the end', false, String(e.message || e).split('\n')[0].slice(0, 200)); } }
  const ago = (ms) => new Date(Date.now() - ms).toISOString();
  const DAY = 864e5;
  const DIR = 'jordan@example.org';
  const store = makeStore({
    np_demo_clients: [{ id: 'cl-a', uci: '1234567', init: 'A.B.', home: 'Maple House', since: '2024-01-01', age: 41 }],
    np_demo_staff: [{ id: 's-1', name: 'Robin Park', init: 'RP', role: 'DSP', home: 'Maple House', hired: '2026-11-01', email: 'robin@example.org' }],
    np_demo_notifications: [
      { id: 1, title: 'Meridian Care Portal', body: 'You have reminders waiting in your dashboard portal.', kind: 'info', for_staff: null, created_at: ago(70 * DAY) },
      { id: 2, title: 'New appointment', body: '1234567 · Appointment · Tomorrow 10:00 AM', kind: 'appt', for_staff: null, created_at: ago(8 * DAY) },
      { id: 3, title: 'New event', body: 'Team · Staff meeting · Today 10:00 AM', kind: 'appt', for_staff: null, created_at: ago(60 * 1000) },
      { id: 4, title: 'Welcome to the portal', body: 'B. · Your profile was created.', kind: 'info', for_staff: null, created_at: ago(30 * 1000) }],
  });
  const PROG = [
    { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
    { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
    { key: 'hidesample', value: { v: true } }];
  const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };

  async function open(viewport) {
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: viewport || { width: 1440, height: 1100 }, bucket: errors });
    await store.route(ctx);
    page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/', { waitUntil: 'load' });
    await login(page);
    return { ctx, page };
  }
  async function login(page) {
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    if (await page.locator('#liPw').isVisible().catch(() => false)) { await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); }
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 });
    await page.waitForTimeout(900);
  }
  const bell = async (page) => {
    await page.evaluate(() => { closeAll(); openAlerts(); }); await page.waitForTimeout(300);
    return page.evaluate(() => {
      const sec = document.querySelector('#drawer .v1280-sys');
      return { on: !!sec, sub: sec ? sec.querySelector('.card-h .sub').textContent : '', titles: sec ? [...sec.querySelectorAll('.attn .at b')].map((b) => b.textContent) : [] };
    });
  };

  let A = null;
  await section('1', async () => {
    A = await open();
    const b = await bell(A.page);
    check('the version is v12.80 or later', await A.page.evaluate(() => /^v12\.(8\d|9\d)/.test(APP_VERSION)));
    check('System notifications shows this week’s notices only (last week’s and October’s are retired)', b.on && b.sub === 'This week'
      && b.titles.length === 2 && b.titles.includes('New event') && b.titles.includes('Welcome to the portal'), JSON.stringify(b));
    check('…and nothing named Meridian shows', !b.titles.some((t) => /Meridian/.test(t)));
    check('the retired notices are still in the database', store.T.np_demo_notifications.length === 4);
  });

  await section('2', async () => {
    const page = A.page;
    await page.locator('#drawer .v1280-sys .attn', { hasText: 'New event' }).click(); await page.waitForTimeout(500);
    check('opening the New event notice goes to the calendar', await page.evaluate(() => state.view === 'calendar'));
    let b = await bell(page);
    check('…and it has left the list', !b.titles.includes('New event') && b.titles.includes('Welcome to the portal'), JSON.stringify(b.titles));
    const x = await page.evaluate(() => { const r = document.querySelector('#drawer .v1280-sys .attn .v1280-x'); return r && { lbl: r.getAttribute('aria-label') }; });
    check('a notice that opens nothing has a ✕ to clear it, named for screen readers', x && /Clear this notification: Welcome to the portal/.test(x.lbl), JSON.stringify(x));
    await page.locator('#drawer .v1280-sys .attn', { hasText: 'Welcome to the portal' }).locator('.v1280-x').click(); await page.waitForTimeout(400);
    b = await page.evaluate(() => ({ drawer: el('drawer').classList.contains('on'), sys: !!document.querySelector('#drawer .v1280-sys') }));
    check('the ✕ clears it, the panel stays open, and with nothing left the section goes', b.drawer && !b.sys, JSON.stringify(b));
  });

  await section('3', async () => {
    const page = A.page;
    await page.reload({ waitUntil: 'load' }); await login(page);
    let b = await bell(page);
    check('after a reload what was cleared stays cleared', !b.on, JSON.stringify(b));
    store.T.np_demo_notifications.push({ id: 5, title: 'Task assigned', body: 'Call the pharmacy · due Friday', kind: 'task', for_staff: null, created_at: ago(5 * 1000) },
      { id: 6, title: 'SIR clock started', body: 'Fall — 24h to report', kind: 'sir', for_staff: null, created_at: ago(4 * 1000) });
    await page.reload({ waitUntil: 'load' }); await login(page);
    b = await bell(page);
    check('new notices this week still show', b.on && b.titles.length === 2 && b.titles.includes('Task assigned') && b.titles.includes('SIR clock started'), JSON.stringify(b.titles));
    await page.locator('#v1280All').click(); await page.waitForTimeout(400);
    check('Clear all clears them', await page.evaluate(() => !document.querySelector('#drawer .v1280-sys')));
    await A.ctx.close();
    const B = await open();
    b = await bell(B.page);
    check('…on another device too (saved for the person)', !b.on, JSON.stringify(b));
    const saved = PROG.find((r) => r.key === 'usersettings');
    const keys = saved && saved.value && saved.value.map && saved.value.map[DIR] && saved.value.map[DIR].ncleared;
    check('only this person’s own settings hold what they cleared (4 notices)', Array.isArray(keys) && keys.length === 4, JSON.stringify(keys && keys.length));
    await B.ctx.close();
  });

  await section('4', async () => {
    store.T.np_demo_notifications.push({ id: 7, title: 'Onboarding checklist shared', body: '3 items to complete', kind: 'onboard', for_staff: null, created_at: ago(3 * 1000) });
    const P = await open({ width: 390, height: 844 });
    await bell(P.page);
    const r = await P.page.evaluate(() => { const x = document.querySelector('#drawer .v1280-sys .v1280-x'); const b = x && x.getBoundingClientRect();
      return { w: b && Math.round(b.width), h: b && Math.round(b.height), side: document.documentElement.scrollWidth - innerWidth }; });
    check('on a phone the ✕ is a 36px target and nothing scrolls sideways', r.w >= 36 && r.h >= 36 && r.side <= 0, JSON.stringify(r));
    await P.ctx.close();
  });

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('\nFailures:\n' + failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
