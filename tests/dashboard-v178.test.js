// v178 tests for new-aiparagon-dashboard.html (#1): DocuSign, signed here on the dashboard. The Send window asks how they
// sign (Sign here now, the default, or Email them a link); signing here takes DocuSign's own window from placing the fields
// to the signing page, one signer after another, then files the signed copy. Sign now opens the signing page again for
// anyone still to sign here (a lead's file preview, the client proposal, Documents sent for signature). The page DocuSign
// comes back to (oauth-done.html) knows the signing page's events and stays open while there is a next step.
// Dashboard · DocuSign answers from a stand-in that works like the real one: its list only asks DocuSign again about an
// envelope checked over a minute ago, so a stale status shows as it would. Supabase is the in-memory store; nothing reaches
// DocuSign or n8n.
// Usage: node tests/dashboard-v178.test.js   (ONLY=window,here,two,status,signnow,events,fresh,page,phone)
const path = require('path');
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
const MAP = { created: 'draft', sent: 'sent', delivered: 'delivered', completed: 'completed', declined: 'declined', voided: 'voided' };

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  // ds: what DocuSign holds (status, each signer's status); rows: the n8n data table, refreshed from ds only by a sync
  const fresh = () => ({ calls: [], rows: [], ds: {}, n: 0, sent: [], notSent: 0, signFor: [], bodies: [] });
  function syncRow(S, r) {
    const d = S.ds[r.envelope_id]; if (!d) return r;
    r.status = MAP[d.status] || r.status; r.signers = d.signers.map((s) => ({ ...s })); r.updated_ms = Date.now();
    if (r.status === 'completed' && !r.completed_ms) r.completed_ms = Date.now();
    return r;
  }
  function seed(S, o) {
    const id = o.id || 'env-' + (++S.n);
    S.ds[id] = { status: o.ds || 'sent', signers: o.signers.map((s) => ({ ...s })) };
    S.rows.push({ envelope_id: id, doc_name: o.name || 'QA-Form-ADV.pdf', source: o.source || 'file', file_id: o.file_id || FILE_ID, lead_email: (o.lead || L1).toLowerCase(), lead_name: 'Pat QA',
      signers: o.signers.map((s) => ({ ...s })), status: MAP[o.ds || 'sent'], sent_ms: Date.now() - 3600e3, updated_ms: Date.now() - 3600e3, completed_ms: 0, filed_ms: 0 });
    return id;
  }
  function stub(S) {
    return (u, m, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u === N8N + 'docusign-oauth') {
        if (b.action === 'status') return { body: { ok: true, set_up: true, connected: true, env: 'demo', name: 'AI Paragon QA', user_name: 'QA Tester', by: 'qa@aiparagonconsulting.com', since: 1798000000000 } };
        return { body: { ok: false, code: 'bad_request' } };
      }
      if (u !== N8N + 'docusign') return null;
      S.calls.push(b.action); S.bodies.push(b);
      const row = (id) => S.rows.find((x) => x.envelope_id === id);
      if (b.action === 'list') {
        S.rows.filter((r) => ['draft', 'sent', 'delivered'].includes(r.status) && Date.now() - (r.updated_ms || 0) > 60000).slice(0, 10).forEach((r) => syncRow(S, r));
        return { body: { ok: true, rows: S.rows.slice().sort((x, y) => y.sent_ms - x.sent_ms) } };
      }
      if (b.action === 'sync') { const r = row(b.envelope_id); return { body: { ok: true, rows: r ? [syncRow(S, r)] : [] } }; }
      if (b.action === 'send') {
        S.sent.push(b); const id = 'env-' + (++S.n), here = b.here === true;
        const sg = b.signers.map((s, i) => ({ name: s.name, email: s.email, order: here || b.order ? i + 1 : 1, status: 'created', ...(here ? { here: true } : {}) }));
        S.ds[id] = { status: 'created', signers: sg.map((s) => ({ ...s })) };
        S.rows.unshift({ envelope_id: id, doc_name: b.name, source: b.source, file_id: b.file_id, lead_email: String(b.lead_email || '').toLowerCase(), lead_name: b.lead_name, signers: sg, status: 'draft', sent_ms: Date.now(), updated_ms: Date.now(), completed_ms: 0, filed_ms: 0 });
        return { body: { ok: true, envelope_id: id, here, sender_url: 'https://appdemo.docusign.com/send/' + id } };
      }
      if (b.action === 'sign') {
        if (S.notSent > 0) { S.notSent--; return { body: { ok: false, code: 'not_sent', message: 'It hasn’t been sent yet: press Send in DocuSign’s window first.' } }; }
        const r = row(b.envelope_id); if (!r) return { body: { ok: false, code: 'not_found', message: 'That envelope isn’t one of the team’s.' } };
        syncRow(S, r);
        if (r.status === 'completed') return { body: { ok: false, code: 'signed', message: 'Everyone has signed this one already.' } };
        if (r.status === 'draft') return { body: { ok: false, code: 'not_sent', message: 'It hasn’t been sent yet.' } };
        const w = S.ds[r.envelope_id].signers.filter((s) => s.here && s.status !== 'completed');
        if (!w.length) return { body: { ok: false, code: 'by_email', message: 'This one went to the signers by email, so it is signed from DocuSign’s email.' } };
        S.signFor.push(w[0].name);
        return { body: { ok: true, url: 'https://demo.docusign.net/Signing/' + r.envelope_id + '/' + w[0].name.replace(/\W/g, ''), signer: w[0].name, left: w.length - 1 } };
      }
      if (b.action === 'signed') { const r = row(b.envelope_id); if (!r || r.status !== 'completed' || r.filed_ms || r.claimed) return { body: { ok: true, claimed: false } }; r.claimed = 1; return { body: { ok: true, claimed: true, b64: Buffer.from('%PDF signed copy').toString('base64'), name: r.doc_name } }; }
      if (b.action === 'filed') { const r = row(b.envelope_id); if (r) r.filed_ms = Date.now(); return { body: { ok: true } }; }
      if (b.action === 'void') { const r = row(b.envelope_id); if (r) { r.status = 'voided'; S.ds[r.envelope_id].status = 'voided'; } return { body: { ok: true } }; }
      return { body: { ok: false, code: 'bad_request' } };
    };
  }
  async function open(addr, S, o) {
    o = o || {};
    const store = makeStore(FX.tables());
    const base = stub(S), hooks = (u, m, b) => base(u, m, b) || { body: { ok: true } };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks, bucket: errors, fixed: false });
    page.on('dialog', (d) => d.accept());
    await page.route('**/storage/v1/object/public/lead-files/**', (route) => route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'access-control-allow-origin': '*' }, body: PDF }));
    await ctx.addInitScript((how) => {
      window.__qaToasts = [];
      try { if (how) localStorage.setItem('ap.v178.how', how); else localStorage.removeItem('ap.v178.how'); } catch (e) {}
      window.__pops = []; window.__v177Pop = () => { const w = { closed: false, location: { href: 'about:blank' }, close() { this.closed = true; } }; window.__pops.push(w); return w; };
    }, o.how || '');
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.evaluate(() => { const t = nwToast; nwToast = function (m) { window.__qaToasts.push(String(m)); return t.apply(this, arguments); }; });
    await page.waitForTimeout(1200);
    await page.evaluate(async () => { await v177Load(true); await v177Rows(true); });
    return { ctx, page, store };
  }
  const toasts = (page) => page.evaluate(() => window.__qaToasts.join(' | '));
  const popHref = (page, i) => page.evaluate((k) => { const w = window.__pops[k == null ? window.__pops.length - 1 : k]; return w ? w.location.href : ''; }, i);
  const waitPop = (page, re, i) => page.waitForFunction(([s, k]) => { const w = window.__pops[k == null ? window.__pops.length - 1 : k]; return !!w && new RegExp(s).test(w.location.href); }, [re.source, i], { timeout: 12000 }).catch(() => {});
  const waitToast = (page, re) => page.waitForFunction((s) => new RegExp(s).test(window.__qaToasts.join(' | ')), re.source, { timeout: 15000 }).catch(() => {});
  const tell = (page, d) => page.evaluate(([data, origin]) => window.dispatchEvent(new MessageEvent('message', { data: Object.assign({ type: 'ap-oauth', provider: 'docusign' }, data), origin })), [d, ORIGIN]);
  async function preview(page) {
    await page.evaluate((e) => openE1Lead(e), L1); await page.waitForTimeout(2600);
    const tab = page.locator('#apChrome .rd-tab', { hasText: /^Files/ }); if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(800); }
    await page.locator('#main .v145-wr .v153-open', { hasText: 'QA-Form-ADV' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(600);
  }
  const signFiled = (store) => store.db.lead_files.filter((x) => /signed\.pdf$/.test(x.file_name || ''));

  // 1. The Send window: how they sign
  if (want('window')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/lead-pipeline', S);
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(500);
    const how = await page.locator('#v177SB .v178-how').textContent().catch(() => '');
    check('The Send window asks how they sign: Sign here now or Email them a link', /Sign here now/.test(how) && /Email them a link/.test(how), how);
    check('Sign here now is picked first, and the email fields are out of the way', await page.isChecked('input[name="v178How"][value="here"]') && await page.locator('#v178Mail').isHidden());
    check('The note says the signing page opens right after Send, and no email goes out', /signing page opens right after/.test(await page.locator('#v178Note').textContent()) && /No email goes out/.test(await page.locator('#v178Note').textContent()));
    await page.check('input[name="v178How"][value="email"]'); await page.waitForTimeout(200);
    check('Email them a link shows the order, subject and message again', await page.locator('#v178Mail').isVisible() && await page.locator('#v177Subj').isVisible() && !/signing page opens/.test(await page.locator('#v178Note').textContent()));
    check('The choice is kept for next time', await page.evaluate(() => localStorage.getItem('ap.v178.how')) === 'email');
    const keys = await page.locator('#v177SB .v178-how label').count();
    check('Both choices are labels around their radio (the whole card picks it)', keys === 2);
    await ctx.close();
  }

  // 2. Signing here, one signer: the window goes from placing the fields to the signing page, then the copy is filed
  if (want('here')) {
    const S = fresh();
    const { ctx, page, store } = await open('/dashboard/lead-pipeline', S);
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(1500);
    const sd = S.sent[0] || {};
    check('Send: here, in order, no email message', sd.here === true && sd.order === true && sd.message === '' && (sd.signers || []).length === 1, JSON.stringify({ here: sd.here, order: sd.order, message: sd.message }));
    check('On a local copy no return page is named (n8n keeps the live one)', !('return_to' in sd));
    check('DocuSign’s window opens on the sender view, as before', await popHref(page, 0) === 'https://appdemo.docusign.com/send/env-1');
    check('The dashboard says the signing page opens after Send', /The signing page opens right after/.test(await toasts(page)));
    S.ds['env-1'].status = 'sent';
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /Signing\/env-1\/PatQA/, 0);
    check('After Send, the same window goes on to Pat’s signing page', /demo\.docusign\.net\/Signing\/env-1\/PatQA/.test(await popHref(page, 0)), await popHref(page, 0));
    const i = S.calls.lastIndexOf('send'), after = S.calls.slice(i + 1);
    check('It asks DocuSign about the envelope before asking for the signing page', after.indexOf('sync') > -1 && after.indexOf('sync') < after.indexOf('sign'), after.join(','));
    check('No second window was opened', await page.evaluate(() => window.__pops.length) === 1);
    S.ds['env-1'].signers[0].status = 'completed'; S.ds['env-1'].status = 'completed';
    await tell(page, { ok: true, signed: true, event: 'signing_complete', keep: false });
    await page.waitForFunction(() => window.__qaToasts.some((m) => /The signed copy is in/.test(m)), null, { timeout: 15000 }).catch(() => {});
    const lf = signFiled(store);
    check('Signed: the signed copy is filed in the lead’s files, once', lf.length === 1 && lf[0].lead_email === L1 && lf[0].source === 'docusign', JSON.stringify(lf));
    check('The dashboard says it is signed and filed', /Signed: QA-Form-ADV/.test(await toasts(page)) && /The signed copy is in/.test(await toasts(page)), await toasts(page));
    await page.waitForTimeout(3200);
    check('DocuSign’s window is closed after the last signature', await page.evaluate(() => window.__pops[0].closed));
    const st = await page.locator('#v153Body .v177-st').textContent().catch(() => '');
    check('The preview shows it signed and filed, with no Sign now', /Signed/.test(st) && /signed copy filed/.test(st) && !(await page.locator('#v153Body .v178-sign').count()), st);
    await ctx.close();
  }

  // 3. Two people signing here: one after another in the same window
  if (want('two')) {
    const S = fresh();
    const { ctx, page, store } = await open('/dashboard/lead-pipeline', S);
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('text=+ Add a signer'); await page.waitForTimeout(200);
    const rows = page.locator('#v177Signers .v177-sg');
    await rows.nth(1).locator('[data-f="name"]').fill('Erica QA'); await rows.nth(1).locator('[data-f="email"]').fill('erica@aiparagonconsulting.com');
    await page.click('#v177Go'); await page.waitForTimeout(1500);
    S.ds['env-1'].status = 'sent';
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /PatQA/, 0);
    check('Two signers: the lead signs first', /PatQA$/.test(await popHref(page, 0)), await popHref(page, 0));
    check('The dashboard says one more signer comes after', /Then 1 more signer/.test(await toasts(page)), await toasts(page));
    S.ds['env-1'].signers[0].status = 'completed';
    await tell(page, { ok: true, signed: true, event: 'signing_complete', keep: true });
    await waitPop(page, /EricaQA/, 0);
    check('Then the same window goes to Erica’s signing page', /EricaQA$/.test(await popHref(page, 0)), await popHref(page, 0));
    check('Nothing is filed while someone still has to sign', signFiled(store).length === 0);
    S.ds['env-1'].signers[1].status = 'completed'; S.ds['env-1'].status = 'completed';
    await tell(page, { ok: true, signed: true, event: 'signing_complete' });
    await page.waitForFunction(() => window.__qaToasts.some((m) => /The signed copy is in/.test(m)), null, { timeout: 15000 }).catch(() => {});
    check('After the last one the signed copy is filed', signFiled(store).length === 1 && S.signFor.join(',') === 'Pat QA,Erica QA', S.signFor.join(','));
    await ctx.close();
  }

  // 4. With no word from the window: the 4 s check sees it sent; DocuSign slow to say sent; the window closed before signing
  if (want('status')) {
    let S = fresh();
    let { ctx, page } = await open('/dashboard/lead-pipeline', S);
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(1200);
    S.ds['env-1'].status = 'sent';
    // v181: n8n is asked every 15 seconds while DocuSign's window is open (it was every 4)
    await page.waitForFunction(() => { const w = window.__pops[0]; return !!w && /Signing\/env-1/.test(w.location.href); }, null, { timeout: 20000 }).catch(() => {});
    check('No message from the window: the 15-second check sees it sent and opens the signing page', /Signing\/env-1\/PatQA/.test(await popHref(page, 0)), await popHref(page, 0));
    check('The window is not closed after Send when they sign here', await page.evaluate(() => !window.__pops[0].closed));
    await ctx.close();

    S = fresh();
    ({ ctx, page } = await open('/dashboard/lead-pipeline', S));
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(1200);
    S.ds['env-1'].status = 'sent'; S.notSent = 2;
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /Signing\/env-1/, 0);
    check('DocuSign not ready yet: the signing page is asked for again until it is', /Signing\/env-1/.test(await popHref(page, 0)) && S.calls.filter((c) => c === 'sign').length === 3, S.calls.join(','));
    await ctx.close();

    S = fresh();
    ({ ctx, page } = await open('/dashboard/lead-pipeline', S));
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(1200);
    S.ds['env-1'].status = 'sent';
    await page.evaluate(() => { window.__pops[0].closed = true; });
    await page.waitForSelector('#v178O', { timeout: 10000 }).catch(() => {});
    const t = await page.locator('#v178O').textContent().catch(() => '');
    check('Window closed after Send: Ready to sign, with Sign now', /Ready to sign/.test(t) && /QA-Form-ADV/.test(t) && (await page.locator('#v178O .v178-sign').count()) === 1, t);
    await page.locator('#v178O .v178-sign').click();
    await waitPop(page, /Signing\/env-1/, 1);
    check('Its Sign now opens a new window on the signing page', /Signing\/env-1\/PatQA/.test(await popHref(page, 1)) && !(await page.locator('#v178O').count()), await popHref(page, 1));
    await ctx.close();
  }

  // 5. Sign now: on the file preview, the client proposal and the list; not for one sent by email or signed already
  if (want('signnow')) {
    const S = fresh();
    seed(S, { id: 'env-7', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'sent', here: true }] });
    seed(S, { id: 'env-8', name: 'Emailed.pdf', file_id: 'other', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'sent' }] });
    seed(S, { id: 'env-9', name: 'Proposal - QA Firm.html', source: 'proposal', file_id: '', lead: 'prop.qa@example.com', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'delivered', here: true }], ds: 'delivered' });
    const { ctx, page } = await open('/dashboard/lead-pipeline', S);
    await preview(page);
    const foot = await page.locator('#v153Body .nw-d-foot').textContent().catch(() => '');
    check('The preview of a file still to sign here has Sign now before Send for signature', /Sign now\s*Send for signature/.test(foot), foot);
    await page.locator('#v153Body .nw-d-foot .v178-sign').click();
    await waitPop(page, /Signing\/env-7/, 0);
    check('Sign now opens DocuSign’s signing page for the one still to sign', /Signing\/env-7\/PatQA/.test(await popHref(page, 0)), await popHref(page, 0));
    await tell(page, { ok: false, signed: true, event: 'cancel' });
    await waitToast(page, /Not signed yet: QA-Form-ADV/);
    check('Finish later in DocuSign: not signed yet, use Sign now when they’re ready', /Not signed yet: QA-Form-ADV\.pdf\. When they’re ready, use Sign now/.test(await toasts(page)), await toasts(page));
    const pr = await page.evaluate((em) => {
      document.body.insertAdjacentHTML('beforeend', '<div class="v132-pc" data-email="' + em + '" id="qaPc"><div class="v132-dbar"></div></div>');
      v177PropPaint(em); const h = document.getElementById('qaPc').innerHTML; document.getElementById('qaPc').remove(); return h;
    }, 'prop.qa@example.com');
    check('The client proposal shows Sign now next to where it stands', /Opened by a signer/.test(pr) && /v178-sign/.test(pr), pr);
    await page.evaluate(() => v177ListOpen()); await page.waitForTimeout(1200);
    const btn = await page.evaluate(() => [...document.querySelectorAll('#v177List .v177-row')].map((r) => r.dataset.env + ':' + !!r.querySelector('.v178-sign')).join(','));
    check('Documents sent for signature: Sign now on the ones signed here, not on the emailed one', /env-7:true/.test(btn) && /env-8:false/.test(btn) && /env-9:true/.test(btn), btn);
    await page.evaluate(() => nwModalClose());
    S.ds['env-7'].signers[0].status = 'completed'; S.ds['env-7'].status = 'completed';
    await page.evaluate(() => v178SignNow('env-7'));
    await waitToast(page, /Signed: QA-Form-ADV/);
    check('Sign now on one everyone already signed: it is filed instead', /Signed: QA-Form-ADV/.test(await toasts(page)));
    await ctx.close();
  }

  // 6. The signing page's other endings, and a window closed with no word
  if (want('events')) {
    const S = fresh();
    seed(S, { id: 'env-7', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'sent', here: true }] });
    const { ctx, page } = await open('/dashboard/integrations', S);
    const run = async (ev, re, label) => {
      await page.evaluate(() => { window.__qaToasts = []; v178SignNow('env-7'); });
      await waitPop(page, /Signing\/env-7/);
      await tell(page, { ok: false, signed: true, event: ev });
      await waitToast(page, re);
      check(label, re.test(await toasts(page)), await toasts(page));
    };
    await run('decline', /Declined: QA-Form-ADV/, 'Declined in DocuSign: the dashboard says it won’t be signed');
    await run('session_timeout', /timed out before it was signed/, 'Timed out: use Sign now to open it again');
    await run('exception', /closed the signing page before it was signed/, 'Any other ending: use Sign now to open it again');
    await page.evaluate(() => { window.__qaToasts = []; v178SignNow('env-7'); });
    await waitPop(page, /Signing\/env-7/);
    await page.evaluate(() => { window.__pops[window.__pops.length - 1].closed = true; });
    await waitToast(page, /Not signed yet/);
    check('Signing window closed with no word: DocuSign is asked once, and it says not signed yet', /Not signed yet: QA-Form-ADV/.test(await toasts(page)) && S.calls.slice(-3).includes('sync'), S.calls.slice(-4).join(','));
    await page.evaluate(() => { window.__v177Pop = () => null; window.__qaToasts = []; v178SignNow('env-7'); });
    check('A blocked window says so', /blocked the DocuSign window/.test(await toasts(page)));
    await ctx.close();
  }

  // 7. Fresh status: after Send the list no longer shows a draft; back on the tab it asks again
  if (want('fresh')) {
    let S = fresh();
    let { ctx, page } = await open('/dashboard/lead-pipeline', S, { how: 'email' });
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(1200);
    S.ds['env-1'].status = 'sent';
    await tell(page, { ok: true, sent: true, event: 'Send' });
    await waitToast(page, /Sent for signature: QA-Form-ADV/);
    await page.waitForTimeout(800);
    const st = await page.locator('#v153Body .v177-st').textContent().catch(() => '');
    check('By email: right after Send the preview says Out for signature, not Draft (it is asked about first)', /Out for signature/.test(st) && !/Draft/.test(st), st);
    const after = S.calls.slice(S.calls.lastIndexOf('send') + 1);
    check('By email: the envelope is asked about before the list is read', after.indexOf('sync') > -1 && after.indexOf('sync') < after.lastIndexOf('list'), after.join(','));
    await ctx.close();

    S = fresh();
    seed(S, { id: 'env-7', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'sent' }] });
    ({ ctx, page } = await open('/dashboard/integrations', S));
    S.ds['env-7'].status = 'completed'; S.ds['env-7'].signers[0].status = 'completed';
    const n0 = S.calls.filter((c) => c === 'list').length; S.rows[0].updated_ms = 0; // as n8n, which asks DocuSign again after a minute
    await page.evaluate(() => { V177.rowsAt = Date.now() - 60000; V177.rows.forEach((r) => { r.updated_ms = 0; }); Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await waitToast(page, /Signed: QA-Form-ADV/);
    check('Back on the dashboard’s tab with one out for signature: it asks again and files what was signed', S.calls.filter((c) => c === 'list').length > n0 && /Signed: QA-Form-ADV/.test(await toasts(page)), S.calls.join(','));
    const n1 = S.calls.length;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(800);
    check('Coming back again within seconds asks nothing more', S.calls.length === n1, S.calls.slice(n1).join(','));
    const out = await page.evaluate(() => v178Out());
    check('Nothing left out for signature, so the 2-minute check stays quiet', out === false);
    const rx = await page.evaluate(() => ['https://aiparagon.vercel.app', 'https://aiparagon-git-x-kaesers-projects.vercel.app', 'https://evil.vercel.app', 'https://aiparagon.vercel.app.evil.com'].map((o) => V178_DONE_RX.test(o)).join(','));
    check('The return page is named only for the live site and its previews', rx === 'true,true,false,false', rx);
    await ctx.close();
  }

  // 8. The page DocuSign comes back to
  if (want('page')) {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    const go = async (q) => { await page.goto(BASE + '/oauth-done.html?provider=docusign&' + q, { waitUntil: 'load' }); return { t: await page.locator('#t').textContent(), m: await page.locator('#m').textContent(), title: await page.title() }; };
    let r = await go('signed=1&event=signing_complete');
    check('Back from signing: Signed, and the copy goes to the lead’s files', r.t === 'Signed' && /signed copy goes to the lead’s files/.test(r.m) && /^Signed/.test(r.title), JSON.stringify(r));
    r = await go('signed=1&event=signing_complete&keep=1');
    check('Signed with someone after them, opened by hand: says how to carry on', r.t === 'Signed' && /use Sign now/.test(r.m), JSON.stringify(r));
    r = await go('signed=1&event=cancel');
    check('Finish later: not signed yet, finish it later with Sign now', r.t === 'Not signed yet' && /finish it later from the dashboard with Sign now/.test(r.m), JSON.stringify(r));
    r = await go('signed=1&event=decline');
    check('Declined: says it shows as declined', r.t === 'Declined' && /declined/.test(r.m), JSON.stringify(r));
    r = await go('signed=1&event=ttl_expired&keep=1');
    check('Timed out: keep is ignored, open it again with Sign now', r.t === 'Not signed yet' && /timed out/.test(r.m), JSON.stringify(r));
    r = await go('sent=1&event=Save&keep=1');
    check('Saved as a draft while signing here: not sent, as before', /Not sent/.test(r.title) && /Saved as a draft/.test(r.m), JSON.stringify(r));
    // opened by a dashboard window: it tells it, with signed and keep, and stays open only while there is a next step
    await page.goto(BASE + '/oauth-done.html?provider=qa', { waitUntil: 'load' });
    await page.evaluate(() => { window.__got = []; window.addEventListener('message', (e) => window.__got.push(e.data)); });
    const pops = [];
    for (const q of ['sent=1&event=Send&keep=1', 'signed=1&event=signing_complete&keep=1', 'signed=1&event=signing_complete']) {
      const [pop] = await Promise.all([page.waitForEvent('popup'), page.evaluate((u) => { window.open(u, '_blank', 'width=400,height=400'); }, BASE + '/oauth-done.html?provider=docusign&' + q)]);
      await pop.waitForLoadState('load'); pops.push(pop);
    }
    await page.waitForTimeout(1800);
    const got = await page.evaluate(() => window.__got.filter((d) => d && d.type === 'ap-oauth'));
    check('It tells the dashboard: sent and keep, signed and keep, signed', got.length === 3 && got[0].sent && got[0].keep && got[1].signed && got[1].keep && got[2].signed && !got[2].keep && got.every((d) => d.ok), JSON.stringify(got));
    check('With a next step it stays open and says what is opening', !pops[0].isClosed() && /Opening the signing page/.test(await pops[0].locator('#m').textContent()) && !pops[1].isClosed() && /Opening the next signer/.test(await pops[1].locator('#m').textContent()));
    check('After the last signature it closes by itself', pops[2].isClosed());
    await ctx.close();
  }

  // 9. A phone: the how-they-sign choice fits, with no sideways scroll
  if (want('phone')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/lead-pipeline', S, { width: 390 });
    await preview(page);
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(500);
    const w = await page.evaluate(() => { const m = document.getElementById('v177SB'), h = m && m.querySelector('.v178-how'), r = h && h.getBoundingClientRect(), go = document.getElementById('v177Go').getBoundingClientRect();
      return { doc: document.documentElement.scrollWidth, inner: m.scrollWidth - m.clientWidth, left: r && Math.round(r.left), right: r && Math.round(r.right), go: Math.round(go.right), lab: [...m.querySelectorAll('.v178-how label')].map((l) => Math.round(l.getBoundingClientRect().height)) }; });
    check('On a phone the how-they-sign cards fit and are easy to tap', w.doc <= 391 && w.inner <= 1 && w.left >= 0 && w.right <= 391 && w.go <= 391 && w.lab.every((x) => x >= 44), JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
