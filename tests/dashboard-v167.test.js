// v167 tests for new-aiparagon-dashboard.html (#1): Connect with Asana, Asana's own sign-in in place of a pasted token.
// Connect with Asana opens Asana's sign-in in a small window (or the same tab when windows are blocked), waits for it,
// and the browser then uses the teammate's own hour-long token from Integrations · Asana Connect (n8n), which a stand-in
// answers here; oauth-done.html is the page Asana's sign-in comes back to. A token pasted in this browser still wins.
// Supabase answers from an in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js); Asana's
// API is a stand-in through ctx.route, so nothing reaches Asana or n8n.
// Usage: node tests/dashboard-v167.test.js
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
const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/asana-oauth';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  // the stand-in for Integrations · Asana Connect: S says how it answers
  function connectStub(S) {
    return (u, method, body) => {
      if (!u.startsWith(HOOK)) return { body: { ok: true } };
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      S.calls.push(b.action);
      if (S.off) return { status: 404, body: { code: 404, message: 'The requested webhook is not registered.' } };
      if (b.action === 'start') { S.start = b; if (S.notSetUp) return { body: { ok: false, code: 'not_set_up', message: 'Connect with Asana is not set up yet.' } }; return { body: { ok: true, url: 'https://app.asana.com/-/oauth_authorize?client_id=1&state=qa' } }; }
      if (b.action === 'status') return { body: { ok: true, set_up: true, connected: S.connected, name: S.connected ? 'Pat QA' : '' } };
      if (b.action === 'token') { S.tokens++; return { body: S.connected ? { ok: true, connected: true, name: 'Pat QA', token: S.token, expires_at: Date.now() + (S.life || 3600000) } : { ok: true, connected: false } }; }
      if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
      return { body: { ok: false, code: 'bad_request' } };
    };
  }
  function asanaStub(ctx, log, good) {
    return ctx.route('https://app.asana.com/**', async (route) => {
      const req = route.request(), u = new URL(req.url());
      if (u.pathname === '/-/oauth_authorize') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Asana sign-in (stand-in)</title><h1>Asana sign-in (stand-in)</h1>' });
      const p = u.pathname.replace('/api/1.0', '');
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const auth = req.headers()['authorization'] || '';
      log.push({ m: req.method(), p, body: req.postData() || '', auth });
      const j = (s, data) => route.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(data) });
      if (!good.some((g) => auth === 'Bearer ' + g)) return j(401, { errors: [{ message: 'Not Authorized' }] });
      if (p === '/users/me') return j(200, { data: { gid: 'u1', name: 'Pat QA', email: 'pat@example.com', workspaces: [{ gid: 'w1', name: 'QA Workspace' }] } });
      if (p === '/workspaces') return j(200, { data: [{ gid: 'w1', name: 'QA Workspace' }] });
      if (p === '/projects') return j(200, { data: [{ gid: 'p1', name: 'Client launches' }, { gid: 'p2', name: 'Internal' }] });
      if (p === '/users') return j(200, { data: [{ gid: 'u1', name: 'Pat QA' }, { gid: 'u2', name: 'Erica Example' }] });
      if (p === '/tasks' && req.method() === 'POST') { const b = JSON.parse(req.postData() || '{}').data || {}; return j(201, { data: { gid: 'a' + log.length, name: b.name, permalink_url: 'https://app.asana.com/0/p/' + log.length } }); }
      return j(404, { errors: [{ message: 'not stubbed' }] });
    });
  }
  async function open(addr, S, opts) {
    opts = opts || {};
    const store = makeStore(opts.tables || FX.tables());
    const base = connectStub(S), hooks = (u, m, b) => (opts.extra && opts.extra(u, m, b)) || base(u, m, b);
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    const log = [];
    await asanaStub(ctx, log, opts.good || [S.token, 'good-pasted-token-1234567']);
    // messages shown while the page boots (before the suite can wrap toast): watch the toast's text from the start
    await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const m = document.getElementById('toastMsg'); if (m) new MutationObserver(() => { (window.__qaToasts = window.__qaToasts || []).push(m.textContent); }).observe(m, { childList: true, characterData: true, subtree: true }); }); });
    if (opts.noPopup) await ctx.addInitScript(() => { window.open = function () { return null; }; });
    if (opts.pat) await ctx.addInitScript((v) => { try { localStorage.setItem('asana_pat', v); } catch (e) {} }, opts.pat);
    await page.setViewportSize({ width: opts.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await keepToasts(page);
    await page.waitForTimeout(1200);
    return { ctx, page, store, log };
  }
  const keepToasts = (page) => page.evaluate(() => { if (window.__qaToastWrap) return; window.__qaToastWrap = 1; window.__qaToasts = window.__qaToasts || []; const t = toast; toast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; });
  const fresh = () => ({ calls: [], connected: false, token: 'oauth-qa-token-1', tokens: 0, start: null });
  const card = (page) => page.locator('.ap-int-card[data-k="asana"]');
  // every message the page shows, kept (the toast itself goes after 2.6 s)
  const toast = (page) => page.evaluate(() => (window.__qaToasts || []).join(' | '));

  // 1. Integrations: Connect with Asana in a window, the wait, then the teammate's own token everywhere
  if (want('popup')) {
    const S = fresh();
    const { ctx, page, log } = await open('/dashboard/integrations', S);
    const meta = await card(page).locator('.meta').textContent();
    check('Card: not connected, it says to sign in with Asana (no token talk)', /Sign in with Asana and click Allow/.test(meta) && !/personal access token/.test(meta), meta);
    await card(page).locator('button', { hasText: 'Connect Asana' }).click(); await page.waitForTimeout(300);
    check('Pop-up: Connect with Asana is the main button, the token steps folded under it',
      await page.locator('#v143cOA').isVisible() && /Connect with Asana/.test(await page.locator('#v143cOA').textContent()) && !(await page.locator('#v143cTok').isVisible()) && await page.locator('#v143cPat summary').isVisible());
    check('Pop-up: its title is Connect Asana, not 3 steps', /^Connect Asana$/.test((await page.locator('#v143AsC .ap-m89h').textContent()).trim()));
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.click('#v143cOA')]);
    await pop.waitForURL(/app\.asana\.com\/-\/oauth_authorize/, { timeout: 8000 }).catch(() => {});
    check('Click: a window opens on Asana’s own sign-in', /app\.asana\.com\/-\/oauth_authorize/.test(pop.url()), pop.url());
    check('Click: start asks n8n with where to come back (popup mode, this page as back)', S.start && /^https:\/\/aiparagon\.vercel\.app\/oauth-done\.html\?mode=popup&back=/.test(S.start.return_to) && decodeURIComponent(S.start.return_to).includes(BASE + '/dashboard/integrations'), S.start && S.start.return_to);
    check('Waiting: the button says Waiting for Asana, with Cancel', /Waiting for Asana/.test(await page.locator('#v143cOA').textContent()) && await page.locator('#v143cOAm .v167-cancel').isVisible());
    // Asana's sign-in done: n8n now has the login; the return page tells this window
    S.connected = true;
    const t0 = Date.now();
    // the page navigates itself, as Asana's redirect does (Playwright's goto would start a new window group and cut the opener)
    await pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=asana&ok=1');
    await page.waitForFunction(() => !V167W.on, null, { timeout: 8000 }).catch(() => {});
    if (process.env.DBG) console.log('DBG', JSON.stringify(await page.evaluate(() => ({ on: V167W.on, conn: V167.conn, tok: V167.tok, modal: !!document.getElementById('v143AsC'), vis: !!(document.getElementById('v143AsC') || {}).offsetParent, err: (document.getElementById('v143cOAe') || {}).textContent, btn: (document.getElementById('v143cOA') || {}).textContent }))), JSON.stringify(S.calls), pop.isClosed());
    check('Return page message: the dashboard finishes at once (under 3 s, not the 4 s poll)', Date.now() - t0 < 3000, String(Date.now() - t0));
    // the wait ends first, then the token is fetched, then the window closes: give that a moment under load
    const gone = () => { const m = document.getElementById('v143AsC'); return !m || getComputedStyle(m).display === 'none' || !m.getClientRects().length; };
    await page.waitForFunction(gone, null, { timeout: 5000 }).catch(() => {});
    check('Done: the connect window is gone', await page.evaluate(gone));
    check('Done: says Asana connected as the person', /Asana connected as Pat QA/.test(await toast(page)), await toast(page));
    await page.waitForTimeout(1500);
    const m2 = await card(page).locator('.meta').textContent();
    check('Card: connected as Pat QA, your own Asana on any computer (not "in this browser")', /^Yours\s*Connected as Pat QA/.test(m2) && /your own Asana, on any computer/.test(m2) && !/in this browser/.test(m2), m2);
    check('Card: offers Disconnect', await card(page).locator('.v143-dis').count() === 1);
    check('Browser path: Asana is called with the teammate’s own token', log.some((x) => x.p === '/users/me' && x.auth === 'Bearer oauth-qa-token-1'), JSON.stringify(log.slice(0, 3)));
    check('Nothing kept in this browser: no asana_pat', !(await page.evaluate(() => localStorage.getItem('asana_pat'))));
    check('The token is fetched once, then reused', S.tokens <= 2, String(S.tokens));
    // Disconnect: asks, ends the login in n8n, the card goes back to Connect
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v143-dis').click(); await page.waitForTimeout(1500);
    check('Disconnect: asks about your Asana on every computer', /Disconnect your Asana\?/.test(dlg) && /every computer/.test(dlg), dlg);
    check('Disconnect: n8n is told, and the card says Connect Asana again', S.calls.includes('disconnect') && await card(page).locator('button', { hasText: 'Connect Asana' }).count() === 1);
    await ctx.close();
  }

  // 2. Send to Asana from Tasks with the teammate's own connection: the task goes with their token
  if (want('send')) {
    const S = fresh(); S.connected = true;
    const { ctx, page, log, store } = await open('/dashboard/tasks', S);
    await page.locator('#apTk .ap-tk-call').first().locator('button', { hasText: /^Send to Asana$/ }).first().click(); await page.waitForTimeout(2500);
    const proj = await page.evaluate(() => [...document.querySelectorAll('#cxAsP option')].map((o) => o.textContent));
    check('Send window: the projects come straight from Asana with the person’s token', proj.join('|') === 'Client launches|Internal' && log.some((x) => x.p === '/projects' && x.auth === 'Bearer oauth-qa-token-1'), JSON.stringify(proj));
    await page.click('#apCxAsM button.pri'); await page.waitForTimeout(1500);
    const posts = log.filter((x) => x.m === 'POST');
    check('Send: the task is posted to Asana with the person’s token', posts.length >= 1 && posts.every((x) => x.auth === 'Bearer oauth-qa-token-1'), JSON.stringify(posts.map((x) => x.auth)));
    const saved = store.db.call_outputs[0];
    check('Send: the call says it is in Asana, as before', saved.asana && saved.asana.tasks && saved.asana.tasks.length >= 1, JSON.stringify(saved.asana));
    await ctx.close();
  }

  // 3. A token about to run out is renewed before Asana is called; a pasted token still wins
  if (want('renew')) {
    const S = fresh(); S.connected = true; S.life = 90000;   // 90 s left: under the 2 minutes the page keeps
    const { ctx, page } = await open('/dashboard/integrations', S);
    const n = S.tokens;
    await page.evaluate(() => apAs('status')); await page.waitForTimeout(400);
    check('Renew: a token with under 2 minutes left is fetched again before use', S.tokens > n, n + ' -> ' + S.tokens);
    await ctx.close();
    const S2 = fresh(); S2.connected = true;
    const r = await open('/dashboard/integrations', S2, { pat: 'good-pasted-token-1234567' });
    check('A pasted token wins: n8n is not asked for one', S2.tokens === 0 && r.log.some((x) => x.auth === 'Bearer good-pasted-token-1234567'), String(S2.tokens));
    await r.ctx.close();
  }

  // 4. Errors: not set up, switched off, denied, Cancel
  if (want('errors')) {
    const S = fresh(); S.notSetUp = true;
    const { ctx, page } = await open('/dashboard/integrations', S);
    await card(page).locator('button', { hasText: 'Connect Asana' }).click(); await page.waitForTimeout(300);
    await page.click('#v143cOA'); await page.waitForTimeout(1200);
    check('Not set up: says so, opens the token steps, and closes the blank window', /isn’t set up yet/.test(await page.textContent('#v143cOAe')) && await page.locator('#v143cTok').isVisible() && ctx.pages().length === 1, (await page.textContent('#v143cOAe')) + ' pages=' + ctx.pages().length);
    check('Not set up: the button is back to Connect with Asana', /Connect with Asana/.test(await page.locator('#v143cOA').textContent()) && !(await page.locator('#v143cOA').isDisabled()));
    await ctx.close();
    const S2 = fresh(); S2.off = true;
    const b = await open('/dashboard/integrations', S2);
    await card(b.page).locator('button', { hasText: 'Connect Asana' }).click(); await b.page.waitForTimeout(300);
    await b.page.click('#v143cOA'); await b.page.waitForTimeout(1500);
    check('Workflow off: names it, token steps open', /switched off in n8n/.test(await b.page.textContent('#v143cOAe')) && await b.page.locator('#v143cTok').isVisible(), await b.page.textContent('#v143cOAe'));
    await b.ctx.close();
    // denied in Asana: the return page tells this window
    const S3 = fresh();
    const c = await open('/dashboard/integrations', S3);
    await card(c.page).locator('button', { hasText: 'Connect Asana' }).click(); await c.page.waitForTimeout(300);
    const [pop] = await Promise.all([c.page.waitForEvent('popup'), c.page.click('#v143cOA')]);
    await pop.waitForURL(/oauth_authorize/, { timeout: 8000 }).catch(() => {});
    await pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&provider=asana&error=denied&why=access_denied'); await c.page.waitForTimeout(1500);
    check('Denied: the window says you chose not to connect, the button is back', /You chose not to connect Asana/.test(await c.page.textContent('#v143cOAe')) && /Connect with Asana/.test(await c.page.locator('#v143cOA').textContent()), await c.page.textContent('#v143cOAe'));
    check('Denied: the return page says so, and closes itself after a few seconds', /didn’t connect/.test(await pop.textContent('h1')) && /You chose not to connect Asana/.test(await pop.textContent('#m')) && /closes by itself/.test(await pop.textContent('#m')));
    await c.ctx.close();
    // Cancel while waiting
    const S4 = fresh();
    const d = await open('/dashboard/integrations', S4);
    await card(d.page).locator('button', { hasText: 'Connect Asana' }).click(); await d.page.waitForTimeout(300);
    const [pop2] = await Promise.all([d.page.waitForEvent('popup'), d.page.click('#v143cOA')]);
    await d.page.waitForTimeout(600);
    await d.page.click('#v143cOAm .v167-cancel'); await d.page.waitForTimeout(300);
    const before = S4.calls.length; await d.page.waitForTimeout(4600);
    check('Cancel: the window closes, the button is back and the waiting stops', pop2.isClosed() && /Connect with Asana/.test(await d.page.locator('#v143cOA').textContent()) && S4.calls.length === before, 'calls after cancel ' + (S4.calls.length - before));
    await d.ctx.close();
  }

  // 5. Windows blocked: the same tab goes to Asana and comes back with ?ap_oauth=asana
  if (want('tab')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { noPopup: true });
    await card(page).locator('button', { hasText: 'Connect Asana' }).click(); await page.waitForTimeout(300);
    await page.click('#v143cOA');
    await page.waitForURL(/app\.asana\.com\/-\/oauth_authorize/, { timeout: 8000 }).catch(() => {});
    check('No window: this tab goes to Asana’s sign-in', /app\.asana\.com\/-\/oauth_authorize/.test(page.url()), page.url());
    check('No window: start asked for tab mode, back to this page', S.start && /mode=tab&back=/.test(S.start.return_to), S.start && S.start.return_to);
    S.connected = true;
    await page.goto(BASE + '/oauth-done.html?mode=tab&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=asana&ok=1');
    await page.waitForURL(/\/dashboard\/integrations/, { timeout: 8000 }).catch(() => {});
    await H.settled(page, 'app'); await keepToasts(page); await page.waitForTimeout(1800);
    check('Back in the tab: the address is clean again', !/ap_oauth|ok=1/.test(page.url()), page.url());
    check('Back in the tab: says Asana connected as Pat QA', /Asana connected as Pat QA/.test(await toast(page)), await toast(page));
    await ctx.close();
  }

  // 6. The return page on its own: words, Close, a back address only on AI Paragon's own sites
  if (want('done')) {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push('done page: ' + e.message));
    await page.goto(BASE + '/oauth-done.html?mode=popup&provider=asana&ok=1');
    check('Return page: Asana is connected, with Close this window', /Asana is connected/.test(await page.textContent('h1')) && await page.locator('button', { hasText: 'Close this window' }).isVisible());
    await page.goto(BASE + '/oauth-done.html?mode=popup&provider=asana&error=expired');
    check('Return page: expired says to click Connect again', /took too long/.test(await page.textContent('#m')));
    await page.goto(BASE + '/oauth-done.html?mode=popup&provider=asana&error=asana&why=invalid_scope');
    check('Return page: another error says what Asana said', /invalid scope/.test(await page.textContent('#m')));
    await page.goto(BASE + '/oauth-done.html?mode=tab&provider=asana&ok=1&back=' + encodeURIComponent('https://evil.example.com/x'));
    await page.waitForTimeout(500);
    check('Return page: never goes to an address that is not AI Paragon’s', page.url().startsWith(BASE + '/oauth-done.html'), page.url());
    await page.goto(BASE + '/oauth-done.html?mode=tab&provider=asana&ok=1&back=' + encodeURIComponent('https://aiparagon-evil.vercel.app/dashboard'));
    await page.waitForTimeout(500);
    check('Return page: nor to a look-alike Vercel address (only kaesers-projects previews)', page.url().startsWith(BASE + '/oauth-done.html'), page.url());
    await page.goto(BASE + '/oauth-done.html?mode=tab&provider=%3Cb%3Ex&ok=1');
    check('Return page: odd input is not drawn as markup', !(await page.locator('h1 b').count()) && /The app is connected/.test(await page.textContent('h1')));
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto(BASE + '/oauth-done.html?mode=popup&provider=asana&error=denied');
    check('Return page: fits a phone', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await ctx.close();
  }

  // 6b. The team's Asana works: the card still offers your own, shows both, and each Disconnect is on its card
  if (want('team')) {
    const S = fresh(); const F = { connected: true, off: 0 };
    const extra = (u, method, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (/\/webhook\/asana-proxy/.test(u)) {
        if (b.action === 'status') return { body: { ok: true, connected: true, name: 'Team Bot', email: 'bot@example.com', workspaces: [{ gid: 'w1', name: 'QA Workspace' }] } };
        if (b.action === 'projects') return { body: { ok: true, workspace: { gid: 'w1', name: 'QA Workspace' }, projects: [{ gid: 'p9', name: 'Team project' }] } };
      }
      if (/\/webhook\/fathom-proxy/.test(u)) {
        if (b.action === 'status') return { body: F.connected ? { ok: true, connected: true, hint: 'q4a1' } : { ok: true, connected: false, code: 'not_connected' } };
        if (b.action === 'disconnect') { F.off++; F.connected = false; return { body: { ok: true } }; }
      }
      return null;
    };
    const { ctx, page } = await open('/dashboard/integrations', S, { extra });
    const meta = () => card(page).locator('.meta').textContent();
    const m1 = await meta();
    check('Team connected: the card shows yours (not connected) and the team’s login', /Yours\s*Not connected\. Sign in with Asana/.test(m1) && /Team\s*Connected as Team Bot/.test(m1), m1);
    check('Team connected: Connect Asana is still offered, and no Disconnect for the team’s login', await card(page).locator('button', { hasText: 'Connect Asana' }).count() === 1 && await card(page).locator('.v143-dis').count() === 0);
    check('Team connected: the status says Team connected', /Team connected/.test(await card(page).locator('.st').textContent()));
    await card(page).locator('button', { hasText: 'Connect Asana' }).click(); await page.waitForTimeout(300);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.click('#v143cOA')]);
    await pop.waitForURL(/oauth_authorize/, { timeout: 8000 }).catch(() => {});
    S.connected = true;
    await pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&provider=asana&ok=1');
    await page.waitForFunction(() => /Yours\s*Connected as Pat QA/.test((document.querySelector('.ap-int-card[data-k="asana"] .meta') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
    const m2 = await meta();
    check('Your own connected: the card says so, keeps the team line, and offers Disconnect', /Yours\s*Connected as Pat QA/.test(m2) && /Team\s*Connected as Team Bot/.test(m2) && await card(page).locator('.v143-dis').count() === 1 && await card(page).locator('button', { hasText: 'Connect Asana' }).count() === 0, m2);
    page.once('dialog', (d) => d.accept());
    await card(page).locator('.v143-dis').click();
    await page.waitForFunction(() => /Yours\s*Not connected/.test((document.querySelector('.ap-int-card[data-k="asana"] .meta') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
    const m3 = await meta();
    check('Disconnect yours: back to Connect Asana, the team line stays', !S.connected && /Yours\s*Not connected/.test(m3) && /Team\s*Connected as Team Bot/.test(m3) && await card(page).locator('button', { hasText: 'Connect Asana' }).count() === 1, m3);
    // Fathom: v167 put the team key's Disconnect on the card; since v172 it is in Manage team key (the card's own
    // Disconnect is for a teammate's own Fathom), still asking first
    const fc = page.locator('.ap-int-card[data-k="calls"]');
    check('Fathom: the card offers Manage team key (no team Disconnect on the card since v172)', await fc.locator('button', { hasText: 'Manage team key' }).count() === 1 && await fc.locator('.v167-ftdis').count() === 0, (await fc.textContent()).slice(0, 200));
    let fd = '';
    page.once('dialog', (d) => { fd = d.message(); d.accept(); });
    await fc.locator('button', { hasText: 'Manage team key' }).click();
    await page.locator('#apFtModal button[onclick^="apFtDisconnect"]').click({ timeout: 10000 });
    await page.waitForFunction(() => /Connect Fathom|Add a team key/.test((document.querySelector('.ap-int-card[data-k="calls"] .acts') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
    check('Fathom: the team key’s Disconnect asks first (the whole team), then the key is gone', /whole team/.test(fd) && F.off === 1, fd);
    await page.keyboard.press('Escape').catch(() => {});
    // Send to Asana through the team's login says so and offers your own
    await page.evaluate(() => apGo('tasks')); await page.waitForTimeout(1500);
    await page.evaluate(() => apCxAsana('fathom-qa-1')); await page.waitForTimeout(1500);
    const note = page.locator('#cxAsBody .v167-teamnote');
    check('Send through the team: the window says it uses the team’s login, with Connect your own Asana', await note.isVisible() && /team’s Asana login/.test(await note.textContent()), await page.locator('#cxAsBody').textContent().catch(() => ''));
    await note.locator('.v167-own').click(); await page.waitForTimeout(400);
    check('Connect your own Asana opens Connect with Asana', await page.locator('#v143cOA').isVisible() && !(await page.locator('#apCxAsM').isVisible().catch(() => false)));
    await ctx.close();
  }

  // 7. On a phone the connect pop-up fits
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { width: 390 });
    await page.evaluate(() => v143AsConnect()); await page.waitForTimeout(400);
    const fit = await page.evaluate(() => { const b = document.getElementById('v143cOA'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth }; });
    check('Phone: the pop-up and its button fit, no sideways scroll', !fit.over && fit.right <= fit.w, JSON.stringify(fit));
    check('The window’s message is taken only from AI Paragon’s site and its kaesers-projects previews', await page.evaluate(() => V167_ORIG.test('https://aiparagon.vercel.app') && V167_ORIG.test('https://aiparagon-git-x-kaesers-projects.vercel.app') && !V167_ORIG.test('https://aiparagon-evil.vercel.app') && !V167_ORIG.test('https://aiparagon.vercel.app.evil.com')));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
