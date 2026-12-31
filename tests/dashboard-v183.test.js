// v183 tests for new-aiparagon-dashboard.html (#1): "Utilize this ad copy" models the campaign on the whole ad.
// The Ad Upload Analyzer's read (the caption, CTA, offer, copy formula, patterns, takeaways, visual style and text on
// screen) and up to six of its screenshots (spread from the first to the last, only from our own Storage) go with the
// campaign request as model_ad, to the Low-Ticket Agent and the Funnel Builder. Marketing Generation's side shows a
// Model ad row with the screenshots and a way to take it out; once a campaign has started with it, it is done.
// Supabase answers from an in-memory store (lib/rest-stub.js); n8n from stubs. Everyone is made up. Fails before v183.
// Usage: node tests/dashboard-v183.test.js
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
const AD = '00000000-0000-4000-8000-0000000b0183';
const ST = 'https://lesyptuwllcgajdxzjje.supabase.co/storage/v1/object/public/creatives/uploads/2026-10-12/';
const IMGS = Array.from({ length: 9 }, (_, i) => ST + 'frame' + (i + 1) + '.png');
const CAPTION = 'The professional who has spent years building her judgment thinks this wave belongs to engineers. It does not. Here is why, in five short lines.';
function tables() {
  const t = F.tables();
  const up = {
    id: AD, run_id: 'upload_2026-10-12', source: 'swipe_file', uploaded_by: 'qa.teammate@aiparagonconsulting.com', advertiser_name: 'Brightline QA',
    platform: 'meta', format: 'video', hook: 'Every owner I meet says the same thing', body: 'Every owner I meet says the same thing / ' + CAPTION,
    cta: 'Get the playbook at brightline.example/guide', offer_inferred: 'A low-cost playbook', price_point_inferred: '$47',
    copy_formula: 'shared fear -> reframe -> credibility -> offer -> low-price CTA', extracted_patterns: ['Quoted customer voice as hook: a line buyers say', 'Reframe the threat', 'Price anchor: about the cost of lunch'],
    image_url: IMGS[0], image_urls: IMGS.concat(['https://cdn.example.com/elsewhere.png', IMGS[2]]), created_at: '2026-10-12T10:00:00Z', performance_score: null, days_running: null, ad_library_url: 'https://www.facebook.com/reel/1',
    is_active: true, in_brief: true,
    upload_analysis: { status: 'done', pasted_copy: CAPTION, takeaways: ['Open with a line buyers say', 'Anchor the price to lunch'],
      visual: { style: 'Creator-style vertical video', layout: 'Big white text over real offices', palette: 'Warm neutrals', visual_hook: 'Oversized headline over a doorway shot', text_on_image: 'Every owner I meet / says the same thing / They need someone who spots the problem', brand_presence: 'Name tag only' } }
  };
  t.winner_creatives = (t.winner_creatives || []).concat([up]);
  t.ad_records = (t.ad_records || []).concat([JSON.parse(JSON.stringify(up))]);
  return t;
}

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/ad-strategist');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];
  async function open(url) {
    const store = makeStore(tables());
    const hooks = [];
    const hook = (u, m, b) => {
      let body = {}; try { body = JSON.parse(b || '{}'); } catch (e) {}
      hooks.push({ u, b: body });
      if (/\/e3-funnel-run/.test(u)) return { body: { ok: true, started: true, run_id: 'funnel_qa_v183' } };
      if (/e3-ad-industries/.test(u)) return { body: { ok: true, industries: {} } };
      return { body: { ok: true, started: true } };
    };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors });
    await page.route(/lesyptuwllcgajdxzjje\.supabase\.co\/storage\/v1\/object\/public\/creatives\//, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }));
    await page.setViewportSize({ width: 1440, height: 900 });
    page.on('dialog', (d) => d.accept());
    await page.goto(BASE + (url || '/dashboard/ad-strategist'), { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(2200);
    return { ctx, page, hooks, store };
  }
  const wait = (page, ms) => page.waitForTimeout(ms || 300);
  const last = (hooks, re) => hooks.filter((h) => re.test(h.u)).pop();
  const txt = (page, sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
  async function utilize(page) {
    await page.evaluate((id) => nwAdsLoad(true).then(() => nwAdOpen(id)), AD); await wait(page, 900);
    await page.click('#nwAdD .nw-d-foot button:has-text("Utilize this ad copy")'); await wait(page, 2500);
  }

  // 1. Utilize: the side's Model ad row, the focus line, and the request to the Low-Ticket Agent
  {
    const { ctx, page, hooks } = await open();
    await utilize(page);
    const focus = await page.inputValue('#v97MgWhat').catch(() => '');
    check('the focus box holds a short line, not the ad\'s copy', focus === 'Model this campaign on the Brightline QA ad and how it works. Write it fresh in our voice and never reuse its wording.', focus);
    const row = await txt(page, '#nwMgSideB .v183-use');
    check('the side has a Model ad row saying what it gives the campaign', /Model ad · Brightline QA/.test(row) && /Its caption, CTA, text on screen, visuals and what makes it work, and 6 screenshots/.test(row) && /never reuses its words/.test(row), row);
    const th = await page.$$eval('#nwMgSideB .v183-use .v183-th img', (i) => i.map((x) => x.getAttribute('src')));
    check('it shows six screenshots spread from the first frame to the last', th.length === 6 && th[0].endsWith('frame1.png') && th[5].endsWith('frame9.png'), JSON.stringify(th.map((x) => x.split('/').pop())));
    const order = await page.$$eval('#nwMgSideB .nw-uses > li', (l) => l.map((x) => (x.querySelector('b') || {}).textContent || ''));
    check('the row sits just above Your request', order.indexOf('Your request') === order.findIndex((x) => /^Model ad/.test(x)) + 1, JSON.stringify(order));
    await page.click('#v97MgGoBtn'); await wait(page, 3500);
    const lt = last(hooks, /e3-low-ticket-run/), m = lt && lt.b && lt.b.model_ad;
    check('the campaign request carries the ad', !!m && m.id === AD && m.advertiser === 'Brightline QA', JSON.stringify(lt && lt.b && Object.keys(lt.b)));
    check('…its caption (the copy pasted at upload), CTA, offer, price and copy formula', m && m.caption === CAPTION && m.cta === 'Get the playbook at brightline.example/guide' && m.offer === 'A low-cost playbook' && m.price === '$47' && /low-price CTA/.test(m.copy_formula));
    check('…its patterns and takeaways', m && m.patterns.length === 3 && /Quoted customer voice/.test(m.patterns[0]) && m.takeaways.length === 2);
    check('…its visuals and text on screen', m && m.visual && /Creator-style/.test(m.visual.style) && /spots the problem/.test(m.visual.text_on_screen) && !('text_on_image' in m.visual));
    check('…and six screenshots, only from our own Storage, each once', m && m.images.length === 6 && m.images.every((u) => u.startsWith(ST)) && new Set(m.images).size === 6, JSON.stringify(m && m.images));
    check('the focus line goes as the request, short', lt && /Model this campaign on the Brightline QA ad and how it works/.test(lt.b.request || '') && (lt.b.request || '').indexOf(CAPTION) < 0);
    check('once the campaign has started, the Model ad row is gone', await page.locator('#nwMgSideB .v183-use').count() === 0);
    await ctx.close();
  }

  // 2. a webinar on the Funnel Builder carries it too; posts don't show it; × takes it out
  {
    const { ctx, page, hooks } = await open();
    await utilize(page);
    await page.click('#v111Cats_mg .v111-cat[data-c="webinar"]'); await wait(page, 900);
    check('the row stays when the campaign changes to a webinar', await page.locator('#nwMgSideB .v183-use').count() === 1);
    await page.click('#v97MgGoBtn'); await wait(page, 3500);
    const fr = last(hooks, /e3-funnel-run/), b = (fr && fr.b) || {};
    check('a webinar goes to the Funnel Builder with the ad', b.funnel_type === 'webinar' && b.model_ad && b.model_ad.id === AD && b.model_ad.images.length === 6, JSON.stringify({ t: b.funnel_type, m: !!b.model_ad }));
    await ctx.close();
  }
  {
    const { ctx, page, hooks } = await open();
    await utilize(page);
    await page.evaluate(() => nwMgKindGo('thought_leadership')); await wait(page, 900);
    check('a LinkedIn post shows no Model ad row', await page.locator('#nwMgSideB .v183-use').count() === 0);
    await page.evaluate(() => nwMgKindGo('ad')); await wait(page, 900);
    check('back on a campaign, the row is back', await page.locator('#nwMgSideB .v183-use').count() === 1);
    await page.click('#nwMgSideB .v183-use button[aria-label^="Don’t model"]'); await wait(page, 500);
    check('× takes it out', await page.locator('#nwMgSideB .v183-use').count() === 0 && await page.evaluate(() => V183.m === null));
    await page.click('#v97MgGoBtn'); await wait(page, 3500);
    const lt = last(hooks, /e3-low-ticket-run/);
    check('…and the campaign goes without it', lt && !('model_ad' in lt.b), JSON.stringify(lt && Object.keys(lt.b)));
    await ctx.close();
  }

  // 3. a library ad with no screenshots of ours: its copy goes, no pictures
  {
    const { ctx, page, hooks } = await open();
    const m = await page.evaluate(() => v183Model(nwAdItem({ id: 'x', advertiser_name: 'Cdn Ad', hook: 'A hook', body: 'Some body copy', image_url: 'https://scontent.example.net/a.jpg', extracted_patterns: [] })));
    check('an ad whose pictures are not in our Storage goes with its copy and no pictures', m && m.caption === 'Some body copy' && m.images.length === 0, JSON.stringify(m));
    await ctx.close();
  }

  // 4. the Next.js dashboard's link: /dashboard/marketing-generation?model=<id>
  {
    const { ctx, page, hooks } = await open('/dashboard/marketing-generation?model=' + AD);
    await wait(page, 2500);
    const row = await txt(page, '#nwMgSideB .v183-use');
    check('?model= hands the ad over the same way', /Model ad · Brightline QA/.test(row) && /6 screenshots/.test(row), row);
    check('…with the short focus line', /^Model this campaign on the Brightline QA ad and how it works/.test(await page.inputValue('#v97MgWhat').catch(() => '')));
    check('…and the word leaves the address', !/model=/.test(page.url()) && /\/dashboard\/marketing-generation/.test(page.url()), page.url());
    await ctx.close();
  }
  {
    const { ctx, page } = await open('/dashboard/marketing-generation?model=00000000-0000-4000-8000-00000000dead');
    await page.evaluate(() => { window.__qaT = window.__qaT || []; }); await wait(page, 2500);
    const toast = await page.evaluate(() => (document.querySelector('.nw-toast, #nwToast, .toast') || {}).textContent || '').catch(() => '');
    check('an ad that is not there says so, and nothing is modelled', await page.evaluate(() => V183.m === null) && await page.locator('#nwMgSideB .v183-use').count() === 0, toast);
    await ctx.close();
  }

  const errs = errors.filter((e) => !/favicon|logo\.png|aiparagonconsulting\.com/i.test(e));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
