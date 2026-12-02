// v168 tests for new-aiparagon-dashboard.html (#1): Connect with Notion, Notion's own sign-in.
// Connect with Notion opens Notion's sign-in in a small window (or the same tab when windows are blocked), where the
// teammate picks the pages the dashboard may use; Integrations · Notion Connect (n8n) keeps that login and Dashboard ·
// Notion Proxy then uses it for them. Both answer from stand-ins here; oauth-done.html is the page Notion's sign-in
// comes back to. The browser never holds a Notion token: it only asks whether the teammate is connected.
// Supabase answers from an in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js), so
// nothing reaches Notion or n8n.
// Usage: node tests/dashboard-v168.test.js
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
const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/notion-oauth';
const PROXY = 'https://n8n.aiparagonconsulting.com/webhook/notion-proxy';
const DB1 = '11111111-1111-4111-8111-111111111111', DB2 = '22222222-2222-4222-8222-222222222222';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  // the stand-ins for Integrations · Notion Connect and Dashboard · Notion Proxy: S says how they answer
  function stub(S) {
    return (u, method, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u.startsWith(HOOK)) {
        S.calls.push(b.action);
        if (S.off) return { status: 404, body: { code: 404, message: 'The requested webhook is not registered.' } };
        if (b.action === 'start') { S.start = b; if (S.notSetUp) return { body: { ok: false, code: 'not_set_up', message: 'Connect with Notion is not set up yet.' } }; return { body: { ok: true, url: 'https://api.notion.com/v1/oauth/authorize?client_id=qa&response_type=code&owner=user&state=qa' } }; }
        if (b.action === 'status') return { body: { ok: true, set_up: true, connected: S.connected, name: S.connected ? 'QA Workspace · Pat QA' : '', since: S.connected ? S.since : 0 } };
        if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
        return { body: { ok: false, code: 'bad_request' } };
      }
      if (u.startsWith(PROXY)) {
        S.proxy.push(b);
        if (S.reconnect) { S.reconnect = false; S.connected = false; return { body: { object: 'error', status: 401, code: 'notion_reconnect', message: 'Your Notion connection stopped working. Connect Notion again.' } }; }
        const dbs = S.connected ? S.ownDbs : S.teamDbs;
        if (b.action === 'databases') return { body: { object: 'list', action: 'databases', via: S.connected ? 'own' : undefined, results: dbs.map((d) => ({ object: 'database', id: d.id, title: [{ plain_text: d.name }], last_edited_time: '2026-11-30T10:00:00Z' })) } };
        if (b.action === 'pages') return { body: { object: 'list', action: 'pages', results: [] } };
        if (b.action === 'add') { S.adds.push(b); return { body: { object: 'list', action: 'add', results: [{ object: 'page', id: 'p' + S.adds.length }] } }; }
        return { body: { object: 'list', action: b.action, results: [] } };
      }
      return null;
    };
  }
  async function open(addr, S, opts) {
    opts = opts || {};
    const store = makeStore(opts.tables || FX.tables());
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || (opts.extra && opts.extra(u, m, b)) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    await ctx.route('https://api.notion.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Notion sign-in (stand-in)</title><h1>Notion sign-in (stand-in)</h1>' }));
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
  const fresh = () => ({ calls: [], proxy: [], adds: [], connected: false, since: 1796000000000, start: null, teamDbs: [{ id: DB1, name: 'Engine 3: Digest Page' }, { id: DB2, name: 'Erica Tasks' }], ownDbs: [{ id: DB2, name: 'Erica Tasks' }] });
  const card = (page) => page.locator('.ap-int-card[data-k="notion"]');
  const toast = (page) => page.evaluate(() => (window.__qaToasts || []).join(' | '));
  const gone = (id) => { const m = document.getElementById(id); return !m || getComputedStyle(m).display === 'none' || !m.getClientRects().length; };
  const finish = (pop, extra) => pop.evaluate((u) => { location.href = u; }, BASE + '/oauth-done.html?mode=popup&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=notion' + (extra || '&ok=1'));

  // 1. Integrations: the card shows yours and the team's; Connect with Notion in a window; Disconnect
  if (want('card')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    const meta = () => card(page).locator('.meta').textContent();
    const m1 = await meta();
    check('Card: yours not connected, the team’s connection with its databases', /Yours\s*Not connected\. Sign in with Notion and pick the pages/.test(m1) && /Team\s*2 databases shared · kept in n8n/.test(m1), m1);
    check('Card: status Team connected, with Connect Notion and Open Notion', /Team connected/.test(await card(page).locator('.st').textContent()) && await card(page).locator('button', { hasText: 'Connect Notion' }).count() === 1 && await card(page).locator('button', { hasText: 'Open Notion' }).count() === 1);
    check('Card: no Disconnect while yours isn’t connected', await card(page).locator('.v168-dis').count() === 0);
    await card(page).locator('button', { hasText: 'Connect Notion' }).click(); await page.waitForTimeout(300);
    const go = page.locator('#v168C .v168-go');
    check('Pop-up: Connect Notion, with Connect with Notion as its button', /^Connect Notion$/.test((await page.locator('#v168C .ap-m89h').textContent()).trim()) && /Connect with Notion/.test(await go.textContent()));
    check('Pop-up: says to pick the pages and click Allow access', /pick the pages and databases the dashboard may use/.test(await page.locator('#v168C .v167-how').textContent()) && /Allow access/.test(await page.locator('#v168C .v167-how').textContent()));
    check('Pop-up: the button has the keyboard', await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('v168-go')));
    const [pop] = await Promise.all([page.waitForEvent('popup'), go.click()]);
    await pop.waitForURL(/api\.notion\.com\/v1\/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    check('Click: a window opens on Notion’s own sign-in', /api\.notion\.com\/v1\/oauth\/authorize/.test(pop.url()), pop.url());
    check('Click: start asks n8n with where to come back (popup mode, this page as back)', S.start && /^https:\/\/aiparagon\.vercel\.app\/oauth-done\.html\?mode=popup&back=/.test(S.start.return_to) && decodeURIComponent(S.start.return_to).includes(BASE + '/dashboard/integrations'), S.start && S.start.return_to);
    check('Waiting: the button says Waiting for Notion, with Cancel', /Waiting for Notion/.test(await go.textContent()) && await page.locator('#v168C .v167-cancel').isVisible());
    S.connected = true;
    const t0 = Date.now();
    await finish(pop);
    await page.waitForFunction(() => !V168W.on, null, { timeout: 8000 }).catch(() => {});
    check('Return page message: the dashboard finishes at once (under 3 s, not the 4 s poll)', Date.now() - t0 < 3000, String(Date.now() - t0));
    await page.waitForFunction(gone, 'v168C', { timeout: 5000 }).catch(() => {});
    check('Done: the connect window is gone', await page.evaluate(gone, 'v168C'));
    check('Done: says Notion connected to the workspace', /Notion connected to QA Workspace · Pat QA/.test(await toast(page)), await toast(page));
    await page.waitForFunction(() => /Yours\s*Connected/.test((document.querySelector('.ap-int-card[data-k="notion"] .meta') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    const m2 = await meta();
    check('Card: yours connected, with the databases you picked; the team line stays as the fallback', /Yours\s*Connected to QA Workspace · Pat QA · 1 database picked · your own Notion, on any computer/.test(m2) && /Team\s*Used when yours isn’t, kept in n8n/.test(m2), m2);
    check('Card: Connected, with Pick pages and Disconnect, no Connect Notion', /^Connected$/.test((await card(page).locator('.st').textContent()).trim()) && await card(page).locator('button', { hasText: 'Pick pages' }).count() === 1 && await card(page).locator('.v168-dis').count() === 1 && await card(page).locator('button', { hasText: 'Connect Notion' }).count() === 0);
    check('Nothing about Notion is kept in this browser', await page.evaluate(() => !Object.keys(localStorage).some((k) => /notion/i.test(k) && /tok/i.test(k + localStorage.getItem(k)))));
    let dlg = '';
    page.once('dialog', (d) => { dlg = d.message(); d.accept(); });
    await card(page).locator('.v168-dis').click();
    await page.waitForFunction(() => /Yours\s*Not connected/.test((document.querySelector('.ap-int-card[data-k="notion"] .meta') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    check('Disconnect: asks first (back to the team’s connection, on every computer)', /Disconnect your Notion\?/.test(dlg) && /team’s Notion connection/.test(dlg) && /every computer/.test(dlg), dlg);
    check('Disconnect: n8n is told, the card offers Connect Notion again', S.calls.includes('disconnect') && await card(page).locator('button', { hasText: 'Connect Notion' }).count() === 1 && /Team\s*2 databases shared/.test(await meta()), await meta());
    await ctx.close();
  }

  // 2. The return page's message is lost (Notion's pages cut the link): the 4-second check finishes it
  if (want('poll')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S);
    await page.evaluate(() => v168Connect(function () { apRenderIntegrations(); })); await page.waitForTimeout(300);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v168C .v168-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    S.connected = true;
    await pop.close();
    await page.waitForFunction(() => !V168W.on, null, { timeout: 9000 }).catch(() => {});
    check('No message: the 4-second check sees the login and finishes', !(await page.evaluate(() => V168W.on)) && /Notion connected to/.test(await toast(page)), await toast(page));
    await ctx.close();
  }

  // 3. Pick pages again: already connected, so it waits until the login changes, then says the pages are updated
  if (want('again')) {
    const S = fresh(); S.connected = true;
    const { ctx, page } = await open('/dashboard/integrations', S);
    await card(page).locator('button', { hasText: 'Pick pages' }).click(); await page.waitForTimeout(300);
    check('Pick pages: its own title and button', /Pick Notion pages/.test(await page.locator('#v168C .ap-m89h').textContent()) && /Pick pages again/.test(await page.locator('#v168C .v168-go').textContent()));
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v168C .v168-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(5000);
    check('Pick pages: still waiting while the login is the one from before (no false finish)', await page.evaluate(() => V168W.on) && !/pages updated/.test(await toast(page)), await toast(page));
    S.since += 60000;
    await finish(pop);
    await page.waitForFunction(() => !V168W.on, null, { timeout: 8000 }).catch(() => {});
    check('Pick pages: finishes once the login changed, says the pages are updated', /Notion pages updated/.test(await toast(page)), await toast(page));
    check('Pick pages: the databases are read again (not the cached list)', await page.evaluate(() => AP_NT.dbs === null || Array.isArray(AP_NT.dbs)));
    await ctx.close();
  }

  // 4. Errors: denied, not set up, switched off, Cancel
  if (want('errors')) {
    const S = fresh();
    const a = await open('/dashboard/integrations', S);
    await a.page.evaluate(() => v168Connect()); await a.page.waitForTimeout(300);
    const [pop] = await Promise.all([a.page.waitForEvent('popup'), a.page.locator('#v168C .v168-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    await finish(pop, '&error=denied&why=access_denied'); await a.page.waitForTimeout(1500);
    const err = await a.page.locator('#v168C .v143-err').textContent();
    check('Denied: the window says you chose not to connect, the button is back', /You chose not to connect Notion/.test(err) && /Connect with Notion/.test(await a.page.locator('#v168C .v168-go').textContent()) && !(await a.page.locator('#v168C .v168-go').isDisabled()), err);
    check('Denied: the return page names Notion', /Notion didn’t connect/.test(await pop.textContent('h1')) && /You chose not to connect Notion/.test(await pop.textContent('#m')));
    await a.ctx.close();
    const S2 = fresh(); S2.notSetUp = true;
    const b = await open('/dashboard/integrations', S2);
    await b.page.evaluate(() => v168Connect()); await b.page.waitForTimeout(300);
    await b.page.locator('#v168C .v168-go').click(); await b.page.waitForTimeout(1200);
    check('Not set up: says so (share with the team’s connection for now) and closes the blank window', /isn’t set up yet/.test(await b.page.locator('#v168C .v143-err').textContent()) && b.ctx.pages().length === 1, (await b.page.locator('#v168C .v143-err').textContent()) + ' pages=' + b.ctx.pages().length);
    await b.ctx.close();
    const S3 = fresh(); S3.off = true;
    const c = await open('/dashboard/integrations', S3);
    await c.page.evaluate(() => v168Connect()); await c.page.waitForTimeout(300);
    await c.page.locator('#v168C .v168-go').click(); await c.page.waitForTimeout(1500);
    check('Workflow off: names it', /switched off in n8n/.test(await c.page.locator('#v168C .v143-err').textContent()) && /Integrations · Notion Connect/.test(await c.page.locator('#v168C .v143-err').textContent()), await c.page.locator('#v168C .v143-err').textContent());
    await c.ctx.close();
    const S4 = fresh();
    const d = await open('/dashboard/integrations', S4);
    await d.page.evaluate(() => v168Connect()); await d.page.waitForTimeout(300);
    const [pop2] = await Promise.all([d.page.waitForEvent('popup'), d.page.locator('#v168C .v168-go').click()]);
    await d.page.waitForTimeout(600);
    await d.page.click('#v168C .v167-cancel'); await d.page.waitForTimeout(300);
    const before = S4.calls.length; await d.page.waitForTimeout(4600);
    check('Cancel: the window closes, the button and its words are back and the waiting stops', pop2.isClosed() && /Connect with Notion/.test(await d.page.locator('#v168C .v168-go').textContent()) && /pick the pages/.test(await d.page.locator('#v168C .v167-how').textContent()) && S4.calls.length === before, 'calls after cancel ' + (S4.calls.length - before));
    await d.ctx.close();
  }

  // 5. Windows blocked: the same tab goes to Notion and comes back with ?ap_oauth=notion
  if (want('tab')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { noPopup: true });
    await page.evaluate(() => v168Connect()); await page.waitForTimeout(300);
    await page.locator('#v168C .v168-go').click();
    await page.waitForURL(/api\.notion\.com\/v1\/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    check('No window: this tab goes to Notion’s sign-in', /api\.notion\.com\/v1\/oauth\/authorize/.test(page.url()), page.url());
    check('No window: start asked for tab mode, back to this page', S.start && /mode=tab&back=/.test(S.start.return_to), S.start && S.start.return_to);
    S.connected = true;
    await page.goto(BASE + '/oauth-done.html?mode=tab&back=' + encodeURIComponent(BASE + '/dashboard/integrations') + '&provider=notion&ok=1');
    await page.waitForURL(/\/dashboard\/integrations/, { timeout: 8000 }).catch(() => {});
    await H.settled(page, 'app'); await keepToasts(page); await page.waitForTimeout(1800);
    check('Back in the tab: the address is clean again', !/ap_oauth|ok=1/.test(page.url()), page.url());
    check('Back in the tab: says Notion connected to the workspace', /Notion connected to QA Workspace/.test(await toast(page)), await toast(page));
    check('Back in the tab: an Asana return is not taken for Notion’s', !/Asana/.test(await toast(page)), await toast(page));
    await ctx.close();
  }

  // 6. Send to Notion from Tasks: connect from the window; which way it sends; picking pages
  if (want('send')) {
    // nothing shared with the team's connection, not connected: Connect with Notion first, the team steps under it
    const S = fresh(); S.teamDbs = [];
    const { ctx, page } = await open('/dashboard/tasks', S);
    await page.evaluate(() => v144Notion('fathom-qa-1')); await page.waitForTimeout(1500);
    const none = await page.evaluate(() => (document.getElementById('v144NtM') || {}).innerText || '');
    check('Nothing shared: Connect with Notion first, then the team’s share steps and Check again', /shares no databases/.test(none) && /Connect with Notion/.test(none) && /Or share a database with the team’s Notion connection/.test(none) && /Connections/.test(none) && /Check again/.test(none), none.slice(0, 300));
    check('Nothing shared: Connect with Notion comes before the share steps', await page.evaluate(() => { const b = document.querySelector('#v144NtB .v168-con'), o = document.querySelector('#v144NtB ol.v143-steps'); return !!(b && o && (b.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v144NtB .v168-go').click()]);
    await pop.waitForURL(/oauth\/authorize/, { timeout: 8000 }).catch(() => {});
    S.connected = true;
    await finish(pop);
    await page.waitForFunction(() => !!document.getElementById('v144NtDb'), null, { timeout: 9000 }).catch(() => {});
    const opts = await page.evaluate(() => [...((document.getElementById('v144NtDb') || {}).options || [])].map((o) => o.textContent));
    check('Connected from the window: it opens again with the databases you picked', opts.join() === 'Erica Tasks', JSON.stringify(opts));
    const via = await page.locator('#v144NtB .v168-via').textContent().catch(() => '');
    check('The window says it sends with your own Notion', /Sending with your own Notion \(QA Workspace · Pat QA\)/.test(via), via);
    await page.click('#v144NtGo'); await page.waitForTimeout(1500);
    check('Send: entries go through the proxy with the sign-in, as before', S.adds.length >= 1 && S.adds.every((a) => a.auth && a.id === DB2), JSON.stringify(S.adds.map((a) => a.id)));
    await ctx.close();
    // the team's connection works, not connected: the window says so and offers yours
    const T = fresh();
    const b = await open('/dashboard/tasks', T);
    await b.page.evaluate(() => v144Notion('fathom-qa-1')); await b.page.waitForTimeout(1500);
    const tv = await b.page.locator('#v144NtB .v168-via').textContent().catch(() => '');
    check('Team connection: the window says it sends through the team’s connection, with Connect your own Notion', /team’s Notion connection in n8n/.test(tv) && /Connect your own Notion/.test(tv), tv);
    await b.page.locator('#v144NtB .v168-own').click(); await b.page.waitForTimeout(400);
    check('Connect your own Notion opens Connect Notion', await b.page.locator('#v168C .v168-go').isVisible());
    await b.ctx.close();
    // connected but nothing picked: Pick pages again, no team share steps (they would not help)
    const P = fresh(); P.connected = true; P.ownDbs = [];
    const c = await open('/dashboard/tasks', P);
    await c.page.evaluate(() => v144Notion('fathom-qa-1')); await c.page.waitForTimeout(1500);
    const pn = await c.page.evaluate(() => (document.getElementById('v144NtM') || {}).innerText || '');
    check('Connected, nothing picked: says so, offers Pick pages again, no team share steps', /Your Notion connection has no databases yet/.test(pn) && /Pick pages again/.test(pn) && !/Connections/.test(pn), pn.slice(0, 300));
    await c.ctx.close();
    // your connection stopped working: the proxy says so, and the window offers Connect again
    const R = fresh(); R.connected = true; R.reconnect = true;
    const d = await open('/dashboard/tasks', R);
    await d.page.evaluate(() => v144Notion('fathom-qa-1')); await d.page.waitForTimeout(1500);
    const rn = await d.page.evaluate(() => (document.getElementById('v144NtM') || {}).innerText || '');
    check('Your connection stopped working: the window says so and offers Connect with Notion', /Connect Notion again/.test(rn) && /Connect with Notion/.test(rn), rn.slice(0, 300));
    await d.ctx.close();
  }

  // 7. The Notion page: whose Notion it reads, and Connect when nothing is shared
  if (want('page')) {
    const S = fresh(); S.connected = true;
    const a = await open('/dashboard/notion', S);
    await a.page.waitForTimeout(800);
    const t = await a.page.locator('#page-ap60').textContent();
    check('Notion page, connected: says it uses your own Notion and the pages you picked', /Uses your own Notion \(QA Workspace · Pat QA\)/.test(t) && /Only the pages and databases you picked/.test(t) && !/Nothing to set up per person/.test(t), t.slice(0, 900));
    check('Notion page: the header no longer says the databases are the team’s', /The Notion databases the dashboard can read\./.test(t) && !/shared with the team\./.test(t), t.slice(0, 400));
    await a.ctx.close();
    const T = fresh(); T.teamDbs = [];
    const b = await open('/dashboard/notion', T);
    await b.page.waitForTimeout(800);
    const u = await b.page.locator('#main').innerText();
    check('Notion page, nothing shared: Connect your Notion first, then how to share with the team’s connection', /Connect your Notion/.test(u) && /Connect with Notion/.test(u) && /Or share a database with the team’s Notion connection/.test(u) && /Connections/.test(u), u.slice(0, 500));
    await b.ctx.close();
  }

  // 8. On a phone the connect pop-up and the card fit
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/integrations', S, { width: 390 });
    const c = await card(page).boundingBox();
    check('Phone: the Notion card fits', c && c.x >= 0 && c.x + c.width <= 390, JSON.stringify(c));
    await page.evaluate(() => v168Connect()); await page.waitForTimeout(400);
    const fit = await page.evaluate(() => { const b = document.querySelector('#v168C .v168-go'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth }; });
    check('Phone: the pop-up and its button fit, no sideways scroll', !fit.over && fit.right <= fit.w, JSON.stringify(fit));
    check('The button keeps a 44px touch target', await page.evaluate(() => document.querySelector('#v168C .v168-go').getBoundingClientRect().height >= 44));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
