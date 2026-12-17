// v172 tests for new-aiparagon-dashboard.html (#1): Connect with Fathom, each teammate's own Fathom.
// Connect with Fathom opens Fathom's sign-in in a small window (or the same tab when windows are blocked);
// Integrations · Fathom Connect (n8n) keeps that login and Dashboard · Fathom Proxy then reads that teammate's own
// recordings (its status says via 'own'), else the team's API key as before. Both answer from stand-ins here;
// oauth-done.html is the page Fathom's sign-in comes back to. The browser never holds a Fathom token.
// Supabase answers from an in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js), so
// nothing reaches Fathom or n8n.
// Usage: node tests/dashboard-v172.test.js   (ONLY=card,poll,errors,tab,calls,setup,modal,phone)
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
const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/fathom-oauth';
const PROXY = 'https://n8n.aiparagonconsulting.com/webhook/fathom-proxy';
const AUTH = 'https://fathom.video/external/v1/oauth2/authorize?client_id=qa&redirect_uri=x&scope=public_api&state=qa&response_type=code';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  // the stand-ins for Integrations · Fathom Connect and Dashboard · Fathom Proxy: S says how they answer
  function stub(S) {
    return (u, method, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u.startsWith(HOOK)) {
        S.calls.push(b.action);
        if (S.off) return { status: 404, body: { code: 404, message: 'The requested webhook is not registered.' } };
        if (b.action === 'start') { S.start = b; if (S.notSetUp) return { body: { ok: false, code: 'not_set_up', message: 'Connect with Fathom is not set up yet.' } }; return { body: { ok: true, url: S.badUrl || AUTH } }; }
        if (b.action === 'status') return { body: { ok: true, set_up: true, connected: S.connected, name: S.connected ? 'Pat QA' : '', since: S.connected ? S.since : 0 } };
        if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
        return { body: { ok: false, code: 'bad_request' } };
      }
      if (u.startsWith(PROXY)) {
        S.proxy.push(b.action);
        const conn = S.connected || S.team;
        if (b.action === 'status') return { body: conn ? { ok: true, connected: true, hint: S.team ? 'ab12' : undefined, via: S.connected ? 'own' : 'team', team: S.team, updated_by: S.team ? 'kaeser@aiparagonconsulting.com' : undefined } : { ok: false, code: 'not_connected', message: 'Fathom is not connected yet.' } };
        if (b.action === 'list') return { body: { ok: true, items: [] } };
        if (b.action === 'access') return { body: { ok: true, access: {} } };
        return { body: { ok: true } };
      }
      return null;
    };
  }
  async function open(addr, S, opts) {
    opts = opts || {};
    const store = makeStore(opts.tables || FX.tables());
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    await ctx.route('https://fathom.video/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Fathom sign-in (stand-in)</title><h1>Fathom sign-in (stand-in)</h1>' }));
    await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const m = document.getElementById('toastMsg'); if (m) new MutationObserver(() => { (window.__qaToasts = window.__qaToasts || []).push(m.textContent); }).observe(m, { childList: true, characterData: true, subtree: true }); }); });
    if (opts.noPopup) await ctx.addInitScript(() => { window.open = function () { return null; }; });
    await page.setViewportSize({ width: opts.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await keepToasts(page);
    await page.waitForTimeout(1200);
    return { ctx, page, store };
  }
  const keepToasts = (page) => page.evaluate(() => { if (window.__qaToastWrap) return; window.__qaToastWrap = 1; window.__qaToasts = window.__qaToasts || []; const t = toast; toast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; });
  const fresh = () => ({ calls: [], proxy: [], connected: false, team: true, since: 1796000000000, start: null });
  const card = (page) => page.locator('.ap-int-card[data-k="calls"]');
  const toast = (page) => page.evaluate(() => (window.__qaToasts || []).join(' | '));
  const gone = (id) => { const m = document.getElementById(id); return !m || getComputedStyle(m).display === 'none' || !m.getClientRects().length; };
  const finish = (pop, extra) => pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=fathom' + (extra || '&ok=1'));

  // 1. Integrations: the Fathom card shows yours and the team's; Connect with Fathom in a window; Disconnect
  if (want('card')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    const meta = () => card(page).locator('.meta').textContent();
    const m1 = await meta();
    check('Card: yours not connected, the team key as the team line, post-call actions kept', /Yours\s*Not connected\. Sign in with Fathom to see your own recordings\./.test(m1) && /Team\s*Key ending ab12/.test(m1) && /kept in n8n/.test(m1) && /Calls\s*Post-call actions/.test(m1), m1);
    check('Card: status Team connected, with Connect Fathom, Open calls and Manage team key', /Team connected/.test(await card(page).locator('.st').textContent()) && await card(page).locator('button', { hasText: 'Connect Fathom' }).count() === 1 && await card(page).locator('button', { hasText: 'Open calls' }).count() === 1 && await card(page).locator('button', { hasText: 'Manage team key' }).count() === 1);
    check('Card: no Disconnect while yours isn’t connected (the team key is managed in its window)', await card(page).locator('.v172-dis').count() === 0 && await card(page).locator('.v167-ftdis').count() === 0);
    await card(page).locator('button', { hasText: 'Connect Fathom' }).click(); await page.waitForTimeout(300);
    const go = page.locator('#v172C .v172-go');
    check('Pop-up: Connect Fathom, with Connect with Fathom as its button', /^Connect Fathom$/.test((await page.locator('#v172C .ap-m89h').textContent()).trim()) && /Connect with Fathom/.test(await go.textContent()));
    check('Pop-up: says it is your own Fathom and to click Allow', /your own Fathom/.test(await page.locator('#v172C .v167-how').textContent()) && /Allow/.test(await page.locator('#v172C .v167-how').textContent()));
    check('Pop-up: the button has the keyboard', await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('v172-go')));
    const [pop] = await Promise.all([page.waitForEvent('popup'), go.click()]);
    await pop.waitForURL(/fathom\.video\/external\/v1\/oauth2\/authorize/, { timeout: 8000 }).catch(() => {});
    check('Click: a window opens on Fathom’s own sign-in', /fathom\.video\/external\/v1\/oauth2\/authorize/.test(pop.url()), pop.url());
    check('Click: start asks n8n with where to come back (popup mode, this page as back)', S.start && /^https:\/\/aiparagon\.vercel\.app\/oauth-done\.html\?mode=popup&back=/.test(S.start.return_to) && decodeURIComponent(S.start.return_to).includes(BASE + '/dashboard/integrations'), S.start && S.start.return_to);
    check('Waiting: the button says Waiting for Fathom, with Cancel', /Waiting for Fathom/.test(await go.textContent()) && await page.locator('#v172C .v167-cancel').isVisible());
    S.connected = true;
    const t0 = Date.now();
    await finish(pop);
    await page.waitForFunction(() => !V172F.w.on, null, { timeout: 8000 }).catch(() => {});
    check('Return page message: the dashboard finishes at once (under 3 s, not the 4 s poll)', Date.now() - t0 < 3000, String(Date.now() - t0));
    await page.waitForFunction(gone, 'v172C', { timeout: 5000 }).catch(() => {});
    check('Done: the connect window is gone', await page.evaluate(gone, 'v172C'));
    check('Done: says Fathom connected as the teammate', /Fathom connected as Pat QA\./.test(await toast(page)), await toast(page));
    await page.waitForFunction(() => /Yours\s*Connected/.test((document.querySelector('.ap-int-card[data-k="calls"] .meta') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    const m2 = await meta();
    check('Card: yours connected, the team key as the fallback', /Yours\s*Connected as Pat QA · your own Fathom, on any computer/.test(m2) && /Team\s*Key ending ab12.* · used when yours isn’t · kept in n8n/.test(m2), m2);
    check('Card: Connected, with Disconnect, no Connect Fathom', /^Connected$/.test((await card(page).locator('.st').textContent()).trim()) && await card(page).locator('.v172-dis').count() === 1 && await card(page).locator('button', { hasText: 'Connect Fathom' }).count() === 0);
    check('Nothing about Fathom’s login is kept in this browser', await page.evaluate(() => !Object.keys(localStorage).concat(Object.keys(sessionStorage)).some((k) => /fathom|v172/i.test(k))));
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v172-dis').click();
    await page.waitForFunction(() => /Yours\s*Not connected/.test((document.querySelector('.ap-int-card[data-k="calls"] .meta') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Disconnect: asks first (back to the team key, on every computer)', /Disconnect your Fathom\?/.test(dlg) && /team’s Fathom key/.test(dlg) && /every computer/.test(dlg), dlg);
    check('Disconnect: n8n is told, the card offers Connect Fathom again', S.calls.includes('disconnect') && await card(page).locator('button', { hasText: 'Connect Fathom' }).count() === 1, await meta());
    await ctx.close();
  }

  // 2. The return page's message is lost: the 4-second check finishes it
  if (want('poll')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v172FtConnect()); await page.waitForTimeout(300);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth2\/authorize/, { timeout: 8000 }).catch(() => {});
    S.connected = true;
    await pop.close();
    await page.waitForFunction(() => !V172F.w.on, null, { timeout: 9000 }).catch(() => {});
    check('No message: the 4-second check sees the login and finishes', !(await page.evaluate(() => V172F.w.on)) && /Fathom connected as Pat QA/.test(await toast(page)), await toast(page));
    await ctx.close();
  }

  // 3. Refused, not set up, switched off, an address that is not Fathom's, Cancel
  if (want('errors')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v172FtConnect()); await page.waitForTimeout(300);
    let [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth2\/authorize/, { timeout: 8000 }).catch(() => {});
    await finish(pop, '&error=denied');
    await page.waitForFunction(() => !V172F.w.on, null, { timeout: 8000 }).catch(() => {});
    const err = () => page.locator('#v172C .v143-err').textContent();
    check('Denied in Fathom: says nothing was changed, the button is back', /You chose not to connect Fathom\. Nothing was changed\./.test(await err()) && /^Connect with Fathom$/.test((await page.locator('#v172C .v172-go').textContent()).trim()), await err());
    if (!pop.isClosed()) await pop.close();   // the return page closes itself after a few seconds; a reused window name opens no new pop-up
    S.notSetUp = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /isn’t set up/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Not set up: says so and that the team key still works; the window it opened is closed', /Connect with Fathom isn’t set up yet\. The team’s Fathom key still works for now\./.test(await err()) && pop.isClosed(), await err());
    S.notSetUp = false; S.off = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /switched off|not registered/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Switched off in n8n: names the workflow', /Integrations · Fathom Connect/.test(await err()), await err());
    S.off = false; S.badUrl = 'https://evil.example/authorize?x=1';
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /Couldn’t start/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('An address that is not Fathom’s sign-in is never opened', /Couldn’t start the Fathom sign-in/.test(await err()) && pop.isClosed(), await err());
    S.badUrl = null;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth2\/authorize/, { timeout: 8000 }).catch(() => {});
    await page.locator('#v172C .v167-cancel').click(); await page.waitForTimeout(300);
    check('Cancel: closes Fathom’s window, stops waiting, the button is back', pop.isClosed() && !(await page.evaluate(() => V172F.w.on)) && /^Connect with Fathom$/.test((await page.locator('#v172C .v172-go').textContent()).trim()));
    await ctx.close();
  }

  // 4. Windows blocked: the same tab goes to Fathom and comes back with ?ap_oauth=fathom
  if (want('tab')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { noPopup: true });
    await page.evaluate(() => v172FtConnect()); await page.waitForTimeout(300);
    await page.locator('#v172C .v172-go').click();
    await page.waitForURL(/fathom\.video\/external\/v1\/oauth2\/authorize/, { timeout: 8000 }).catch(() => {});
    check('No window: this tab goes to Fathom’s sign-in', /fathom\.video\/external\/v1\/oauth2\/authorize/.test(page.url()), page.url());
    check('No window: start asked for tab mode, back to this page', S.start && /mode=tab&back=/.test(S.start.return_to), S.start && S.start.return_to);
    S.connected = true;
    await page.goto(BASE + '/oauth-done.html?mode=tab&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=fathom&ok=1');
    await page.waitForURL(/\/dashboard\/integrations/, { timeout: 8000 }).catch(() => {});
    await H.settled(page, 'app'); await keepToasts(page); await page.waitForTimeout(1800);
    check('Back in the tab: the address is clean again', !/ap_oauth|ok=1/.test(page.url()), page.url());
    check('Back in the tab: says Fathom connected as the teammate, nothing about Notion or Asana', /Fathom connected as Pat QA/.test(await toast(page)) && !/Notion|Asana/.test(await toast(page)), await toast(page));
    await ctx.close();
    // the return page names Fathom
    const p2 = await browser.newPage();
    await p2.goto(BASE + '/oauth-done.html?mode=popup&provider=fathom&ok=1');
    check('Return page: says Fathom is connected', /Fathom is connected/.test(await p2.textContent('h1')), await p2.textContent('h1'));
    await p2.goto(BASE + '/oauth-done.html?mode=popup&provider=fathom&error=denied');
    check('Return page: a refusal names Fathom', /You chose not to connect Fathom/.test(await p2.textContent('#m')), await p2.textContent('#m'));
    await p2.close();
  }

  // 5. Calls: whose Fathom it reads, and your own offered
  if (want('calls')) {
    const S = fresh();
    let { ctx, page } = await open('/dashboard/calls', S);
    await page.waitForTimeout(1200);
    let pur = await page.locator('.rd-purpose').first().innerText();
    check('Calls, team key: reads the team’s Fathom, offers Connect your own Fathom, keeps the key button', /Read live from the team’s Fathom/.test(pur) && /Connect your own Fathom/.test(pur) && /Key ending ab12/.test(pur) && /Add a transcript from another tool/.test(pur), pur);
    await page.locator('.rd-purpose button', { hasText: 'Connect your own Fathom' }).click(); await page.waitForTimeout(300);
    check('Connect your own Fathom opens the connect window', await page.locator('#v172C .v172-go').isVisible());
    await ctx.close();
    S.connected = true;
    ({ ctx, page } = await open('/dashboard/calls', S));
    await page.waitForTimeout(1200);
    pur = await page.locator('.rd-purpose').first().innerText();
    check('Calls, your own Fathom: says so with your name, no team key button, the transcript button kept', /Read live from your own Fathom/.test(pur) && /Your Fathom: Pat QA/.test(pur) && !/Key ending/.test(pur) && !/Connect your own/.test(pur) && /Add a transcript from another tool/.test(pur), pur);
    await ctx.close();
  }

  // 6. Set up (nothing connected): your own Fathom first, the team key folded under it and still working
  if (want('setup')) {
    const S = fresh(); S.team = false;
    const { ctx, page } = await open('/dashboard/calls', S);
    await page.waitForTimeout(1200);
    const c = page.locator('.ap-call-conn');
    const t = await c.innerText();
    check('Set up: Connect Fathom with Connect with Fathom first', /Connect Fathom/.test(t) && await c.locator('.v172-go').isVisible() && /Sign in to your own Fathom/.test(t), t.slice(0, 400));
    check('Set up: the API key is folded under Or use an API key for the whole team', await c.locator('details.v172-key').count() === 1 && !(await c.locator('#apFtKeyP').isVisible()));
    await c.locator('details.v172-key summary').click(); await page.waitForTimeout(200);
    check('Set up: unfolded, the key box and its steps are there', await c.locator('#apFtKeyP').isVisible() && /API Access/.test(await c.locator('details.v172-key').innerText()));
    await ctx.close();
  }

  // 7. The Fathom window (Manage key): yours first, then the team's key
  if (want('modal')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await card(page).locator('button', { hasText: 'Manage team key' }).click();
    await page.waitForSelector('#apFtModal .v172-sec', { timeout: 8000 }).catch(() => {});
    let t = await page.locator('#apFtModal .in').innerText();
    check('Window: Your Fathom first, with Connect with Fathom, then The team’s key', /^Your Fathom/.test(t.trim()) && /Connect with Fathom/.test(t) && /The team’s key/.test(t) && /key ending ab12/i.test(t) && t.indexOf('Your Fathom') < t.indexOf('The team’s key'), t.slice(0, 500));
    await page.locator('#apFtModal .x').click(); await page.waitForTimeout(300);
    S.connected = true;
    await page.evaluate(() => { V172F.at = 0; return apFathomModal(); });
    await page.waitForSelector('#apFtModal .v172-sec', { timeout: 8000 }).catch(() => {});
    t = await page.locator('#apFtModal .in').innerText();
    check('Window, yours connected: names you, with Disconnect your Fathom', /Connected as Pat QA/.test(t) && /Disconnect your Fathom/.test(t), t.slice(0, 400));
    await ctx.close();
  }

  // 8. On a phone the card and the connect pop-up fit
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { width: 390 });
    const c = await card(page).boundingBox();
    check('Phone: the Fathom card fits', c && c.x >= 0 && c.x + c.width <= 390, JSON.stringify(c));
    await page.evaluate(() => v172FtConnect()); await page.waitForTimeout(400);
    const fit = await page.evaluate(() => { const b = document.querySelector('#v172C .v172-go'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth, h: r.height }; });
    check('Phone: the pop-up and its button fit, no sideways scroll, a 44px target', !fit.over && fit.right <= fit.w && fit.h >= 44, JSON.stringify(fit));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
