// v181 tests for new-aiparagon-dashboard.html (#1): DocuSign's rules for going live. DocuSign turns down an app that asks
// about an envelope more than once every 15 minutes, or at all once it is finished, and wants notices instead of polling.
// The dashboard now tells n8n what DocuSign's own window showed (sync with sent after Send; sign with after send or after
// complete), watches that window every second but asks n8n only every 15 seconds, and gives a signed envelope a minute
// for DocuSign's notice. Here n8n is n8n's own step code (n8n/dashboard-docusign/do-it.js and apply-notice.js, run as
// n8n runs them) in front of a stand-in DocuSign, so every DocuSign read the dashboard causes is counted. Supabase is the
// in-memory store; nothing reaches DocuSign or n8n. It fails on the build before.
// Usage: node tests/dashboard-v181.test.js   (ONLY=watch,here,two,wait,email,closed,timeout,later)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const FX = require('./lib/qa-fixtures');

const ROOT = process.env.ROOT_DIR ? path.resolve(process.env.ROOT_DIR) : path.resolve(__dirname, '..');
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
const FILE_ID = '00000000-0000-4000-8000-0000000f1001';
const PDF = Buffer.from('%PDF-1.4 a QA form to sign');
const ORIGIN = 'https://aiparagon.vercel.app';
const DIR = path.join(__dirname, '..', 'n8n', 'dashboard-docusign');
const DO_IT = fs.readFileSync(path.join(DIR, 'do-it.js'), 'utf8');
const APPLY = fs.readFileSync(path.join(DIR, 'apply-notice.js'), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const step = (code) => new AsyncFunction('$', 'Buffer', 'Date', code);

// n8n and DocuSign, one per section: the data table, the stand-in DocuSign, and the step's clock (skew moves it on)
function world() {
  const W = { table: [], ds: { n: 0, env: {}, created: [], reads: [], views: [], viewFail: 0 }, calls: [], skew: 0, rnd: 0 };
  const RealDate = Date;
  const FakeDate = function (...a) { return a.length ? new RealDate(...a) : new RealDate(RealDate.now() + W.skew); };
  FakeDate.now = () => RealDate.now() + W.skew; FakeDate.parse = RealDate.parse; FakeDate.UTC = RealDate.UTC;
  W.Date = FakeDate;
  const BASE = 'https://demo.docusign.net', ACCT = 'acct-qa', api = BASE + '/restapi/v2.1/accounts/' + ACCT;
  W.http = async (o) => {
    const u = String(o.url || ''), m = String(o.method || 'GET').toUpperCase(), res = (statusCode, body) => ({ statusCode, body });
    const body = typeof o.body === 'string' && /json/.test(String((o.headers || {})['Content-Type'] || '')) ? JSON.parse(o.body) : o.body;
    if (/\/oauth\/token$/.test(u)) return res(200, { access_token: 'at-2', refresh_token: 'rt-2', expires_in: 28800 });
    if (!u.startsWith(api)) return res(599, {});
    const p = u.slice(api.length).split('?')[0];
    if (m === 'POST' && p === '/envelopes') { const id = 'env-' + (++W.ds.n); W.ds.created.push(body); W.ds.env[id] = { status: 'created', body, signed: {} }; return res(201, { envelopeId: id }); }
    let mm = /^\/envelopes\/([^/]+)\/views\/sender$/.exec(p); if (mm) return res(201, { url: 'https://appdemo.docusign.com/send/' + mm[1] });
    mm = /^\/envelopes\/([^/]+)\/views\/recipient$/.exec(p);
    if (mm) { W.ds.views.push(Object.assign({ id: mm[1] }, body)); if (W.ds.viewFail > 0) { W.ds.viewFail--; return res(400, { errorCode: 'ENVELOPE_NOT_IN_CORRECT_STATE' }); } return res(201, { url: 'https://demo.docusign.net/Signing/' + mm[1] + '/r' + body.recipientId }); }
    mm = /^\/envelopes\/([^/]+)\/documents\/combined$/.exec(p); if (mm) return res(200, Buffer.from('%PDF signed ' + mm[1]));
    mm = /^\/envelopes\/([^/]+)(\/recipients)?$/.exec(p);
    if (mm && m === 'GET') {
      W.ds.reads.push({ id: mm[1], at: FakeDate.now() });
      const x = W.ds.env[mm[1]]; if (!x) return res(404, {});
      const signers = x.body.recipients.signers.map((s) => Object.assign({}, s, { status: x.status === 'completed' || x.signed[s.recipientId] ? 'completed' : 'sent' }));
      return res(200, { status: x.status, recipients: { signers } });
    }
    if (mm && m === 'PUT') { W.ds.env[mm[1]].status = 'voided'; return res(200, {}); }
    return res(599, {});
  };
  const save = (rows) => { for (const r of rows || []) { const i = W.table.findIndex((x) => x.envelope_id === r.envelope_id); if (i > -1) W.table[i] = Object.assign({}, W.table[i], r); else W.table.push(Object.assign({}, r)); } };
  W.doIt = async (body) => {
    const secret = crypto.createHash('sha256').update('qa' + (++W.rnd)).digest('hex').slice(0, 48);
    const nodes = {
      Webhook: [{ json: { body } }],
      'Check Dashboard User': [{ json: { email: 'qa@aiparagonconsulting.com' } }],
      'Read App': [{ json: { key: 'docusign_oauth_app', info: 'ik-qa', secret: 'sk-qa', createdAt: '2026-12-25' } }],
      'Read Connection': [{ json: { provider: 'docusign', owner: 'team', refresh_token: 'rt-1', access_token: 'at-1', expires_at: FakeDate.now() + 3600000, account_gid: ACCT, meta: JSON.stringify({ base_uri: BASE }) } }],
      'Read Envelopes': W.table.map((r) => ({ json: Object.assign({}, r) })),
      'Make Random': [{ json: { data: secret } }],
    };
    const $ = (n) => ({ first: () => (nodes[n] || [{ json: {} }])[0], all: () => nodes[n] || [] });
    const out = await step(DO_IT).call({ helpers: { httpRequest: W.http } }, $, Buffer, FakeDate);
    const j = out[0].json; save(j.rows); return j.reply;
  };
  // DocuSign's notice for an envelope (its own secret is in the address it was given)
  W.notice = async (id, status, signers) => {
    const url = (((W.ds.created[Number(id.split('-')[1]) - 1] || {}).eventNotification) || {}).url || '', hook = url.split('hook=')[1] || '';
    const h = crypto.createHash('sha256').update(hook).digest('hex');
    const payload = { event: 'envelope-' + status, data: { envelopeId: id, envelopeSummary: Object.assign({ status }, signers ? { recipients: { signers } } : {}) } };
    const nodes = { Notice: [{ json: { query: { hook }, body: payload } }], 'Hash Secret': [{ json: { data: h } }], 'Read Envelope': W.table.filter((r) => r.hook_hash === h).map((r) => ({ json: Object.assign({}, r) })) };
    const $ = (n) => ({ first: () => (nodes[n] || [{ json: {} }])[0], all: () => nodes[n] || [] });
    const out = await step(APPLY).call({ helpers: { httpRequest: W.http } }, $, Buffer, FakeDate);
    save((out || []).map((x) => x.json)); return out || [];
  };
  W.hooks = async (u, m, raw) => {
    let b = {}; try { b = JSON.parse(raw || '{}'); } catch (e) {}
    if (u === N8N + 'docusign-oauth') {
      if (b.action === 'status') return { body: { ok: true, set_up: true, connected: true, env: 'demo', name: 'AI Paragon QA', user_name: 'QA Tester', by: 'qa@aiparagonconsulting.com', since: 1798000000000 } };
      return { body: { ok: false, code: 'bad_request' } };
    }
    if (u !== N8N + 'docusign') return { body: { ok: true } };
    W.calls.push({ at: Date.now(), b });
    return { body: await W.doIt(b) };
  };
  W.n = (action, f) => W.calls.filter((c) => c.b.action === action && (!f || f(c.b))).length;
  W.reads = (id) => W.ds.reads.filter((x) => !id || x.id === id).length;
  return W;
}

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(addr, W, o) {
    o = o || {};
    const store = makeStore(FX.tables());
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: W.hooks, bucket: errors, fixed: false });
    page.on('dialog', (d) => d.accept());
    await page.route('**/storage/v1/object/public/lead-files/**', (route) => route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'access-control-allow-origin': '*' }, body: PDF }));
    await ctx.addInitScript((how) => {
      window.__qaToasts = [];
      try { localStorage.setItem('ap.v178.how', how || 'here'); } catch (e) {}
      window.__pops = []; window.__v177Pop = () => { const w = { closed: false, location: { href: 'about:blank' }, close() { this.closed = true; } }; window.__pops.push(w); return w; };
    }, o.how || '');
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.evaluate(() => { const t = nwToast; nwToast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; });
    await page.waitForTimeout(1200);
    await page.evaluate(async () => { await v177Load(true); await v177Rows(true); });
    return { ctx, page, store };
  }
  const toasts = (page) => page.evaluate(() => window.__qaToasts.join(' | '));
  const popHref = (page, i) => page.evaluate((k) => { const w = window.__pops[k == null ? window.__pops.length - 1 : k]; return w ? w.location.href : ''; }, i);
  const waitPop = (page, re, i, ms) => page.waitForFunction(([s, k]) => { const w = window.__pops[k == null ? window.__pops.length - 1 : k]; return !!w && new RegExp(s).test(w.location.href); }, [re.source, i], { timeout: ms || 12000 }).catch(() => {});
  const waitToast = (page, re, ms) => page.waitForFunction((s) => new RegExp(s).test(window.__qaToasts.join(' | ')), re.source, { timeout: ms || 15000 }).catch(() => {});
  const tell = (page, d) => page.evaluate(([data, origin]) => window.dispatchEvent(new MessageEvent('message', { data: Object.assign({ type: 'ap-oauth', provider: 'docusign' }, data), origin })), [d, ORIGIN]);
  async function preview(page) {
    await page.evaluate((e) => openE1Lead(e), L1); await page.waitForTimeout(2600);
    const tab = page.locator('#apChrome .rd-tab', { hasText: /^Files/ }); if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(800); }
    await page.locator('#main .v145-wr .v153-open', { hasText: 'QA-Form-ADV' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(600);
  }
  async function send(page, o) {
    o = o || {};
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    if (o.two) {
      await page.click('text=+ Add a signer'); await page.waitForTimeout(200);
      const rows = page.locator('#v177Signers .v177-sg');
      await rows.nth(1).locator('[data-f="name"]').fill('Erica QA'); await rows.nth(1).locator('[data-f="email"]').fill('erica@aiparagonconsulting.com');
    }
    await page.click('#v177Go'); await page.waitForTimeout(1200);
  }
  const signFiled = (store) => store.db.lead_files.filter((x) => /signed\.pdf$/.test(x.file_name || ''));
  const row = (W, id) => W.table.find((r) => r.envelope_id === id) || {};

  // 1. While DocuSign's window is open with no word from it: the window every second, n8n only every 15 seconds
  if (want('watch')) {
    const W = world();
    const { ctx, page } = await open('/dashboard/lead-pipeline', W);
    await preview(page);
    await send(page);
    const t0 = Date.now(), n0 = W.calls.length;
    await page.waitForTimeout(12500);
    check('DocuSign’s window open for 12 seconds: n8n isn’t asked at all (it was every 4 seconds)', W.calls.length === n0, W.calls.slice(n0).map((c) => c.b.action).join(','));
    await page.waitForTimeout(Math.max(0, 16500 - (Date.now() - t0)));
    const syncs = W.calls.slice(n0).filter((c) => c.b.action === 'sync');
    check('…and once at 15 seconds', syncs.length === 1, String(syncs.length));
    check('DocuSign itself was never asked about the envelope', W.reads() === 0, String(W.reads()));
    await page.evaluate(() => { window.__pops[0].closed = true; });
    await page.waitForTimeout(2500);
    check('The window closing is seen within a second or two, and n8n asked once more', W.n('sync') === 2, String(W.n('sync')));
    await ctx.close();
  }

  // 2. Signing here, one signer: Send and the signature are told to n8n, DocuSign is never polled, the copy is filed
  if (want('here')) {
    const W = world();
    const { ctx, page, store } = await open('/dashboard/lead-pipeline', W);
    await preview(page);
    await send(page);
    check('Send: n8n’s step made the envelope, a draft with its own notice address', W.ds.created.length === 1 && row(W, 'env-1').status === 'draft' && /docusign-notice\?hook=[0-9a-f]{48}$/.test(W.ds.created[0].eventNotification.url));
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /Signing\/env-1\/r1/, 0);
    check('After Send, the same window goes to the signing page', /Signing\/env-1\/r1$/.test(await popHref(page, 0)), await popHref(page, 0));
    const after = W.calls.slice(W.calls.findIndex((c) => c.b.action === 'send') + 1).map((c) => c.b);
    check('The dashboard says DocuSign’s window showed Send (sync with sent), then asks for the signing page after send', after[0] && after[0].action === 'sync' && after[0].sent === true && after.some((b) => b.action === 'sign' && b.after === 'send'), JSON.stringify(after.map((b) => [b.action, b.sent || b.after || ''])));
    check('n8n marked it out for signature from that, with no read of DocuSign', row(W, 'env-1').status === 'sent' && W.reads() === 0);
    W.ds.env['env-1'].status = 'completed';
    await tell(page, { ok: true, signed: true, event: 'signing_complete', keep: false });
    await page.waitForTimeout(1500);
    check('The last one signed: no more signing pages asked for, the dashboard waits for DocuSign to call it done', W.n('sign', (b) => b.after === 'complete') === 0 && /Filing the signed copy/.test(await toasts(page)), String(W.n('sign')));
    check('Nothing is filed before DocuSign calls it done', signFiled(store).length === 0);
    await page.waitForTimeout(5000);
    await W.notice('env-1', 'completed');
    await page.waitForFunction(() => window.__qaToasts.some((m) => /The signed copy is in/.test(m)), null, { timeout: 15000 }).catch(() => {});
    check('DocuSign’s notice says it’s completed: the signed copy is filed in the lead’s files, once', signFiled(store).length === 1, JSON.stringify(signFiled(store)));
    const waits = W.calls.filter((c) => c.b.action === 'sync' && !c.b.sent);
    check('While waiting for that notice it asked n8n every 5 seconds or so, not every 3', waits.length >= 1 && waits.length <= 3, String(waits.length));
    check('DocuSign was never asked about the envelope from Send to the signed copy', W.reads() === 0, String(W.reads()));
    await ctx.close();
  }

  // 3. Two people signing here: the second one’s page comes from n8n’s own record, not from asking DocuSign
  if (want('two')) {
    const W = world();
    const { ctx, page, store } = await open('/dashboard/lead-pipeline', W);
    await preview(page);
    await send(page, { two: true });
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /Signing\/env-1\/r1/, 0);
    await tell(page, { ok: true, signed: true, event: 'signing_complete', keep: true });
    await waitPop(page, /Signing\/env-1\/r2/, 0);
    check('After the lead signs, the same window goes to Erica’s signing page', /Signing\/env-1\/r2$/.test(await popHref(page, 0)), await popHref(page, 0));
    const v = W.ds.views[1] || {};
    check('…as DocuSign’s second recipient, with the id it was sent with', v.recipientId === '2' && v.clientUserId === 'ap2' && v.email === 'erica@aiparagonconsulting.com', JSON.stringify(v));
    check('The dashboard told n8n the lead signed (sign with after complete), and n8n marked it without asking DocuSign', W.n('sign', (b) => b.after === 'complete') === 1 && JSON.parse(row(W, 'env-1').signers)[0].status === 'completed' && W.reads() === 0, row(W, 'env-1').signers);
    await tell(page, { ok: true, signed: true, event: 'signing_complete' });
    await page.waitForTimeout(1500);
    await W.notice('env-1', 'completed');
    await page.waitForFunction(() => window.__qaToasts.some((m) => /The signed copy is in/.test(m)), null, { timeout: 15000 }).catch(() => {});
    check('After the last one and DocuSign’s notice, the signed copy is filed', signFiled(store).length === 1);
    check('Two signers, start to end: DocuSign never asked about the envelope', W.reads() === 0, String(W.reads()));
    await ctx.close();
  }

  // 4. DocuSign still catching up right after Send: n8n answers wait, and the dashboard asks again
  if (want('wait')) {
    const W = world();
    const { ctx, page } = await open('/dashboard/lead-pipeline', W);
    await preview(page);
    await send(page);
    W.ds.viewFail = 1;
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /Signing\/env-1\/r1/, 0, 15000);
    check('The signing page wasn’t ready yet: asked again a few seconds later, and it opened', /Signing\/env-1\/r1$/.test(await popHref(page, 0)) && W.n('sign', (b) => b.after === 'send') === 2, String(W.n('sign')));
    check('No error was shown for it', !/didn’t open|catching up/.test(await toasts(page)), await toasts(page));
    await ctx.close();
  }

  // 5. By email: after Send it shows as out for signature at once, from the dashboard's word
  if (want('email')) {
    const W = world();
    const { ctx, page } = await open('/dashboard/lead-pipeline', W, { how: 'email' });
    await preview(page);
    await send(page);
    await tell(page, { ok: true, sent: true, event: 'Send' });
    await waitToast(page, /Sent for signature: QA-Form-ADV/);
    await page.waitForTimeout(800);
    const st = await page.locator('#v153Body .v177-st').textContent().catch(() => '');
    check('By email: right after Send the preview says Out for signature', /Out for signature/.test(st) && !/Draft/.test(st), st);
    check('…and DocuSign was never asked', W.reads() === 0 && W.n('sync', (b) => b.sent === true) === 1, String(W.reads()));
    await ctx.close();
  }

  // 6. The window closed with no word: it says what may have happened, instead of "not sent"
  if (want('closed')) {
    const W = world();
    const { ctx, page } = await open('/dashboard/lead-pipeline', W, { how: 'email' });
    await preview(page);
    await send(page);
    await page.evaluate(() => { window.__pops[0].closed = true; });
    await waitToast(page, /closed before it said/, 6000);
    check('Window closed before DocuSign said: if you pressed Send it shows in a minute or two', /DocuSign’s window closed before it said whether QA-Form-ADV\.pdf went out\. If you pressed Send, it shows as Out for signature here in a minute or two/.test(await toasts(page)), await toasts(page));
    await W.notice('env-1', 'sent');
    await page.evaluate(async () => { V177.rowsAt = 0; await v178Refresh(true); }); await page.waitForTimeout(600);
    check('DocuSign’s notice that it went out shows on the next read of the list', /Out for signature/.test(await page.locator('#v153Body .v177-st').textContent().catch(() => '')) && W.reads() === 0);
    await ctx.close();
  }

  // 7. No Send for a long time: n8n stops being asked, then the dashboard stops waiting and says so
  if (want('timeout')) {
    const W = world();
    const { ctx, page } = await open('/dashboard/lead-pipeline', W, { how: 'email' });
    await page.evaluate(() => { V181_WATCH.ask = 2; V181_WATCH.max = 4; V181_WATCH.end = 7; });
    await preview(page);
    await send(page);
    await waitToast(page, /Still no Send/, 12000);
    check('After the time it waits, n8n is no longer asked and the dashboard says it stopped waiting', W.n('sync') === 2 && /Still no Send for QA-Form-ADV\.pdf, so the dashboard stopped waiting/.test(await toasts(page)), W.n('sync') + ' | ' + await toasts(page));
    await ctx.close();
  }

  // 8. Later: once 20 minutes have passed n8n reads DocuSign itself, at most once every 20 minutes per envelope
  if (want('later')) {
    const W = world();
    const { ctx, page } = await open('/dashboard/lead-pipeline', W, { how: 'email' });
    await preview(page);
    await send(page);
    await tell(page, { ok: true, sent: true, event: 'Send' });
    await waitToast(page, /Sent for signature/);
    W.ds.env['env-1'].status = 'sent';
    const r = async () => { await page.evaluate(async () => { V177.rowsAt = 0; await v178Refresh(true); }); };
    await r(); await r();
    check('The list read again and again within 20 minutes: DocuSign not asked', W.reads('env-1') === 0);
    W.skew = 21 * 60000; await r(); await r(); await r();
    check('After 20 minutes: DocuSign asked once, however often the list is read', W.reads('env-1') === 1, String(W.reads('env-1')));
    W.ds.env['env-1'].status = 'completed'; W.skew = 42 * 60000; await r();
    await page.waitForFunction(() => window.__qaToasts.some((m) => /The signed copy is in/.test(m)), null, { timeout: 15000 }).catch(() => {});
    check('20 minutes on it’s read again, found signed, and filed; then never read again', W.reads('env-1') === 2 && (await (async () => { W.skew = 90 * 60000; await r(); await r(); return W.reads('env-1') === 2; })()), String(W.reads('env-1')));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
