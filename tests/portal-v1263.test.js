// v12.63 tests for E-&-G-Home-Inc.html (#2, the care portal): leaving the portal signs you out (Erica, Dec 10: she
// went to another website, pressed Back, and the portal opened signed in). The sign-in this browser keeps is used
// again only by a reload of the same tab, by the portal's own page changes after a sign-in (npStay), or while another
// portal tab is open with the same account signed in. Coming back any other way (Back, the address typed again) shows
// the sign-in page with the email kept and a line saying why. A page the browser kept in its back-forward cache is
// hidden as you leave and signed out when you come back, unless another tab is still signed in (Playwright turns
// the cache off, so those two are checked with the page's own events). The demo view is not touched.
// Supabase answers from the harness's stub account (lib/portal-harness.js). See tests/README.md.
// Usage: node tests/portal-v1263.test.js [baseline.html]
const H = require('./lib/portal-harness');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}

const DIR = 'dana@maple.test';
const program = () => [
  { key: 'users', value: { map: { [DIR]: { name: 'Dana Director', role: 'director', title: 'Executive Director' } } } },
  { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Dana Director', at: 'Oct 1, 2026', role: 'Director' } } } }];

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  const S = { email: DIR, password: 'qa-pass-1234', role: 'director', program: program() };
  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot') && typeof el === 'function'
    && (el('app').classList.contains('on') || getComputedStyle(el('login')).display !== 'none'), null, { timeout: 15000 });
  const state = (page) => page.evaluate(() => {
    let st = null; try { st = JSON.parse(lsGet('np_auth') || 'null'); } catch (e) {}
    return {
      app: el('app').classList.contains('on'), login: getComputedStyle(el('login')).display !== 'none',
      email: (el('liEmail') || {}).value || '', err: ((el('liErr') || {}).textContent || '').trim(),
      errShown: !!el('liErr') && getComputedStyle(el('liErr')).display !== 'none',
      stored: !!(st && st.session), away: document.documentElement.classList.contains('np-away'),
      version: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '' };
  });
  async function open(ctx0) {
    if (ctx0) { const page = await ctx0.newPage(); page.on('pageerror', (e) => errors.push(e.message)); return { ctx: ctx0, page }; }
    return H.newPage(env, { session: S, bucket: errors });
  }
  async function goPortal(page, q) { await page.goto(env.BASE + '/portal.html' + (q || ''), { waitUntil: 'load' }); await booted(page); await page.waitForTimeout(300); }
  async function signIn(page) {
    await goPortal(page);
    if (!(await page.evaluate(() => el('app').classList.contains('on')))) {
      await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    }
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on'), null, { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { try { closeAll(); } catch (e) {} });
  }
  const LEFT = 'You were signed out when you left the portal';

  // ---------------- 1. a first sign-in on a fresh browser, then a reload ----------------
  const A = await open();
  {
    const page = A.page;
    await signIn(page);                                            // a fresh browser: the portal reloads itself after the sign-in (npStay)
    let s = await state(page);
    check('1a the version is v12.63 or later', /^v12\.(6[3-9]|[7-9]\d)(\.\d+)? beta$/.test(s.version), s.version);
    check('1b a first sign-in opens the dashboard (the portal’s own reload after it keeps the sign-in)', s.app && s.stored, JSON.stringify(s));
    await page.reload({ waitUntil: 'load' }); await booted(page); await page.waitForTimeout(600);
    s = await state(page);
    check('1c a reload keeps you signed in', s.app && !s.login && s.stored, JSON.stringify(s));
    await page.reload({ waitUntil: 'load' }); await booted(page); await page.waitForTimeout(600);
    s = await state(page);
    check('1d and a second reload too', s.app && s.stored, JSON.stringify(s));
  }

  // ---------------- 2. another website, then Back (Erica's case) ----------------
  {
    const page = A.page;
    await page.goto('about:blank');
    await page.goBack({ waitUntil: 'load' }); await booted(page); await page.waitForTimeout(400);
    const s = await state(page);
    check('2a Back from another website opens the sign-in page, not the dashboard', s.login && !s.app, JSON.stringify(s));
    check('2b the kept sign-in is gone from this browser', !s.stored, JSON.stringify(s));
    check('2c the email is still filled in', s.email === DIR, s.email);
    check('2d and the page says why', s.errShown && s.err.includes(LEFT), s.err);
    await page.reload({ waitUntil: 'load' }); await booted(page); await page.waitForTimeout(400);
    const s2 = await state(page);
    check('2e a reload after that is still signed out', s2.login && !s2.app, JSON.stringify(s2));
    check('2f and the reason is said once, not again', !s2.err.includes(LEFT), s2.err);
  }

  // ---------------- 3. signing in again, then the address typed again ----------------
  {
    const page = A.page;
    await signIn(page);
    let s = await state(page);
    check('3a signing back in works', s.app && s.stored, JSON.stringify(s));
    await goPortal(page);                                           // the address again, in the same tab: the old page is gone
    s = await state(page);
    check('3b the address typed again asks to sign in', s.login && !s.app && !s.stored, JSON.stringify(s));
    check('3c with the reason', s.err.includes(LEFT), s.err);
  }

  // ---------------- 4. a second tab while the first is still signed in ----------------
  {
    const page = A.page;
    await signIn(page);
    const B = await open(A.ctx);
    await goPortal(B.page);
    let s = await state(B.page);
    check('4a a second portal tab opens signed in while the first one is', s.app && s.stored, JSON.stringify(s));
    s = await state(page);
    check('4b and the first tab is still signed in', s.app, JSON.stringify(s));
    await page.close();                                             // the first tab goes
    await B.page.goto('about:blank');
    await B.page.goBack({ waitUntil: 'load' }); await booted(B.page); await B.page.waitForTimeout(400);
    s = await state(B.page);
    check('4c with no portal tab left, Back from another website signs out', s.login && !s.app && !s.stored, JSON.stringify(s));
    A.page = B.page;
  }

  // ---------------- 5. a stale marker from the portal's own reload does not keep anyone in ----------------
  {
    const page = A.page;
    await signIn(page);
    await page.evaluate(() => sessionStorage.setItem('np_stay', String(Date.now() - 120000)));
    await goPortal(page);
    let s = await state(page);
    check('5a a reload marker over a minute old keeps nobody signed in', s.login && !s.app, JSON.stringify(s));
    await signIn(page);
    await page.evaluate(() => sessionStorage.setItem('np_stay', String(Date.now())));
    await goPortal(page);
    s = await state(page);
    check('5b a fresh one (the portal reloading itself) keeps the sign-in', s.app && s.stored, JSON.stringify(s));
    const left = await page.evaluate(() => sessionStorage.getItem('np_stay'));
    check('5c and is used once', left === null, String(left));
  }

  // ---------------- 5d. a tab the browser unloaded in the background and loads again (a phone switching apps) ----------------
  {
    const page = A.page;
    await signIn(page);
    await page.addInitScript(() => {
      try { if (sessionStorage.getItem('qa_discard') === '1') { sessionStorage.removeItem('qa_discard'); Object.defineProperty(Document.prototype, 'wasDiscarded', { get: () => true, configurable: true }); } } catch (e) {}
    });
    await page.evaluate(() => sessionStorage.setItem('qa_discard', '1'));
    await goPortal(page);
    const s = await state(page);
    check('5d a tab the browser had unloaded in the background comes back signed in', s.app && s.stored, JSON.stringify(s));
  }

  // ---------------- 6. Remember my email unticked ----------------
  {
    const page = A.page;
    await signIn(page);
    await page.evaluate(() => localStorage.setItem('np__' + NP_WS + '__noremember', '1'));
    await page.goto('about:blank');
    await page.goBack({ waitUntil: 'load' }); await booted(page); await page.waitForTimeout(400);
    const s = await state(page);
    check('6a with Remember my email off, leaving also forgets the email', s.login && !s.app && s.email === '', JSON.stringify(s));
    await page.evaluate(() => localStorage.removeItem('np__' + NP_WS + '__noremember'));
  }

  // ---------------- 7. a page kept in the back-forward cache ----------------
  {
    const page = A.page;
    await signIn(page);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    let s = await state(page);
    check('7a leaving into the browser’s cache hides the page at once', s.away, JSON.stringify(s));
    const vis = await page.evaluate(() => getComputedStyle(el('app')).visibility);
    check('7b nothing of the dashboard shows meanwhile', vis === 'hidden', vis);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await page.waitForFunction(() => getComputedStyle(el('login')).display !== 'none' && !el('app').classList.contains('on'), null, { timeout: 10000 }).catch(() => {});
    await page.waitForLoadState('load'); await booted(page); await page.waitForTimeout(500);
    s = await state(page);
    check('7c coming back to it signs out, on a clean sign-in page', s.login && !s.app && !s.stored && !s.away, JSON.stringify(s));
    check('7d with the reason', s.err.includes(LEFT), s.err);

    await signIn(page);
    const B = await open(A.ctx); await goPortal(B.page);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await page.waitForTimeout(900);
    s = await state(page);
    check('7e with another portal tab signed in, the cached page comes back signed in and shown', s.app && !s.away, JSON.stringify(s));
    await B.page.close();
  }

  // ---------------- 8. Sign out still works, and the demo view is left alone ----------------
  {
    const page = A.page;
    await page.evaluate(() => signOut());
    await page.waitForTimeout(900); await booted(page);
    let s = await state(page);
    check('8a Sign out still goes to the sign-in page', s.login && !s.app && !s.stored, JSON.stringify(s));
    check('8b without the leaving line', !s.err.includes(LEFT), s.err);
    await goPortal(page, '?demo=1');
    await page.goto('about:blank');
    await page.goBack({ waitUntil: 'load' }); await booted(page); await page.waitForTimeout(400);
    s = await state(page);
    check('8c the demo view opens as before after Back', s.app && !s.login, JSON.stringify(s));
  }

  check('9 no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n  ' + failures.join('\n  ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
