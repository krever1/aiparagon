// v12.64 tests for E-&-G-Home-Inc.html (#2, the care portal): connecting Google Calendar when Google gave no calendar
// access. Google lists each permission with its own box, and they start unticked; ticking nothing still signs the
// person in, so np-gcal refuses the connection (reason scope). Ezra hit this on Dec 10 and read the old toast as
// "unable to connect". Now the toast says what to tick, a note with Connect again stays on the Calendar page, on
// Home's schedule and in Calendar settings until a connection works, and the Connect buttons carry the tip.
// Signed in to a stub team; np-gcal and Google's sign-in window are answered by the suite. See tests/README.md.
// Usage: node tests/portal-v1264.test.js [baseline.html]
const H = require('./lib/portal-harness');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const A1 = { id: 'a1111111111111111', email: 'ezra@gmail.test' };

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  const dir = 'ezra@maple.test';
  const S = { email: dir, password: 'Qa-pass-1234', role: 'director',
    program: [{ key: 'users', value: { map: { [dir]: { name: 'Ezra Director', role: 'director', title: 'Executive Director' } } } },
      { key: 'hidesample', value: { v: true } },
      { key: 'pilot', value: { signatures: { ['u:' + dir]: { by: 'Ezra Director', at: 'Oct 1, 2026', role: 'Director' } } } }] };

  // np-gcal v5: nothing kept; a connect answers what the suite says next
  const NG = { accts: [], calls: [], next: null };
  const base = () => ({ ready: true, multi: true, max: 5 });
  const SCOPE = { status: 400, body: { ...base(), connected: false, accounts: [], reason: 'scope', error: 'Calendar access wasn’t allowed. Connect again and allow the calendar permission.' } };
  const rest = async ({ method, path, body }) => {
    if (path.startsWith('/auth/v1/token?grant_type=refresh_token')) return { status: 200, body: { access_token: 'qa-access-token', refresh_token: 'qa-refresh-token', expires_in: 3600, token_type: 'bearer', user: { id: 'qa-user', email: dir } } };
    if (path.startsWith('/auth/v1/user')) return { status: 200, body: { id: 'qa-user', email: dir } };
    if (!path.startsWith('/functions/v1/np-gcal')) return null;
    if (method !== 'POST') return { status: 204, body: '' };
    const b = JSON.parse(body || '{}');
    NG.calls.push(b);
    const list = () => NG.accts.map((a) => ({ id: a.id, email: a.email }));
    if (b.action === 'token') {
      if (!NG.accts.length) return { status: 200, body: { ...base(), connected: false, accounts: [] } };
      const a = NG.accts[0]; const t = { id: a.id, email: a.email, access_token: 'tok-' + NG.calls.length, expires_in: 3600 };
      return { status: 200, body: { ...base(), connected: true, accounts: [t], account: a.id, email: a.email, access_token: t.access_token, expires_in: 3600 } };
    }
    if (b.action === 'connect') {
      const r = NG.next; NG.next = null;
      if (r) return r;
      NG.accts = [A1];
      return { status: 200, body: { ...base(), connected: true, account: A1.id, email: A1.email, access_token: 'tok-new', expires_in: 3600, accounts: list() } };
    }
    if (b.action === 'disconnect') { NG.accts = []; return { status: 200, body: { ...base(), connected: false, accounts: [] } }; }
    return { status: 400, body: { error: 'Unknown action.' } };
  };
  const google = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ summary: '', items: [] }) });

  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const signedIn = async (viewport) => {
    const { ctx, page } = await H.newPage(env, { session: S, bucket: errors, rest, viewport: viewport || { width: 1440, height: 1000 } });
    await page.route('https://www.googleapis.com/calendar/**', google);
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(page);
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on'), null, { timeout: 20000 });
    await page.waitForFunction(() => typeof GCAL !== 'undefined' && GCAL.ready !== null && !gcalChecking(), null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { window.__toasts = []; const o = window.toast; window.toast = function (m) { window.__toasts.push(String(m)); return o.apply(this, arguments); }; closeAll(); go('calendar'); });
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  // Google's sign-in window, answered at once with a code (np-gcal decides what Google gave)
  const connect = (page) => page.evaluate(async () => {
    const prev = window.google;
    window.google = { accounts: { oauth2: { initCodeClient: (c) => ({ requestCode() { c.callback({ code: 'qa-code' }); } }), revoke() {} } } };
    gcalConnect();
    await new Promise((r) => setTimeout(r, 500));
    window.google = prev;
  });
  const toasts = (page) => page.evaluate(() => window.__toasts.slice());
  const note = (page, where) => page.evaluate((w) => {
    const n = document.querySelector('.v1264-gnote[data-gnote="' + w + '"]');
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { text: n.innerText.replace(/\s+/g, ' ').trim(), shown: r.width > 0 && r.height > 0 && getComputedStyle(n).display !== 'none' && (!n.closest('#modal') || el('modal').classList.contains('on')), btn: (n.querySelector('button') || {}).textContent || '' };
  }, where);

  const { ctx, page } = await signedIn();

  // ---------------- 1. before anything goes wrong ----------------
  check('1a the version is v12.64 or later', await page.evaluate(() => /^v12\.(6[4-9]|[7-9]\d)(\.\d+)? beta$/.test(APP_VERSION)));
  const btn = await page.evaluate(() => { const b = [...document.querySelectorAll('#view .page-acts button')].find((x) => /Connect Google Calendar/.test(x.textContent)); return b ? b.title : null; });
  check('1b the Calendar page offers Connect Google Calendar, and its tip says to tick the box for Google Calendar', btn && /(Tick (the|every) box for Google Calendar|Click Select all), then (click )?Continue/.test(btn), String(btn));
  check('1c no note while nothing has gone wrong', (await note(page, 'cx')) === null);

  // ---------------- 2. Google gave no calendar access (Ezra, Dec 10) ----------------
  NG.next = SCOPE;
  await connect(page);
  await page.waitForTimeout(300);
  const t2 = (await toasts(page)).slice(-1)[0] || '';
  check('2a the toast says Google gave no calendar access and what to tick', /didn’t give the portal access to your calendar/.test(t2) && /(tick the box for Google Calendar|click Select all)/.test(t2), t2);
  check('2b ...not the old wording', !/allow the calendar permission/.test(t2), t2);
  const n2 = await note(page, 'cx');
  check('2c the Calendar page shows the note under its header', n2 && n2.shown && /On Google’s screen each permission has its own box, and they start unticked/.test(n2.text), JSON.stringify(n2));
  check('2d the note has Connect again', n2 && /Connect again/.test(n2.btn), JSON.stringify(n2));
  check('2e the page is still not connected', await page.evaluate(() => !GCAL.connected && GCAL.scopeMiss === true));

  // the same note on Home's schedule and in Calendar settings
  await page.evaluate(() => { closeAll(); go('home'); }); await page.waitForTimeout(300);
  const n2h = await note(page, 'hm');
  check('2f Home’s schedule shows the note too', n2h && n2h.shown, JSON.stringify(n2h));
  await page.evaluate(() => { closeAll(); settingsHub('cal', 'calendar'); }); await page.waitForTimeout(300);
  const n2s = await note(page, 'set');
  check('2g Calendar settings shows it above Google Calendar', n2s && n2s.shown, JSON.stringify(n2s));
  const set = await page.evaluate(() => { const r = [...document.querySelectorAll('#modal .set-int')].find((x) => /Google Calendar/.test(x.textContent)); return r ? { t: r.innerText.replace(/\s+/g, ' '), tip: (r.querySelector('button.gold') || {}).title || '' } : null; });
  check('2h Calendar settings says Google asks which permissions to allow, and its Connect carries the tip', set && /Google asks which permissions to allow: (tick (the|every) box for Google Calendar|click Select all, then Continue)/.test(set.t) && /(Tick (the|every) box for Google Calendar|Click Select all)/.test(set.tip), JSON.stringify(set));

  // ---------------- 3. Connect again from the note works, and the note goes ----------------
  await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__prevG = window.google;
    window.google = { accounts: { oauth2: { initCodeClient: (c) => ({ requestCode() { c.callback({ code: 'qa-code-2' }); } }), revoke() {} } } };
  });
  await page.click('#view .v1264-gnote button');
  await page.waitForFunction(() => GCAL.connected, null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { window.google = window.__prevG; });
  await page.waitForTimeout(300);
  const cc = NG.calls.filter((c) => c.action === 'connect');
  check('3a Connect again asks Google and np-gcal again', cc.length === 2 && cc[1].code === 'qa-code-2', JSON.stringify(cc));
  const s3 = await page.evaluate(() => ({ c: GCAL.connected, m: GCAL.scopeMiss, n: [...document.querySelectorAll('.v1264-gnote')].filter((x) => x.getBoundingClientRect().height > 0 && (!x.closest('#modal') || el('modal').classList.contains('on'))).map((x) => x.dataset.gnote) }));
  check('3b connected now, and the note is gone everywhere', s3.c && !s3.m && !s3.n.length, JSON.stringify(s3));
  const t3 = (await toasts(page)).slice(-1)[0] || '';
  check('3c the usual connected toast', /^Google Calendar connected/.test(t3), t3);
  await page.evaluate(() => { closeAll(); settingsHub('cal', 'calendar'); }); await page.waitForTimeout(300);
  const n3d = await note(page, 'set');
  check('3d Calendar settings, opened again, shows no note', n3d === null, JSON.stringify(n3d));
  await page.evaluate(() => closeAll());

  // ---------------- 4. other refusals are said as np-gcal says them, with no note ----------------
  await page.evaluate(async () => { await gcalDisconnect(); }); await page.waitForTimeout(300);
  NG.next = { status: 400, body: { ready: true, connected: false, error: 'Google did not accept the connection. Try connecting again.' } };
  await connect(page); await page.waitForTimeout(300);
  const t4 = (await toasts(page)).slice(-1)[0] || '';
  check('4a a different refusal keeps np-gcal’s own words', t4 === 'Google did not accept the connection. Try connecting again.', t4);
  check('4b ...and shows no note', (await note(page, 'cx')) === null);

  // ---------------- 5. the demo view and families never see it ----------------
  const fam = await page.evaluate(() => { GCAL.scopeMiss = true; const r = state.role; state.role = 'family'; const h = gcalScopeNote('cx'); state.role = r; GCAL.scopeMiss = false; return h; });
  check('5a a family member gets no note', fam === '');
  await ctx.close();

  // ---------------- 6. a phone ----------------
  {
    const { ctx: c2, page: p2 } = await signedIn({ width: 390, height: 844 });
    NG.accts = [];
    NG.next = SCOPE;
    await connect(p2); await p2.waitForTimeout(300);
    const n6 = await note(p2, 'cx');
    const wide = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('6a on a phone the note shows, with no sideways scroll', n6 && n6.shown && wide <= 0, JSON.stringify({ n6, wide }));
    const fits = await p2.evaluate(() => { const b = document.querySelector('#view .v1264-gnote button'); if (!b) return false; const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.height >= 32; });
    check('6b its Connect again button fits and is big enough to tap', fits);
    await c2.close();
  }

  check('7 no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
