// v175 tests for new-aiparagon-dashboard.html (#1): Connect with Slack, one login for the whole team.
// Connect Slack opens Slack's sign-in in a small window (or the same tab when windows are blocked); Integrations ·
// Slack Connect (n8n) keeps that bot login for the team, and the Slack credential in n8n stays the backup. The workflow
// answers from a stand-in here; oauth-done.html is the page Slack's sign-in comes back to. Supabase answers from an
// in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js), so nothing reaches Slack or n8n.
// Usage: node tests/dashboard-v175.test.js   (ONLY=card,poll,errors,tab,states,phone)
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
const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/slack-oauth';
const AUTH = 'https://slack.com/oauth/v2/authorize?client_id=qa&scope=chat:write&state=qa&redirect_uri=x';
const PROXY = 'https://n8n.aiparagonconsulting.com/webhook/slack-proxy';
const HS = 'https://n8n.aiparagonconsulting.com/webhook/hubspot-oauth';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  function stub(S) {
    return (u, method, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u.startsWith(PROXY)) return S.proxyFail ? { body: { ok: false, code: 'slack_error', message: 'Slack said: ratelimited' } } : { body: { ok: true, channels: [{ id: 'C1', name: 'general', member: true, private: false }, { id: 'C2', name: 'random', member: false, private: false }] } };
      if (u.startsWith(HS)) return { body: { ok: true, set_up: true, connected: true, name: 'qa-portal.hubspot.com', by: 'pat.qa@aiparagonconsulting.com', since: 1796000000000, missing: [] } };
      if (!u.startsWith(HOOK)) return null;
      S.calls.push(b.action);
      if (S.off) return { status: 404, body: { code: 404, message: 'The requested webhook is not registered.' } };
      if (b.action === 'start') { S.start = b; if (S.notSetUp) return { body: { ok: false, code: 'not_set_up', message: 'Connect with Slack is not set up yet.' } }; return { body: { ok: true, url: S.badUrl || AUTH } }; }
      if (b.action === 'status') { if (S.statusFail) return { body: { ok: false, code: 'n8n_error', message: 'Supabase did not answer.' } }; return { body: { ok: true, set_up: !S.notSetUp, connected: S.connected, name: S.connected ? 'AI Paragon QA' : '', by: S.connected ? 'pat.qa@aiparagonconsulting.com' : '', since: S.connected ? S.since : 0, missing: S.connected ? (S.missing || []) : [] } }; }
      if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
      return { body: { ok: false, code: 'bad_request' } };
    };
  }
  async function open(addr, S, opts) {
    opts = opts || {};
    const store = makeStore(FX.tables());
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    await ctx.route('https://slack.com/oauth/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Slack sign-in (stand-in)</title><h1>Slack sign-in (stand-in)</h1>' }));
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
  const card = (page) => page.locator('.ap-int-card[data-k="slack"]');
  const toast = (page) => page.evaluate(() => (window.__qaToasts || []).join(' | '));
  const gone = (id) => { const m = document.getElementById(id); return !m || getComputedStyle(m).display === 'none' || !m.getClientRects().length; };
  const finish = (pop, extra) => pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=slack' + (extra || '&ok=1'));
  const meta = (page) => card(page).locator('.meta').textContent();
  const waitMeta = (page, re) => page.waitForFunction((s) => new RegExp(s).test((document.querySelector('.ap-int-card[data-k="slack"] .meta') || {}).textContent || ''), re.source, { timeout: 8000 }).catch(() => {});

  // 1. Integrations: the Slack card's lines; Connect Slack in a window; Disconnect
  if (want('card')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team login/);
    const m1 = await meta(page);
    check('Card: Team login not connected, the credential as what posts use now, the channel line kept', /Team login\s*Not connected\. Add the Slack app once for the whole team\./.test(m1) && /Backup\s*Slack credential in n8n · what posts use now/.test(m1) && /Channels\s*2 channels visible · 1 with the n8n app in them/.test(m1), m1);
    const acts = await card(page).locator('.acts > *').allTextContents();
    check('Card: Connect Slack and Open Slack, no Disconnect', acts.join('|') === 'Connect Slack|Open Slack ↗', acts.join('|'));
    check('Card: the paragraph says once for the whole team, the credential as the backup', /once for the whole team; the Slack credential in n8n stays as the backup/.test(await card(page).locator(':scope>p').textContent()));
    check('The HubSpot card keeps its own Team login line (v174 untouched)', /Team login\s*Connected to qa-portal\.hubspot\.com/.test(await page.locator('.ap-int-card[data-k="hubspot"] .meta').textContent()));
    await card(page).locator('button', { hasText: 'Connect Slack' }).click(); await page.waitForTimeout(300);
    const go = page.locator('#v172C .v172-go');
    check('Pop-up: Connect Slack, with Connect with Slack as its button', /^Connect Slack$/.test((await page.locator('#v172C .ap-m89h').textContent()).trim()) && /Connect with Slack/.test(await go.textContent()));
    const how = await page.locator('#v172C .v167-how').textContent();
    check('Pop-up: says the AI Paragon workspace and to click Allow', /AI Paragon workspace/.test(how) && /Allow/.test(how), how);
    check('Pop-up: the button has Slack’s colour (its own style applies)', await go.evaluate((b) => getComputedStyle(b).borderColor === 'rgb(74, 21, 75)'));
    const [pop] = await Promise.all([page.waitForEvent('popup'), go.click()]);
    await pop.waitForURL(/slack\.com\/oauth\/v2\/authorize/, { timeout: 8000 }).catch(() => {});
    check('Click: a window opens on Slack’s own sign-in', /slack\.com\/oauth\/v2\/authorize/.test(pop.url()), pop.url());
    check('Click: start asks n8n with where to come back (popup mode, this page as back)', S.start && /^https:\/\/aiparagon\.vercel\.app\/oauth-done\.html\?mode=popup&back=/.test(S.start.return_to) && decodeURIComponent(S.start.return_to).includes(BASE + '/dashboard/integrations'), S.start && S.start.return_to);
    check('Waiting: the button says Waiting for Slack, with Cancel', /Waiting for Slack/.test(await go.textContent()) && await page.locator('#v172C .v167-cancel').isVisible());
    S.connected = true;
    const t0 = Date.now();
    await finish(pop);
    await page.waitForFunction(() => !V175S.w.on, null, { timeout: 8000 }).catch(() => {});
    check('Return page message: finishes at once (under 3 s)', Date.now() - t0 < 3000, String(Date.now() - t0));
    await page.waitForFunction(gone, 'v172C', { timeout: 5000 }).catch(() => {});
    check('Done: the connect window is gone, says Slack connected', await page.evaluate(gone, 'v172C') && /Slack connected as AI Paragon QA\./.test(await toast(page)), await toast(page));
    await waitMeta(page, /Team login\s*Connected/);
    const m2 = await meta(page);
    check('Card: connected to the workspace by who, the credential as the backup if the login stops', /Team login\s*Connected to AI Paragon QA by Pat\.qa · /.test(m2) && /Backup\s*Slack credential in n8n · used if the login stops working/.test(m2) && /Channels\s*2 channels/.test(m2), m2);
    const a2 = await card(page).locator('.acts > *').allTextContents();
    check('Card: Open Slack, Reconnect, Disconnect', a2.join('|') === 'Open Slack ↗|Reconnect|Disconnect', a2.join('|'));
    check('Nothing about Slack’s login is kept in this browser', await page.evaluate(() => !Object.keys(localStorage).concat(Object.keys(sessionStorage)).some((k) => /slack|v175/i.test(k))));
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v175-dis').click();
    await waitMeta(page, /Team login\s*Not connected/);
    check('Disconnect: asks first (back to the credential, for everyone)', /Disconnect the team’s Slack login\?/.test(dlg) && /Slack credential in n8n/.test(dlg) && /for everyone/.test(dlg), dlg);
    check('Disconnect: n8n is told, the card offers Connect Slack again', S.calls.includes('disconnect') && await card(page).locator('button', { hasText: 'Connect Slack' }).count() === 1);
    await ctx.close();
  }

  // 2. Reconnect while connected waits for a new login (since moves), the 4-second check finishes it
  if (want('poll')) {
    const S = fresh(); S.connected = true;
    const { ctx, page } = await open('/dashboard/integrations', S);
    await waitMeta(page, /Team login\s*Connected/);
    await card(page).locator('.v175-re').click(); await page.waitForTimeout(300);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await pop.waitForURL(/oauth\/v2\/authorize/, { timeout: 8000 }).catch(() => {});
    await pop.close();
    await page.waitForTimeout(5000);
    check('Reconnect: the old login does not finish the wait', await page.evaluate(() => V175S.w.on));
    S.since += 60000;
    await page.waitForFunction(() => !V175S.w.on, null, { timeout: 9000 }).catch(() => {});
    check('Reconnect: a newer login finishes it through the 4-second check', !(await page.evaluate(() => V175S.w.on)) && /Slack connected/.test(await toast(page)), await toast(page));
    check('Fathom’s, Calendly’s and HubSpot’s connect are not touched', await page.evaluate(() => !V172F.w.on && !V173C.w.on && !V174H.w.on));
    await ctx.close();
  }

  // 3. Another workspace, no permission to post, denied, not set up, switched off, an address that is not Slack's
  if (want('errors')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v175Connect()); await page.waitForTimeout(300);
    const err = () => page.locator('#v172C .v143-err').textContent();
    const tryWith = async (extra) => {
      const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
      await pop.waitForURL(/oauth\/v2\/authorize/, { timeout: 8000 }).catch(() => {});
      await finish(pop, extra);
      await page.waitForFunction(() => !V175S.w.on, null, { timeout: 8000 }).catch(() => {});
      if (!pop.isClosed()) await pop.close();
    };
    await tryWith('&error=wrong_account');
    check('Another workspace: says pick the AI Paragon workspace', /That’s a different Slack workspace from the team’s\. Pick the AI Paragon workspace/.test(await err()), await err());
    await tryWith('&error=no_scopes');
    check('No permission to post: says allow it', /Slack didn’t grant the permission to post messages\./.test(await err()), await err());
    await tryWith('&error=denied');
    check('Denied in Slack: nothing was changed, the button is back', /You chose not to connect Slack\. Nothing was changed\./.test(await err()) && /^Connect with Slack$/.test((await page.locator('#v172C .v172-go').textContent()).trim()), await err());
    S.notSetUp = true;
    let [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /isn’t set up/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Not set up: says so and that posts keep working; its window closed', /Connect with Slack isn’t set up yet\. Posts keep going through the Slack credential in n8n\./.test(await err()) && pop.isClosed(), await err());
    S.notSetUp = false; S.off = true;
    [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForFunction(() => /switched off|not registered/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Switched off in n8n: names the workflow', /Integrations · Slack Connect/.test(await err()), await err());
    S.off = false;
    for (const bad of ['https://slack.com.evil.example/oauth/v2/authorize?x=1', 'https://slack.com/api/oauth.v2.access?x=1', 'http://slack.com/oauth/v2/authorize?x=1']) {
      S.badUrl = bad;
      [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
      await page.waitForFunction(() => /Couldn’t start/.test((document.querySelector('#v172C .v143-err') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
      check('An address that is not Slack’s sign-in is never opened: ' + bad.slice(0, 40), /Couldn’t start the Slack sign-in/.test(await err()) && pop.isClosed(), await err());
      await page.evaluate(() => { const e = document.querySelector('#v172C .v143-err'); if (e) e.textContent = ''; });
    }
    await ctx.close();
  }

  // 4. Windows blocked: the same tab goes to Slack and comes back with ?ap_oauth=slack
  if (want('tab')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { noPopup: true });
    await page.evaluate(() => v175Connect()); await page.waitForTimeout(300);
    await page.locator('#v172C .v172-go').click();
    await page.waitForURL(/slack\.com\/oauth\/v2\/authorize/, { timeout: 8000 }).catch(() => {});
    check('No window: this tab goes to Slack’s sign-in, tab mode', /slack\.com\/oauth\/v2\/authorize/.test(page.url()) && S.start && /mode=tab&back=/.test(S.start.return_to), page.url());
    S.connected = true;
    await page.goto(BASE + '/oauth-done.html?mode=tab&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=slack&ok=1');
    await page.waitForURL(/\/dashboard\/integrations/, { timeout: 8000 }).catch(() => {});
    await H.settled(page, 'app'); await keepToasts(page); await page.waitForTimeout(1800);
    check('Back in the tab: the address is clean, says Slack connected, nothing about the others', !/ap_oauth|ok=1/.test(page.url()) && /Slack connected as AI Paragon QA/.test(await toast(page)) && !/Fathom|Calendly|Notion|Asana|HubSpot/.test(await toast(page)), page.url() + ' :: ' + await toast(page));
    await waitMeta(page, /Team login\s*Connected/);
    check('Back in the tab: the card shows the team login connected', /Team login\s*Connected to AI Paragon QA/.test(await meta(page)), await meta(page));
    await ctx.close();
    const p2 = await browser.newPage();
    await p2.goto(BASE + '/oauth-done.html?mode=popup&provider=slack&ok=1');
    check('Return page: says Slack is connected', /Slack is connected/.test(await p2.textContent('h1')), await p2.textContent('h1'));
    await p2.close();
  }

  // 5. The other states: missing permissions, not set up, switched off, n8n failing, the proxy failing
  if (want('states')) {
    const cases = [
      [{ connected: true, missing: ['files:write'] }, /Permissions\s*Slack didn’t grant: files:write\. Reconnect and allow them\./, 'Missing permissions are named, with Reconnect'],
      [{ notSetUp: true }, /Team login\s*Not set up yet: the Slack app’s keys aren’t in n8n\./, 'Not set up: says the app’s keys aren’t in n8n'],
      [{ off: true }, /Team login\s*The Slack Connect workflow is not switched on in n8n yet\./, 'Switched off: says the workflow isn’t on'],
      [{ statusFail: true }, /Team login\s*Couldn’t check just now: Supabase did not answer\./, 'n8n failing: says it couldn’t check'],
      [{ proxyFail: true }, /Channels\s*Slack said: ratelimited/, 'The Slack Proxy failing: its own message stays on the Channels line'],
    ];
    for (const [o, re, label] of cases) {
      const S = Object.assign(fresh(), o);
      const { ctx, page } = await open('/dashboard/integrations', S);
      await waitMeta(page, /Team login/);
      check(label, re.test(await meta(page)), await meta(page));
      check(label + ': the channel line stays', /Channels\s*\S/.test(await meta(page)));
      await ctx.close();
    }
  }

  // 6. On a phone the card and the pop-up fit
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { width: 390 });
    await waitMeta(page, /Team login/);
    const c = await card(page).boundingBox();
    check('Phone: the Slack card fits', c && c.x >= 0 && c.x + c.width <= 390, JSON.stringify(c));
    await page.evaluate(() => v175Connect()); await page.waitForTimeout(400);
    const fit = await page.evaluate(() => { const b = document.querySelector('#v172C .v172-go'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth, h: r.height }; });
    check('Phone: the pop-up and its button fit, no sideways scroll, a 44px target', !fit.over && fit.right <= fit.w && fit.h >= 44, JSON.stringify(fit));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
