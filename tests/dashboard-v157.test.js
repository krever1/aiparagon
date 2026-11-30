// v157 tests for new-aiparagon-dashboard.html (#1): Erica's notes of Nov 29 on Canvas and Calls. Deliverables lists
// the reports only (Catalyst's documents and the recaps for clients; call write-ups stay on Calls); each row puts the
// client up front, its category and date as coloured chips, with Open file and Open client folder. On Calls, ✎ renames
// a call in place (with a suggested name: the meeting, the client, the date) and Open client folder opens the client's
// folder (its lead's Files tab, Calls view; else the Calls list filtered to its folder). Supabase answers from an
// in-memory store (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js), Fathom from a stand-in. Everyone is made
// up. Fails on the build before v157.
// Usage: node tests/dashboard-v157.test.js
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
const L1 = FX.L1, ME = 'qa@aiparagonconsulting.com';
const call = (id, title, start, mins, guests) => ({ id, title, start, end: new Date(Date.parse(start) + (mins || 30) * 60e3).toISOString(), share_url: 'https://fathom.video/share/' + id + 'abcdefgh',
  recorded_by: { name: 'QA Tester', email: ME }, invitees: guests || [{ name: 'Pat QA', email: L1, external: true }, { name: 'QA Tester', email: ME, external: false }] });
