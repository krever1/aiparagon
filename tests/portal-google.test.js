// v12.58: Continue with Google on the care portal (E-&-G-Home-Inc.html), against the stand-in for the whole Supabase
// project (lib/portal-backend.js), which also plays a made-up Google account: /authorize sends the browser straight
// back with a code (or an error), and the code becomes a session only with the secret whose hash went with it (PKCE).
// Covered: the button on each screen and not in the demo view, Google switched off, a new team started with Google,
// an existing login signing in with Google, a Google account with no portal login, joining from an invite (and the
// wrong Google account for it), cancelling, a new login refused by the database, and a code this tab did not ask for.
// No real account, team or Google login is touched.
// Usage: node tests/portal-google.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeBackend } = require('./lib/portal-backend');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const DIR = { email: 'gina@lakeside.test', org: 'Lakeside Care', name: 'Gina Park', title: 'Executive Director' };
const STF = { email: 'theo@lakeside.test', name: 'Theo Grant' };

(async () => {
  const env = await H.start(process.argv[2]);
  const B = makeBackend();
  const errors = [];
  async function open() {
    const { ctx, page } = await H.newPage(env, { rest: B.rest, bucket: errors, viewport: { width: 1440, height: 900 } });
    await B.route(ctx);
    page.on('dialog', (d) => d.accept());
    return { ctx, page };
  }
  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const inApp = (page) => page.waitForFunction(() => el('app').classList.contains('on') && typeof state !== 'undefined' && state.role, null, { timeout: 20000 });
  const settle = (page, ms) => page.waitForTimeout(ms || 500);
  const err = (page) => page.evaluate(() => { const e = el('liErr'); return e && getComputedStyle(e).display !== 'none' ? e.innerText : ''; });
  const shown = (page, sel) => page.evaluate((s) => { const x = document.querySelector(s); return !!x && x.offsetParent !== null; }, sel);
  const google = async (page) => { await Promise.all([page.waitForURL((u) => /[?&](code|error)=/.test(String(u)), { timeout: 15000 }), page.click('#liGoogle')]); await page.waitForLoadState('load'); await booted(page); };   // there and back: the address carries Google's answer for a moment
  const PORTAL = env.BASE + '/portal.html';

  // ---------------- 1. the button, and Google switched off ----------------
  {
    const { ctx, page } = await open();
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    check('the sign-in page has Continue with Google under Sign in', await shown(page, '#liGoogle') && /Continue with Google/.test(await page.innerText('#liGoogle')));
    const lay = await page.evaluate(() => { const a = el('liGo').getBoundingClientRect(), b = el('liGoogle').getBoundingClientRect(); return { below: b.top > a.bottom, w: Math.round(b.width), aw: Math.round(a.width), h: Math.round(b.height) }; });
    check('it sits below Sign in, as wide and as tall', lay.below && lay.w === lay.aw && lay.h >= 44, JSON.stringify(lay));
    await page.click('#liGoogle'); await settle(page, 600);
    check('with Google switched off in Supabase it says so and goes nowhere', /isn.t switched on yet/.test(await err(page)) && page.url() === PORTAL && B.authorized.length === 0, await err(page));
    check('the button is usable again after that', await page.isEnabled('#liGoogle'));
    await page.click('text=Get your team started'); await settle(page, 300);
    check('Set up a new team has it too', await shown(page, '#liGoogle'));
    await ctx.close();
    const d = await open();
    await d.page.goto(PORTAL + '?demo=1', { waitUntil: 'load' }); await settle(d.page, 1500);
    check('the demo view has no Google button (nothing there is saved)', !(await shown(d.page, '#liGoogle')));
    await d.ctx.close();
  }
  B.google.on = true;

  // ---------------- 2. a new team, started with Google ----------------
  const D = await open();
  {
    const page = D.page;
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    await page.click('text=Get your team started');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'regOrg');
    await page.click('#liGoogle'); await settle(page, 300);
    check('it asks for the team name before going to Google', /Give your team a name/.test(await err(page)) && B.authorized.length === 0, await err(page));
    await page.fill('#regOrg', DIR.org); await page.fill('#regName', DIR.name); await page.fill('#regRole', DIR.title);
    B.google.email = DIR.email;
    await google(page);
    const a = new URL(B.authorized[0] || 'http://x/');
    check('Google is asked through Supabase with a PKCE challenge, the account chooser and this page to come back to',
      a.searchParams.get('provider') === 'google' && a.searchParams.get('code_challenge_method') === 's256' && /^[A-Za-z0-9_-]{43}$/.test(a.searchParams.get('code_challenge') || '')
      && a.searchParams.get('redirect_to') === PORTAL && a.searchParams.get('prompt') === 'select_account', B.authorized[0]);
    await page.waitForFunction(() => el('onbRoot') && el('onbRoot').classList.contains('on'), null, { timeout: 20000 }).catch(() => {});
    const u = B.users.find((x) => x.email === DIR.email);
    check('back from Google, the new login is made with a team of its own, its director', !!u && u.google && B.members.filter((m) => m.user_id === u.id).length === 1 && B.members.find((m) => m.user_id === u.id).role === 'director', JSON.stringify(B.members));
    check('and the team’s setup questions come up, as after a password sign-up', await page.evaluate(() => el('onbRoot').classList.contains('on') && /STEP 1 OF/.test(el('onbRoot').innerText)));
    check('nothing from Google is left in the address, and the one-time secret is gone', page.url() === PORTAL && await page.evaluate(() => sessionStorage.getItem('np.google.v1') === null), page.url());
    for (let i = 0; i < 8; i++) {
      if (!(await page.evaluate(() => el('onbRoot').classList.contains('on')))) break;
      await page.locator('#onbRoot .opt >> visible=true').first().click().catch(() => {});
      await page.locator('#onbRoot #next').click(); await settle(page, 400);
    }
    await inApp(page); await settle(page, 1200);
    if (await page.locator('#pgAccept').count()) {
      if (await page.locator('#pgAgency').isVisible()) await page.fill('#pgAgency', DIR.org);
      await page.fill('#pgName', DIR.name); await page.fill('#pgTitle', DIR.title);
      await page.check('#pgAccept'); await page.locator('#modal button:has-text("Continue")').click();
      await page.waitForFunction(() => !window._gateLock, null, { timeout: 10000 }).catch(() => {});
    }
    const org = B.myOrg(DIR.email);
    const s = await page.evaluate(() => ({ role: state.role, team: agencyName(), me: (PERSON || {}).name }));
    check('they open Lakeside Care as its director, named as they signed up', s.role === 'director' && /Lakeside Care/.test(s.team) && s.me === DIR.name, JSON.stringify(s));
    check('the team’s name is saved for the team', (B.prog(org, 'org') || {}).name === DIR.org, JSON.stringify(B.prog(org, 'org')));
  }

  // ---------------- 3. signing back in with Google ----------------
  {
    const page = D.page;
    await page.evaluate(() => { closeAll(); go('profile'); }); await settle(page, 400);
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.locator('#view button:has-text("Sign out")').first().click()]);
    await booted(page); await settle(page, 400);
    check('signed out, the sign-in page shows', await page.evaluate(() => getComputedStyle(el('login')).display !== 'none' && !el('app').classList.contains('on')));
    // v12.67.2: loading the team takes a few seconds on a real connection; slow it down here so the wait can be seen
    const slow = async (r) => { await new Promise((z) => setTimeout(z, 1500)); return r.fallback(); };
    await D.ctx.route(/\/rest\/v1\/rpc\/np_my_org/, slow);
    await google(page);
    const w = await page.evaluate(() => ({ on: el('login').classList.contains('np-signing'), say: el('lgWaitT').innerText, box: getComputedStyle(el('lgWait')).display, form: getComputedStyle(el('credBox')).display, gbtn: !!(el('liGoogle') && el('liGoogle').offsetParent), app: el('app').classList.contains('on') }));
    check('back from Google, the card says it is signing you in while the team loads, not the form again (v12.67.2)', w.on && /Signing you in with Google/.test(w.say) && w.box === 'flex' && w.form === 'none' && !w.gbtn && !w.app, JSON.stringify(w));
    await inApp(page); await D.ctx.unroute(/\/rest\/v1\/rpc\/np_my_org/, slow); await settle(page, 1200);
    check('then the dashboard opens and the waiting line is gone', await page.evaluate(() => el('app').classList.contains('on') && !el('login').classList.contains('np-signing') && getComputedStyle(el('login')).display === 'none'));
    const s = await page.evaluate(() => ({ role: state.role, team: agencyName(), email: AUTH.email }));
    check('Continue with Google opens their team again, as its director', s.role === 'director' && /Lakeside Care/.test(s.team) && s.email === DIR.email, JSON.stringify(s));
    check('the sign-in is logged in the change log as a sign-in', await page.evaluate((em) => (typeof AUDIT !== 'undefined' ? AUDIT : []).some((a) => /Signed in/.test(a.a || a.action || JSON.stringify(a)) ), DIR.email));
  }

  // ---------------- 4. a login that already has a password ----------------
  const pwOrg = 'org_pw_team';
  B.addUser('pat@harbor.test', 'Pat-pass-123', pwOrg, 'director');
  B.program.push({ org_id: pwOrg, key: 'org', value: { name: 'Harbor Homes' }, updated_by: 'qa', updated_at: new Date().toISOString() });
  B.rows('np_demo_clients').push({ id: 'c-qa', org_id: pwOrg, uci: '7350999', name: 'QA Client' });
  {
    const { ctx, page } = await open();
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    B.google.email = 'Pat@Harbor.test';
    await google(page); await inApp(page); await settle(page, 1200);
    const s = await page.evaluate(() => ({ role: state.role, team: agencyName(), email: AUTH.email }));
    const pats = B.users.filter((x) => x.email === 'pat@harbor.test');
    check('Google finds the login with that email (any case): same login, same team, no second account', pats.length === 1 && s.role === 'director' && /Harbor Homes/.test(s.team) && s.email === 'pat@harbor.test', JSON.stringify([s, pats.length]));
    await ctx.close();
  }

  // ---------------- 4b. v12.67.2: the same waiting line after Sign in with a password ----------------
  {
    const { ctx, page } = await open();
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    await page.fill('#liEmail', 'pat@harbor.test'); await page.fill('#liPw', 'not-the-password'); await page.click('#liGo'); await settle(page, 900);
    const bad = await page.evaluate(() => ({ on: el('login').classList.contains('np-signing'), form: getComputedStyle(el('credBox')).display, err: getComputedStyle(el('liErr')).display !== 'none' }));
    check('a wrong password puts the form back with the reason', !bad.on && bad.form !== 'none' && bad.err, JSON.stringify(bad));
    const slow = async (r) => { await new Promise((z) => setTimeout(z, 1500)); return r.fallback(); };
    await ctx.route(/\/rest\/v1\/rpc\/np_my_org/, slow);
    await page.fill('#liPw', 'Pat-pass-123'); await page.click('#liGo'); await settle(page, 400);
    const w = await page.evaluate(() => ({ on: el('login').classList.contains('np-signing'), say: el('lgWaitT').innerText, form: getComputedStyle(el('credBox')).display }));
    check('after Sign in the card says it is signing you in until the team opens', w.on && /^Signing you in/.test(w.say) && !/Google/.test(w.say) && w.form === 'none', JSON.stringify(w));
    await inApp(page); await ctx.unroute(/\/rest\/v1\/rpc\/np_my_org/, slow);
    check('and the dashboard opens', await page.evaluate(() => el('app').classList.contains('on') && !el('login').classList.contains('np-signing')));
    await ctx.close();
  }

  // ---------------- 5. a Google account with no portal login ----------------
  {
    const { ctx, page } = await open();
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    B.google.email = 'stranger@gmail.test';
    await google(page); await settle(page, 1500);
    const r = await page.evaluate(() => ({ app: el('app').classList.contains('on'), tok: !!sbTok() }));
    check('signing in with a Google account the portal does not know does not open anything', !r.app && !r.tok, JSON.stringify(r));
    const f = await page.evaluate(() => ({ on: el('login').classList.contains('np-signing'), form: getComputedStyle(el('credBox')).display, gbtn: !!(el('liGoogle') && el('liGoogle').offsetParent) }));
    check('the form and the Google button come back with the reason (v12.67.2)', !f.on && f.form !== 'none' && f.gbtn, JSON.stringify(f));
    check('and says how to start a team or join one', /doesn.t have a portal login yet/.test(await err(page)), await err(page));
    await ctx.close();
  }

  // ---------------- 6. joining from an invite with Google ----------------
  const org = B.myOrg(DIR.email);
  B.rows('np_demo_invites').push({ token: 'tok-google-1', org_id: org, email: STF.email, org: DIR.org, name: STF.name, role_title: 'Direct Support Professional', access: 'staff', sid: '' });
  {
    const { ctx, page } = await open();
    await page.goto(PORTAL + '?join=tok-google-1', { waitUntil: 'load' }); await booted(page);
    await page.waitForFunction(() => /Join/.test((el('loginTitle') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    check('the invite page offers Google too, and says to use the invited address', await shown(page, '#liGoogle') && /continue with Google, using the address the invite was sent to/.test(await page.innerText('#loginSub')));
    B.google.email = 'theo.personal@gmail.test';
    await google(page); await settle(page, 1500);
    const w = await page.evaluate(() => ({ app: el('app').classList.contains('on'), tok: !!sbTok(), title: el('loginTitle').textContent }));
    check('with another Google account it does not join, stays on the invite and says which address', !w.app && !w.tok && /Join Lakeside Care/.test(w.title) && /sent to theo@lakeside\.test/.test(await err(page)), JSON.stringify(w) + ' ' + await err(page));
    check('the invite is not used up by that', !(B.rows('np_demo_invites').find((x) => x.token === 'tok-google-1') || {}).used_at);
    B.google.email = STF.email;
    const before = B.authorized.length;
    await google(page);
    check('the invited address is suggested to Google', new URL(B.authorized[before]).searchParams.get('login_hint') === STF.email, B.authorized[before]);
    await page.waitForFunction(() => typeof state !== 'undefined' && state.role === 'staff', null, { timeout: 20000 }).catch(() => {});
    await settle(page, 1500);
    const su = B.users.find((x) => x.email === STF.email);
    const mem = B.members.filter((m) => su && m.user_id === su.id);
    check('with the invited Google account they join Lakeside Care as staff', mem.length === 1 && mem[0].org_id === org && mem[0].role === 'staff', JSON.stringify(mem));
    check('the invite is used up', !!(B.rows('np_demo_invites').find((x) => x.token === 'tok-google-1') || {}).used_at);
    check('they are in the staff view, the address clean', await page.evaluate(() => state.role === 'staff' && el('app').classList.contains('on')) && page.url() === PORTAL, page.url());
    await ctx.close();
  }

  // ---------------- 7. cancelled, refused, and a code this tab did not ask for ----------------
  {
    const { ctx, page } = await open();
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    B.google.error = 'access_denied';
    await google(page); await settle(page, 600);
    check('cancelling at Google comes back to the sign-in page with a plain line', /Google sign-in was cancelled/.test(await err(page)) && page.url() === PORTAL && !(await page.evaluate(() => el('app').classList.contains('on'))), await err(page));
    B.google.error = ''; B.google.block = true; B.google.email = 'newco@gmail.test';
    await page.click('text=Get your team started'); await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'regOrg');
    await page.fill('#regOrg', 'New Co');
    await google(page); await settle(page, 800);
    const r = await page.evaluate(() => ({ org: (el('regOrg') || {}).value, title: el('loginTitle').textContent }));
    check('a new login the database refuses says so, back on Set up a new team with the name kept', /could not set up a new login/.test(await err(page)) && r.org === 'New Co' && /Set up a new team/.test(r.title), JSON.stringify(r) + ' ' + await err(page));
    B.google.block = false;
    await ctx.close();
    const x = await open();
    await x.page.goto(PORTAL + '?code=gc-not-from-this-tab', { waitUntil: 'load' }); await booted(x.page); await settle(x.page, 800);
    const y = await x.page.evaluate(() => ({ app: el('app').classList.contains('on'), tok: !!sbTok(), login: getComputedStyle(el('login')).display !== 'none' }));
    check('a code in the address that this tab did not ask for signs nobody in', !y.app && !y.tok && y.login, JSON.stringify(y));
    await x.ctx.close();
  }

  // ---------------- 8. a phone ----------------
  {
    const { ctx, page } = await H.newPage(env, { rest: B.rest, bucket: errors, viewport: { width: 390, height: 844 } });
    await B.route(ctx);
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    const m = await page.evaluate(() => { const b = el('liGoogle').getBoundingClientRect(); return { w: Math.round(b.width), right: b.right <= innerWidth, h: Math.round(b.height), scroll: document.documentElement.scrollWidth <= innerWidth }; });
    check('on a phone it fits the screen, full width, easy to tap', m.right && m.scroll && m.h >= 44 && m.w > 300, JSON.stringify(m));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await D.ctx.close();
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
