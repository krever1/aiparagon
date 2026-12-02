// v166 tests for new-aiparagon-dashboard.html (#1): the gaps left from Erica's Loom of Nov 29 and her homepage mockup.
// Read here reads the PDF when the Google Doc is empty (the growth plan's presenter script Docs are empty, and the Doc
// Reader answers an empty Doc as an error, so the PDF was never tried); Needs your attention and Agent runs as pages;
// Tasks as one list; Deliverables (recap drafts, client proposals) in Approvals; Client files under Catalyst.
// Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js), n8n from a stub.
// Everyone is made up. Fails on the build before v166.
// Usage: node tests/dashboard-v166.test.js   (ONLY=read,attention,runs,tasks,approvals,files,phone to run some)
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
const L1 = FX.L1;
const NOW = Date.now();
const iso = (h) => new Date(NOW - h * 36e5).toISOString();
const ymd = (n) => { const x = new Date(NOW + n * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const DOC = '1QaGrowthPlanDocEmptyxxxxxxxxxxxxxxxxxxxxx';
const PDF = '1QaGrowthPlanPdfxxxxxxxxxxxxxx';
const PDF_TEXT = 'AI STRATEGIC GROWTH PLAN\nPresenter script for Pat QA\nSection one: where the firm stands today.\nSection two: the first ninety days.';
const R1 = '00000000-0000-4000-8000-00000000d001', R2 = '00000000-0000-4000-8000-00000000d002', P1 = '00000000-0000-4000-8000-00000000d003';
const F2 = '00000000-0000-4000-8000-0000000f1002';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(url, o) {
    o = o || {};
    const t = FX.tables();
    t.call_outputs[0].status = 'done';
    t.call_outputs[0].created_at = iso(10);
    t.call_outputs[0].tasks = [{ id: 'a', text: 'Send the revised scope', owner: 'Kaeser', due: ymd(-2), done: false }, { id: 'b', text: 'Book the follow-up', due: ymd(0), done: false },
      { id: 'c', text: 'Draft the pilot plan', due: ymd(3), done: false }, { id: 'd', text: 'Already done', due: ymd(-1), done: true, done_at: iso(20) }, { id: 'e', text: 'Check the proposal numbers', due: ymd(-5), done: false }];
    t.runs.push({ run_id: 'agent2_fail', agent: 'ad_strategist', status: 'error', started_at: iso(5), finished_at: iso(5) });
    t.ai_settings.push({ key: 'team_tasks', value: { items: [{ id: 'tt1', title: 'Confirm the pilot owner', client: 'QA Firm LLC', due: ymd(-1), done: false }, { id: 'tt2', title: 'Add approved FAQs to the knowledge base', client: '', due: '', done: false }] } });
    t.hubspot_contacts.forEach((c) => { c.synced_at = o.hsOld ? iso(30) : iso(2); });
    // the growth plan: an empty Google Doc and its PDF, as live
    const gp = t.agent_outputs.find((x) => x.agent === 'growth_plan' && x.run_id === L1);
    if (gp) { gp.content_md = ''; gp.data = Object.assign(typeof gp.data === 'string' ? JSON.parse(gp.data) : gp.data, { documentId: DOC, pdfUrl: 'https://drive.google.com/file/d/' + PDF + '/view' }); }
    // recaps and a client proposal waiting on a person
    t.agent_outputs.push({ id: R1, run_id: L1, agent: 'deliverable', output_type: 'markdown', title: 'Meeting recap: QA Firm LLC', content_md: '# Meeting recap: QA Firm LLC\n\n## Summary\nWe agreed the pilot.', data: { kind: 'recap', status: 'draft', prospectName: 'Pat QA', companyName: 'QA Firm LLC' }, created_at: iso(3) });
    t.agent_outputs.push({ id: R2, run_id: L1, agent: 'deliverable', output_type: 'markdown', title: 'Meeting recap: second call', content_md: '# Meeting recap: second call\n\n## Next steps\nStart on [TO CONFIRM: the start date].', data: { kind: 'recap', status: 'draft' }, created_at: iso(2) });
    t.agent_outputs.push({ id: P1, run_id: L1, agent: 'client_proposal', output_type: 'json', title: 'Client proposal', content_md: '# Proposal', data: { doc: { title: 'Proposal and Scope of Work', sections: [] }, prospectName: 'Pat QA', companyName: 'QA Firm LLC' }, created_at: iso(4) });
    t.lead_files.push({ id: F2, lead_email: L1, file_name: 'QA call notes.txt', file_url: 'https://lesyptuwllcgajdxzjje.supabase.co/storage/v1/object/public/lead-files/qa/notes.txt', file_path: 'qa/notes.txt', stage: 'manual', source: 'upload', note: 'From the second call', uploaded_by: 'QA Tester', created_at: iso(30), file_text: 'Synthetic call notes text for the preview.', indexed_at: iso(30), updated_at: iso(30), hs_file_id: null, category: 'transcript', in_kb: false });
    if (o.noFiles) t.lead_files = [];
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hooks = [];
    const hook = (u, m, b) => { let j = null; try { j = JSON.parse(b || ''); } catch (e) {} hooks.push({ u, b: j });
      if (/doc-reader$/.test(u)) {
        if (j && j.id === DOC) return { body: { ok: false, kind: 'markdown', text: '', message: 'That file has no readable text.' } };
        if (j && j.id === PDF) return o.pdfFails ? { body: { ok: false, code: 'read_failed', message: 'Could not read that file.' } } : { body: { ok: true, kind: 'pdf', text: PDF_TEXT } };
        return { body: { ok: true, kind: 'markdown', text: '# A document\n\nSome text.' } };
      }
      if (/fathom-proxy$/.test(u)) { if (j && j.action === 'list') return { body: { ok: true, items: [] } }; return { body: { ok: true, connected: true, hint: 'abcd' } }; }
      return { body: { ok: true, started: true } }; };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: false, tkList: true });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + url, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3200);
    return { ctx, page, store, hooks };
  }
  const wait = (page, ms) => page.waitForTimeout(ms || 300);
  const txt = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const setting = (store, key) => { const r = store.db.ai_settings.find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };
  const crumb = (page) => txt(page, '#nwCrumb');
  const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  // 1. Read here: the PDF when the Google Doc is empty
  if (want('read')) {
    const { ctx, page, hooks } = await open('/dashboard/today');
    await page.evaluate((e) => openE1LeadStage(e, 4), L1); await wait(page, 2500);
    const btn = await page.evaluate(() => { const b = [...document.querySelectorAll('#main .ap-e1r-btn')].find((x) => x.offsetParent); return b ? b.closest('section') && b.closest('section').querySelector('h2') ? b.closest('section').querySelector('h2').textContent : 'yes' : ''; });
    check('The growth plan card has Read here although its Google Doc is empty', !!btn, btn);
    await page.evaluate(() => { const box = [...document.querySelectorAll('#main .ap-e1r')].find((x) => x.dataset.agent === 'growth_plan'); const b = box && box.closest('.ap-docc').querySelector('.ap-e1r-btn'); if (b) b.click(); });
    await wait(page, 1500);
    const box = await page.evaluate(() => { const b = [...document.querySelectorAll('#main .ap-e1r')].find((x) => x.dataset.agent === 'growth_plan'); return b ? { t: b.innerText.replace(/\s+/g, ' '), shown: !b.hidden && b.offsetHeight > 0 } : null; });
    check('Read here shows the PDF\'s text when the Doc has none', box && box.shown && /Presenter script for Pat QA/.test(box.t) && /first ninety days/.test(box.t), box && box.t.slice(0, 200));
    check('and says it was read from the PDF', box && /Read from the PDF/.test(box.t), box && box.t.slice(0, 200));
    check('It no longer stops at "That file has no readable text"', box && !/no readable text/.test(box.t), box && box.t.slice(0, 160));
    const ids = hooks.filter((h) => /doc-reader$/.test(h.u)).map((h) => h.b && h.b.id);
    check('It asked for the Doc first, then the PDF', ids[0] === DOC && ids.indexOf(PDF) > 0, JSON.stringify(ids));
    // Files: adding the Google Doc to the knowledge base reads the PDF too
    const kb = await page.evaluate(([d, p]) => apFileText({ docId: d, pdfId: p, kind: 'doc' }), [DOC, PDF]);
    check('Files: an empty Google Doc row reads its PDF for the knowledge base', /Presenter script for Pat QA/.test(kb), String(kb).slice(0, 120));
    const row = await page.evaluate(async () => { try { await apFilesLoad(true); } catch (e) {} const R = (typeof AP_FILES2 !== 'undefined' && AP_FILES2 && AP_FILES2.rows) || []; const r = R.find((x) => x.stage === 'growth_plan' && x.kind === 'doc'); return r ? { docId: r.docId, pdfId: r.pdfId } : null; });
    check('Files: the growth plan\'s Google Doc row knows its PDF', !row || (row.docId === DOC && row.pdfId === PDF), JSON.stringify(row));
    // the client workspace's preview
    await page.evaluate((e) => { RD.aptab = RD.aptab || {}; RD.aptab['e1lead:' + e] = 'files'; apOpenLead60(e); }, L1); await wait(page, 2500);
    await page.evaluate(() => v153Open('a:growth_plan')); await wait(page, 1500);
    const pv = await txt(page, '#v153D');
    check('The client workspace\'s preview of the growth plan shows the PDF\'s text', /Presenter script for Pat QA/.test(pv) && /Read from the PDF/.test(pv), pv.slice(0, 240));
    await ctx.close();
    // both fail: it says so, and points to the buttons
    const b = await open('/dashboard/today', { pdfFails: true });
    await b.page.evaluate((e) => openE1LeadStage(e, 4), L1); await wait(b.page, 2500);
    await b.page.evaluate(() => { const box = [...document.querySelectorAll('#main .ap-e1r')].find((x) => x.dataset.agent === 'growth_plan'); const bt = box && box.closest('.ap-docc').querySelector('.ap-e1r-btn'); if (bt) bt.click(); });
    await wait(b.page, 1500);
    const bad = await b.page.evaluate(() => { const x = [...document.querySelectorAll('#main .ap-e1r')].find((y) => y.dataset.agent === 'growth_plan'); return x ? x.innerText.replace(/\s+/g, ' ') : ''; });
    check('When the PDF cannot be read either, it says so and points to Open PDF', /Could not read that file\..*Use Open PDF or Open Google Doc instead/.test(bad), bad);
    await b.ctx.close();
  }

  // 2. Needs your attention, a page of its own
  if (want('attention')) {
    const { ctx, page } = await open('/dashboard/today');
    const all = await page.evaluate(() => v154Queue().all.length);
    const link = await page.$('#v154Att .v166-all');
    check('Today\'s Needs your attention links to the full page', !!link && all > 4, String(all));
    if (link) { await link.click(); await wait(page, 1600); }
    check('It opens /dashboard/attention', /\/dashboard\/attention$/.test(page.url()), page.url());
    check('The top bar says Touchpoint, then Needs your attention', /Touchpoint\s*Needs your attention/.test(await crumb(page)), await crumb(page));
    const head = await txt(page, '#main .nw-ph');
    check('Its heading and line follow the mockup', /touchpoint/i.test(head) && /Needs your attention/.test(head) && /decisions, outstanding tasks and agent issues in one queue/.test(head), head);
    const h2 = await txt(page, '#v166Att h2');
    const n = await page.$$eval('#v166Att .v154-qr', (r) => r.length);
    check('It lists every item, not four', n === all && new RegExp('^' + all + ' items to address$').test(h2), n + ' / ' + all + ' / ' + h2);
    const tabs = await page.$$eval('#v166Att .v154-tabs button', (b) => b.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
    check('All, Approvals, Tasks and Agent issues, each with its count', tabs.length === 4 && /^All ?\d+/.test(tabs[0]) && /^Approvals ?\d+/.test(tabs[1]) && /^Tasks ?\d+/.test(tabs[2]) && /^Agent issues ?\d+/.test(tabs[3]), JSON.stringify(tabs));
    await page.click('#v166Att .v154-tabs button:nth-child(4)'); await wait(page);
    const iss = await page.$$eval('#v166Att .v154-qr b', (b) => b.map((x) => x.textContent));
    check('Agent issues lists the run that did not finish', iss.length >= 1 && iss.some((t) => /did not finish/.test(t)), JSON.stringify(iss));
    await page.click('#v166Att .v154-tabs button:nth-child(3)'); await wait(page);
    const tk = await page.$$eval('#v166Att .v154-qr b', (b) => b.map((x) => x.textContent));
    check('Tasks lists the overdue and due tasks first', tk[0] === 'Confirm the pilot owner' || tk[0] === 'Send the revised scope', JSON.stringify(tk.slice(0, 4)));
    await page.reload({ waitUntil: 'load' }); await H.settled(page, 'app'); await wait(page, 3000);
    check('A reload stays on the page', /\/dashboard\/attention$/.test(page.url()) && await page.$('#v166Att') !== null, page.url());
    await ctx.close();
  }

  // 3. Agent runs
  if (want('runs')) {
    const { ctx, page } = await open('/dashboard/today', { hsOld: true });
    await page.click('#v154Runs .nw-link'); await wait(page, 1600);
    check('Today\'s All runs opens Agent runs', /\/dashboard\/agent-runs$/.test(page.url()), page.url());
    check('The top bar says Touchpoint, then Agent runs', /Touchpoint\s*Agent runs/.test(await crumb(page)), await crumb(page));
    const head = await txt(page, '#main .nw-ph');
    check('Its heading counts what needs attention and what is running', /Agent runs/.test(head) && /\d+ needs? attention/.test(head) && /\d+ running/.test(head) && /Run an agent/.test(head), head);
    const rows = await page.$$eval('#v166Runs .v166-run', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' ')));
    check('It lists the Pipeline runs, post-call actions and the HubSpot sync', rows.some((r) => /Ad Strategist.*Did not finish/.test(r)) && rows.some((r) => /Post-call actions/.test(r)) && rows.some((r) => /HubSpot contact sync.*Needs attention/.test(r)), JSON.stringify(rows.slice(0, 6)));
    check('Each run says Done, Running or Needs attention', rows.every((r) => /(Done|Running|Needs attention)$/.test(r)), JSON.stringify(rows.slice(0, 3)));
    await page.click('#v166Runs .v154-tabs button:nth-child(2)'); await wait(page);
    const bad = await page.$$eval('#v166Runs .v166-run', (r) => r.map((x) => x.innerText));
    check('Needs attention shows only those', bad.length >= 2 && bad.every((r) => /Needs attention/.test(r)), JSON.stringify(bad));
    await page.click('#main .nw-ph .nw-btn-primary'); await wait(page);
    const ag = await page.$$eval('#v166R .v166-ag button b', (b) => b.map((x) => x.textContent));
    check('Run an agent lists the agents', ag.length === 6 && ag[0] === 'Intel Tracker' && ag.indexOf('Meeting recap') >= 0, JSON.stringify(ag));
    await page.click('#v166R .v166-ag button:nth-child(5)'); await wait(page, 900);
    check('Picking one opens its own run window', await page.$('#v166R') === null && await page.$('.nw-modal') !== null, await txt(page, '.nw-modal h2'));
    await ctx.close();
  }

  // 4. Tasks: one list, next to By call
  if (want('tasks')) {
    const { ctx, page, store } = await open('/dashboard/tasks');
    await wait(page, 800);
    const sub = await txt(page, '#v166TkSub');
    check('Tasks opens on one list with how many are open, overdue and due today', /^6 open tasks · 3 overdue · 1 due today\./.test(sub), sub);
    const vis = await page.evaluate(() => ({ list: !!document.querySelector('#v166TkL') && document.querySelector('#v166TkL').offsetHeight > 0, calls: !!document.querySelector('#apTk') && document.querySelector('#apTk').offsetHeight > 0 }));
    check('All tasks shows the list and hides the calls', vis.list && !vis.calls, JSON.stringify(vis));
    const T = await page.$$eval('#v166TkRows .v166-tr', (r) => r.map((x) => ({ t: x.querySelector('b').textContent, m: x.querySelector('.v154-qm').innerText.replace(/\s+/g, ' ') })));
    check('Overdue first, the oldest first, then due today, then later, then no date', T.map((x) => x.t).join('|') === 'Check the proposal numbers|Send the revised scope|Confirm the pilot owner|Book the follow-up|Draft the pilot plan|Add approved FAQs to the knowledge base', JSON.stringify(T.map((x) => x.t)));
    check('Each says when it is due, where it is from and the product', /^Overdue · /.test(T[0].m) && /Catalyst/.test(T[0].m) && /QA Firm LLC · Touchpoint/.test(T[2].m) && /Due today/.test(T[3].m) && /No due date/.test(T[5].m), JSON.stringify(T.map((x) => x.m)));
    await page.selectOption('#v166TkF', 'over'); await wait(page);
    check('Overdue shows the three overdue', (await page.$$eval('#v166TkRows .v166-tr', (r) => r.length)) === 3);
    await page.selectOption('#v166TkF', 'done'); await wait(page);
    const done = await page.$$eval('#v166TkRows .v166-tr b', (b) => b.map((x) => x.textContent));
    check('Completed shows the ticked ones', done.length === 1 && done[0] === 'Already done', JSON.stringify(done));
    await page.selectOption('#v166TkF', 'open'); await page.fill('#v166TkQ', 'pilot'); await wait(page);
    const q = await page.$$eval('#v166TkRows .v166-tr b', (b) => b.map((x) => x.textContent));
    check('Search finds by words', q.length === 2 && q.every((t) => /pilot/i.test(t)), JSON.stringify(q));
    check('and the search box keeps the cursor', await page.evaluate(() => document.activeElement && document.activeElement.id === 'v166TkQ'));
    await page.fill('#v166TkQ', ''); await wait(page);
    // tick a call to-do and a team task
    await page.check('#v166TkRows .v166-tr[data-k="call:a"] input'); await wait(page, 1200);
    const co = store.db.call_outputs[0];
    const tasks = typeof co.tasks === 'string' ? JSON.parse(co.tasks) : co.tasks;
    check('Ticking a call\'s to-do saves it on the call', tasks.find((x) => x.id === 'a').done === true, JSON.stringify(tasks.find((x) => x.id === 'a')));
    check('and it leaves the open list', !(await page.$('#v166TkRows .v166-tr[data-k="call:a"]')) && /^5 open tasks · 2 overdue/.test(await txt(page, '#v166TkSub')), await txt(page, '#v166TkSub'));
    await page.check('#v166TkRows .v166-tr[data-k="team:tt1"] input'); await wait(page, 1200);
    check('Ticking a team task saves it for the team', (setting(store, 'team_tasks').items.find((x) => x.id === 'tt1') || {}).done === true);
    await page.click('#v166Tk .nw-seg button:nth-child(2)'); await wait(page);
    const vis2 = await page.evaluate(() => ({ list: document.querySelector('#v166TkL').offsetHeight > 0, calls: document.querySelector('#apTk').offsetHeight > 0, ls: localStorage.getItem('ap.tk.view.v166') }));
    check('By call shows the calls as before, and is kept in this browser', !vis2.list && vis2.calls && vis2.ls === 'calls', JSON.stringify(vis2));
    await page.click('#v166Tk .nw-seg button:nth-child(1)'); await wait(page);
    await page.click('#v166Tk .nw-btn-primary'); await wait(page, 600);
    check('New task opens the team task window', await page.$('#v154T') !== null);
    await ctx.close();
  }

  // 5. Deliverables in Approvals
  if (want('approvals')) {
    const { ctx, page, store } = await open('/dashboard/approvals');
    await wait(page, 1500);
    const tabs = await page.$$eval('#main .nw-seg button', (b) => b.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
    check('Approvals has a Deliverables tab, first after All', /^Deliverables ?3$/.test(tabs[1] || ''), JSON.stringify(tabs));
    await page.click('#main .nw-seg button:nth-child(2)'); await wait(page);
    const R = await page.$$eval('#main .nw-list .nw-row', (r) => r.map((x) => ({ k: x.dataset.key, t: x.querySelector('.nw-row-title').textContent, m: x.innerText.replace(/\s+/g, ' '), ap: !!x.querySelector('.nw-row-side .nw-btn-primary') })));
    check('It lists the recap drafts and the client proposal', R.length === 3 && R.some((x) => x.t === 'Proposal and Scope of Work · QA Firm LLC') && R.some((x) => x.t === 'Meeting recap: QA Firm LLC'), JSON.stringify(R.map((x) => x.t)));
    const todo = R.find((x) => /second call/.test(x.t));
    check('A recap with something TO CONFIRM says so and cannot be approved from the list', todo && /1 thing marked TO CONFIRM/.test(todo.m) && !todo.ap, todo && todo.m);
    const prop = R.find((x) => /Proposal/.test(x.t));
    check('Each is tagged Deliverable and the client', /Deliverable/.test(prop.m) && /QA Firm LLC/.test(prop.m) && /Mark reviewed/.test(prop.m), prop.m);
    await page.click('#main .nw-row[data-key^="dlv:recap:' + R1 + '"] .nw-btn-primary'); await wait(page, 1500);
    const r1 = store.db.agent_outputs.find((x) => x.id === R1);
    const d1 = typeof r1.data === 'string' ? JSON.parse(r1.data) : r1.data;
    check('Mark ready marks the recap ready for the client', d1.status === 'ready' && d1.ready && d1.ready.at, JSON.stringify(d1));
    await page.click('#main .nw-row[data-key^="dlv:prop:"] .nw-btn-primary'); await wait(page, 1500);
    const fb = store.db.agent_feedback.find((x) => x.agent === 'client_proposal' && x.action === 'reviewed');
    check('Mark reviewed saves a review mark on the proposal', fb && fb.target_id === L1 + ':client_proposal' && fb.target_type === 'e1_document', JSON.stringify(fb));
    const left = await page.$$eval('#main .nw-list .nw-row', (r) => r.map((x) => x.dataset.key));
    check('Both leave the list', left.length === 1 && left[0] === 'dlv:recap:' + R2, JSON.stringify(left));
    // undo the proposal from its message
    await page.evaluate(() => { const b = [...document.querySelectorAll('#nwToast button,.nw-toast button')].find((x) => /Undo/.test(x.textContent)); if (b) b.click(); });
    await wait(page, 1800);
    const back = store.db.agent_feedback.filter((x) => x.agent === 'client_proposal').map((x) => x.action);
    check('Undo puts the proposal back as waiting', back.join(',') === 'reviewed,reopened' && await page.$('#main .nw-row[data-key^="dlv:prop:"]') !== null, JSON.stringify(back));
    // Review opens the recap
    await page.click('#main .nw-row[data-key="dlv:recap:' + R2 + '"] .nw-row-side .nw-btn:not(.nw-btn-ghost):not(.nw-btn-primary)'); await wait(page, 1500);
    check('Review opens the recap\'s reader', /second call/.test(await txt(page, '#v148R')) || /second call/.test(await txt(page, '.nw-drawer')), (await txt(page, '#v148R')).slice(0, 80));
    await ctx.close();
    // Today and Needs your attention count them too
    const t = await open('/dashboard/today');
    await wait(t.page, 1500);
    const tile = await t.page.$eval('.v154-tile', (e) => e.innerText.replace(/\s+/g, ' '));
    check('Today\'s decisions tile counts the deliverables and names them', /Briefs, ads, leads and deliverables/.test(tile) && await t.page.evaluate(() => v154Approvals().some((x) => /^dlv:/.test(x.key))), tile);
    await t.ctx.close();
  }

  // 6. Client files
  if (want('files')) {
    const { ctx, page } = await open('/dashboard/today');
    const side = await page.evaluate(() => v115P('cat').items.indexOf('clientfiles') >= 0);
    check('Catalyst lists Client files', side);
    await page.evaluate(() => apGo('clientfiles')); await wait(page, 2200);
    check('It opens /dashboard/client-files', /\/dashboard\/client-files$/.test(page.url()), page.url());
    check('The top bar says Catalyst, then Client files', /Catalyst\s*Client files/.test(await crumb(page)), await crumb(page));
    const head = await txt(page, '#main .nw-ph');
    check('Its heading, line and button follow the mockup', /catalyst/i.test(head) && /Client files/.test(head) && /Documents attached to their client records, with previews and downloads/.test(head) && /Add a client document/.test(head), head);
    const rows = await page.$$eval('#v166Cf .v166-cf', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' ')));
    check('It lists the files on client records, newest first, with the client', rows.length === 2 && /QA call notes\.txt/.test(rows[0]) && /Transcript/.test(rows[0]) && /QA-Form-ADV\.pdf/.test(rows[1]) && /Pat QA|QA Firm/.test(rows[1]), JSON.stringify(rows));
    check('Each has Preview and Download', rows.every((r) => /Preview/.test(r) && /Download/.test(r)), JSON.stringify(rows));
    await page.selectOption('#v166Cf select[aria-label="Kind"]', 'tr'); await wait(page);
    check('The kind filter keeps transcripts', (await page.$$eval('#v166Cf .v166-cf', (r) => r.length)) === 1);
    await page.selectOption('#v166Cf select[aria-label="Kind"]', ''); await page.fill('#v166CfQ', 'ADV'); await wait(page);
    check('Search finds a file by its name', (await page.$$eval('#v166Cf .v166-cf b', (b) => b.map((x) => x.textContent))).join() === 'QA-Form-ADV.pdf');
    await page.fill('#v166CfQ', ''); await wait(page);
    await page.click('#v166Cf .v166-cf[data-id="' + F2 + '"] .acts .nw-btn'); await wait(page, 3500);
    const pv = await txt(page, '#v153D');
    check('Preview opens the client\'s workspace with the file in the panel', /QA call notes/.test(pv) && /Synthetic call notes text/.test(pv), pv.slice(0, 200));
    await page.evaluate(() => { try { v153Close(); } catch (e) {} apGo('clientfiles'); }); await wait(page, 1500);
    await page.click('#main .nw-ph .nw-btn-primary'); await wait(page, 900);
    check('Add a client document opens its window', /Add a client document/.test(await txt(page, '#v154A')));
    await ctx.close();
    const e = await open('/dashboard/client-files', { noFiles: true });
    const empty = await txt(e.page, '#v166Cf');
    check('With no files it says how to add one', /No client documents yet/.test(empty) && /Use Add a client document to attach a file to a client record/.test(empty), empty);
    await e.ctx.close();
  }

  // 7. a phone: nothing scrolls sideways
  if (want('phone')) {
    for (const u of ['/dashboard/attention', '/dashboard/agent-runs', '/dashboard/tasks', '/dashboard/client-files']) {
      const { ctx, page } = await open(u, { width: 390 });
      await wait(page, 800);
      check('At 390 wide ' + u + ' does not scroll sideways', await noSideScroll(page), String(await page.evaluate(() => document.documentElement.scrollWidth)));
      await ctx.close();
    }
  }

  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