const CALLS = [call('c-prop', 'Zoom meeting 2026-11-20', '2026-11-20T17:00:00Z', 27),
  call('c-other', 'Intro with someone new', '2026-11-18T18:00:00Z', 20, [{ name: 'Nia New', email: 'nia@newco.example', external: true }, { name: 'QA Tester', email: ME, external: false }])];

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/deliverables');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    t.call_outputs.push({ id: '00000000-0000-4000-8000-0000000ca0b1', call_id: 'c-prop', call_title: 'Zoom meeting 2026-11-20', call_start: '2026-11-20T17:00:00Z', meeting_type: 'proposal', status: 'done',
      summary: ['Walked through the pilot'], tasks: [], deliverable: JSON.stringify({ title: 'Meeting notes: proposal walkthrough', markdown: '# Notes\n- the pilot' }), created_at: '2026-11-20T18:00:00Z' });
    t.call_meta.push({ call_id: 'c-other', folder: 'Newco', updated_at: '2026-11-18T19:00:00Z', updated_by: ME });
    t.agent_outputs.push({ id: '00000000-0000-4000-8000-0000000de157', run_id: L1, agent: 'deliverable', title: 'Meeting recap: Pat QA', content_md: '# Meeting recap: Pat QA\n## Summary\nWe met.', created_at: '2026-11-21T15:00:00Z',
      data: { kind: 'recap', status: 'draft', prospectName: 'Pat QA', companyName: 'QA Firm LLC' } });
    const store = makeStore(t);
    const hook = (u, m, b) => {
      let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      if (/fathom-proxy$/.test(u)) {
        if (j && j.action === 'list') return { body: { ok: true, items: CALLS } };
        return { body: { ok: true, connected: true, hint: 'abcd' } };
      }
      return { body: { ok: true, started: true } };
    };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: false });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3200);
    return { ctx, page, store };
  }
  const rows = (page) => page.$$eval('#v115DlList .v115-dl-row', (r) => r.map((x) => ({ title: x.querySelector('.nw-row-title').textContent, client: (x.querySelector('.v157-client') || {}).textContent || '',
    cat: (x.querySelector('.v157-cat') || {}).textContent || '', catC: (x.querySelector('.v157-cat') || {}).className || '', date: (x.querySelector('.v155-date') || {}).textContent || '',
    btns: [...x.querySelectorAll('.nw-row-side button, .nw-row-side a')].map((b) => b.textContent.trim()) })));

  // 1. Deliverables: the reports, each with its client up front
  if (want('dl')) {
    const { ctx, page } = await open('deliverables');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/dl.png' });
    const tb = await page.$$eval('#main .v115-dl .nw-seg button', (b) => b.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    check('the tabs are All, For clients and Catalyst (no Calls)', tb.length === 3 && /^All \d+$/.test(tb[0]) && /^For clients 1$/.test(tb[1]) && /^Catalyst \d+$/.test(tb[2]), JSON.stringify(tb));
    const r = await rows(page);
    check('no call write-up is listed', !r.some((x) => /Meeting notes: proposal walkthrough/.test(x.title)), JSON.stringify(r.map((x) => x.title)));
    check('a note says call write-ups are on Calls', /Call write-ups are on Calls/.test(await page.textContent('#main .v157-note')));
    const rc = r.find((x) => /Meeting recap/.test(x.title));
    check('a recap: the deliverable, then its client in bold', rc && rc.client === 'Pat QA · QA Firm LLC', rc && JSON.stringify(rc));
    check('its category and date are coloured chips', rc && /v157-cat canvas/.test(rc.catC) && /^[A-Z][a-z]+day, November 21(, \d{4})?$/.test(rc.date), rc && JSON.stringify(rc));
    check('it has Open file and Open client folder', rc && rc.btns.includes('Open file') && rc.btns.includes('Open client folder'), rc && JSON.stringify(rc.btns));
    const ce = r.find((x) => /v157-cat e1/.test(x.catC));
    check('a Catalyst document shows its client and its own category colour', ce && /Pat QA|Robin Test|Sam Sample/.test(ce.client) && /^Catalyst · /.test(ce.cat), ce && JSON.stringify(ce));
    await page.evaluate(() => { V115.dl.f = 'call'; nwRepaint(); }); await page.waitForTimeout(400);
    check('a saved Calls filter shows everything instead', await page.evaluate(() => V115.dl.f) === 'all');
    // Open client folder
    await page.locator('#v115DlList .v115-dl-row', { hasText: 'Meeting recap' }).locator('button:has-text("Open client folder")').click(); await page.waitForTimeout(2600);
    const v = await page.evaluate(() => [state.view, state.e1Lead, (document.querySelector('#apChrome .rd-tab.on') || {}).textContent || '']);
    check('Open client folder opens the client\'s Files tab', v[0] === 'e1lead' && v[1] === L1 && /^Files/.test(v[2].trim()), JSON.stringify(v));
    await page.goto(BASE + '/dashboard/deliverables', { waitUntil: 'load' }); await H.settled(page, 'app'); await page.waitForTimeout(2500);
    await page.locator('#v115DlList .v115-dl-row', { hasText: 'Meeting recap' }).locator('button:has-text("Open file")').click(); await page.waitForTimeout(1200);
    check('Open file opens the recap', await page.locator('#v148R').isVisible().catch(() => false));
    await ctx.close();
  }

  // 2. Calls: rename in place, with a suggested name
  if (want('rename')) {
    const { ctx, page, store } = await open('calls');
    await page.evaluate(() => apCxOpenCall('c-prop')); await page.waitForTimeout(2200);
    const pen = page.locator('.ap-calls .detail .v157-ren');
    check('a call\'s title has a rename button', await pen.count() === 1);
    await pen.click(); await page.waitForTimeout(300);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/ren.png' });
    const box = page.locator('#v157Rin');
    check('it turns the title into a box', await box.inputValue() === 'Zoom meeting 2026-11-20');
    const sug = await page.locator('.v157-sug').getAttribute('data-v');
    check('it suggests the meeting, the client and the date', /^Proposal · QA Firm LLC · Nov 20, 2026$/.test(sug || ''), sug);
    await page.keyboard.type('x'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    check('Esc puts the title back and saves nothing', !(await page.locator('#v157Rin').count()) && /Zoom meeting 2026-11-20/.test(await page.textContent('.ap-calls .detail h2')) && !store.db.call_meta.some((m) => m.call_id === 'c-prop' && m.title));
    await pen.click(); await page.waitForTimeout(300);
    await page.click('.v157-sug'); await page.click('#v157Rsave'); await page.waitForTimeout(1200);
    const m = store.db.call_meta.find((x) => x.call_id === 'c-prop') || {};
    check('Save keeps the name for the team (call_meta.title)', m.title === sug && m.updated_by, JSON.stringify(m));
    check('the title and the list show the new name', /Proposal · QA Firm LLC/.test(await page.textContent('.ap-calls .detail h2')) && /Proposal · QA Firm LLC/.test(await page.textContent('.ap-calls .list')));
    check('the rename button is back', await page.locator('.ap-calls .detail .v157-ren').count() === 1);
    await ctx.close();
  }

  // 3. Calls: Open client folder
  if (want('folder')) {
    const { ctx, page } = await open('calls');
    await page.evaluate(() => apCxOpenCall('c-prop')); await page.waitForTimeout(2000);
    await page.click('.ap-calls .detail .v157-fold'); await page.waitForTimeout(3500);
    const v = await page.evaluate(() => [state.view, state.e1Lead, typeof V145 !== 'undefined' && V145.ws ? V145.ws.view : '']);
    check('a call with a client opens the client\'s folder, on its calls', v[0] === 'e1lead' && v[1] === L1 && v[2] === 'calls', JSON.stringify(v));
    await page.goto(BASE + '/dashboard/calls', { waitUntil: 'load' }); await H.settled(page, 'app'); await page.waitForTimeout(2500);
    await page.evaluate(() => apCxOpenCall('c-other')); await page.waitForTimeout(2000);
    await page.click('.ap-calls .detail .v157-fold'); await page.waitForTimeout(800);
    const f = await page.evaluate(() => [AP_FT.cx && AP_FT.cx.folder, [...document.querySelectorAll('.ap-calls .list .ap-call-row')].map((r) => r.dataset.id)]);
    check('a call with no lead shows the calls in its folder', f[0] === 'Newco' && JSON.stringify(f[1]) === '["c-other"]', JSON.stringify(f));
    await ctx.close();
  }

  // 4. phones
  if (want('phone')) {
    const { ctx, page } = await open('deliverables', { width: 390 });
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check('Deliverables fits a phone', w[0] <= w[1] + 1, JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
