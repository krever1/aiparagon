// v164 tests for new-aiparagon-dashboard.html (#1): Deliverables' numbers count finished reports only. The status line
// said "11 reports · 1 recap being written" while the Reports number and the All tab said 12 (they counted the recap
// being written too), and For clients counted it as well. Now every number counts the reports, and the recap being
// written is said apart, in the status line and as its own Writing… row. Supabase answers from an in-memory store
// (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js). Everyone is made up. Fails on the build before v164.
// Usage: node tests/dashboard-v164.test.js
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
const L1 = FX.L1;

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/deliverables');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  const t = FX.tables();
  t.agent_outputs.push({ id: '00000000-0000-4000-8000-0000000de164', run_id: L1, agent: 'deliverable', title: 'Meeting recap: Pat QA', content_md: '# Meeting recap: Pat QA\n## Summary\nWe met.', created_at: '2026-11-21T15:00:00Z',
    data: { kind: 'recap', status: 'draft', prospectName: 'Pat QA', companyName: 'QA Firm LLC' } });
  const store = makeStore(t);
  const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: () => ({ body: { ok: true, started: true } }), bucket: errors, fixed: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(BASE + '/dashboard/deliverables', { waitUntil: 'load' });
  await H.settled(page, 'app');
  await page.waitForTimeout(3200);

  const read = () => page.evaluate(() => {
    const h = document.querySelector('#main .v115-dl');
    const status = [...h.querySelectorAll('.nw-ph-status span')].map((s) => s.textContent.trim());
    const stats = [...h.querySelectorAll('.nw-stat')].map((s) => s.textContent.replace(/\s+/g, ' ').trim());
    const tabs = [...h.querySelectorAll('.nw-seg button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim());
    const rows = [...h.querySelectorAll('#v115DlList .v115-dl-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim());
    return { status, stats, tabs, rows };
  });
  const num = (s) => +((/^(\d+)/.exec(s || '') || [])[1] || NaN);

  // 1. nothing being written: the status line and the numbers agree
  const a = await read();
  const reports = num(a.status[0]);
  check('the status line counts the reports', /^\d+ reports?$/.test(a.status[0] || '') && reports > 1, JSON.stringify(a.status));
  check('the Reports number is the status line\'s', num(a.stats[0]) === reports && /reports/.test(a.stats[0]), JSON.stringify(a.stats));
  check('All counts the same', a.tabs[0] === 'All ' + reports, JSON.stringify(a.tabs));
  check('For clients counts the one recap', a.tabs[1] === 'For clients 1' && num(a.stats[1]) === 1, JSON.stringify([a.tabs, a.stats]));

  // 2. a recap being written: the numbers still count the reports; the recap is said apart
  await page.evaluate(() => {
    V148.runs['robin.run@example.com'] = { t0: Date.now(), by: 'QA Tester', name: 'Robin Run', call: '' };
    nwRepaint();
  });
  await page.waitForTimeout(600);
  const b = await read();
  check('the status line still counts the reports and says 1 recap being written', b.status[0] === a.status[0] && b.status.includes('1 recap being written'), JSON.stringify(b.status));
  check('the Reports number does not count the recap being written', num(b.stats[0]) === reports, JSON.stringify(b.stats));
  check('All does not count it', b.tabs[0] === 'All ' + reports, JSON.stringify(b.tabs));
  check('For clients does not count it', b.tabs[1] === 'For clients 1' && num(b.stats[1]) === 1, JSON.stringify([b.tabs, b.stats]));
  check('Catalyst is the same as before', b.tabs[2] === a.tabs[2] && b.stats[2] === a.stats[2], JSON.stringify([a.tabs[2], b.tabs[2]]));
  check('the recap being written still shows as its own Writing… row', b.rows.length === a.rows.length + 1 && /Writing…/.test(b.rows[0]) && /Robin Run/.test(b.rows[0]), JSON.stringify(b.rows.slice(0, 2)));

  // 3. For clients still lists it
  await page.evaluate(() => v115DlF('canvas')); await page.waitForTimeout(400);
  const c = await read();
  check('For clients lists the recap being written and the recap', c.rows.length === 2 && /Writing…/.test(c.rows[0]) && /Meeting recap: Pat QA/.test(c.rows[1]), JSON.stringify(c.rows));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
  await browser.close();
  server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
