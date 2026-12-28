// v179 tests for new-aiparagon-dashboard.html (#1): where a signed copy shows. Kaeser's Dec 28 test filed the signed copy
// as a new file with no folder, while the original sat in a stage folder, so he looked for it there and on the original's
// PDF. Now a signed copy nobody has filed shows in its original's folder (worked out as the workspace draws: nothing new
// is saved, and copies filed before follow too), the toast names the folder, the original's preview and the client
// proposal have Open the signed copy, and the signed copy's preview says what it was signed from.
// The same stand-ins as the v178 suite: Dashboard · DocuSign works like the real one; Supabase is the in-memory store.
// Usage: node tests/dashboard-v179.test.js   (ONLY=folder,earlier,moved,proposal,phone)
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

  // 1. Signed here, from a file in a stage folder: the copy shows in that folder at once, and the toast says so
  if (want('folder')) {
    const S = fresh();
    const { ctx, page, store } = await open('/dashboard/lead-pipeline', S, { tables: wsSeed({ [F1]: { folder: 'consultation' } }) });
    const cons = await stageName(page, 'consultation');
    await preview(page);
    await signHere(page, S);
    const lf = signFiled(store);
    check('The signed copy is filed once, as before', lf.length === 1 && lf[0].source === 'docusign', JSON.stringify(lf.map((x) => x.file_name)));
    check('The toast names the folder it is in', new RegExp('The signed copy is in .*’s files, in the ' + cons + ' folder\\.').test(await toasts(page)), await toasts(page));
    const st = await page.locator('#v153Body .v177-st').textContent().catch(() => '');
    check('The original’s preview says signed and filed, with Open the signed copy', /Signed/.test(st) && /signed copy filed/.test(st) && (await page.locator('#v153Body .v177-st .v179-open').count()) === 1, st);
    await page.locator('#v153Body .v177-st .v179-open').click(); await page.waitForTimeout(700);
    const body = await page.locator('#v153Body').textContent().catch(() => '');
    check('Open the signed copy opens the signed copy in the preview', /QA-Form-ADV - signed\.pdf/.test(body) && /Signed with DocuSign from QA-Form-ADV\.pdf/.test(body), body.slice(0, 300));
    check('The signed copy’s preview offers the original', (await page.locator('#v153Body .v179-from button', { hasText: 'Open the original' }).count()) === 1);
    await page.locator('#v153Body .v179-from button', { hasText: 'Open the original' }).click(); await page.waitForTimeout(600);
    check('Open the original goes back to it', /QA-Form-ADV\.pdf/.test(await page.locator('#v153Body').textContent()) && (await page.locator('#v153Body .v179-open').count()) === 1);
    await page.evaluate(() => v153Close()); await page.waitForTimeout(300);
    const names = await inFolder(page, 'consultation');
    check('Without a reload, the original’s folder lists the signed copy next to it', names.some((n) => /QA-Form-ADV - signed/.test(n)) && names.some((n) => /^QA-Form-ADV\.pdf/.test(n)), names.join(' | '));
    const org = await inFolder(page, 'org');
    check('It is not under To organize', !org.some((n) => /signed/.test(n)), org.join(' | '));
    check('Nothing new was saved for the signed copy (its folder is worked out)', !Object.keys(ws(store)).some((k) => k !== F1), JSON.stringify(ws(store)));
    await filesTab(page);
    const again = await inFolder(page, 'consultation');
    check('Opened again (read fresh), it is still in that folder', again.some((n) => /QA-Form-ADV - signed/.test(n)), again.join(' | '));
    await ctx.close();
  }

  // 2. A copy filed before v179 (Kaeser's): it follows its original; with no envelope it is matched by name
  if (want('earlier')) {
    let S = fresh();
    seed(S, { id: 'env-5', ds: 'completed', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'completed', here: true }] });
    S.rows[0].completed_ms = Date.now() - 700e3; S.rows[0].filed_ms = Date.now() - 600e3;
    let { ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' } }), addFile(signedRow())) });
    await filesTab(page);
    let names = await inFolder(page, 'consultation');
    check('An earlier signed copy shows in its original’s folder', names.some((n) => /QA-Form-ADV - signed/.test(n)), names.join(' | '));
    await page.locator('#main .v145-wr .v153-open', { hasText: /^QA-Form-ADV\.pdf/ }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(500);
    check('Its original’s preview opens it (found by its name, filed after it was signed)', (await page.locator('#v153Body .v177-st .v179-open').count()) === 1);
    await ctx.close();

    S = fresh();
    ({ ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: addFile(signedRow()) }));
    await filesTab(page);
    names = await inFolder(page, 'research');
    check('No envelope on the list: matched to its original by name, in the original’s own stage folder', names.some((n) => /QA-Form-ADV - signed/.test(n)), names.join(' | '));
    await page.locator('#main .v145-wr .v153-open', { hasText: 'QA-Form-ADV - signed' }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(500);
    check('Its preview says what it was signed from', /Signed with DocuSign from QA-Form-ADV\.pdf/.test(await page.locator('#v153Body .v179-from').textContent().catch(() => '')));
    await ctx.close();
  }

  // 3. Moved by someone, or its original's folder gone: it stays where it was put; a gone folder means To organize
  if (want('moved')) {
    let S = fresh();
    let { ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' }, 'f:00000000-0000-4000-8000-0000000f2002': { folder: 'proposal' } }), addFile(signedRow())) });
    await filesTab(page);
    let a = await inFolder(page, 'proposal'), b = await inFolder(page, 'consultation');
    check('A signed copy someone moved stays in the folder they picked', a.some((n) => /signed/.test(n)) && !b.some((n) => /signed/.test(n)), a.join(' | ') + ' // ' + b.join(' | '));
    await ctx.close();

    S = fresh();
    ({ ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'consultation' }, 'f:00000000-0000-4000-8000-0000000f2002': { folder: '' } }), addFile(signedRow())) }));
    await filesTab(page);
    a = await inFolder(page, 'org');
    check('One put under To organize on purpose stays there', a.some((n) => /signed/.test(n)), a.join(' | '));
    await ctx.close();

    S = fresh();
    ({ ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: both(wsSeed({ [F1]: { folder: 'tf-gone' } }), addFile(signedRow())) }));
    await filesTab(page);
    a = await inFolder(page, 'org');
    check('Its original’s folder was deleted: both show under To organize', a.some((n) => /signed/.test(n)) && a.some((n) => /^QA-Form-ADV\.pdf/.test(n)), a.join(' | '));
    await page.evaluate(() => v145WsSet('folder', 'all'));
    await page.locator('#main .v145-ws button', { hasText: 'Move' }).first().isVisible().catch(() => false);
    await ctx.close();
  }

  // 4. The client proposal: Open the signed copy next to where it stands
  if (want('proposal')) {
    const S = fresh();
    seed(S, { id: 'env-9', name: 'Proposal - QA Firm.html', source: 'proposal', file_id: '', ds: 'completed', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'completed', here: true }] });
    S.rows[0].completed_ms = Date.now() - 700e3; S.rows[0].filed_ms = Date.now() - 600e3;
    const { ctx, page } = await open('/dashboard/lead-pipeline', S, { tables: addFile(signedRow({ file_name: 'Proposal - QA Firm - signed.pdf' })) });
    await filesTab(page);
    const pr = await page.evaluate((em) => {
      // the made-up lead has no proposal written, so its page's card has no toolbar: stand in a written one for it
      document.querySelectorAll('.v132-pc[data-email="' + em + '"]').forEach((x) => { x.dataset.email = 'qa-none'; });
      document.body.insertAdjacentHTML('beforeend', '<div class="v132-pc" data-email="' + em + '" id="qaPc"><div class="v132-dbar"></div></div>');
      v177PropPaint(em); const c = document.getElementById('qaPc'); return (c.querySelector('.v177-st') || {}).outerHTML || c.innerHTML;
    }, L1);
    check('The client proposal says signed, with Open the signed copy', /Signed/.test(pr) && /signed copy in the lead’s files/.test(pr) && /v179-open/.test(pr) && /Open the signed copy/.test(pr), pr);
    await page.locator('#qaPc .v179-open').click(); await page.waitForTimeout(700);
    check('It opens the signed proposal in the preview', /Proposal - QA Firm - signed\.pdf/.test(await page.locator('#v153Body').textContent().catch(() => '')));
    check('The signed proposal’s preview says it came from the client proposal', /Signed with DocuSign from the client proposal/.test(await page.locator('#v153Body .v179-from').textContent().catch(() => '')));
    await page.evaluate(() => { v153Close(); document.getElementById('qaPc').remove(); });
    const names = await inFolder(page, 'proposal');
    check('The signed proposal shows in the Proposal folder', names.some((n) => /Proposal - QA Firm - signed/.test(n)), names.join(' | '));
    await ctx.close();
  }

  // 5. A phone: the button sits on the status line with no sideways scroll
  if (want('phone')) {
    const S = fresh();
    seed(S, { id: 'env-5', ds: 'completed', signers: [{ name: 'Pat QA', email: L1, order: 1, status: 'completed', here: true }] });
    S.rows[0].completed_ms = Date.now() - 700e3; S.rows[0].filed_ms = Date.now() - 600e3;
    const { ctx, page } = await open('/dashboard/lead-pipeline', S, { width: 390, tables: both(wsSeed({ [F1]: { folder: 'consultation' } }), addFile(signedRow())) });
    await filesTab(page);
    await page.locator('#main .v145-wr .v153-open', { hasText: /^QA-Form-ADV\.pdf/ }).first().click(); await page.waitForSelector('#v153D', { timeout: 6000 }); await page.waitForTimeout(600);
    const w = await page.evaluate(() => { const b = document.querySelector('#v153Body .v179-open'), r = b && b.getBoundingClientRect(), d = document.getElementById('v153D');
      return { has: !!b, right: r && Math.round(r.right), h: r && Math.round(r.height), doc: document.documentElement.scrollWidth, inner: d ? d.scrollWidth - d.clientWidth : 0 }; });
    check('On a phone Open the signed copy fits, with no sideways scroll', w.has && w.right <= 391 && w.doc <= 391 && w.inner <= 1, JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
