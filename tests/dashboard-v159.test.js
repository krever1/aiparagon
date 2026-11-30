// v159 tests for new-aiparagon-dashboard.html (#1): Erica's notes of Nov 29 on what goes into a run and what comes out.
// A stage's and a meeting type's setup name their inputs (Required or not, with an example file to attach), take the
// output template (a built-in stage's template document goes on Atlas › Templates; the team's own fill their sections
// from a document's headings) and say when it runs (ask on a move, or only when someone presses Run). The run question
// and New run ask for the inputs: a checklist with a box to paste each one or add a file; Required ones hold the run
// back; what is added goes in the run's notes, or for the prospect brief as teamInputs. Supabase answers from an
// in-memory store (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js), Storage and n8n from stand-ins. Everyone
// is made up. Fails on the build before v159.
// Usage: node tests/dashboard-v159.test.js
const path = require('path');
const fs = require('fs');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const FX = require('./lib/qa-fixtures');

const ROOT = path.resolve(__dirname, '..');
const SB = 'https://lesyptuwllcgajdxzjje.supabase.co';
const FIX = path.join(__dirname, 'fixtures', 'catalyst');
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const ONLY = process.env.ONLY || '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
const L1 = FX.L1, L3 = FX.L3;
const setting = (store, key) => { const r = store.db.ai_settings.find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/lead-pipeline');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(o) {
    o = o || {};
    const t = FX.tables();
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hooks = [], storage = [];
    const hook = (u, m, b) => { let j = null; try { j = JSON.parse(b || ''); } catch (e) {} hooks.push({ u, b: j }); return { body: { ok: true, started: true } }; };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: false });
    await ctx.route(SB + '/storage/**', (route) => {
      const r = route.request(), at = r.url().split('/storage/v1/object/')[1] || '';
      storage.push({ method: r.method(), at });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"Key":"guide-files/' + at + '"}' });
    });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/lead-pipeline', { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(2800);
    return { ctx, page, store, hooks, storage };
  }
  const wait = (page, ms) => page.waitForTimeout(ms || 300);
  const stageSetup = (store) => (setting(store, 'catalyst_client_stages') || {}).items || {};

  // 1. a stage's setup: inputs, the template document, when it runs
  if (want('stage')) {
    const { ctx, page, store, storage } = await open();
    await page.evaluate(() => v145StageOpen('proposal')); await wait(page, 1500);
    check('the setup has an Inputs box in place of the free-text line', await page.locator('#v145P #v159InsBox').count() === 1 && !(await page.locator('#v145P #v145PIn').isVisible()));
    const add = page.locator('#v159InsBox button:has-text("Add an input")');
    await add.click(); await page.locator('#v159InsL .v159-ir').nth(0).locator('input.nw-input').fill('Signed scope');
    await page.locator('#v159InsL .v159-ir').nth(0).locator('input[type=checkbox]').check();
    await page.locator('#v159InsL .v159-ir').nth(0).locator('input[type=file]').setInputFiles({ name: 'scope example.txt', mimeType: 'text/plain', buffer: Buffer.from('An example signed scope.') });
    await wait(page, 900);
    check('an input takes an example file (kept in Storage)', storage.some((s) => s.method === 'POST' && /^guide-files\/catalyst\/inputs\/\d+-scope_example\.txt$/.test(s.at)) && /scope example\.txt/.test(await page.textContent('#v159InsL')), JSON.stringify(storage));
    await add.click(); await page.locator('#v159InsL .v159-ir').nth(1).locator('input.nw-input').fill('Their last email');
    check('the template document box shows for a built-in stage', /Output template document/.test(await page.textContent('#v145P #v159TplBox')) && /None yet/.test(await page.textContent('#v145P #v159TplBox')));
    await page.locator('#v159TplBox input[type=file]').setInputFiles(path.join(FIX, 'Summit proposal template.docx'));
    await wait(page, 2500);
    const src = store.db.catalyst_sources || [];
    check('uploading it there files it on Templates as the stage\'s template', src.some((r) => r.kind === 'proposal_template' && /Summit proposal template/.test(r.file_name)) && /Saved\. Catalyst follows it/.test(await page.textContent('#v159TplMsg')), await page.textContent('#v159TplMsg'));
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/stage.png', fullPage: true });
    await page.selectOption('#v159Trig', 'hand');
    await page.click('#v145PGo'); await wait(page, 1500);
    const it = stageSetup(store).proposal || {};
    check('Save keeps the inputs, named, required or not, with their example', Array.isArray(it.inputx) && it.inputx.length === 2 && it.inputx[0].name === 'Signed scope' && it.inputx[0].req === true && /scope example/.test(it.inputx[0].file.name) && it.inputx[1].req === false, JSON.stringify(it.inputx));
    check('and the inputs line in step, for what reads it', it.inputs === 'Signed scope, Their last email', it.inputs);
    check('and when it runs', it.trigger === 'hand', it.trigger);
    await ctx.close();
  }

  // 2. a meeting type of the team's own: inputs and sections from a document
  if (want('type')) {
    const { ctx, page, store } = await open();
    await page.evaluate(() => v145TypeOpen('')); await wait(page, 1500);
    await page.fill('#v145TName', 'Strategy session'); await page.fill('#v145TDoc', 'Strategy session brief');
    await page.click('#v159InsBox button:has-text("Add an input")'); await page.locator('#v159InsL .v159-ir input.nw-input').fill('Goals for the year');
    await page.locator('#v159TplBox input[type=file]').setInputFiles({ name: 'outline.md', mimeType: 'text/markdown', buffer: Buffer.from('# Strategy\n## Where we are\ntext\n## Where we want to be\ntext\n## The plan\ntext') });
    await wait(page, 800);
    check('a document\'s headings fill its sections', (await page.inputValue('#v145TSecs')) === 'Where we are\nWhere we want to be\nThe plan', await page.inputValue('#v145TSecs'));
    await page.click('#v145TGo'); await wait(page, 1500);
    const mt = (setting(store, 'catalyst_meeting_types') || {}).items || {};
    const k = Object.keys(mt).find((x) => /^mt-/.test(x) && mt[x].name === 'Strategy session');
    check('a new meeting type keeps its inputs and sections', k && mt[k].inputx && mt[k].inputx[0].name === 'Goals for the year' && JSON.stringify(mt[k].sections) === '["Where we are","Where we want to be","The plan"]', JSON.stringify(k && mt[k]));
    await ctx.close();
  }

  // 3. the run question asks for them; Required holds it back; what is added goes in the notes
  const withInputs = (t) => {
    t.ai_settings.push({ key: 'catalyst_client_stages', value: { items: {
      proposal: { inputx: [{ id: 'a', name: 'Signed scope', req: true, file: null }, { id: 'b', name: 'Their last email', req: false, file: null }], inputs: 'Signed scope, Their last email' },
      research: { inputx: [{ id: 'c', name: 'Their first email', req: false, file: null }] },
      onboarding: { trigger: 'hand' } } } });
    t.ai_settings.push({ key: 'catalyst_meeting_types', value: { items: { proposal: { inputx: [{ id: 'd', name: 'Budget range', req: false, file: null }] } } } });
  };
  if (want('ask')) {
    const { ctx, page, hooks } = await open({ more: withInputs });
    await page.evaluate((e) => v136Ask(e, 'proposal', false), L1); await wait(page, 1500);
    const names = await page.$$eval('#v159Q .v159-qh label', (l) => l.map((x) => x.textContent.trim()));
    check('the run question asks what you want to add: the stage\'s inputs, then its meeting type\'s', JSON.stringify(names) === '["Signed scope","Their last email","Budget range"]', JSON.stringify(names));
    check('a Required one holds the run back, and says so', await page.locator('#v120Go').isDisabled() && /Needed before it runs: Signed scope/.test(await page.textContent('#v159QMsg')));
    await page.click('#v159Q .v159-qr:nth-of-type(1) button:has-text("Add it")');
    await page.fill('#v159Qt0', 'Scope signed on Nov 28, pilot starts in January.');
    check('adding it ticks it and lets the run go', await page.isChecked('#v159Qc0') && !(await page.locator('#v120Go').isDisabled()));
    await page.click('#v159Q .v159-qr:nth-of-type(2) button:has-text("Add it")');
    await page.locator('#v159Qb1 input[type=file]').setInputFiles({ name: 'email.txt', mimeType: 'text/plain', buffer: Buffer.from('From Pat: can we start in January?') });
    await wait(page, 600);
    check('a file\'s text goes in the box', /can we start in January/.test(await page.inputValue('#v159Qt1')));
    await page.check('#v159Qc2');
    await page.fill('#v120Note', 'Notes from the call.');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/ask.png' });
    await page.click('#v120Go'); await wait(page, 2200);
    const h = hooks.filter((x) => x.b && x.b.stage === 'proposal').pop();
    const tr = h && (h.b.transcript || '');
    check('what was added goes with the run, before the notes', /^INPUTS FOR THIS RUN\n\[Signed scope\]\nScope signed on Nov 28/.test(tr) && /\[Their last email\]\nFrom Pat: can we start in January\?/.test(tr) && /\[Budget range\] The team has it ready\./.test(tr) && /Notes from the call\./.test(tr), JSON.stringify(tr).slice(0, 400));
    await ctx.close();
  }

  // 4. the prospect brief: what is added rides as teamInputs; a stage set to run by hand only moves
  if (want('research')) {
    const { ctx, page, hooks } = await open({ more: withInputs });
    await page.evaluate((e) => v136Ask(e, 'research', false), L3); await wait(page, 1500);
    await page.click('#v159Q button:has-text("Add it")'); await page.fill('#v159Qt0', 'Hi, we are looking at AI for our month-end close.');
    await page.click('#v120Go'); await wait(page, 2000);
    const h = hooks.filter((x) => x.b && x.b.stage === 'research').pop();
    check('the prospect brief gets what was added as teamInputs, marked as the team\'s', h && /^What the AI Paragon team added for this run \(their notes, not the prospect’s own words\):\n\[Their first email\]\nHi, we are looking at AI/.test(h.b.teamInputs || ''), JSON.stringify(h && h.b).slice(0, 400));
    const n = hooks.length;
    await page.evaluate((e) => v136Ask(e, 'onboarding', true), L1); await wait(page, 1500);
    check('moving a client into a stage that runs by hand only moves it', !(await page.$('#v120M')) && hooks.length === n && /It runs when someone presses Run/.test(await page.textContent('#nwToast')) && await page.evaluate((e) => v136StageOf(v120Lead(e)), L1) === 'onboarding', await page.textContent('#nwToast'));
    await ctx.close();
  }

  // 5. New run: the stage's inputs, and material for the prospect brief
  if (want('newrun')) {
    const { ctx, page, hooks } = await open({ more: withInputs });
    await page.evaluate(() => openE1RunModal()); await wait(page, 1200);
    check('New run asks for the prospect research inputs', /Their first email/.test(await page.textContent('#v159NR')));
    await page.fill('#rFirst', 'Nova'); await page.fill('#rLast', 'Synthetic'); await page.fill('#rCompany', 'Synthetic Advisors'); await page.fill('#rEmail', 'nova.synthetic@example.com');
    await page.fill('#rTranscript', 'Email from Nova: we want help with client reporting.');
    await page.click('#rGo'); await wait(page, 1500);
    const h = hooks.filter((x) => x.b && x.b.stage === 'research').pop();
    check('the prospect brief takes the material it was given (no longer left out)', h && /we want help with client reporting/.test(h.b.teamInputs || ''), JSON.stringify(h && h.b).slice(0, 300));
    await page.evaluate(() => { document.getElementById('e1RunBg') && document.getElementById('e1RunBg').remove(); openE1RunModal(); }); await wait(page, 1000);
    await page.check('#e1Run input[name="e1entry"][value="anonymizer"]'); await wait(page, 300);
    check('it follows the stage picked', !/Their first email/.test(await page.textContent('#v159NR')));
    await ctx.close();
  }

  // 6. a phone
  if (want('phone')) {
    const { ctx, page } = await open({ width: 390, more: withInputs });
    await page.evaluate((e) => v136Ask(e, 'proposal', false), L1); await wait(page, 1500);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check('the run question with its inputs fits a phone', w[0] <= w[1] + 1, JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
