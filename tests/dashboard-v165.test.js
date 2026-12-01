// v165 tests for new-aiparagon-dashboard.html (#1): leftovers found while taking the screenshots for Erica's notes of
// Nov 29. Dates written by the older helpers read the US way, month first ("Oct 10, 2026"; v98D and v96Span said
// "10 Oct 2026"), a brief's period in one month reads "Oct 13 to 14" (nwSpan said "13 to Oct 14"), the industries
// banner has no double negative, and the Saved count on the Ad Strategist and the Intel Tracker follows a save at once
// (it said 0 until the next redraw). Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data
// (lib/e3-fixtures.js). Everyone is made up. Fails on the build before v165.
// Usage: node tests/dashboard-v165.test.js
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
const A1 = '00000000-0000-4000-8000-0000000000a1';
const POST1 = '00000000-0000-4000-8000-000000000101';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/ad-strategist');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(url) {
    const store = makeStore(F.tables());
    const hook = (u) => (/e3-ad-industries/.test(u) ? { body: { ok: true, industries: {} } } : { body: { ok: true, started: true } });
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: true, tz: 'America/Los_Angeles' });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE + url, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(2500);
    return { ctx, page, store };
  }
  const saved = (page) => page.$eval('#main .nw-chips', (e) => { const m = /Saved\s*(\d+)/.exec(e.textContent); return m ? +m[1] : -1; });

  // 1. the helpers
  {
    const { ctx, page } = await open('/dashboard/ad-strategist');
    const h = await page.evaluate(() => ({
      d1: v98D('2026-10-10'), d2: v98D('2026-10-10', true), d3: v98D('2026-10-10T09:30:00Z', true),
      s1: v96Span('2026-10-01', '2026-10-02'), s2: v96Span('2026-10-01'), s3: v96Span('2025-12-30', '2026-01-02'),
      n1: nwSpan('2026-10-13T20:00:00Z', '2026-10-14T20:00:00Z'), n2: nwSpan('2026-09-30T20:00:00Z', '2026-10-06T20:00:00Z'), n3: nwSpan('2025-10-13T20:00:00Z', '2025-10-14T20:00:00Z'),
    }));
    check('v98D writes the month first', h.d1 === 'Oct 10' && h.d2 === 'Oct 10, 2026', JSON.stringify([h.d1, h.d2]));
    check('and a time in her zone the same way', h.d3 === 'Oct 10, 2026', h.d3);
    check('v96Span writes "Oct 1 to Oct 2, 2026"', h.s1 === 'Oct 1 to Oct 2, 2026' && h.s2 === 'Oct 1, 2026' && h.s3 === 'Dec 30, 2025 to Jan 2, 2026', JSON.stringify([h.s1, h.s2, h.s3]));
    check('nwSpan in one month says "Oct 13 to 14"', h.n1 === 'Oct 13 to 14', h.n1);
    check('across months it names both', h.n2 === 'Sep 30 to Oct 6', h.n2);
    check('another year keeps its year once, at the end', h.n3 === 'Oct 13 to 14, 2025', h.n3);

    // 2. the Ad Strategist: the Brief copy column, the industries banner, and Saved
    await page.evaluate(() => nwAdsGoTab('all', {})); await page.waitForTimeout(1400);
    const cells = await page.$$eval('#main .nw-ads-tbl tbody td.nw-capc', (c) => c.map((x) => x.textContent.trim()));
    check('Brief copy says the day the US way', cells.length > 0 && cells.every((c) => /^(Not used|[A-Z][a-z]{2} \d{1,2}, \d{4}(\s*\+\d+)?)$/.test(c)) && cells.some((c) => /^Oct 10, 2026/.test(c)), JSON.stringify(cells));
    const ban = await page.$eval('#main .nw-banner.is-warn b', (e) => e.textContent).catch(() => '');
    check('the industries banner has no double negative', /^None of the \d+ advertisers has an industry yet\.$/.test(ban), ban);
    check('Saved starts at 0', await saved(page) === 0, String(await saved(page)));
    await page.evaluate((id) => nwAdOpen(id), A1); await page.waitForTimeout(700);
    await page.click('#nwAdD .v158-save'); await page.waitForTimeout(1500);
    check('saving an ad counts it in Saved at once', await saved(page) === 1, String(await saved(page)));
    check('and its panel stays open', await page.locator('#nwAdD').isVisible() && (await page.locator('#nwAdD .v158-save').textContent()).trim() === '★Saved');
    await page.click('#nwAdD .v158-save'); await page.waitForTimeout(1500);
    check('taking it out counts it out at once', await saved(page) === 0, String(await saved(page)));
    await ctx.close();
  }

  // 3. the Intel Tracker: a post's Saved, and the brief's period
  {
    const { ctx, page } = await open('/dashboard/intel-tracker');
    check('the Intel Tracker\'s Saved starts at 0', await saved(page) === 0, String(await saved(page)));
    await page.evaluate((id) => nwPostOpen(id), POST1); await page.waitForTimeout(800);
    await page.click('#nwPostD .v158-save'); await page.waitForTimeout(1500);
    check('saving a post counts it in Saved at once', await saved(page) === 1, String(await saved(page)));
    check('and its panel stays open', await page.locator('#nwPostD').isVisible());
    await ctx.close();
    const b = await open('/dashboard/briefs');
    const per = await b.page.evaluate(() => { const m = [...document.querySelectorAll('#main *')].find((x) => x.children.length === 0 && /^Period$/.test(x.textContent.trim())); return m ? m.parentNode.textContent.replace(/\s+/g, ' ').trim() : ''; });
    check('the brief\'s period reads "Oct 13 to 14"', /Period\s*Oct 13 to 14$/.test(per), per);
    await b.ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
