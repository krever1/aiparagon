// v182 tests for new-aiparagon-dashboard.html (#1): Erica's notes on the Ad Strategist (Dec 30) and a way out of a
// sign-in window that will not load.
// 1. Top: ads still running come first, then the score; a stopped ad (an old pull with a high score) only fills a spot
//    when there are not enough running ones. Each card says when it was last seen and first found, and Top names the
//    run it comes from.
// 2. Run now: a run started is kept for the team (ai_settings ad_runs), the header says when it started and by whom,
//    and the page checks back and says what changed when the run lands.
// 3. Uploads: "What they have in common", from all uploads, the last 30 days or the ads picked.
// 4. A sign-in window that has not finished offers Open it in a new tab and Copy the link.
// Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data (lib/e3-fixtures.js plus rows made
// here). Everyone is made up. Fails on the build before v182.
// Usage: node tests/dashboard-v182.test.js   (ONLY=top,run,up,fb)
const path = require('path');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const F = require('./lib/e3-fixtures');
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
const id = (n) => '00000000-0000-4000-8000-0000000b' + String(n).padStart(4, '0');
const OLD = 'agent2_2026-07-30_1857', NEW = 'agent2_2026-10-14_1400';

// the clock is fixed at 2026-10-15 10:00 local (harness): the newest pull is Oct 14, the old one July 30
function ad(n, o) {
  return Object.assign({ id: id(n), run_id: NEW, advertiser_name: 'Ledgerline', hook: 'Hook ' + n, body: 'A synthetic ad body ' + n + '.', cta: 'Learn more',
    format: 'static_image', days_running: 20, destination_url: 'https://ledgerline.example/' + n, offer_inferred: '', is_active: true, stale_days: 1,
    performance_score: 0.6, ad_library_url: 'https://www.facebook.com/ads/library/?id=9' + n, source: 'library_pull', extracted_patterns: [], last_seen: '2026-10-14',
    created_at: '2026-10-14T14:0' + (n % 10) + ':00Z', image_url: '', uploaded_by: null, iteration_group: null }, o || {});
}
function tables(extra) {
  const t = F.tables();
  const rows = [
    // the old pull: high scores, not seen since July 30 (their advertisers were seen on Oct 14)
    ad(1, { run_id: OLD, advertiser_name: 'Payroll Peak', hook: 'Old payroll ad A', performance_score: 0.9, last_seen: '2026-07-30', created_at: '2026-07-30T19:00:00Z', days_running: 300 }),
    ad(2, { run_id: OLD, advertiser_name: 'Payroll Peak', hook: 'Old payroll ad B', performance_score: 0.9, last_seen: '2026-07-30', created_at: '2026-07-30T19:01:00Z', days_running: 280 }),
    ad(3, { run_id: OLD, advertiser_name: 'Funnel Forge', hook: 'Old funnel ad', performance_score: 0.88, last_seen: '2026-07-30', created_at: '2026-07-30T19:02:00Z', days_running: 250 }),
    // running now: seen in the Oct 14 pull
    ad(4, { advertiser_name: 'Payroll Peak', hook: 'Payroll for small teams', performance_score: 0.7, run_id: OLD, created_at: '2026-07-30T19:03:00Z' }),
    ad(5, { advertiser_name: 'Funnel Forge', hook: 'Build a funnel in a day', performance_score: 0.65, created_at: '2026-10-14T14:05:00Z' }),
    ad(6, { advertiser_name: 'Ledgerline', hook: 'Books closed by Friday', performance_score: 0.6 }),
    ad(7, { advertiser_name: 'Northwind Tax', hook: 'Tax season, handled', performance_score: 0.55 }),
    ad(8, { advertiser_name: 'Northwind Tax', hook: 'File in ten minutes', performance_score: 0.5 }),
    // uploads: two in the last 30 days (one still being read), one older
    ad(20, { run_id: 'upload_2026-10-12', source: 'swipe_file', uploaded_by: 'qa.teammate@aiparagonconsulting.com', advertiser_name: 'Scribe QA', hook: 'Systems before scale',
      created_at: '2026-10-12T10:00:00Z', performance_score: null, days_running: null, ad_library_url: null, extracted_patterns: ['Pain first: opens on the problem', 'Proof: a number'],
      offer_inferred: 'Free workflow audit', upload_analysis: { status: 'done', takeaways: ['Lead with the cost of doing nothing'] } }),
    ad(21, { run_id: 'upload_2026-10-13', source: 'swipe_file', uploaded_by: 'qa.teammate@aiparagonconsulting.com', advertiser_name: 'Scribe QA', hook: 'Still reading',
      created_at: '2026-10-13T10:00:00Z', performance_score: null, days_running: null, ad_library_url: null, upload_analysis: { status: 'pending' } }),
    ad(22, { run_id: 'upload_2026-08-01', source: 'swipe_file', uploaded_by: 'qa.teammate@aiparagonconsulting.com', advertiser_name: 'Old Upload Co', hook: 'Summer offer',
      created_at: '2026-08-01T10:00:00Z', performance_score: null, days_running: null, ad_library_url: null, extracted_patterns: ['Pain first: opens on the problem', 'Urgency: a deadline'],
      offer_inferred: 'Summer bundle', upload_analysis: { status: 'done', takeaways: ['Use a real deadline'] } }),
  ];
  t.winner_creatives = rows; t.ad_records = JSON.parse(JSON.stringify(rows));
  t.runs = (t.runs || []).concat([{ run_id: NEW, agent: 'ad_strategist', status: 'success', run_date: '2026-10-14', started_at: '2026-10-14T14:00:00Z', finished_at: '2026-10-14T14:06:00Z', stats: {} }]);
  t.creative_briefs = (t.creative_briefs || []).concat([Object.assign({}, t.creative_briefs[0], { id: '00000000-0000-4000-8000-0000000000c9', run_id: NEW, created_at: '2026-10-14T14:06:00Z', run_date: '2026-10-14' })]);
  if (extra) extra(t);
  return t;
}
const setting = (store, key) => { const r = (store.db.ai_settings || []).find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/ad-strategist');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(url, o) {
    o = o || {};
    const store = makeStore(o.tables || tables(o.extra));
    const hook = o.hooks || ((u) => (/e3-ad-industries/.test(u) ? { body: { ok: true, industries: {} } } : /ad-strategist-run/.test(u) ? { body: { ok: true, run_id: 'agent2_qa_started' } } : { body: { ok: true, started: true } }));
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: o.fixed !== false, tz: 'America/Los_Angeles' });
    if (o.init) await ctx.addInitScript(o.init);
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + url, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(2500);
    await page.evaluate(() => { if (window.__qaT) return; window.__qaT = []; const t = nwToast; nwToast = function (m) { window.__qaT.push(String(m)); return t.apply(this, arguments); }; });
    return { ctx, page, store };
  }

  // 1. Top
  if (want('top')) {
    const { ctx, page } = await open('/dashboard/ad-strategist');
    await page.evaluate(() => { V109.top = 5; nwAdsGoTab('top'); }); await page.waitForTimeout(900);
    const cards = await page.$$eval('#main .nw-ad-grid .nw-adc', (c) => c.map((x) => x.textContent.replace(/\s+/g, ' ')));
    check('Top shows five cards', cards.length === 5, String(cards.length));
    check('no stopped ad from the July pull while five running ones exist', cards.every((t) => !/Old payroll ad|Old funnel ad/.test(t)), cards.map((t) => t.slice(0, 60)).join(' | '));
    check('the running ones are ranked by score (Payroll for small teams first)', /Payroll for small teams/.test(cards[0] || ''), (cards[0] || '').slice(0, 80));
    const seen = await page.$$eval('#main .nw-ad-grid .v182-seen', (c) => c.map((x) => x.textContent.trim()));
    check('each card says when it was last seen and first found', seen.length === 5 && seen.every((s) => /^Last seen Oct 14 · first found (Oct 14|Jul 30)$/.test(s)), JSON.stringify(seen));
    check('an ad first found in July but seen again says so', seen.includes('Last seen Oct 14 · first found Jul 30'), JSON.stringify(seen));
    const line = await page.$eval('#main .v182-runline', (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
    check('Top names the run it comes from', /^From the run of Wed, Oct 14, \d{1,2}:\d{2} [AP]M: 4 new ads, 1 seen again\. 5 ads still running\.$/.test(line), line);
    const note = await page.$eval('#main .nw-tabpanel > p.nw-faint', (e) => e.textContent).catch(() => '');
    check('the note under Top says running ads come first', /Ads still running come first/.test(note) && !/^Ranked by score/.test(note), note);
    await page.evaluate(() => { V109.top = 8; nwRepaint(); }); await page.waitForTimeout(700);
    const c8 = await page.$$eval('#main .nw-ad-grid .nw-adc', (c) => c.map((x) => x.textContent.replace(/\s+/g, ' ')));
    const firstOld = c8.findIndex((t) => /Old payroll ad|Old funnel ad/.test(t));
    check('with Top 8 the stopped ads only fill the last spots', c8.length === 8 && firstOld === 5, c8.map((t) => t.slice(0, 40)).join(' | '));
    const seenOld = await page.$$eval('#main .nw-ad-grid .v182-seen', (c) => c.map((x) => x.textContent.trim()).filter((s) => /^Stopped/.test(s)));
    check('a stopped ad says it stopped and when it was last seen', seenOld.length === 3 && seenOld.every((s) => /^Stopped · last seen Jul 30 · first found Jul 30$/.test(s)), JSON.stringify(seenOld));
    await ctx.close();
  }

  // 2. Run now: kept for the team, the header line, checking back
  if (want('run')) {
    // a teammate started a run 3 minutes ago (the harness fixes the clock at 2026-10-15 10:00 UTC, 3:00 AM in Pacific)
    const t0 = Date.parse('2026-10-15T09:57:00Z');
    const { ctx, page, store } = await open('/dashboard/ad-strategist', { extra: (t) => { t.ai_settings.push({ key: 'ad_runs', value: { runs: [{ run_id: 'agent2_qa_team', names: [], t: t0, by: 'erica.qa@aiparagonconsulting.com', cascade: false }] } }); } });
    await page.waitForTimeout(800);
    const head = await page.$eval('#main .nw-content', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
    check('a teammate\'s run shows in the header with who and when', /Run started 2:57 AM by Erica Qa\. It takes about 5 to 10 minutes, and this page updates when it lands/.test(head), head.slice(0, 400));
    check('the page is checking back', await page.evaluate(() => document.documentElement.getAttribute('data-v182-watch')) === 'on');
    // the run lands: a new brief and a new ad, and an ad seen again
    store.db.creative_briefs.push(Object.assign({}, store.db.creative_briefs[0], { id: '00000000-0000-4000-8000-0000000000ca', run_id: 'agent2_qa_team', created_at: '2026-10-15T17:02:00Z' }));
    store.db.winner_creatives.push(ad(30, { run_id: 'agent2_qa_team', advertiser_name: 'Ledgerline', hook: 'Fresh from the run', created_at: '2026-10-15T17:01:00Z', last_seen: '2026-10-15', performance_score: 0.95 }));
    const w = store.db.winner_creatives.find((r) => r.id === id(6)); w.last_seen = '2026-10-15';
    await page.evaluate(() => v182Check()); await page.waitForTimeout(1500);
    const t = await page.evaluate(() => window.__qaT.join(' | '));
    check('when it lands the page says what changed', /The Ad Strategist finished: 1 new ad, 1 seen again\. Top is up to date\./.test(t), t);
    check('and stops checking', await page.evaluate(() => document.documentElement.getAttribute('data-v182-watch')) === null);
    const head2 = await page.$eval('#main .nw-content', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
    check('the header no longer says a run started', !/Run started/.test(head2), head2.slice(0, 300));
    const top = await page.$eval('#main .nw-ad-grid .nw-adc', (e) => e.textContent).catch(() => '');
    check('the new ad is on Top', /Fresh from the run/.test(top), top.slice(0, 80));
    await ctx.close();
  }
  if (want('run')) {
    const { ctx, page, store } = await open('/dashboard/ad-strategist');
    await page.evaluate(() => nwAdRunOpen()); await page.waitForTimeout(500);
    await page.click('#nwAdRunGo'); await page.waitForTimeout(2000);
    const s = setting(store, 'ad_runs');
    const r = s && s.runs && s.runs[0];
    check('Start a run keeps the run for the team (ai_settings ad_runs)', r && r.run_id === 'agent2_qa_started' && r.by === 'qa@aiparagonconsulting.com' && typeof r.t === 'number' && r.cascade === false, JSON.stringify(s));
    const head = await page.$eval('#main .nw-content', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
    check('your own run says when it started, without a name', /Run started 3:00 AM\. It takes about 5 to 10 minutes/.test(head), head.slice(0, 300));
    check('and the page checks back', await page.evaluate(() => document.documentElement.getAttribute('data-v182-watch')) === 'on');
    await ctx.close();
  }

  // 3. Uploads: what they have in common
  if (want('up')) {
    const { ctx, page } = await open('/dashboard/ad-strategist');
    await page.evaluate(() => { try { localStorage.removeItem('ap.v182.scope'); localStorage.removeItem('ap.v182.pick'); } catch (e) {} nwAdsGoTab('swipe'); }); await page.waitForTimeout(900);
    const box = () => page.$eval('#main .v182-up', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
    let t = await box();
    check('the heading says what it is', /Your uploaded ads\s*What they have in common/.test(t), t.slice(0, 120));
    check('it says what it is built from and that it updates on its own', /Built from the ads your team uploaded that have been read \(2 ads\), newest first\. 1 ad is still being read and will be added once read\. It updates on its own/.test(t), t.slice(0, 400));
    check('techniques say how many ads use them', /Techniques they use/.test(t) && /Pain first · in 2 ads/.test(t), t);
    check('each takeaway names its ad', /What to take from them/.test(t) && /Lead with the cost of doing nothing · Scribe QA/.test(t) && /Use a real deadline · Old Upload Co/.test(t), t);
    const chips = await page.$$eval('#main .v182-scope button', (b) => b.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    check('three choices: All uploads 3, Last 30 days 2, Pick ads', JSON.stringify(chips) === JSON.stringify(['All uploads3', 'Last 30 days2', 'Pick ads']), JSON.stringify(chips));
    await page.click('#main .v182-scope button:nth-child(2)'); await page.waitForTimeout(600);
    t = await box();
    check('Last 30 days leaves the August upload out', /ads uploaded in the last 30 days/.test(t) && !/Old Upload Co/.test(t) && /Pain first · in 1 ad/.test(t), t);
    check('and the choice is kept', await page.evaluate(() => localStorage.getItem('ap.v182.scope')) === '30');
    await page.click('#main .v182-scope button:nth-child(3)'); await page.waitForTimeout(600);
    t = await box();
    check('Pick ads with nothing picked says to tick some', /Tick the ads to include below/.test(t) && await page.locator('#main .v182-pick input').count() === 3, t.slice(0, 300));
    await page.locator('#main .v182-pick label', { hasText: 'Old Upload Co' }).locator('input').check(); await page.waitForTimeout(600);
    t = await box();
    check('a picked ad is what it covers', /Use a real deadline · Old Upload Co/.test(t) && !/Lead with the cost/.test(t) && /\(1 ad\)/.test(t), t);
    const fit = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    check('no sideways scroll', fit);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500);
    const phone = await page.evaluate(() => { const b = document.querySelector('#main .v182-up'); const r = b.getBoundingClientRect(); return { over: document.documentElement.scrollWidth > document.documentElement.clientWidth, right: Math.round(r.right), w: innerWidth }; });
    check('it fits a phone', !phone.over && phone.right <= phone.w, JSON.stringify(phone));
    await ctx.close();
  }

  // 4. a sign-in window that does not load: Fathom (the shared engine), Notion and Asana use the same line
  if (want('fb')) {
    const HOOK = 'https://n8n.aiparagonconsulting.com/webhook/fathom-oauth';
    const AUTH = 'https://fathom.video/external/v1/oauth2/authorize?client_id=qa&redirect_uri=x&scope=public_api&state=qa&response_type=code';
    const S = { connected: false };
    const hooks = (u, m, body) => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
      if (u.startsWith(HOOK)) {
        if (b.action === 'start') return { body: { ok: true, url: AUTH } };
        if (b.action === 'status') return { body: { ok: true, set_up: true, connected: S.connected, name: S.connected ? 'Pat QA' : '', since: S.connected ? 1796000000000 : 0 } };
        return { body: { ok: true } };
      }
      if (/fathom-proxy/.test(u)) return { body: b.action === 'status' ? { ok: true, connected: true, hint: 'ab12', via: 'team', team: true } : { ok: true, items: [] } };
      return { body: { ok: true } };
    };
    const { ctx, page } = await open('/dashboard/integrations', { tables: FX.tables(), hooks, fixed: false, init: () => { window.__v182FbAfter = 600; } });
    await ctx.route('https://fathom.video/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>blank</title>' }));
    await page.waitForTimeout(800);
    const go = page.locator('#v172C .v172-go');
    if (!(await go.count())) await page.locator('.ap-int-card[data-k="calls"] button', { hasText: /Connect Fathom/ }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#v172C .v172-go').click()]);
    await page.waitForTimeout(300);
    check('nothing extra while the window is still opening', await page.locator('#v172C .v182-fb').count() === 0);
    await page.waitForTimeout(900);
    const fb = page.locator('#v172C .v182-fb');
    check('after a moment: Fathom\'s page not loading? with both ways out', await fb.count() === 1 && /^Fathom’s page not loading\? Open it in a new tab · Copy the link$/.test((await fb.textContent()).trim()), await fb.count() ? (await fb.textContent()) : 'none');
    const a = fb.locator('a');
    check('Open it in a new tab is the same sign-in link, in a new tab', (await a.getAttribute('href')) === AUTH && (await a.getAttribute('target')) === '_blank' && (await a.getAttribute('rel')) === 'noopener');
    await page.evaluate(() => { try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); } catch (e) {} });
    await fb.locator('.v182-copy').click(); await page.waitForTimeout(300);
    const inp = fb.locator('input');
    check('Copy the link with no clipboard shows the link to copy, picked', await inp.count() === 1 && (await inp.inputValue()) === AUTH && await page.evaluate(() => document.activeElement && document.activeElement.tagName === 'INPUT'));
    // finishing elsewhere (the new tab) is picked up by the 4-second check
    S.connected = true;
    await page.waitForFunction(() => !V172F.w.on, null, { timeout: 9000, polling: 500 }).catch(() => {});
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => ({ on: V172F.w.on, conn: V172F.conn, fb: document.querySelectorAll('.v182-fb').length }));
    check('signing in from the new tab connects (the check picks it up)', !st.on && st.conn, JSON.stringify(st));
    check('and the way-out line goes away', st.fb === 0, JSON.stringify(st));
    try { await pop.close(); } catch (e) {}
    await ctx.close();
  }
  if (want('fb')) {
    // Notion and Asana carry the same line
    const src = require('fs').readFileSync(path.join(ROOT, 'new-aiparagon-dashboard.html'), 'utf8');
    check('Notion\'s window gets the same way out', /v168Wait\(box,next\);\r?\n  if\(typeof v182Fb==='function'\)v182Fb\(m,'Notion',j\.url,function\(\)\{return V168W\.on;\}\);/.test(src));
    check('Asana\'s window gets the same way out', /v167Wait\(idp,next\);\r?\n  if\(typeof v182Fb==='function'\)v182Fb\(m,'Asana',j\.url,function\(\)\{return V167W\.on;\}\);/.test(src));
  }

  await browser.close(); server.close();
  const real = errors.filter((e) => !/favicon|logo\.png|ERR_FAILED|net::/.test(e));
  check('no page errors', real.length === 0, real.slice(0, 5).join(' | '));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
