// v177 tests for new-aiparagon-dashboard.html (#1): DocuSign for the team. One DocuSign login for the whole team
// (Integrations · DocuSign Connect in n8n), Send for signature on a lead's uploaded file and on its client proposal
// (Dashboard · DocuSign in n8n), DocuSign's own window to place the fields, and the signed copy filed in the lead's files.
// Both workflows answer from a stand-in here and Supabase from the in-memory store, so nothing reaches DocuSign or n8n.
// Usage: node tests/dashboard-v177.test.js   (ONLY=card,file,proposal,filing,phone,page)
const path = require('path');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const FX = require('./lib/qa-fixtures');

const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + String(detail).slice(0, 300) + ']'));
}
const ONLY = process.env.ONLY || '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
const N8N = 'https://n8n.aiparagonconsulting.com/webhook/';
const L1 = FX.L1;
const PDF = Buffer.from('%PDF-1.4 a QA form to sign');

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  const fresh = () => ({ calls: [], connected: true, setUp: true, rows: [], n: 0, sent: [] });
  function stub(S) {
    return (u, m, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u === N8N + 'docusign-oauth') {
        S.calls.push('oauth:' + b.action);
        if (b.action === 'status') return { body: S.setUp ? { ok: true, set_up: true, connected: S.connected, env: 'demo', name: S.connected ? 'AI Paragon QA' : '', user_name: 'QA Tester', by: 'qa@aiparagonconsulting.com', since: 1798000000000 } : { ok: true, set_up: false, connected: false } };
        if (b.action === 'disconnect') { S.connected = false; return { body: { ok: true, connected: false } }; }
        if (b.action === 'start') return { body: { ok: true, url: 'https://account-d.docusign.com/oauth/auth?state=qa' } };
        return { body: { ok: false, code: 'bad_request' } };
      }
      if (u === N8N + 'docusign') {
        S.calls.push(b.action);
        if (b.action === 'list' || b.action === 'sync') return { body: { ok: true, rows: b.action === 'sync' ? S.rows.filter((r) => r.envelope_id === b.envelope_id) : S.rows } };
        if (b.action === 'send') { S.sent.push(b); const id = 'env-' + (++S.n); S.rows.unshift({ envelope_id: id, doc_name: b.name, source: b.source, file_id: b.file_id, lead_email: String(b.lead_email || '').toLowerCase(), lead_name: b.lead_name, signers: b.signers.map((s) => ({ ...s, status: 'created' })), status: 'draft', sent_ms: Date.now(), filed_ms: 0 });
          return { body: { ok: true, envelope_id: id, sender_url: 'https://appdemo.docusign.com/send/' + id } }; }
        if (b.action === 'void') { const r = S.rows.find((x) => x.envelope_id === b.envelope_id); if (r) r.status = 'voided'; return { body: { ok: true } }; }
        if (b.action === 'signed') { const r = S.rows.find((x) => x.envelope_id === b.envelope_id); if (!r || r.status !== 'completed' || r.filed_ms || r.claimed) return { body: { ok: true, claimed: false } }; r.claimed = 1; return { body: { ok: true, claimed: true, b64: Buffer.from('%PDF signed copy').toString('base64'), name: r.doc_name } }; }
        if (b.action === 'filed') { const r = S.rows.find((x) => x.envelope_id === b.envelope_id); if (r) r.filed_ms = Date.now(); return { body: { ok: true } }; }
        return { body: { ok: false, code: 'bad_request' } };
      }
      return null;
    };
  }
  async function open(addr, S, o) {
    o = o || {};
    const t = FX.tables(); if (o.more) o.more(t);
    const store = makeStore(t);
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    page.on('dialog', (d) => d.accept());
    await page.route('**/storage/v1/object/public/lead-files/**', (route) => route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'access-control-allow-origin': '*' }, body: PDF }));
    await ctx.addInitScript(() => {
      window.__qaToasts = [];
      try { localStorage.setItem('ap.v178.how', 'email'); } catch (e) {} // v178: these send by email; signing here is tests/dashboard-v178.test.js
      window.__pops = []; window.__v177Pop = () => { const w = { closed: false, location: { href: 'about:blank' }, close() { this.closed = true; } }; window.__pops.push(w); return w; };
    });
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.evaluate(() => { const t = nwToast; nwToast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; const t2 = toast; toast = function (m) { window.__qaToasts.push(String(m)); return t2.apply(this, arguments); }; });
    await page.waitForTimeout(1500);
    return { ctx, page, store };
  }
  const toasts = (page) => page.evaluate(() => window.__qaToasts.join(' | '));
  const card = (page) => page.locator('.ap-int-card[data-k="docusign"]');
  const waitCard = (page, re) => page.waitForFunction((s) => new RegExp(s).test((document.querySelector('.ap-int-card[data-k="docusign"]') || {}).textContent || ''), re.source, { timeout: 9000 }).catch(() => {});

  // 1. Integrations: the DocuSign card, not set up, not connected, connected; the list; Disconnect
  if (want('card')) {
    let S = fresh(); S.setUp = false; S.connected = false;
    let { ctx, page } = await open('/dashboard/integrations', S);
    await waitCard(page, /Not set up/);
    let t = await card(page).textContent().catch(() => '');
    check('Card: not set up says the app’s keys aren’t in n8n, with no Connect', /Not set up yet: the DocuSign app’s keys aren’t in n8n/.test(t) && !(await card(page).locator('.v177-go').count()), t);
    await ctx.close();
    S = fresh(); S.connected = false;
    ({ ctx, page } = await open('/dashboard/integrations', S));
    await waitCard(page, /Not connected/);
    t = await card(page).textContent().catch(() => '');
    check('Card: not connected offers Connect DocuSign', /Not connected\. Sign in once with DocuSign for the whole team/.test(t) && (await card(page).locator('.v177-go').count()) === 1, t);
    await card(page).locator('.v177-go').click(); await page.waitForTimeout(300);
    check('Connect DocuSign opens the connect window with DocuSign’s button', /Connect DocuSign/.test(await page.locator('#v172C .ap-m89h').textContent().catch(() => '')) && /Connect with DocuSign/.test(await page.locator('#v172C .v172-go').textContent().catch(() => '')));
    await ctx.close();
    S = fresh(); S.rows = [{ envelope_id: 'env-9', doc_name: 'Engagement letter.pdf', source: 'file', file_id: 'x', lead_email: L1, lead_name: 'Pat QA', signers: [{ name: 'Pat QA', email: L1, status: 'sent' }], status: 'sent', sent_ms: Date.now() - 3600e3, filed_ms: 0 }];
    ({ ctx, page } = await open('/dashboard/integrations', S));
    await waitCard(page, /Connected to/);
    t = await card(page).textContent().catch(() => '');
    check('Card: connected names the account and who, test mode, and how many were sent', /Connected to AI Paragon QA as QA Tester/.test(t) && /Test mode/.test(t) && /1 document sent for signature/.test(t), t);
    const btns = await card(page).locator('.acts button').allTextContents();
    check('Card: Documents sent for signature and Disconnect', btns.join('|') === 'Documents sent for signature|Disconnect', btns.join('|'));
    await card(page).locator('button', { hasText: 'Documents sent for signature' }).click(); await page.waitForTimeout(900);
    t = await page.locator('#v177List').textContent().catch(() => '');
    check('The list shows each envelope, where it stands and who signs', /Engagement letter\.pdf/.test(t) && /Out for signature/.test(t) && /Pat QA/.test(t), t);
    await page.locator('#v177List .v177-void').click(); await page.waitForTimeout(900);
    check('Cancel asks first, then cancels it at DocuSign', S.calls.includes('void') && S.rows[0].status === 'voided');
    await page.evaluate(() => nwModalClose());
    await page.evaluate(() => apGo('integrations')); await waitCard(page, /Connected to/);
    await card(page).locator('.v177-dis').click(); await page.waitForTimeout(1200);
    check('Disconnect asks first and ends the team login', S.calls.includes('oauth:disconnect') && !S.connected);
    await ctx.close();
  }

  // 2. A lead's uploaded file: Send for signature from its preview
  if (want('file')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/lead-pipeline', S);
    await page.evaluate((e) => openE1Lead(e), L1); await page.waitForTimeout(2600);
    const tab = page.locator('#apChrome .rd-tab', { hasText: /^Files/ }); if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(800); }
    await page.locator('#main .v145-wr .v153-open', { hasText: 'QA-Form-ADV' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(600);
    const send = page.locator('#v153Body .nw-d-foot .v177-send');
    check('The file’s preview has Send for signature in its foot', (await send.count()) === 1);
    await send.click(); await page.waitForTimeout(500);
    const mt = await page.locator('#v177SB').textContent().catch(() => '');
    check('The Send window names the file, and the lead is the first signer', /QA-Form-ADV/.test(mt) && (await page.inputValue('#v177Signers [data-f="email"]')) === L1, mt);
    await page.fill('#v177Signers [data-f="email"]', 'nope'); await page.click('#v177Go'); await page.waitForTimeout(300);
    check('A bad email is caught on the page, nothing sent', /name and an email/.test(await page.locator('#v177Msg2').textContent()) && !S.calls.includes('send'));
    await page.fill('#v177Signers [data-f="email"]', L1);
    await page.click('text=+ Add a signer'); await page.waitForTimeout(200);
    const rows = page.locator('#v177Signers .v177-sg');
    await rows.nth(1).locator('[data-f="name"]').fill('Erica QA'); await rows.nth(1).locator('[data-f="email"]').fill('erica@aiparagonconsulting.com');
    await page.check('#v177Order');
    await page.click('#v177Go'); await page.waitForTimeout(1500);
    const sd = S.sent[0] || {};
    check('Send: the file’s own bytes, the lead, the file id, two signers in order', sd.b64 === PDF.toString('base64') && sd.source === 'file' && sd.file_id === '00000000-0000-4000-8000-0000000f1001' && sd.lead_email === L1 && sd.order === true && (sd.signers || []).length === 2, JSON.stringify({ ...sd, b64: (sd.b64 || '').slice(0, 20) }));
    const pop = await page.evaluate(() => window.__pops[0] && window.__pops[0].location.href);
    check('DocuSign’s own window opens on the sender view', pop === 'https://appdemo.docusign.com/send/env-1', pop);
    S.rows[0].status = 'sent';
    // v181: n8n is asked every 15 seconds while DocuSign's window is open (it was every 4)
    await page.waitForFunction(() => window.__qaToasts.some((m) => /Sent for signature: /.test(m)), null, { timeout: 20000 }).catch(() => {});
    check('Once DocuSign says it went out, the window closes and the dashboard says so', /Sent for signature: QA-Form-ADV/.test(await toasts(page)) && await page.evaluate(() => window.__pops[0].closed));
    await page.waitForTimeout(500);
    const st = await page.locator('#v153Body .v177-st').textContent().catch(() => '');
    check('The preview shows where it stands at DocuSign', /Out for signature/.test(st), st);
    await page.evaluate(() => { window.__v177Pop = () => null; });
    await page.locator('#v153Body .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(400);
    check('A blocked window says so and sends nothing more', /blocked the DocuSign window/.test(await page.locator('#v177Msg2').textContent()) && S.sent.length === 1);
    await ctx.close();
  }

  // 3. The client proposal's toolbar
  if (want('proposal')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/lead-pipeline', S);
    const r = await page.evaluate((em) => {
      V132.props[em] = [{ id: 'qa-prop', run_id: em, agent: 'client_proposal', created_at: new Date().toISOString(), data: { doc: { kicker: 'Proposal and Scope of Work', title: 'A pilot for Pat', client: 'QA Firm', sections: [{ title: 'Scope', body: 'Month-end reporting in two weeks.' }] } } }];
      const bar = v132DocBar(em); V132.edit = em; const editing = v132DocBar(em); V132.edit = null;
      let html = ''; try { html = v177PropHtml(em); } catch (e) { html = 'ERR ' + e.message; }
      return { bar, editing, html };
    }, L1);
    check('The proposal toolbar has Send for signature next to Save as PDF, and not while editing', /Save as PDF<\/button><button class="rd-btn sm v177-send"/.test(r.bar) && !/v177-send/.test(r.editing), r.bar.slice(0, 300));
    check('The proposal goes to DocuSign as a whole web page with its styles', /^<!doctype html>/.test(r.html) && /<style>/.test(r.html) && /Month-end reporting/.test(r.html), r.html.slice(0, 200));
    await page.evaluate((em) => v177SendProp(em), L1); await page.waitForTimeout(500);
    await page.fill('#v177Signers [data-f="name"]', 'Pat QA'); await page.fill('#v177Signers [data-f="email"]', L1);
    await page.click('#v177Go'); await page.waitForTimeout(1500);
    const sd = S.sent[0] || {};
    const html = Buffer.from(sd.b64 || '', 'base64').toString('utf8');
    check('Send: source proposal, a .html name, the page itself', sd.source === 'proposal' && /\.html$/.test(sd.name || '') && /A pilot for Pat|Month-end reporting/.test(html), sd.name);
    await ctx.close();
  }

  // 4. Signed: the copy is filed in the lead's files, and to HubSpot, once
  if (want('filing')) {
    const S = fresh(); S.rows = [{ envelope_id: 'env-5', doc_name: 'QA-Form-ADV.pdf', source: 'file', file_id: 'f1', lead_email: L1.toLowerCase(), lead_name: 'Pat QA', signers: [], status: 'sent', sent_ms: Date.now() - 864e5, completed_ms: 0, filed_ms: 0 }];
    const { ctx, page, store } = await open('/dashboard/integrations', S);
    check('An envelope still out for signature is not filed', !store.db.lead_files.some((x) => /signed\.pdf$/.test(x.file_name || '')) && !S.calls.includes('signed'));
    Object.assign(S.rows[0], { status: 'completed', completed_ms: Date.now() - 3600e3 });
    await page.evaluate(() => v177Rows(true)); await page.waitForTimeout(2500);
    const lf = store.db.lead_files.filter((x) => /signed\.pdf$/.test(x.file_name || ''));
    check('The signed copy is a lead_files row for the lead, from DocuSign', lf.length === 1 && lf[0].lead_email === L1 && lf[0].source === 'docusign' && /Signed with DocuSign/.test(lf[0].note || ''), JSON.stringify(lf));
    const tt = await toasts(page);
    check('The envelope is marked filed and the dashboard says so', S.calls.includes('filed') && /Signed: QA-Form-ADV/.test(tt), S.calls.join(',') + ' :: ' + tt);
    await page.evaluate(() => v177Rows(true)); await page.waitForTimeout(1200);
    check('It is filed only once', store.db.lead_files.filter((x) => /signed\.pdf$/.test(x.file_name || '')).length === 1);
    await ctx.close();
  }

  // 5. The page DocuSign comes back to
  // 6. a phone: the preview's Send for signature and the Send window fit a 390px screen
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/lead-pipeline', S, { width: 390 });
    await page.evaluate((e) => openE1Lead(e), L1); await page.waitForTimeout(2600);
    const tab = page.locator('#apChrome .rd-tab', { hasText: /^Files/ }); if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(800); }
    await page.locator('#main .v145-wr .v153-open', { hasText: 'QA-Form-ADV' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(600);
    const send = page.locator('#v153Body .nw-d-foot .v177-send');
    const sb = await send.boundingBox().catch(() => null);
    check('On a phone the preview’s Send for signature is on screen and tappable', !!sb && sb.x >= 0 && sb.x + sb.width <= 391 && sb.height >= 32, JSON.stringify(sb));
    await send.click(); await page.waitForTimeout(500);
    await page.click('text=+ Add a signer'); await page.waitForTimeout(200);
    const w = await page.evaluate(() => { const m = document.getElementById('v177SB'); const r = m && m.getBoundingClientRect(); const go = document.getElementById('v177Go'); const g = go && go.getBoundingClientRect();
      return { doc: document.documentElement.scrollWidth, left: r && Math.round(r.left), right: r && Math.round(r.right), inner: m && (m.scrollWidth - m.clientWidth), go: g && Math.round(g.right) }; });
    check('On a phone the Send window has no sideways scroll and its button fits', w.doc <= 391 && w.left >= 0 && w.right <= 391 && w.inner <= 1 && w.go <= 391, JSON.stringify(w));
    await ctx.close();
  }

  if (want('page')) {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.goto(BASE + '/oauth-done.html?provider=docusign&sent=1&event=Send', { waitUntil: 'load' });
    check('Back from DocuSign after Send: Sent for signature', /Sent for signature/.test(await page.title()) && /Sent for signature/.test(await page.locator('#t').textContent()));
    await page.goto(BASE + '/oauth-done.html?provider=docusign&sent=1&event=Save', { waitUntil: 'load' });
    check('After Save: not sent, a draft in DocuSign', /Not sent/.test(await page.title()) && /Saved as a draft in DocuSign/.test(await page.locator('#m').textContent()));
    await page.goto(BASE + '/oauth-done.html?provider=docusign&ok=1', { waitUntil: 'load' });
    check('After connecting: DocuSign is connected', /DocuSign is connected/.test(await page.locator('#t').textContent()));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
