// v170 tests for new-aiparagon-dashboard.html (#1): Continue with Google, and a sign-in form password managers can read.
// Dec 8: Erica could not sign in with the password her password manager had saved (the sign-in screen was loose fields,
// not a form, and her new password had been set on the other dashboard's site), and Kaeser asked for Google sign-in.
// Supabase and Google are stubbed; nothing leaves the machine. The accounts and tokens below exist only here.
// Usage: node tests/dashboard-v170.test.js
const path = require('path');
const H = require('./lib/dashboard-harness');

const ROOT = path.resolve(__dirname, '..');
const SB = 'https://lesyptuwllcgajdxzjje.supabase.co';
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });

// Supabase's Google sign-in: settings say whether it is on; authorize sends the browser back to redirect_to with
// `back` (a hash or a query), as Supabase does once Google has answered. `who` is the account /user answers.
async function google(ctx, o) {
  const seen = { authorize: [], logout: 0 };
  await ctx.route(SB + '/auth/v1/settings*', (r) => json(r, 200, { external: { email: true, google: o.on !== false }, disable_signup: false }));
  await ctx.route(SB + '/auth/v1/authorize*', (r) => {
    const u = new URL(r.request().url());
    seen.authorize.push(u);
    const to = u.searchParams.get('redirect_to');
    return r.fulfill({ status: 302, headers: { location: to + (o.back || '') } });
  });
  if (o.who) await ctx.route(SB + '/auth/v1/user*', (r) => json(r, 200, o.who));
  await ctx.route(SB + '/auth/v1/logout*', (r) => { seen.logout++; return r.fulfill({ status: 204, headers: cors }); });
  return seen;
}
const TOKENS = '#access_token=g-access.qa&expires_at=1900000000&expires_in=3600&provider_token=ya29.qa&refresh_token=g-refresh-qa&token_type=bearer';
const appOn = (page) => page.evaluate(() => !document.getElementById('view-app').classList.contains('hidden'));
const loginMsg = (page) => page.evaluate(() => (document.getElementById('apAuthErr') || {}).textContent || '');
const stored = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('ap.session.v1') || 'null'); } catch (e) { return 'bad'; } });

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  // 1. the sign-in screen is a form a password manager can read, and it still signs in once per Enter or click
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    const tokenPosts = [];
    page.on('request', (r) => { if (r.url().startsWith(SB + '/auth/v1/token') && r.method() === 'POST') tokenPosts.push(r.url()); });
    await page.goto(BASE + '/dashboard/login');
    await H.settled(page, 'login');
    const f = await page.evaluate(() => {
      const e = document.getElementById('apEmail'), p = document.getElementById('apPw'), fm = document.getElementById('apAuthForm');
      return { inForm: !!(fm && fm.tagName === 'FORM' && fm.contains(e) && fm.contains(p)), method: fm && fm.getAttribute('method'),
        eName: e.name, eAc: e.getAttribute('autocomplete'), pName: p.name, pAc: p.getAttribute('autocomplete'),
        btn: document.getElementById('apAuthBtn').type, forgot: document.getElementById('apForgot').type,
        forgotOut: !!(fm && !fm.contains(document.getElementById('apForgot'))) };
    });
    check('the email and password sit in one form (method post)', f.inForm && f.method === 'post', JSON.stringify(f));
    check('the email is the form’s username (name email, autocomplete username)', f.eName === 'email' && f.eAc === 'username', f.eName + ' ' + f.eAc);
    check('the password is named and marked current-password', f.pName === 'password' && f.pAc === 'current-password', f.pName + ' ' + f.pAc);
    check('Sign in submits the form; Forgot your password? does not', f.btn === 'submit' && f.forgot === 'button' && f.forgotOut);
    await page.fill('#apEmail', H.USER.email);
    await page.fill('#apPw', 'wrong-password');
    await page.press('#apPw', 'Enter');
    await page.waitForFunction(() => /not right/.test((document.getElementById('apAuthErr') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    check('Enter in the password sends one sign-in, not two', tokenPosts.length === 1, tokenPosts.length + ' sent');
    check('a wrong password still says so', /That email or password is not right\./.test(await loginMsg(page)));
    check('the page did not reload on submit', page.url() === BASE + '/dashboard/login', page.url());
    await page.fill('#apPw', 'qa-password-1');
    await page.click('#apAuthBtn');
    await H.settled(page, 'app');
    check('a right password signs in, as before', await appOn(page));
    check('  with one more sign-in request', tokenPosts.length === 2, tokenPosts.length + ' sent');
    await ctx.close();
  }

  // 2. Continue with Google while Supabase has it switched off: said, and nothing leaves the page
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    const seen = await google(ctx, { on: false });
    await page.goto(BASE + '/dashboard/login');
    await H.settled(page, 'login');
    check('the sign-in screen has Continue with Google', await page.isVisible('#apGoogle') && /Continue with Google/.test(await page.innerText('#apGoogle')));
    await page.click('#apGoogle');
    await page.waitForFunction(() => /switched on/.test((document.getElementById('apAuthErr') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    check('switched off: it says Google sign-in isn’t on yet', /Google sign-in isn’t switched on yet/.test(await loginMsg(page)), await loginMsg(page));
    check('  and goes nowhere', seen.authorize.length === 0 && page.url() === BASE + '/dashboard/login', page.url());
    check('  and the button works again', await page.isEnabled('#apGoogle'));
    await ctx.close();
  }

  // 3. Continue with Google: off to Supabase's Google sign-in and back signed in, the tokens out of the address
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    const seen = await google(ctx, { back: TOKENS });
    await page.goto(BASE + '/dashboard/login');
    await H.settled(page, 'login');
    await page.click('#apGoogle');
    await H.settled(page, 'app');
    const a = seen.authorize[0];
    check('it asks Supabase for Google', !!a && a.searchParams.get('provider') === 'google', a && a.search);
    check('  to come back to the dashboard (not its sign-in screen)', !!a && a.searchParams.get('redirect_to') === BASE + '/dashboard', a && a.searchParams.get('redirect_to'));
    check('  with Google’s account chooser', !!a && a.searchParams.get('prompt') === 'select_account');
    check('back from Google, the dashboard opens', await appOn(page));
    check('  the tokens are gone from the address', !/access_token|refresh_token/.test(page.url()), page.url());
    const s = await stored(page);
    check('  the session is kept like a password sign-in’s (who it is, no Google mark left)', s && s.refresh_token === 'g-refresh-qa' && s.user && s.user.email === H.USER.email && !s.via, JSON.stringify(s).slice(0, 160));
    await page.reload();
    await H.settled(page, 'app');
    check('  and a reload resumes it', await appOn(page));
    await ctx.close();
  }

  // 4. a page asked for while signed out opens after Google too
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    const seen = await google(ctx, { back: TOKENS });
    await page.goto(BASE + '/dashboard/approvals');
    await H.settled(page, 'login');
    await page.click('#apGoogle');
    await H.settled(page, 'app');
    const a = seen.authorize[0];
    check('from /dashboard/approvals it comes back there', !!a && a.searchParams.get('redirect_to') === BASE + '/dashboard/approvals', a && a.searchParams.get('redirect_to'));
    await page.waitForTimeout(600);
    check('  and opens Approvals', /\/dashboard\/approvals$/.test(new URL(page.url()).pathname) && await page.evaluate(() => apCurrentView() === 'approvals'), page.url());
    await ctx.close();
  }

  // 5. a Google account outside the team is signed out again, with why
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    const seen = await google(ctx, { back: TOKENS, who: { id: '00000000-0000-4000-8000-0000000000aa', email: 'someone@gmail.com', user_metadata: {} } });
    await page.goto(BASE + '/dashboard/login');
    await H.settled(page, 'login');
    await page.click('#apGoogle');
    await H.settled(page, 'login');
    await page.waitForTimeout(400);
    check('an outside Google account does not get in', !(await appOn(page)));
    check('  it is told why', /Google sign-in is for @aiparagonconsulting\.com accounts\. someone@gmail\.com isn’t one\./.test(await loginMsg(page)), await loginMsg(page));
    check('  its session is ended at Supabase and dropped here', seen.logout === 1 && (await stored(page)) === null, seen.logout + ' ' + JSON.stringify(await stored(page)));
    check('  the sign-in screen is visible (no loading screen left over)', await page.evaluate(() => !document.documentElement.classList.contains('ap-resume')));
    check('  the address is the sign-in screen’s', new URL(page.url()).pathname === '/dashboard/login', page.url());
    await ctx.close();
  }

  // 6. errors back from Google or Supabase are said in plain words
  for (const [label, back, want] of [
    ['cancelled at Google', '#error=access_denied&error_code=access_denied&error_description=The+user+denied+the+request', /^Google sign-in was cancelled\.$/],
    ['refused by the team gate (a new account outside the team)', '#error=server_error&error_code=unexpected_failure&error_description=Database+error+saving+new+user', /^Google sign-in is for @aiparagonconsulting\.com accounts\. Pick your work account\.$/],
    ['an error in the query string', '?error=server_error&error_description=Something+odd', /^Google sign-in didn’t work: Something odd$/],
  ]) {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    await google(ctx, { back });
    await page.goto(BASE + '/dashboard/login');
    await H.settled(page, 'login');
    await page.click('#apGoogle');
    await page.waitForFunction(() => ((document.getElementById('apAuthErr') || {}).textContent || '').length > 0, null, { timeout: 8000 }).catch(() => {});
    check(label + ': said on the sign-in screen', want.test(await loginMsg(page)), await loginMsg(page));
    check('  not signed in, and the error is out of the address', !(await appOn(page)) && !/error/.test(page.url()), page.url());
    await ctx.close();
  }

  // 7. tokens in a link this browser did not ask for never sign anyone in, and leave the address
  for (const [label, go] of [['a link with someone’s tokens', null], ['a Google sign-in started over 10 minutes ago', 11 * 60 * 1000]]) {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    await google(ctx, {});
    if (go) await ctx.addInitScript((ms) => { try { if (!sessionStorage.getItem('qa.go')) { sessionStorage.setItem('ap.v170.go', String(Date.now() - ms)); sessionStorage.setItem('qa.go', '1'); } } catch (e) {} }, go);
    await page.goto(BASE + '/dashboard' + TOKENS);
    await H.settled(page, 'login');
    check(label + ': not signed in', !(await appOn(page)) && (await stored(page)) === null);
    check('  the tokens are gone from the address', !/access_token/.test(page.url()), page.url());
    await ctx.close();
  }

  // 8. the password reset link still goes on to the reset page (v140), and a plain signed-in visit is untouched
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    await ctx.route('https://aiparagon-dashboard.vercel.app/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>Set a new password</title>' }));
    const hash = '#access_token=aaa.bbb.ccc&expires_in=3600&refresh_token=rrr&token_type=bearer&type=recovery';
    await page.goto(BASE + '/dashboard' + hash);
    await page.waitForURL(/aiparagon-dashboard\.vercel\.app/, { timeout: 8000 }).catch(() => {});
    check('a reset link still goes on to the reset page', page.url() === 'https://aiparagon-dashboard.vercel.app/auth/reset' + hash, page.url().slice(0, 100));
    await ctx.close();
  }
  {
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, bucket: errors });
    await page.goto(BASE + '/dashboard/today');
    await H.settled(page, 'app');
    check('a saved session still opens the dashboard', await appOn(page));
    await ctx.close();
  }

  // 9. on a phone the button fits
  {
    const { ctx, page } = await H.newPage(browser, BASE, { bucket: errors });
    await page.setViewportSize({ width: 375, height: 760 });
    await page.goto(BASE + '/dashboard/login');
    await H.settled(page, 'login');
    const m = await page.evaluate(() => { const b = document.getElementById('apGoogle').getBoundingClientRect(); return { l: b.left, r: b.right, h: b.height, sw: document.documentElement.scrollWidth }; });
    check('on a phone Continue with Google fits the screen', m.l >= 0 && m.r <= 375 && m.h >= 40 && m.sw <= 375, JSON.stringify(m));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
