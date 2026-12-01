// v155 tests for new-aiparagon-dashboard.html (#1): Erica's notes of Nov 29 on times, dates and statuses. The top bar
// says when the data was last read, in 12-hour form; dates read the US way ("Nov 23", "Monday, November 23"); a row on
// Approvals has its date as a chip on the right, apart from its title, and its kind in its own colour; everything
// waiting for a person has a status: New (its first day, nobody has opened it), Needs review, Under review (someone has
// opened it, kept for the team in ai_settings review_seen) and, on a brief, Approved; Today's list shows the same; Back
// is easier to see. Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data
// (lib/qa-fixtures.js). Everyone is made up. Fails on the build before v155.
// Usage: node tests/dashboard-v155.test.js
const path = require('path');
const fs = require('fs');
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
const NOW = Date.now();
const iso = (h) => new Date(NOW - h * 36e5).toISOString();
const setting = (store, key) => { const r = store.db.ai_settings.find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/approvals');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    const fresh = Object.assign({}, t.engagement_drafts[0], { id: '00000000-0000-4000-8000-00000000d0f1', competitor_name: 'Fresh Voice', status: 'pending', created_at: iso(1) });
    t.engagement_drafts.push(fresh);
    if (o.more) o.more(t);
    const store = makeStore(t);
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: () => ({ body: { ok: true } }), bucket: errors, fixed: false });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3200);
    return { ctx, page, store };
  }
  const rowOf = (page, re) => page.evaluate((src) => {
    const r = [...document.querySelectorAll('#main .nw-row')].find((x) => new RegExp(src).test(x.querySelector('.nw-row-title').textContent));
    if (!r) return null;
    const pill = r.querySelector('.nw-pill.v155-st');
    return { title: r.querySelector('.nw-row-title').textContent, date: (r.querySelector('.v155-date') || {}).textContent || '', status: pill ? pill.textContent : '',
      tip: pill ? pill.title : '', kind: (r.querySelector('.nw-tag.v155-k') || {}).className || '', tags: [...r.querySelectorAll('.nw-row-meta .nw-tag')].map((x) => x.textContent) };
  }, re.source);

  // 1. the source: no British dates or 24-hour clock left
  if (want('src')) {
    const s = fs.readFileSync(path.join(ROOT, 'new-aiparagon-dashboard.html'), 'utf8');
    check('no en-GB date or time is left in the dashboard', !/en-GB/.test(s));
    check('the top bar no longer prints a 24-hour time', !/loadedAt\.toTimeString\(\)\.slice\(0,5\)/.test(s));
  }

  // 2. the top bar and the date helpers
  if (want('time')) {
    const { ctx, page } = await open('approvals');
    const live = await page.$eval('#apLive', (e) => [e.innerText.replace(/\s+/g, ' ').trim(), e.title]);
    check('the top bar says when the data was last read, in 12-hour form (with the zone since v160)', /^Live · updated \d{1,2}:\d{2}\s?[AP]M( (?:[A-Z]{2,5}|GMT|UTC|GMT[+-]\d{1,2}(?::\d{2})?))?$/.test(live[0]), live[0]);
    check('its hover says it is the last read, and in which zone (v160)', /last read at \d{1,2}:\d{2}\s?[AP]M( (?:[A-Z]{2,5}|GMT|UTC|GMT[+-]\d{1,2}(?::\d{2})?))?\. Times are in .+\. Change it in Your account\./.test(live[1]), live[1]);
    const d = await page.evaluate(() => {
      const y = new Date().getFullYear();
      return [nwDay(y + '-11-23T15:00:00'), nwDay('2024-11-23T15:00:00'), nwWhen(y + '-11-23T15:05:00'), nwToday(), v155Long(y + '-11-23T15:00:00')];
    });
    check('a short date reads Nov 23 (with the year when it is not this year)', d[0] === 'Nov 23' && d[1] === 'Nov 23, 2024', JSON.stringify(d.slice(0, 2)));
    check('a date and time reads like Mon, Nov 23, 3:05 PM', /^[A-Z][a-z]{2}, Nov 23, 3:05\s?PM$/.test(d[2]), d[2]);
    check('today reads like Monday, November 30', /^[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}$/.test(d[3]) && /^[A-Z][a-z]+day, November 23$/.test(d[4]), d[3] + ' / ' + d[4]);
    await ctx.close();
  }

  // 3. Approvals: the date apart from the title, the kind in colour, a status
  if (want('rows')) {
    const { ctx, page, store } = await open('approvals');
    const ob = await rowOf(page, /^Organic brief/);
    check('the brief row title is the title alone (its date moved to a chip)', ob && ob.title === 'Organic brief', ob && ob.title);
    check('its date is a chip on the right, the US way', ob && /^[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}(, \d{4})?$/.test(ob.date), ob && ob.date);
    check('its kind is in its own colour', ob && /v155-k-brief/.test(ob.kind), ob && ob.kind);
    check('an old brief nobody has opened Needs review', ob && ob.status === 'Needs review', ob && ob.status);
    const fr = await rowOf(page, /Fresh Voice/);
    check('a reply that came in an hour ago is New', fr && fr.status === 'New' && /Nobody has opened it/.test(fr.tip), fr && JSON.stringify(fr));
    check('its date tag is gone from the tags (it is the chip)', fr && !fr.tags.some((x) => /^[A-Z][a-z]{2} \d{1,2}$/.test(x)), fr && JSON.stringify(fr.tags));
    const nx = await page.evaluate(() => { const r = [...document.querySelectorAll('#main .nw-row')].find((x) => /Next:/.test(x.textContent)); return r ? !!r.querySelector('.v155-st') : null; });
    check('a lead waiting on its next run has no review status', nx === false, String(nx));
    // open the brief from its row: the team sees it as under review
    await page.evaluate(() => { const r = [...document.querySelectorAll('#main .nw-row')].find((x) => /^Organic brief$/.test(x.querySelector('.nw-row-title').textContent)); [...r.querySelectorAll('.nw-row-side button')].find((b) => /Review/.test(b.textContent)).click(); });
    await page.waitForTimeout(1500);
    const seen = setting(store, 'review_seen') || {};
    const k = Object.keys(seen).find((x) => /^brief:intel_tracker:/.test(x));
    check('Review keeps who opened it for the team (ai_settings review_seen)', k && seen[k].by && seen[k].at, JSON.stringify(seen));
    await page.goto(BASE + '/dashboard/approvals', { waitUntil: 'load' }); await H.settled(page, 'app'); await page.waitForTimeout(2500);
    const ob2 = await rowOf(page, /^Organic brief/);
    check('the brief is Under review now, with who and when on hover', ob2 && ob2.status === 'Under review' && /^Opened by .+ on [A-Z][a-z]+day, .+ at \d{1,2}:\d{2}\s?[AP]M$/.test(ob2.tip), ob2 && JSON.stringify(ob2));
    await ctx.close();
  }

  // 4. a brief's own bar: Approved, by whom
  if (want('brief')) {
    const run = (FX.tables().agent_outputs.find((x) => x.output_type === 'intel_brief') || {}).run_id;
    const { ctx, page } = await open('briefs', { more: (t) => { t.agent_feedback.push({ id: 'af-v155', agent: 'intel_tracker', target_type: 'brief_approval', target_id: run, action: 'approved', feedback: 'Approved in Approvals', author: 'erica@aiparagonconsulting.com', created_at: iso(3) }); } });
    const p = await page.$eval('#main .nw-brbar .v155-st', (e) => [e.textContent, e.title, e.className]).catch(() => null);
    check('an approved brief says Approved in green, with who on hover', p && p[0] === 'Approved' && /nw-pill-good/.test(p[2]) && /Approved by erica on /.test(p[1]), JSON.stringify(p));
    await ctx.close();
    const o2 = await open('briefs');
    const p2 = await o2.page.$eval('#main .nw-brbar .v155-st', (e) => e.textContent).catch(() => '');
    check('opening an undecided brief puts it under review', p2 === 'Under review', p2);
    await o2.ctx.close();
  }

  // 5. Today's list: the kind in colour and the status
  if (want('today')) {
    const { ctx, page } = await open('today');
    const r = await page.evaluate(() => [...document.querySelectorAll('#v154Att .v154-qr')].map((x) => ({ t: x.querySelector('b').textContent, chip: (x.querySelector('.v154-chip') || {}).className || '', st: (x.querySelector('.v155-st') || {}).textContent || '' })));
    const b = r.find((x) => /^Organic brief$/.test(x.t));
    check('Today lists the brief by its title, its kind in its colour and its status', b && /t-info/.test(b.chip) && b.st === 'Needs review', JSON.stringify(r));
    await ctx.close();
  }

  // 6. Back stands out, and names the page on a wide screen
  if (want('back')) {
    const { ctx, page } = await open('today', { width: 1700 });
    await page.evaluate(() => apGo('approvals')); await page.waitForTimeout(1500);
    const b = await page.$eval('#nwBack', (e) => ({ on: e.classList.contains('on'), txt: e.innerText.replace(/\s+/g, ' ').trim(), bg: getComputedStyle(e).backgroundColor }));
    check('Back is filled in gold once there is somewhere to go back to', b.on && b.bg !== 'rgb(255, 255, 255)', JSON.stringify(b));
    check('on a wide screen it says where it goes', b.txt === 'Back to Today', b.txt);
    await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(300);
    const t = await page.$eval('#nwBack', (e) => e.innerText.replace(/\s+/g, ' ').trim());
    const fits = await page.evaluate(() => { const a = document.querySelector('.nw-ask'), l = a && a.querySelector('.nw-ask-l'), i = a && a.querySelector('svg'); if (!l || !i) return null; return Math.abs(l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2 - (i.getBoundingClientRect().top + i.getBoundingClientRect().height / 2)) < 6; });
    const lv = await page.$eval('#apLive', (e) => e.innerText.replace(/\s+/g, ' ').trim());
    check('on a laptop the top bar says Live and the time only (updated on hover)', /^Live · \d{1,2}:\d{2}\s?[AP]M( (?:[A-Z]{2,5}|GMT|UTC|GMT[+-]\d{1,2}(?::\d{2})?))?$/.test(lv), lv);
    check('on a laptop it says Back and the Ask button keeps its icon and word on one line', t === 'Back' && fits === true, t + ' ' + fits);
    await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(300);
    const f2 = await page.evaluate(() => { const a = document.querySelector('.nw-ask'), l = a && a.querySelector('.nw-ask-l'), i = a && a.querySelector('svg'); return l && i ? Math.abs(l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2 - (i.getBoundingClientRect().top + i.getBoundingClientRect().height / 2)) < 6 : null; });
    check('at 1440 too', f2 === true, String(f2));
    await ctx.close();
  }

  // 7. a phone: Approvals still fits
  if (want('phone')) {
    const { ctx, page } = await open('approvals', { width: 390 });
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    check('Approvals fits a phone with the chips added', w[0] <= w[1] + 1, JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
