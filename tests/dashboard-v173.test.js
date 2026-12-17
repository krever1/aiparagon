// v173 tests for new-aiparagon-dashboard.html (#1): Connect with Calendly, each teammate's own Calendly.
// Connect with Calendly opens Calendly's sign-in in a small window (or the same tab when windows are blocked);
// Integrations · Calendly Connect (n8n) keeps that login and Integrations · Calendly Proxy then lists that teammate's
// own event types (via 'own'), else the team's token as before (via 'team'). Both answer from stand-ins here;
// oauth-done.html is the page Calendly's sign-in comes back to. The browser never holds a Calendly token.
// Supabase answers from an in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js), so
// nothing reaches Calendly or n8n.
// Usage: node tests/dashboard-v173.test.js   (ONLY=card,poll,errors,tab,mg,team,none,phone)
const path = require('path');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const FX = require('./lib/qa-fixtures');

const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const ONLY = process.env.ONLY || '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/calendly-oauth';
const PROXY = 'https://n8n.aiparagonconsulting.com/webhook/e3-calendly';
const AUTH = 'https://auth.calendly.com/oauth/authorize?client_id=qa&response_type=code&redirect_uri=x&state=qa&code_challenge=qa&code_challenge_method=S256';
const TEAM_TYPES = [{ name: 'Intro call', url: 'https://calendly.com/qa-team/intro', duration: 20, uri: 'https://api.calendly.com/event_types/QA1' }, { name: 'Diagnostic', url: 'https://calendly.com/qa-team/diagnostic', duration: 45, uri: 'https://api.calendly.com/event_types/QA2' }];
const OWN_TYPES = [{ name: 'Pat’s 30 minute chat', url: 'https://calendly.com/pat-qa/30min', duration: 30, uri: 'https://api.calendly.com/event_types/QA9' }];

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  // the stand-ins for Integrations · Calendly Connect and Integrations · Calendly Proxy: S says how they answer
  function stub(S) {
    return (u, method, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u.startsWith(HOOK)) {
        S.calls.push(b.action);
        if (S.off) return { status: 404, body: { code: 404, message: 'The requested webhook is not registered.' } };
        if (b.action === 'start') { S.start = b; if (S.notSetUp) return { body: { ok: false, code: 'not_set_up', message: 'Connect with Calendly is not set up yet.' } }; return { body: { ok: true, url: S.badUrl || AUTH } }; }
        if (b.action === 'status') return { body: { ok: true, set_up: true, connected: S.connected, name: S.connected ? 'Pat QA' : '', since: S.connected ? S.since : 0 } };
        if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
        return { body: { ok: false, code: 'bad_request' } };
      }
      if (u.startsWith(PROXY)) {
        S.proxy.push(b);
        if (b.action === 'connect') { S.team = true; return { body: { ok: true, connected: true } }; }
        if (b.action === 'disconnect') { S.team = false; return { body: { ok: true, connected: false } }; }
        if (S.reconnect) return { body: { ok: false, code: 'calendly_reconnect', message: 'Your Calendly connection stopped working. Connect Calendly again.' } };
        if (S.connected) return { body: { ok: true, connected: true, via: 'own', team: S.team, user: { name: 'Pat QA' }, types: OWN_TYPES } };
        if (S.team) return { body: { ok: true, connected: true, via: 'team', team: true, user: { name: 'QA Team' }, types: TEAM_TYPES } };
        return { body: { ok: true, connected: false, via: 'team', team: false, types: [] } };
      }
      return null;
    };
  }
  async function open(addr, S, opts) {
    opts = opts || {};
    const t = FX.tables();
    t.offers = [{ id: '00000000-0000-4000-8000-0000000000o1', name: 'AI Readiness Scorecard', price: 0, action: 'call', is_default: true, archived: false, created_at: '2026-07-23T18:10:34Z' }];
    const store = makeStore(t);
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    await ctx.route('https://auth.calendly.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Calendly sign-in (stand-in)</title><h1>Calendly sign-in (stand-in)</h1>' }));
    await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const m = document.getElementById('toastMsg'); if (m) new MutationObserver(() => { (window.__qaToasts = window.__qaToasts || []).push(m.textContent); }).observe(m, { childList: true, characterData: true, subtree: true }); }); });
    if (opts.noPopup) await ctx.addInitScript(() => { window.open = function () { return null; }; });
    await page.setViewportSize({ width: opts.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await keepToasts(page);
    await page.waitForTimeout(1400);
    return { ctx, page, store };
  }
  const keepToasts = (page) => page.evaluate(() => { if (window.__qaToastWrap) return; window.__qaToastWrap = 1; window.__qaToasts = window.__qaToasts || []; const t = toast; toast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; if (typeof nwToast === 'function') { const n = nwToast; nwToast = function (m) { window.__qaToasts.push(String(m)); return n.apply(this, arguments); }; } });
  const fresh = () => ({ calls: [], proxy: [], connected: false, team: true, since: 1796000000000, start: null });
  const card = (page) => page.locator('.ap-int-card[data-k="calendly"]');
  const toast = (page) => page.evaluate(() => (window.__qaToasts || []).join(' | '));
  const gone = (id) => { const m = document.getElementById(id); return !m || getComputedStyle(m).display === 'none' || !m.getClientRects().length; };
  const finish = (pop, extra) => pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=calendly' + (extra || '&ok=1'));
  const meta = (page) => card(page).locator('.meta').textContent();
  const waitMeta = (page, re) => page.waitForFunction((s) => new RegExp(s).test((document.querySelector('.ap-int-card[data-k="calendly"] .meta') || {}).textContent || ''), re.source, { timeout: 8000 }).catch(() => {});

  // 1. Integrations: the Calendly card shows yours and the team's; Connect with Calendly in a window; Disconnect
  if (want('card')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team/);
    const m1 = await meta(page);
    check('Card: yours not connected, the team token as the team line, its event types', /Yours\s*Not connected\. Sign in with Calendly to use your own event types\./.test(m1) && /Team\s*Connected as QA Team · kept in n8n/.test(m1) && /Event types\s*2 event types in the team’s Calendly/.test(m1), m1);
    const btns = await card(page).locator('.acts button').allTextContents();
    check('Card: Team connected, with Connect Calendly, Make a book-a-call campaign, Change team token, Remove team token', /Team connected/.test(await card(page).locator('.st').textContent()) && btns.join('|') === 'Connect Calendly|Make a book-a-call campaign|Change team token|Remove team token', btns.join('|'));
    check('Card: no Disconnect while yours isn’t connected', await card(page).locator('.v173-dis').count() === 0);
    await card(page).locator('button', { hasText: 'Connect Calendly' }).click(); await page.waitForTimeout(300);
    const go = page.locator('#v172C .v172-go');
    check('Pop-up: Connect Calendly, with Connect with Calendly as its button', /^Connect Calendly$/.test((await page.locator('#v172C .ap-m89h').textContent()).trim()) && /Connect with Calendly/.test(await go.textContent()));
    check('Pop-up: says it is your own Calendly and to click Authorize', /your own Calendly/.test(await page.locator('#v172C .v167-how').textContent()) && /Authorize/.test(await page.locator('#v172C .v167-how').textContent()));
    check('Pop-up: the button has the keyboard', await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('v172-go')));
    const [pop] = await Promise.all([page.waitForEvent('popup'), go.click()]);
    await pop.waitForURL(/auth\.calendly\.com\/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    check('Click: a window opens on Calendly’s own sign-in', /auth\.calendly\.com\/oauth\/authorize/.test(pop.url()), pop.url());
    check('Click: start asks n8n with where to come back (popup mode, this page as back)', S.start && /^https:\/\/aiparagon\.vercel\.app\/oauth-done\.html\?mode=popup&back=/.test(S.start.return_to) && decodeURIComponent(S.start.return_to).includes(BASE + '/dashboard/integrations'), S.start && S.start.return_to);
    check('Waiting: the button says Waiting for Calendly, with Cancel, and Authorize', /Waiting for Calendly/.test(await go.textContent()) && await page.locator('#v172C .v167-cancel').isVisible() && /click Authorize/.test(await page.locator('#v172C .v167-how').textContent()));
    S.connected = true;
    const t0 = Date.now();
    await finish(pop);
    await page.waitForFunction(() => !V173C.w.on, null, { timeout: 8000 }).catch(() => {});
    check('Return page message: the dashboard finishes at once (under 3 s, not the 4 s poll)', Date.now() - t0 < 3000, String(Date.now() - t0));
    await page.waitForFunction(gone, 'v172C', { timeout: 5000 }).catch(() => {});
    check('Done: the connect window is gone', await page.evaluate(gone, 'v172C'));
    check('Done: says Calendly connected as the teammate', /Calendly connected as Pat QA\./.test(await toast(page)), await toast(page));
    await waitMeta(page, /Yours\s*Connected/);
    const m2 = await meta(page);
    check('Card: yours connected, the team token as the fallback, your own event types', /Yours\s*Connected as Pat QA · your own Calendly, on any computer/.test(m2) && /Team\s*Token set · used when yours isn’t · kept in n8n/.test(m2) && /Event types\s*1 event type in your Calendly/.test(m2), m2);
    check('Card: Connected, with Disconnect, no Connect Calendly', /^Connected$/.test((await card(page).locator('.st').textContent()).trim()) && await card(page).locator('.v173-dis').count() === 1 && await card(page).locator('button', { hasText: 'Connect Calendly' }).count() === 0);
    check('Nothing about Calendly’s login is kept in this browser', await page.evaluate(() => !Object.keys(localStorage).concat(Object.keys(sessionStorage)).some((k) => /calendly|v173/i.test(k))));
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v173-dis').click();
    await waitMeta(page, /Yours\s*Not connected/);
    check('Disconnect: asks first (back to the team token, on every computer)', /Disconnect your Calendly\?/.test(dlg) && /team’s Calendly token/.test(dlg) && /every computer/.test(dlg), dlg);
    check('Disconnect: n8n is told, the card is back on the team’s event types with Connect Calendly', S.calls.includes('disconnect') && /2 event types in the team’s Calendly/.test(await meta(page)) && await card(page).locator('button', { hasText: 'Connect Calendly' }).count() === 1, await meta(page));
    check('Disconnect: never touches the team token', !S.proxy.some((b) => b.action === 'disconnect') && S.team);
    await ctx.close();
  }

  // 2. The return page's message is lost: the 4-second check finishes it
  if (want('poll')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v173Connect()); await page.waitForTimeout(300);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    S.connected = true;
    await pop.close();
    await page.waitForFunction(() => !V173C.w.on, null, { timeout: 9000 }).catch(() => {});
    check('No message: the 4-second check sees the login and finishes', !(await page.evaluate(() => V173C.w.on)) && /Calendly connected as Pat QA/.test(await toast(page)), await toast(page));
    check('Fathom’s connect is not touched by it', await page.evaluate(() => !V172F.conn && !V172F.w.on));
    await ctx.close();
  }

  // 3. Refused, not set up, switched off, an address that is not Calendly's, Cancel, a Fathom message ignored
  if (want('errors')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v173Connect()); await page.waitForTimeout(300);
    const err = () => page.locator('#v172C .v143-err').textContent();
    let [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    // a message for another provider is ignored
    await pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&provider=fathom&ok=1');
    await page.waitForTimeout(1200);
    check('A return message for Fathom does not finish Calendly’s wait', await page.evaluate(() => V173C.w.on));
    if (!pop.isClosed()) await pop.close();
    await page.locator('#v172C .v167-cancel').click().catch(() => {}); await page.waitForTimeout(200);
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await finish(pop, '&error=denied');
    await page.waitForFunction(() => !V173C.w.on, null, { timeout: 8000 }).catch(() => {});
    check('Denied in Calendly: says nothing was changed, the button is back', /You chose not to connect Calendly\. Nothing was changed\./.test(await err()) && /^Connect with Calendly$/.test((await page.locator('#v172C .v172-go').textContent()).trim()), await err());
    if (!pop.isClosed()) await pop.close();
    S.notSetUp = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /isn’t set up/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Not set up: says so and that the team token still works; the window it opened is closed', /Connect with Calendly isn’t set up yet\. The team’s Calendly token still works for now\./.test(await err()) && pop.isClosed(), await err());
    S.notSetUp = false; S.off = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /switched off|not registered/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Switched off in n8n: names the workflow', /Integrations · Calendly Connect/.test(await err()), await err());
    S.off = false; S.badUrl = 'https://calendly.com.evil.example/oauth/authorize?x=1';
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /Couldn’t start/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('An address that is not Calendly’s sign-in is never opened', /Couldn’t start the Calendly sign-in/.test(await err()) && pop.isClosed(), await err());
    S.badUrl = null;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await page.locator('#v172C .v167-cancel').click(); await page.waitForTimeout(300);
    check('Cancel: closes Calendly’s window, stops waiting, the button is back', pop.isClosed() && !(await page.evaluate(() => V173C.w.on)) && /^Connect with Calendly$/.test((await page.locator('#v172C .v172-go').textContent()).trim()));
    await ctx.close();
  }

  // 4. Windows blocked: the same tab goes to Calendly and comes back with ?ap_oauth=calendly
  if (want('tab')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { noPopup: true });
    await page.evaluate(() => v173Connect()); await page.waitForTimeout(300);
    await page.locator('#v172C .v172-go').click();
    await page.waitForURL(/auth\.calendly\.com\/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    check('No window: this tab goes to Calendly’s sign-in', /auth\.calendly\.com\/oauth\/authorize/.test(page.url()), page.url());
    check('No window: start asked for tab mode, back to this page', S.start && /mode=tab&back=/.test(S.start.return_to), S.start && S.start.return_to);
    S.connected = true;
    await page.goto(BASE + '/oauth-done.html?mode=tab&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=calendly&ok=1');
    await page.waitForURL(/\/dashboard\/integrations/, { timeout: 8000 }).catch(() => {});
    await H.settled(page, 'app'); await keepToasts(page); await page.waitForTimeout(1800);
    check('Back in the tab: the address is clean again', !/ap_oauth|ok=1/.test(page.url()), page.url());
    check('Back in the tab: says Calendly connected as the teammate, nothing about Fathom', /Calendly connected as Pat QA/.test(await toast(page)) && !/Fathom|Notion|Asana/.test(await toast(page)), await toast(page));
    await waitMeta(page, /Yours\s*Connected/);
    check('Back in the tab: the card shows yours connected', /Yours\s*Connected as Pat QA/.test(await meta(page)), await meta(page));
    await ctx.close();
    const p2 = await browser.newPage();
    await p2.goto(BASE + '/oauth-done.html?mode=popup&provider=calendly&ok=1');
    check('Return page: says Calendly is connected', /Calendly is connected/.test(await p2.textContent('h1')), await p2.textContent('h1'));
    await p2.goto(BASE + '/oauth-done.html?mode=popup&provider=calendly&error=denied');
    check('Return page: a refusal names Calendly', /You chose not to connect Calendly/.test(await p2.textContent('#m')), await p2.textContent('#m'));
    await p2.close();
  }

  // 5. Marketing Generation's booking link: whose event types, and your own offered
  const cal = (page) => page.evaluate(() => { const u = document.getElementById('v113CalUrl'); const f = u && u.closest('.v113-q'); return f ? f.innerText : ''; });
  const openStep = async (page) => {
    await page.waitForSelector('#v121Plan_mg .v121-st[data-i="3"] .v121-sth', { timeout: 15000 }).catch(() => {});
    await page.click('#v121Plan_mg .v121-st[data-i="3"] .v121-sth').catch(() => {});
    await page.waitForFunction(() => !!document.getElementById('v113CalUrl') && V113.cal.st !== null, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
  };
  if (want('mg')) {
    const S = fresh();
    let { ctx, page } = await open('/dashboard/marketing-generation', S);
    await openStep(page);
    let t = await cal(page);
    let opts = await page.evaluate(() => { const s = document.getElementById('v113CalSel'); return s ? [...s.options].map((o) => o.textContent).join('|') : ''; });
    check('Team token: the booking link says from the team’s Calendly and lists its event types', /from the team’s Calendly/.test(t) && /Intro call · 20 min/.test(opts) && /Diagnostic · 45 min/.test(opts), t + ' :: ' + opts);
    check('Team token: offers Use your own Calendly', /These are the team’s event types\./.test(t) && await page.locator('.v173-src button', { hasText: 'Use your own Calendly' }).count() >= 1, t);
    await page.locator('.v173-src button', { hasText: 'Use your own Calendly' }).first().click(); await page.waitForTimeout(300);
    check('Use your own Calendly opens the connect window', await page.locator('#v172C .v172-go').isVisible());
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    S.connected = true;
    await finish(pop);
    await page.waitForFunction(() => /from your Calendly/.test(((document.getElementById('v113CalUrl') || {}).closest || (() => null)).call(document.getElementById('v113CalUrl'), '.v113-q') ? document.getElementById('v113CalUrl').closest('.v113-q').innerText : ''), null, { timeout: 9000 }).catch(() => {});
    t = await cal(page);
    opts = await page.evaluate(() => { const s = document.getElementById('v113CalSel'); return s ? [...s.options].map((o) => o.textContent).join('|') : ''; });
    check('After connecting: the booking link is from your Calendly, with your own event types, no Use your own', /from your Calendly/.test(t) && /Pat’s 30 minute chat · 30 min/.test(opts) && !/Intro call/.test(opts) && !/Use your own Calendly/.test(t), t + ' :: ' + opts);
    await page.selectOption('#v113CalSel', 'https://calendly.com/pat-qa/30min');
    check('Picking your own event type keeps it as the booking link', await page.evaluate(() => V113.mg.cal && V113.mg.cal.url === 'https://calendly.com/pat-qa/30min'));
    await ctx.close();
    // nobody connected: Connect your Calendly, here
    const S2 = fresh(); S2.team = false;
    ({ ctx, page } = await open('/dashboard/marketing-generation', S2));
    await openStep(page);
    t = await cal(page);
    check('Nothing connected: says Calendly is not connected, with Connect your Calendly in place', /Calendly is not connected\./.test(t) && /Connect your Calendly/.test(t) && !/Connect it on Integrations/.test(t), t);
    await page.locator('.v113-q button', { hasText: 'Connect your Calendly' }).first().click(); await page.waitForTimeout(300);
    check('Connect your Calendly opens the connect window on this page', await page.locator('#v172C .v172-go').isVisible() && /marketing-generation/.test(page.url()));
    await ctx.close();
    // your own login stopped working
    const S3 = fresh(); S3.reconnect = true;
    ({ ctx, page } = await open('/dashboard/marketing-generation', S3));
    await openStep(page);
    t = await cal(page);
    check('Login stopped working: says so in the proxy’s words, with Connect Calendly again', /Your Calendly connection stopped working\. Connect Calendly again\./.test(t) && /Connect Calendly again/.test(await page.locator('.v113-q button', { hasText: 'Connect Calendly again' }).first().textContent().catch(() => '')), t);
    await ctx.close();
  }

  // 6. The team token: its window says it is the team's; Remove team token asks in its own words
  if (want('team')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team/);
    await card(page).locator('button', { hasText: 'Change team token' }).click(); await page.waitForTimeout(300);
    const h = await page.locator('#v113IntM h2').textContent();
    const body = await page.locator('#v113IntM .nw-m-body').innerText();
    check('Team token window: titled The team’s Calendly token, says who it is for', /The team’s Calendly token/.test(h) && /Used for anyone who hasn’t connected their own Calendly/.test(body) && /Personal access token/.test(body), h + ' :: ' + body.slice(0, 300));
    await page.fill('#v113IntKey', 'qa-calendly-token');
    await page.click('#v113IntGo'); await page.waitForTimeout(900);
    const ck = S.proxy.filter((b) => b.action === 'connect').pop();
    check('Saving the team token sends it to the proxy, not to Calendly Connect', ck && ck.key === 'qa-calendly-token' && !S.calls.includes('connect'), JSON.stringify(ck));
    check('The team token is not kept in the browser', await page.evaluate(() => JSON.stringify(localStorage).indexOf('qa-calendly-token') < 0 && JSON.stringify(sessionStorage).indexOf('qa-calendly-token') < 0));
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v173-tdis').click();
    await waitMeta(page, /No team token/);
    check('Remove team token: asks in its own words, then the proxy drops it', /Remove the team’s Calendly token\?/.test(dlg) && S.proxy.some((b) => b.action === 'disconnect') && !S.calls.includes('disconnect'), dlg);
    const m = await meta(page);
    check('After removing: Team says No team token, the card is Not connected with Add a team token', /Team\s*No team token/.test(m) && /Not connected/.test(await card(page).locator('.st').textContent()) && await card(page).locator('button', { hasText: 'Add a team token' }).count() === 1 && await card(page).locator('.v173-tdis').count() === 0, m);
    await ctx.close();
  }

  // 7. Nothing at all and the workflow switched off, plus the In use tile
  if (want('none')) {
    const S = fresh(); S.team = false;
    let { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team/);
    const m = await meta(page);
    const btns = await card(page).locator('.acts button').allTextContents();
    check('Nothing connected: Not connected, both lines say so, Connect Calendly and Add a team token only', /Not connected/.test(await card(page).locator('.st').textContent()) && /Yours\s*Not connected/.test(m) && /Team\s*No team token/.test(m) && btns.join('|') === 'Connect Calendly|Add a team token', btns.join('|') + ' :: ' + m);
    await ctx.close();
    const S2 = fresh(); S2.connected = true; S2.team = false;
    ({ ctx, page } = await open('/dashboard/integrations', S2));
    await waitMeta(page, /Yours\s*Connected/);
    const m2 = await meta(page);
    check('Yours only (no team token): Connected, the team line says No team token, Disconnect offered', /^Connected$/.test((await card(page).locator('.st').textContent()).trim()) && /Team\s*No team token/.test(m2) && await card(page).locator('.v173-dis').count() === 1, m2);
    const strip = await page.evaluate(() => (document.getElementById('apStrip') || {}).textContent || '');
    check('Yours only counts as a working connection on the In use tile', /of \d+ connections/.test(strip) && await page.evaluate(() => v113IntState('calendly').ok), strip.slice(0, 160));
    await ctx.close();
  }

  // 8. On a phone the card and the connect pop-up fit
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { width: 390 });
    await waitMeta(page, /Team/);
    const c = await card(page).boundingBox();
    check('Phone: the Calendly card fits', c && c.x >= 0 && c.x + c.width <= 390, JSON.stringify(c));
    await page.evaluate(() => v173Connect()); await page.waitForTimeout(400);
    const fit = await page.evaluate(() => { const b = document.querySelector('#v172C .v172-go'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth, h: r.height }; });
    check('Phone: the pop-up and its button fit, no sideways scroll, a 44px target', !fit.over && fit.right <= fit.w && fit.h >= 44, JSON.stringify(fit));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
