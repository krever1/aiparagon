// v174 tests for new-aiparagon-dashboard.html (#1): Connect with HubSpot, one login for the whole team.
// Connect HubSpot opens HubSpot's sign-in in a small window (or the same tab when windows are blocked); Integrations ·
// HubSpot Connect (n8n) keeps that login for the team, and the private app token in n8n stays the backup. The workflow
// answers from a stand-in here; oauth-done.html is the page HubSpot's sign-in comes back to. Supabase answers from an
// in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js), so nothing reaches HubSpot or n8n.
// Usage: node tests/dashboard-v174.test.js   (ONLY=card,poll,errors,tab,states,phone)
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
const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/hubspot-oauth';
const AUTH = 'https://app.hubspot.com/oauth/authorize?client_id=qa&redirect_uri=x&scope=oauth&state=qa';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  function stub(S) {
    return (u, method, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (!u.startsWith(HOOK)) return null;
      S.calls.push(b.action);
      if (S.off) return { status: 404, body: { code: 404, message: 'The requested webhook is not registered.' } };
      if (b.action === 'start') { S.start = b; if (S.notSetUp) return { body: { ok: false, code: 'not_set_up', message: 'Connect with HubSpot is not set up yet.' } }; return { body: { ok: true, url: S.badUrl || AUTH } }; }
      if (b.action === 'status') { if (S.statusFail) return { body: { ok: false, code: 'n8n_error', message: 'Supabase did not answer.' } }; return { body: { ok: true, set_up: !S.notSetUp, connected: S.connected, name: S.connected ? 'qa-portal.hubspot.com' : '', by: S.connected ? 'pat.qa@aiparagonconsulting.com' : '', since: S.connected ? S.since : 0, missing: S.connected ? (S.missing || []) : [] } }; }
      if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
      return { body: { ok: false, code: 'bad_request' } };
    };
  }
  async function open(addr, S, opts) {
    opts = opts || {};
    const store = makeStore(FX.tables());
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    await ctx.route('https://app.hubspot.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>HubSpot sign-in (stand-in)</title><h1>HubSpot sign-in (stand-in)</h1>' }));
    await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const m = document.getElementById('toastMsg'); if (m) new MutationObserver(() => { (window.__qaToasts = window.__qaToasts || []).push(m.textContent); }).observe(m, { childList: true, characterData: true, subtree: true }); }); });
    if (opts.noPopup) await ctx.addInitScript(() => { window.open = function () { return null; }; });
    await page.setViewportSize({ width: opts.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await keepToasts(page);
    await page.waitForTimeout(1400);
    return { ctx, page, store };
  }
  const keepToasts = (page) => page.evaluate(() => { if (window.__qaToastWrap) return; window.__qaToastWrap = 1; window.__qaToasts = window.__qaToasts || []; const t = toast; toast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; });
  const fresh = () => ({ calls: [], connected: false, since: 1796000000000, start: null });
  const card = (page) => page.locator('.ap-int-card[data-k="hubspot"]');
  const toast = (page) => page.evaluate(() => (window.__qaToasts || []).join(' | '));
  const gone = (id) => { const m = document.getElementById(id); return !m || getComputedStyle(m).display === 'none' || !m.getClientRects().length; };
  const finish = (pop, extra) => pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=hubspot' + (extra || '&ok=1'));
  const meta = (page) => card(page).locator('.meta').textContent();
  const waitMeta = (page, re) => page.waitForFunction((s) => new RegExp(s).test((document.querySelector('.ap-int-card[data-k="hubspot"] .meta') || {}).textContent || ''), re.source, { timeout: 8000 }).catch(() => {});

  // 1. Integrations: the HubSpot card's lines; Connect HubSpot in a window; Disconnect
  if (want('card')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team login/);
    const m1 = await meta(page);
    check('Card: Team login not connected, the token as what the workflows use now, the contact sync kept', /Team login\s*Not connected\. Sign in once with HubSpot for the whole team\./.test(m1) && /Backup\s*Private app token in n8n · what the workflows use now/.test(m1) && /Contacts\s*(\d|The sync|Could not)/.test(m1), m1);
    const btns = await card(page).locator('.acts button').allTextContents();
    check('Card: Connect HubSpot and Open contacts, no Disconnect', btns.join('|') === 'Connect HubSpot|Open contacts', btns.join('|'));
    check('Card: the paragraph says once for the whole team, token as the backup', /once for the whole team/.test(await card(page).locator(':scope>p').textContent()));
    await card(page).locator('button', { hasText: 'Connect HubSpot' }).click(); await page.waitForTimeout(300);
    const go = page.locator('#v172C .v172-go');
    check('Pop-up: Connect HubSpot, with Connect with HubSpot as its button', /^Connect HubSpot$/.test((await page.locator('#v172C .ap-m89h').textContent()).trim()) && /Connect with HubSpot/.test(await go.textContent()));
    const how = await page.locator('#v172C .v167-how').textContent();
    check('Pop-up: says the team’s HubSpot account and to click Connect app', /team’s HubSpot account/.test(how) && /Connect app/.test(how), how);
    check('Pop-up: the button has HubSpot’s colour (its own style applies)', await go.evaluate((b) => getComputedStyle(b).borderColor === 'rgb(255, 122, 89)'));
    const [pop] = await Promise.all([page.waitForEvent('popup'), go.click()]);
    await pop.waitForURL(/app\.hubspot\.com\/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    check('Click: a window opens on HubSpot’s own sign-in', /app\.hubspot\.com\/oauth\/authorize/.test(pop.url()), pop.url());
    check('Click: start asks n8n with where to come back (popup mode, this page as back)', S.start && /^https:\/\/aiparagon\.vercel\.app\/oauth-done\.html\?mode=popup&back=/.test(S.start.return_to) && decodeURIComponent(S.start.return_to).includes(BASE + '/dashboard/integrations'), S.start && S.start.return_to);
    check('Waiting: the button says Waiting for HubSpot, with Cancel', /Waiting for HubSpot/.test(await go.textContent()) && await page.locator('#v172C .v167-cancel').isVisible());
    S.connected = true;
    const t0 = Date.now();
    await finish(pop);
    await page.waitForFunction(() => !V174H.w.on, null, { timeout: 8000 }).catch(() => {});
    check('Return page message: finishes at once (under 3 s)', Date.now() - t0 < 3000, String(Date.now() - t0));
    await page.waitForFunction(gone, 'v172C', { timeout: 5000 }).catch(() => {});
    check('Done: the connect window is gone, says HubSpot connected', await page.evaluate(gone, 'v172C') && /HubSpot connected as qa-portal\.hubspot\.com\./.test(await toast(page)), await toast(page));
    await waitMeta(page, /Team login\s*Connected/);
    const m2 = await meta(page);
    check('Card: connected to the portal by who, the token as the backup if the login stops', /Team login\s*Connected to qa-portal\.hubspot\.com by Pat\.qa · /.test(m2) && /Backup\s*Private app token in n8n · used if the login stops working/.test(m2), m2);
    const b2 = await card(page).locator('.acts button').allTextContents();
    check('Card: Open contacts, Reconnect, Disconnect', b2.join('|') === 'Open contacts|Reconnect|Disconnect', b2.join('|'));
    check('Nothing about HubSpot’s login is kept in this browser', await page.evaluate(() => !Object.keys(localStorage).concat(Object.keys(sessionStorage)).some((k) => /hubspot|v174/i.test(k))));
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v174-dis').click();
    await waitMeta(page, /Team login\s*Not connected/);
    check('Disconnect: asks first (back to the token, for everyone)', /Disconnect the team’s HubSpot login\?/.test(dlg) && /private app token/.test(dlg) && /for everyone/.test(dlg), dlg);
    check('Disconnect: n8n is told, the card offers Connect HubSpot again', S.calls.includes('disconnect') && await card(page).locator('button', { hasText: 'Connect HubSpot' }).count() === 1);
    await ctx.close();
  }

  // 2. Reconnect while connected waits for a new login (since moves), the 4-second check finishes it
  if (want('poll')) {
    const S = fresh(); S.connected = true;
    const { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team login\s*Connected/);
    await card(page).locator('.v174-re').click(); await page.waitForTimeout(300);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await pop.close();
    await page.waitForTimeout(5000);
    check('Reconnect: the old login does not finish the wait', await page.evaluate(() => V174H.w.on));
    S.since += 60000;
    await page.waitForFunction(() => !V174H.w.on, null, { timeout: 9000 }).catch(() => {});
    check('Reconnect: a newer login finishes it through the 4-second check', !(await page.evaluate(() => V174H.w.on)) && /HubSpot connected/.test(await toast(page)), await toast(page));
    check('Fathom’s and Calendly’s connect are not touched', await page.evaluate(() => !V172F.w.on && !V173C.w.on));
    await ctx.close();
  }

  // 3. A different HubSpot account, denied, not set up, switched off, an address that is not HubSpot's
  if (want('errors')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v174Connect()); await page.waitForTimeout(300);
    const err = () => page.locator('#v172C .v143-err').textContent();
    let [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await finish(pop, '&error=wrong_account');
    await page.waitForFunction(() => !V174H.w.on, null, { timeout: 8000 }).catch(() => {});
    check('A different HubSpot account: says sign in to the team’s account', /That’s a different HubSpot account from the team’s\./.test(await err()), await err());
    if (!pop.isClosed()) await pop.close();
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await finish(pop, '&error=denied');
    await page.waitForFunction(() => !V174H.w.on, null, { timeout: 8000 }).catch(() => {});
    check('Denied in HubSpot: nothing was changed, the button is back', /You chose not to connect HubSpot\. Nothing was changed\./.test(await err()) && /^Connect with HubSpot$/.test((await page.locator('#v172C .v172-go').textContent()).trim()), await err());
    if (!pop.isClosed()) await pop.close();
    S.notSetUp = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /isn’t set up/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Not set up: says so and that the token keeps working; its window closed', /Connect with HubSpot isn’t set up yet\. The workflows keep using the private app token in n8n\./.test(await err()) && pop.isClosed(), await err());
    S.notSetUp = false; S.off = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /switched off|not registered/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Switched off in n8n: names the workflow', /Integrations · HubSpot Connect/.test(await err()), await err());
    S.off = false; S.badUrl = 'https://app.hubspot.com.evil.example/oauth/authorize?x=1';
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /Couldn’t start/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('An address that is not HubSpot’s sign-in is never opened', /Couldn’t start the HubSpot sign-in/.test(await err()) && pop.isClosed(), await err());
    await ctx.close();
  }

  // 4. Windows blocked: the same tab goes to HubSpot and comes back with ?ap_oauth=hubspot
  if (want('tab')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { noPopup: true });
    await page.evaluate(() => v174Connect()); await page.waitForTimeout(300);
    await page.locator('#v172C .v172-go').click();
    await page.waitForURL(/app\.hubspot\.com\/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    check('No window: this tab goes to HubSpot’s sign-in, tab mode', /app\.hubspot\.com\/oauth\/authorize/.test(page.url()) && S.start && /mode=tab&back=/.test(S.start.return_to), page.url());
    S.connected = true;
    await page.goto(BASE + '/oauth-done.html?mode=tab&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=hubspot&ok=1');
    await page.waitForURL(/\/dashboard\/integrations/, { timeout: 8000 }).catch(() => {});
    await H.settled(page, 'app'); await keepToasts(page); await page.waitForTimeout(1800);
    check('Back in the tab: the address is clean, says HubSpot connected, nothing about the others', !/ap_oauth|ok=1/.test(page.url()) && /HubSpot connected as qa-portal/.test(await toast(page)) && !/Fathom|Calendly|Notion|Asana/.test(await toast(page)), page.url() + ' :: ' + await toast(page));
    await waitMeta(page, /Team login\s*Connected/);
    check('Back in the tab: the card shows the team login connected', /Team login\s*Connected to qa-portal/.test(await meta(page)), await meta(page));
    await ctx.close();
    const p2 = await browser.newPage();
    await p2.goto(BASE + '/oauth-done.html?mode=popup&provider=hubspot&ok=1');
    check('Return page: says HubSpot is connected', /HubSpot is connected/.test(await p2.textContent('h1')), await p2.textContent('h1'));
    await p2.close();
  }

  // 5. The other states: missing permissions, not set up, switched off, n8n failing
  if (want('states')) {
    const cases = [
      [{ connected: true, missing: ['sales-email-read'] }, /Permissions\s*HubSpot didn’t grant: sales-email-read\. Reconnect and allow them\./, 'Missing permissions are named, with Reconnect'],
      [{ notSetUp: true }, /Team login\s*Not set up yet: the HubSpot app’s keys aren’t in n8n\./, 'Not set up: says the app’s keys aren’t in n8n'],
      [{ off: true }, /Team login\s*The HubSpot Connect workflow is not switched on in n8n yet\./, 'Switched off: says the workflow isn’t on'],
      [{ statusFail: true }, /Team login\s*Couldn’t check just now: Supabase did not answer\./, 'n8n failing: says it couldn’t check'],
    ];
    for (const [o, re, label] of cases) {
      const S = Object.assign(fresh(), o);
      const { ctx, page } = await open('/dashboard/integrations', S);
      await waitMeta(page, /Team login/);
      check(label, re.test(await meta(page)), await meta(page));
      check(label + ': the contact sync line stays', /Contacts\s*\S/.test(await meta(page)));
      await ctx.close();
    }
  }

  // 6. On a phone the card and the pop-up fit
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { width: 390 });
    await waitMeta(page, /Team login/);
    const c = await card(page).boundingBox();
    check('Phone: the HubSpot card fits', c && c.x >= 0 && c.x + c.width <= 390, JSON.stringify(c));
    await page.evaluate(() => v174Connect()); await page.waitForTimeout(400);
    const fit = await page.evaluate(() => { const b = document.querySelector('#v172C .v172-go'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth, h: r.height }; });
    check('Phone: the pop-up and its button fit, no sideways scroll, a 44px target', !fit.over && fit.right <= fit.w && fit.h >= 44, JSON.stringify(fit));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
