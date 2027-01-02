// v184 tests for new-aiparagon-dashboard.html (#1): a webinar, download, sign-up or landing page funnel shows as a card
// among the campaigns on Marketing Generation (its ads' pictures, or their headlines on a tint, its name, its day and
// kind, where it stands), newest first with the book-a-call and low-ticket campaigns, in the cards and the list; a card
// opens the funnel; a change to the funnel draws it again in place. Everyone is made up. Fails before v184.
// Usage: node tests/dashboard-v184.test.js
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
const IMG = 'https://lesyptuwllcgajdxzjje.supabase.co/storage/v1/object/public/creatives/funnel-qa-a.png';
const FUN = {
  id: '00000000-0000-4000-8000-0000000000f4', run_id: 'funnel_2099-12-30_qa', funnel_type: 'download', status: 'pending_approval',
  created_at: '2099-12-30T21:00:00Z', requested_by: 'qa@aiparagonconsulting.com',
  setup: { title: 'QA Readiness Scorecard' },
  ad_variations: { variants: [
    { hook: 'That is not a technology problem', headline: 'Where does your firm stand on AI?', primary_text: 'A free scorecard.', cta: 'Get the guide', image_direction: 'A desk' },
    { hook: 'You cannot automate what you never mapped', headline: 'Map it first', primary_text: 'Most firms skip it.', cta: 'Get the guide', image_direction: 'A map' }] },
  steps: [{ key: 'landing_page', title: 'Landing page', content: { headline: 'Find out where your firm is', cta: 'Get the guide' } }],
};
const OLD = Object.assign(JSON.parse(JSON.stringify(FUN)), { id: '00000000-0000-4000-8000-0000000000f5', run_id: 'funnel_2000-01-02_qa', funnel_type: 'webinar', status: 'approved', created_at: '2000-01-02T10:00:00Z', setup: { title: 'Old QA Webinar' } });

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/marketing-generation');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];
  async function open(funs, regen) {
    const t = F.tables();
    t.funnel_packages = funs.map((f) => JSON.parse(JSON.stringify(f)));
    const store = makeStore(t);
    const hook = (u) => {
      if (/regen-ad-image/.test(u)) return regen ? { body: { ok: true, url: IMG } } : { status: 500, body: { message: 'Authorization failed' } };
      return { body: { ok: true, started: true } };
    };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors });
    await page.route(/creatives\//, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE + '/dashboard/marketing-generation', { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(1500);
    await page.evaluate(() => { nwMgView('grid'); nwMgGoTab('campaigns'); }); await page.waitForTimeout(1500);
    return { ctx, page, store };
  }
  const cards = (page) => page.$$eval('#nwMgP_campaigns .nw-camp-g > .nw-campc', (a) => a.map((e) => ({ fun: e.getAttribute('data-fun') || '', t: e.querySelector('.nw-card-title').textContent.trim(), s: e.querySelector('.nw-card-sub').textContent.trim(), p: e.querySelector('.nw-card-foot').textContent.trim(), thumbs: e.querySelectorAll('.nw-thumb').length, imgs: e.querySelectorAll('.nw-thumb img').length, tints: Array.from(e.querySelectorAll('.nw-thumb.is-tint b')).map((b) => b.textContent) })));

  // 1. the funnel is a card among the campaigns, newest first
  {
    const { ctx, page } = await open([FUN, OLD], true);
    const c = await cards(page);
    const fi = c.findIndex((x) => x.fun === FUN.id), oi = c.findIndex((x) => x.fun === OLD.id);
    check('the funnel shows as a card in the campaigns grid', fi >= 0, JSON.stringify(c.map((x) => x.t)));
    check('it is the first card (newest first, with the other campaigns)', fi === 0, JSON.stringify(c.map((x) => x.t)));
    check('an older funnel sits after the campaigns made since', oi === c.length - 1, JSON.stringify(c.map((x) => x.t)));
    const f = c[fi] || {};
    check('the card has its name, day and kind', f.t === 'QA Readiness Scorecard' && /^Dec 30, 2099 · /.test(f.s) && /Resource|download|Download/i.test(f.s), f.t + ' | ' + f.s);
    check('the card says where it stands', /Waiting for review/.test(f.p), f.p);
    check('three thumbs, the headlines on a tint while no picture is made', f.thumbs === 3 && f.imgs === 0 && f.tints[0] === 'Where does your firm stand on AI?' && f.tints[1] === 'Map it first', JSON.stringify(f.tints));
    check('the separate funnel list is gone', !(await page.$('#nwMgP_campaigns .v113-funs .nw-list')), '');
    const n = await page.$eval('#nwMgP_campaigns .nw-toolbar .nw-faint', (e) => e.textContent).catch(() => '');
    check('the count takes in the funnels', new RegExp('^' + c.length + ' campaigns').test(n), n + ' / ' + c.length);
    await page.click('#nwMgP_campaigns .nw-campc[data-fun="' + FUN.id + '"]'); await page.waitForTimeout(600);
    const dr = await page.$eval('.nw-drawer', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
    check('a click on the card opens the funnel', /QA Readiness Scorecard/.test(dr) && /Make the image/.test(dr), dr.slice(0, 120));
    // Make the image: the picture lands on the card
    await page.click('.nw-drawer button:has-text("Make the image")'); await page.waitForTimeout(1500);
    await page.evaluate(() => { nwDrawerClose(); }); await page.waitForTimeout(400);
    const c2 = await cards(page), f2 = c2.find((x) => x.fun === FUN.id) || {};
    check('an image made shows on the card at once', f2.imgs === 1 && f2.thumbs === 3, JSON.stringify(f2));
    // list view
    await page.evaluate(() => nwMgView('list')); await page.waitForTimeout(400);
    const lr = await page.$$eval('#nwMgP_campaigns .nw-list > .nw-row', (a) => a.map((e) => (e.getAttribute('data-fun') || '') + '|' + e.querySelector('.nw-row-title').textContent));
    check('the list has the funnel first too', lr.length === c.length && lr[0].startsWith(FUN.id), JSON.stringify(lr));
    await page.evaluate(() => nwMgView('grid'));
    // approve redraws in place
    await page.evaluate((id) => v113FunDecide(id, 'approved'), FUN.id); await page.waitForTimeout(800);
    const c3 = await cards(page), f3 = c3.find((x) => x.fun === FUN.id) || {};
    check('approving it shows Approved on its card', /Approved/.test(f3.p || ''), f3.p);
    await ctx.close();
  }
  // 2. the image failing still says why
  {
    const { ctx, page } = await open([FUN], false);
    await page.click('#nwMgP_campaigns .nw-campc[data-fun="' + FUN.id + '"]'); await page.waitForTimeout(600);
    await page.click('.nw-drawer button:has-text("Make the image")'); await page.waitForTimeout(1200);
    const t = await page.$eval('#nwToast, .nw-toast', (e) => e.textContent).catch(() => '');
    check('a failed image says so', /Could not make the image/.test(t), t);
    await ctx.close();
  }
  // 3. a phone: the cards fit
  {
    const { ctx, page } = await open([FUN, OLD], true);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    check('no sideways scroll on a phone', w <= 392, String(w));
    await ctx.close();
  }
  await browser.close(); server.close();
  const bad = errors.filter((e) => !/favicon|logo\.png|ERR_|net::/.test(e));
  check('no page errors', !bad.length, bad.slice(0, 3).join(' | '));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
