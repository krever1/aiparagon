// v156 tests for new-aiparagon-dashboard.html (#1): Erica's notes of Nov 29 on Catalyst. The Overview's Recent leads is
// Client 360 (each client's stage in its colour, Last updated with the full date, View client profile; no email, no
// "5/5 stages"). The Lead pipeline has two tabs, Client Stages and All clients, and no counts above them. A stage's name
// on the board can be renamed in place (✎, Enter saves for the team, Esc puts it back). Edit stages moves a stage by its
// handle (drag, or the arrow keys) instead of up and down buttons. Supabase answers from an in-memory store
// (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js). Everyone is made up. Fails on the build before v156.
// Usage: node tests/dashboard-v156.test.js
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
const setting = (store, key) => { const r = store.db.ai_settings.find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/engine-1');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    if (o.more) o.more(t);
    const store = makeStore(t);
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: () => ({ body: { ok: true } }), bucket: errors, fixed: false, prefs: o.prefs });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3000);
    return { ctx, page, store };
  }
  const tabs = (page) => page.$$eval('#apChrome .rd-tab', (b) => b.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));

  // 1. Catalyst Overview: Client 360
  if (want('c360')) {
    const { ctx, page } = await open('engine-1');
    const tb = await tabs(page);
    check('the Overview\'s tabs are Meeting Types, Client 360 and Documents', JSON.stringify(tb) === JSON.stringify(['Meeting Types', 'Client 360', 'Documents']), JSON.stringify(tb));
    await page.evaluate(() => { [...document.querySelectorAll('#apChrome .rd-tab')].find((x) => /Client 360/.test(x.innerText)).click(); }); await page.waitForTimeout(600);
    const c = await page.evaluate(() => {
      const p = document.querySelector('#e1Cols .v156-c360');
      if (!p) return null;
      return { head: p.querySelector('h2').textContent.replace(/\s+/g, ' ').trim(), text: p.innerText,
        rows: [...p.querySelectorAll('.v156-cl')].map((r) => ({ name: r.querySelector('b').textContent.replace(/\s+/g, ' ').trim(), st: (r.querySelector('.v156-st') || {}).textContent || '',
          stColor: r.querySelector('.v156-st') ? getComputedStyle(r.querySelector('.v156-st i')).backgroundColor : '', upd: (r.querySelector('.v156-upd') || {}).textContent || '',
          btn: (r.querySelector('.v156-view') || {}).textContent || '' })),
        stages: (window._e1 ? apE1Leads().leads : []).map((l) => [l.prospect_name, v136St(v136StageOf(l)).name]) };
    });
    check('Client 360 lists every client', c && c.rows.length === 3 && /^Client 360 3 total$/.test(c.head), c && JSON.stringify(c.rows.map((r) => r.name)));
    check('no email and no "5/5 stages" on a row', c && !/@/.test(c.text) && !/\d\/\d stages/.test(c.text), c && c.text.slice(0, 200));
    const okSt = c && c.rows.every((r) => { const s = c.stages.find((x) => r.name.indexOf(x[0]) === 0); return s && r.st === s[1] && r.stColor && r.stColor !== 'rgba(0, 0, 0, 0)'; });
    check('each client shows the stage it is in, in the stage\'s colour', okSt, c && JSON.stringify(c.rows));
    check('each says Last updated and the full date', c && c.rows.every((r) => /^Last updated [A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4}$/.test(r.upd)), c && JSON.stringify(c.rows.map((r) => r.upd)));
    check('each has View client profile', c && c.rows.every((r) => /View client profile/.test(r.btn)));
    await page.click('#e1Cols .v156-cl:has-text("Pat QA") .v156-view'); await page.waitForTimeout(1500);
    const v = await page.evaluate(() => [state.view, state.e1Lead]);
    check('View client profile opens the client\'s page', v[0] === 'e1lead' && v[1] === FX.L1, JSON.stringify(v));
    await ctx.close();
  }

  // 2. Lead pipeline: two tabs, no counts above them
  if (want('tabs')) {
    const { ctx, page } = await open('lead-pipeline');
    await page.evaluate(() => { RD.aptab.e1pipeline = 'st_research'; apGo('e1pipeline'); }); await page.waitForTimeout(1200);   /* a stage tab saved before */
    const tb = await tabs(page);
    check('a stage tab saved before opens the board', await page.locator('.v120-kan').count() === 1);
    check('the Lead pipeline has two tabs: Client Stages and All clients', tb.length === 2 && tb[0] === 'Client Stages' && /^All clients \d+$/.test(tb[1]), JSON.stringify(tb));
    const strip = await page.$eval('#apStrip', (e) => e.innerText.trim()).catch(() => 'none');
    check('the four counts above the tabs are gone', strip === '', strip);
    await page.evaluate(() => { [...document.querySelectorAll('#apChrome .rd-tab')].find((x) => /All clients/.test(x.innerText)).click(); }); await page.waitForTimeout(700);
    const rows = await page.$$eval('#apE1List tbody tr', (r) => r.length).catch(() => -1);
    check('All clients lists every client', rows === 3, String(rows));
    await ctx.close();
  }

  // 3. rename a stage on the board
  if (want('rename')) {
    const { ctx, page, store } = await open('lead-pipeline');
    const pen = page.locator('.v120-col[data-s="assessment"] .v156-ren');
    check('each column\'s name has a rename button', await page.locator('.v120-col .v156-ren').count() === 6);
    await pen.click(); await page.waitForTimeout(200);
    const box = page.locator('.v120-col[data-s="assessment"] .v156-rin');
    check('it turns the name into a box with the name selected', await box.inputValue() === 'Assessment' && await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('v156-rin')));
    await page.keyboard.type('Proposal'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    check('a name another stage has is refused, with why', /already a stage called Proposal/.test(await page.locator('.v120-col[data-s="assessment"] .v156-rmsg').textContent().catch(() => '')));
    await box.fill('Readiness review'); await page.keyboard.press('Enter'); await page.waitForTimeout(1800);
    const cs = setting(store, 'catalyst_stages') || {};
    check('Enter saves the new name for the team', cs.assessment && cs.assessment.name === 'Readiness review' && cs.assessment.by, JSON.stringify(cs));
    const head = await page.locator('.v120-col[data-s="assessment"] .v145-colb').textContent();
    check('the board shows the new name', head === 'Readiness review', head);
    // Esc puts it back and writes nothing
    const n = store.db.ai_settings.length, before = JSON.stringify(setting(store, 'catalyst_stages'));
    await page.locator('.v120-col[data-s="proposal"] .v156-ren').click(); await page.waitForTimeout(150);
    await page.keyboard.type('Something else'); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const h2 = await page.locator('.v120-col[data-s="proposal"] .v145-colb').textContent();
    check('Esc puts the name back and saves nothing', h2 === 'Proposal' && JSON.stringify(setting(store, 'catalyst_stages')) === before && store.db.ai_settings.length === n, h2);
    // the usual name again is stored as the usual one
    await page.locator('.v120-col[data-s="assessment"] .v156-ren').click(); await page.waitForTimeout(150);
    await page.locator('.v120-col[data-s="assessment"] .v156-rin').fill('Assessment'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    check('renaming back to the usual name keeps it as the usual one', (setting(store, 'catalyst_stages') || {}).assessment.name === '', JSON.stringify(setting(store, 'catalyst_stages')));
    // the name still opens its setup
    await page.locator('.v120-col[data-s="proposal"] .v145-colb').click(); await page.waitForTimeout(900);
    check('the name still opens the stage\'s setup', await page.locator('#v145P').isVisible().catch(() => false));
    await ctx.close();
  }

  // 4. Edit stages: a handle to drag, or arrow keys
  if (want('drag')) {
    const { ctx, page, store } = await open('lead-pipeline');
    await page.click('.v136-rn'); await page.waitForTimeout(900);
    check('no up and down buttons any more', await page.locator('#v145Sl button[onclick^="v145StageMove"]').count() === 0);
    check('each stage has a handle', await page.locator('#v145Sl .v145-sr .v156-grip').count() === 6);
    const order = () => page.$$eval('#v145Sl .v145-sr', (r) => r.map((x) => x.dataset.k));
    await page.locator('#v145Sl .v145-sr[data-k="onboarding"] .v156-grip').focus();
    await page.keyboard.press('ArrowUp');
    const o1 = await order();
    check('the arrow keys on a handle move the stage', o1.indexOf('onboarding') === 3 && o1.indexOf('proposal') === 4, JSON.stringify(o1));
    check('and say where it is now', /Onboarding is now 4 of 6/.test(await page.textContent('#v145Msg')), await page.textContent('#v145Msg'));
    await page.locator('#v145Sl .v145-sr[data-k="review"] .v156-grip').dragTo(page.locator('#v145Sl .v145-sr[data-k="consultation"]'), { targetPosition: { x: 40, y: 4 } });
    await page.waitForTimeout(300);
    const o2 = await order();
    check('a stage dragged by its handle lands where it is dropped', o2.indexOf('review') === 1, JSON.stringify(o2));
    await page.click('#v145Go'); await page.waitForTimeout(1500);
    const cs = setting(store, 'catalyst_client_stages') || {};
    check('Save changes keeps the new order for the team', JSON.stringify((cs.order || []).slice(0, 6)) === JSON.stringify(o2), JSON.stringify(cs.order));
    const cols = await page.$$eval('.v120-col', (c) => c.map((x) => x.dataset.s));
    check('the board follows it', JSON.stringify(cols) === JSON.stringify(o2), JSON.stringify(cols));
    await ctx.close();
  }

  // 5. phones
  if (want('phone')) {
    const { ctx, page } = await open('engine-1', { width: 390 });
    await page.evaluate(() => { const b = [...document.querySelectorAll('#apChrome .rd-tab')].find((x) => /Client 360/.test(x.innerText)); if (b) b.click(); }); await page.waitForTimeout(500);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check('Client 360 fits a phone', w[0] <= w[1] + 1, JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
