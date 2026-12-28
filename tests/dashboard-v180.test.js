// v180 tests for new-aiparagon-dashboard.html (#1): a signed copy of a signed copy. Kaeser's Dec 28 test on the Next.js
// dashboard sent "DocuSign-test-agreement - signed.pdf" (itself a signed copy, in no folder of its own) for signature
// again, and the new copy landed under To organize: v179's rule looked one step back only. Now a signed copy nobody has
// put anywhere follows its original, and so on back, to the first original's folder; the toast names it too.
// The same stand-ins as the v179 suite. Usage: node tests/dashboard-v180.test.js   (ONLY=chain,name,moved,sign)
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
    const t = FX.tables(); if (o.tables) o.tables(t);
    const store = makeStore(t);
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

  const F1 = 'f:' + FILE_ID;
  const wsSeed = (items, folders) => (t) => { t.ai_settings.push({ key: 'catalyst_ws', value: { [L1]: { folders: folders || [], items } }, updated_at: new Date().toISOString() }); };
  const signedRow = (o) => Object.assign({ id: '00000000-0000-4000-8000-0000000f2002', lead_email: L1, file_name: 'QA-Form-ADV - signed.pdf', file_url: 'https://lesyptuwllcgajdxzjje.supabase.co/storage/v1/object/public/lead-files/qa/signed.pdf', file_path: 'qa/signed.pdf', stage: 'manual', source: 'docusign', note: 'Signed with DocuSign on Dec 28', uploaded_by: 'QA Tester', created_at: new Date(Date.now() - 600e3).toISOString(), file_text: null, indexed_at: null, updated_at: null, hs_file_id: null, category: null, in_kb: false }, o || {});
  const addFile = (row) => (t) => { t.lead_files.push(row); };
  const both = (...fs) => (t) => fs.forEach((f) => f(t));
  async function filesTab(page) {
    await page.evaluate((e) => openE1Lead(e), L1); await page.waitForTimeout(2600);
    const tab = page.locator('#apChrome .rd-tab', { hasText: /^Files/ }); if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(800); }
  }
  const inFolder = (page, id) => page.evaluate((f) => { v145WsSet('folder', f); return [...document.querySelectorAll('#main .v145-wr .v153-open')].map((x) => x.textContent.trim()); }, id);
  const stageName = (page, k) => page.evaluate((key) => (v136Stages().find((s) => s.key === key) || {}).name, k);
  const ws = (store) => { const r = store.db.ai_settings.find((x) => x.key === 'catalyst_ws'); return ((r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : {})[L1] || {}).items || {}; };
  async function signHere(page, S) {
    await page.locator('#v153Body .nw-d-foot .v177-send').click(); await page.waitForTimeout(400);
    await page.click('#v177Go'); await page.waitForTimeout(1500);
    S.ds['env-1'].status = 'sent';
    await tell(page, { ok: true, sent: true, event: 'Send', keep: true });
    await waitPop(page, /Signing\/env-1\/PatQA/, 0);
    S.ds['env-1'].signers[0].status = 'completed'; S.ds['env-1'].status = 'completed';
    await tell(page, { ok: true, signed: true, event: 'signing_complete', keep: false });
    await page.waitForFunction(() => window.__qaToasts.some((m) => /The signed copy is in/.test(m)), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
  }

  const C1 = '00000000-0000-4000-8000-0000000f2002', C2 = '00000000-0000-4000-8000-0000000f2003';
  const copy2 = () => signedRow({ id: C2, file_name: 'QA-Form-ADV - signed - signed.pdf', file_path: 'qa/signed2.pdf', file_url: 'https://lesyptuwllcgajdxzjje.supabase.co/storage/v1/object/public/lead-files/qa/signed2.pdf', created_at: new Date(Date.now() - 120e3).toISOString() });
  const done = (S, id, o) => { seed(S, Object.assign({ id, ds: 'completed', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'completed', here: true }] }, o)); const r = S.rows[S.rows.length - 1]; r.completed_ms = Date.now() - 700e3; r.filed_ms = Date.now() - 600e3; };

  // 1. The envelopes say it: the second copy came from the first, the first from the original in Consultation
  if (want('chain')) {
    const S = fresh();
    done(S, 'env-5');
    done(S, 'env-6', { name: 'QA-Form-ADV - signed.pdf', file_id: C1 });
    const { ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' } }), addFile(signedRow()), addFile(copy2())) });
    await filesTab(page);
    const names = await inFolder(page, 'consultation'), org = await inFolder(page, 'org');
    check('A signed copy of a signed copy shows in the first original’s folder', names.some((n) => /signed - signed/.test(n)), names.join(' | '));
    check('The first signed copy is there too, as before', names.some((n) => /QA-Form-ADV - signed\.pdf/.test(n)), names.join(' | '));
    check('Neither is under To organize', !org.some((n) => /signed/.test(n)), org.join(' | '));
    await page.evaluate(() => v145WsSet('folder', 'consultation'));
    await page.locator('#main .v145-wr .v153-open', { hasText: 'signed - signed' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(500);
    check('Its preview says it was signed from the first signed copy', /Signed with DocuSign from QA-Form-ADV - signed\.pdf/.test(await page.locator('#v153Body .v179-from').textContent().catch(() => '')));
    await page.locator('#v153Body .v179-from button', { hasText: 'Open the original' }).click(); await page.waitForTimeout(600);
    check('Open the original opens the first signed copy', /QA-Form-ADV - signed\.pdf/.test(await page.locator('#v153Body').textContent().catch(() => '')) && !/signed - signed\.pdf/.test(await page.locator('#v153Body .v179-from').textContent().catch(() => '')));
    await ctx.close();
  }

  // 2. No envelope on the list: matched by name, each to the one before it
  if (want('name')) {
    const S = fresh();
    const { ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(addFile(signedRow()), addFile(copy2())) });
    await filesTab(page);
    const names = await inFolder(page, 'research');
    check('By name alone, both copies show in the original’s own stage folder', names.some((n) => /signed - signed/.test(n)) && names.some((n) => /QA-Form-ADV - signed\.pdf/.test(n)), names.join(' | '));
    await ctx.close();
  }

  // 3. Someone moved the first copy: the second follows it there; a second copy moved on its own stays put
  if (want('moved')) {
    let S = fresh();
    done(S, 'env-5'); done(S, 'env-6', { name: 'QA-Form-ADV - signed.pdf', file_id: C1 });
    let { ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' }, ['f:' + C1]: { folder: 'proposal' } }), addFile(signedRow()), addFile(copy2())) });
    await filesTab(page);
    let a = await inFolder(page, 'proposal');
    check('The first copy moved to Proposal: the second copy shows there with it', a.some((n) => /signed - signed/.test(n)) && a.some((n) => /QA-Form-ADV - signed\.pdf/.test(n)), a.join(' | '));
    await ctx.close();

    S = fresh();
    done(S, 'env-5'); done(S, 'env-6', { name: 'QA-Form-ADV - signed.pdf', file_id: C1 });
    ({ ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' }, ['f:' + C2]: { folder: 'research' } }), addFile(signedRow()), addFile(copy2())) }));
    await filesTab(page);
    a = await inFolder(page, 'research');
    const b = await inFolder(page, 'consultation');
    check('A second copy someone moved stays where they put it', a.some((n) => /signed - signed/.test(n)) && !b.some((n) => /signed - signed/.test(n)), a.join(' | ') + ' // ' + b.join(' | '));
    await ctx.close();
  }

  // 4. Signing the signed copy again, here: the toast names the first original's folder
  if (want('sign')) {
    const S = fresh();
    done(S, 'env-5');
    const { ctx, page, store } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' } }), addFile(signedRow())) });
    const cons = await stageName(page, 'consultation');
    await filesTab(page);
    await page.evaluate(() => v145WsSet('folder', 'consultation'));
    await page.locator('#main .v145-wr .v153-open', { hasText: 'QA-Form-ADV - signed' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(600);
    await signHere(page, S);
    const lf = store.db.lead_files.filter((x) => /signed - signed\.pdf$/.test(x.file_name || ''));
    check('The new signed copy is filed once', lf.length === 1 && lf[0].source === 'docusign', JSON.stringify(store.db.lead_files.map((x) => x.file_name)));
    check('The toast names the first original’s folder', new RegExp('The signed copy is in .*’s files, in the ' + cons + ' folder\\.').test(await toasts(page)), await toasts(page));
    await page.evaluate(() => v153Close()); await page.waitForTimeout(300);
    const names = await inFolder(page, 'consultation');
    check('Without a reload, it shows in that folder', names.some((n) => /signed - signed/.test(n)), names.join(' | '));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
