// v158 tests for new-aiparagon-dashboard.html (#1): Erica's notes of Nov 29 on the Intel Tracker, the Ad Strategist and
// the briefs. An ad's panel starts with where it came from (the Intel Tracker run before it, the Ad Strategist run, the
// brief copy), each a click to it; a post's panel with its Intel Tracker run and brief copy. All ads' columns say Ad
// Strategist run and Brief copy. Save keeps an ad or a post for the team (ai_settings saved_items); a saved ad goes in
// the next ads brief, Saved filters All ads and a run's posts, and Build a brief offers the saved ads and reads the saved
// posts. Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data (lib/e3-fixtures.js), n8n from a
// stub. Everyone is made up. Fails on the build before v158.
// Usage: node tests/dashboard-v158.test.js
const path = require('path');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const F = require('./lib/e3-fixtures');

const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const ONLY = process.env.ONLY || '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
const A1 = '00000000-0000-4000-8000-0000000000a1', A2 = '00000000-0000-4000-8000-0000000000a2';
const POST1 = '00000000-0000-4000-8000-000000000101';
const IRUN = 'agent1_2026-10-10_0800';
const setting = (store, key) => { const r = store.db.ai_settings.find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/ad-strategist');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(url, o) {
    o = o || {};
    const t = F.tables();
    t.runs.push({ run_id: IRUN, agent: 'intel_tracker', status: 'success', run_date: '2026-10-10', started_at: '2026-10-10T08:00:00Z', finished_at: '2026-10-10T08:09:00Z', stats: { items: 3 } });
    t.ad_records.forEach((a) => { if (a.id === A1) a.in_brief = false; });
    t.winner_creatives.forEach((a) => { if (a.id === A1) a.in_brief = false; });
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hooks = [];
    const hook = (u, m, b) => {
      let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      hooks.push({ u, b: j });
      if (/ad-brief/.test(u)) return { body: { ok: true, run_id: 'agent2_custom_2026-10-15_1200', brief: { differentiation_angle: 'Proof over speed', winning_hooks: ['Lead with a number'] } } };
      if (/e3-ad-industries/.test(u)) return { body: { ok: true, industries: {} } };
      return { body: { ok: true, started: true } };
    };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: true });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + url, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(2500);
    return { ctx, page, store, hooks };
  }
  const trail = (page, id) => page.$$eval('#' + id + ' .v158-step', (s) => s.map((x) => ({ label: x.querySelector('span').textContent, main: x.querySelector('b').textContent, go: x.tagName === 'BUTTON' })));

  // 1. All ads: the columns, and an ad's trail
  if (want('ads')) {
    const { ctx, page } = await open('/dashboard/ad-strategist');
    await page.evaluate(() => nwAdsGoTab('all', {})); await page.waitForTimeout(1500);
    const th = await page.$$eval('#main .nw-ads-tbl thead th', (t) => t.map((x) => (x.querySelector('.nw-th-sort') || x).textContent.replace(/[↑↓]/g, '').trim()));
    check('All ads says Ad Strategist run and Brief copy', th.includes('Ad Strategist run') && th.includes('Brief copy') && !th.includes('Found in') && !th.includes('Captured in'), JSON.stringify(th));
    const sel = await page.$$eval('#main select[data-f="run"] option, #main select[data-f="cap"] option', (o) => o.map((x) => x.textContent));
    check('and so do its filters', sel.includes('Ad Strategist run: every run') && sel.includes('Brief copy: any'), JSON.stringify(sel));
    check('a Saved filter sits with the others', /Saved\s*0/.test(await page.textContent('#main .nw-chips')));
    await page.evaluate((id) => nwAdOpen(id), A1); await page.waitForTimeout(800);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/ad.png' });
    const t = await trail(page, 'nwAdD');
    check('the ad\'s panel starts with where it came from', t.length === 3 && t[0].label === 'Intel Tracker run' && t[1].label === 'Ad Strategist run' && t[2].label === 'Brief copy', JSON.stringify(t));
    check('the Intel Tracker run just before it, with its date', /^Sat, Oct 10, \d{1,2}:\d{2}\s?AM$/.test(t[0].main) && t[0].go, JSON.stringify(t[0]));
    check('the brief copy it went into, with its date', /^Sat, Oct 10, / .test(t[2].main) && t[2].go, JSON.stringify(t[2]));
    // each step goes there
    await page.click('#nwAdD .v158-step:has-text("Ad Strategist run")'); await page.waitForTimeout(900);
    check('Ad Strategist run lists the ads that run found', await page.evaluate(() => V109.run) === F.ADRUN && !(await page.$('#nwAdD')), String(await page.evaluate(() => V109.run)));
    await page.evaluate((id) => nwAdOpen(id), A1); await page.waitForTimeout(600);
    await page.click('#nwAdD .v158-step:has-text("Brief copy")'); await page.waitForTimeout(1500);
    check('Brief copy opens that ads brief', await page.evaluate(() => apCurrentView()) === 'e3briefs' && await page.evaluate(() => RD.cfSel.paid) === F.ADRUN, await page.evaluate(() => apCurrentView()));
    await page.evaluate(() => apGo('e3ads')); await page.waitForTimeout(1500);
    await page.evaluate((id) => nwAdOpen(id), A1); await page.waitForTimeout(600);
    await page.click('#nwAdD .v158-step:has-text("Intel Tracker run")'); await page.waitForTimeout(1800);
    check('Intel Tracker run opens the tracker on that run', await page.evaluate(() => apCurrentView()) === 'e3intel' && await page.evaluate(() => V108.run) === 'agent1_2026-10-10_0800', JSON.stringify(await page.evaluate(() => [apCurrentView(), V108.run])));
    await ctx.close();
  }

  // 2. save an ad: for the team, into the next brief, and the Saved filter
  if (want('save')) {
    const { ctx, page, store } = await open('/dashboard/ad-strategist');
    await page.evaluate(() => nwAdsGoTab('all', {})); await page.waitForTimeout(1200);
    await page.evaluate((id) => nwAdOpen(id), A1); await page.waitForTimeout(800);
    const b = page.locator('#nwAdD .v158-save');
    check('an ad has Save', (await b.textContent()).trim() === '☆Save' && await b.getAttribute('aria-pressed') === 'false', await b.textContent());
    await b.click(); await page.waitForTimeout(1200);
    const s = setting(store, 'saved_items') || {};
    check('Save keeps it for the team, with who and when', s.ads && s.ads[A1] && s.ads[A1].by && s.ads[A1].at, JSON.stringify(s));
    check('the button says Saved', (await page.locator('#nwAdD .v158-save').textContent()).trim() === '★Saved' && await page.locator('#nwAdD .v158-save').getAttribute('aria-pressed') === 'true');
    check('a saved ad switched out of the next brief goes back in', (store.db.ad_records.find((a) => a.id === A1) || {}).in_brief === true);
    await page.evaluate(() => nwDrawerClose());
    await page.click('#main .nw-chips button:has-text("Saved")'); await page.waitForTimeout(800);
    const ids = await page.$$eval('#main .nw-ads-tbl tbody tr', (r) => r.map((x) => x.dataset.id));
    check('Saved shows the saved ads only', JSON.stringify(ids) === JSON.stringify([A1]), JSON.stringify(ids));
    await page.evaluate((id) => nwAdOpen(id), A1); await page.waitForTimeout(600);
    await page.click('#nwAdD .v158-save'); await page.waitForTimeout(1200);
    check('Saved again takes it out', !((setting(store, 'saved_items') || {}).ads || {})[A1], JSON.stringify(setting(store, 'saved_items')));
    await ctx.close();
  }

  // 3. a post: its trail and Save
  if (want('post')) {
    const { ctx, page, store } = await open('/dashboard/intel-tracker');
    await page.evaluate((id) => nwPostOpen(id), POST1); await page.waitForTimeout(800);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/post.png' });
    const t = await trail(page, 'nwPostD');
    check('a post\'s panel starts with its Intel Tracker run and brief copy', t.length === 2 && t[0].label === 'Intel Tracker run' && /^Wed, Oct 14, /.test(t[0].main) && t[1].label === 'Brief copy', JSON.stringify(t));
    await page.click('#nwPostD .v158-save'); await page.waitForTimeout(1200);
    const s = setting(store, 'saved_items') || {};
    check('Save keeps the post for the team', s.posts && s.posts[POST1] && s.posts[POST1].by, JSON.stringify(s));
    await page.evaluate(() => nwDrawerClose());
    await page.click('#main .nw-chips button:has-text("Saved")'); await page.waitForTimeout(800);
    const n = await page.evaluate(() => document.querySelectorAll('#main [data-post], #main .nw-post-card, #main .nw-pc').length);
    check('Saved shows the saved posts of the run', /Saved\s*1/.test(await page.textContent('#main .nw-chips')) && n >= 1, String(n));
    await ctx.close();
  }

  // 4. Build a brief: the saved ads, and the saved posts as intel
  if (want('build')) {
    const more = (t) => { t.ai_settings.push({ key: 'saved_items', value: { ads: { [A2]: { by: 'QA', at: '2026-10-12T10:00:00Z' } }, posts: { [POST1]: { by: 'QA', at: '2026-10-14T14:00:00Z' } } } }); };
    const { ctx, page, hooks } = await open('/dashboard/ad-strategist', { more });
    await page.evaluate(() => apOpenBuildBrief()); await page.waitForTimeout(2200);
    const txt = await page.textContent('#apBriefModal');
    check('Build a brief lists the saved ads', /Saved ads \(1\)/.test(txt), txt.slice(0, 300));
    check('and can build from them with no uploads', await page.evaluate(() => !document.getElementById('apBrGo').disabled));
    await page.click('#apBrGo'); await page.waitForTimeout(2500);
    const h = hooks.find((x) => /ad-brief/.test(x.u));
    check('the saved ad goes to the brief', h && h.b.ads.some((a) => a.id === A2), h && JSON.stringify(h.b.ads.map((a) => a.id)));
    check('and the saved post rides with the intel', h && h.b.intel.some((i) => i.saved === true && /Signal for/.test(i.signal || '')), h && JSON.stringify(h.b.intel).slice(0, 300));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
