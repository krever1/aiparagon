// v12.77 tests for E-&-G-Home-Inc.html (#2, the care portal). Phase 4 of Ezra's meeting notes, parts 1 and 2.
// 1. the Accountability page is Alta's Weekly Resident Accountability sheet (form 37): the week, a block per day in the
//    team's week order, a row per person, an hour box from 6 AM to 5 AM, the marks C D H V I; no calendar any more;
//    the week moves, a date jumps to its week, a care home narrows the rows;
// 2. marking: a drag across hours writes one "Where someone was" entry per run; another mark splits it; Clear removes;
//    the hours after midnight go on the next date; Fill empty hours; a keyboard press marks one hour;
// 3. one record: an entry from the form shows on the sheet (its mark worked out from the place, or picked on the form),
//    Add details opens the form at that hour, the Calendar's Where they were item names the mark;
// 4. print: Alta's layout, six people a page, the care home and the week, the marks in the boxes, the legend;
// 5. File this week: each person's sheet in their Daily Logs binder, Weekly Resident Accountability folder;
// 6. Consultant Hours (form 23) prints with the care home filled in, from the Behavioral binder's folder;
// 7. staff mark hours too; families don't get the sheet; a phone scrolls the sheet, not the page;
// 8. signed in: the marks are saved as whereabouts rows (the mark in the notes), back after a reload, the form's mark too.
// Usage: node tests/portal-v1277.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  async function demo(role, viewport) {
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 2000 }, bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  async function section(name, fn) { try { await fn(); } catch (e) { check(name + ': ran to the end', false, String(e.message || e).split('\n')[0].slice(0, 200)); } }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const cell = (page, day, row, s) => page.locator(`.v1277-day:nth-child(${day}) .v1277-row[data-cid]`).nth(row).locator(`.v1277-c[data-s="${s}"]`);
  const drag = async (page, day, row, s1, s2) => {
    const a = await cell(page, day, row, s1).boundingBox(), b = await cell(page, day, row, s2).boundingBox();
    await page.mouse.move(a.x + 5, a.y + 5); await page.mouse.down(); await page.mouse.move(b.x + 5, b.y + 5, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(350);
  };
  const sheetRows = (page) => page.evaluate(() => WHEREABOUTS.filter((w) => w.sheet).map((w) => [w.cid, w.date, w.start, w.end, w.code, w.place]).sort((a, b) => (a[1] + a[2]).localeCompare(b[1] + b[2])));
  const rowText = (page, day, row) => page.evaluate(([d, r]) => [...document.querySelectorAll(`.v1277-day:nth-child(${d}) .v1277-row[data-cid]`)][r].querySelectorAll('.v1277-c').length ? [...[...document.querySelectorAll(`.v1277-day:nth-child(${d}) .v1277-row[data-cid]`)][r].querySelectorAll('.v1277-c')].map((c) => c.dataset.k || '.').join('') : '', [day, row]);

  // ---------------- 1. the page ----------------
  await section('1. the Accountability page is the Weekly Resident Accountability sheet', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => go('acct'), null, 500);
    const P = await page.evaluate(() => ({ v: APP_VERSION, h: document.querySelector('#view .page-hd p').textContent, cx: !!document.querySelector('#view .cx-card'),
      days: [...document.querySelectorAll('.v1277-day')].map((d) => d.dataset.day), wk: weekStart(), dh: [...document.querySelectorAll('.v1277-dh b')].map((b) => b.textContent),
      rows: document.querySelectorAll('.v1277-day:first-child .v1277-row[data-cid]').length, n: visibleClients().length,
      hd: [...document.querySelector('.v1277-row.hd').children].map((s) => s.textContent),
      codes: [...document.querySelectorAll('.v1277-code')].map((b) => b.textContent.trim()), span: el('v1277Wk').textContent, ws: weekSpan(weekStart()),
      acts: [...document.querySelectorAll('#view .page-acts button')].map((b) => b.textContent.trim()), dn: document.querySelectorAll('.v1277-c').length }));
    check('v12.77 or later', /^v12\.(7[7-9]|[89]\d)(\.\d+)? beta$/.test(P.v), P.v);
    check('Accountability is the Weekly Resident Accountability sheet, not a calendar', /Weekly Resident Accountability/.test(P.h) && !P.cx, P.h);
    check('…seven day blocks from the team’s first day of the week, each named with its date', P.days.length === 7 && P.days[0] === P.wk && /^Monday, /.test(P.dh[0]), JSON.stringify(P.dh));
    check('…a row for each client, 24 hour boxes from 6 to 5 as on Alta’s form', P.rows === P.n && P.hd.length === 25 && P.hd[1] === '6' && P.hd[7] === '12p' && P.hd[19] === '12a' && P.hd[24] === '5' && P.dn === 7 * P.n * 24, JSON.stringify(P.hd));
    check('…the five marks and Clear, as on the form’s legend', JSON.stringify(P.codes.map((c) => c.slice(0, 1))) === JSON.stringify(['C', 'D', 'H', 'V', 'I', '✕']) && /Care home/.test(P.codes[0]) && /Independent/.test(P.codes[4]), JSON.stringify(P.codes));
    check('…the week reads in full; Print the sheet, File this week and ＋ Where someone was', P.span === P.ws && P.acts.some((a) => /Print the sheet/.test(a)) && P.acts.some((a) => /File this week/.test(a)) && P.acts.some((a) => /Where someone was/.test(a)), JSON.stringify([P.span, P.acts]));
    await page.click('button[aria-label="Next week"]'); await page.waitForTimeout(300);
    const n1 = await page.evaluate(() => [document.querySelector('.v1277-day').dataset.day, iso(addDays(new Date(weekStart() + 'T12:00:00'), 7))]);
    check('› goes to next week, with This week to come back', n1[0] === n1[1] && await page.locator('#view .v1277-bar button:has-text("This week")').count() === 1, JSON.stringify(n1));
    await page.click('#view .v1277-bar button:has-text("This week")'); await page.waitForTimeout(300);
    await page.evaluate(() => { const i = el('v1277Jump'); i.value = '2026-11-05'; i.dispatchEvent(new Event('change')); }); await page.waitForTimeout(300);
    const j = await page.evaluate(() => [document.querySelector('.v1277-day').dataset.day, weekStartOf('2026-11-05')]);
    check('Go to a date opens the week it falls in (any date, to review it)', j[0] === j[1], JSON.stringify(j));
    await page.evaluate(() => { V1262_SAVE = null; WEEK_SUN = true; }); await run(page, () => v1277Go(0), null, 300);
    const sun = await page.evaluate(() => [document.querySelector('.v1277-dh b').textContent, weekStart()]);
    check('a team whose week starts on Sunday gets Sunday first', /^Sunday, /.test(sun[0]), JSON.stringify(sun));
    await page.evaluate(() => { WEEK_SUN = false; }); await run(page, () => v1277Go(0), null, 300);
    const homes = await page.evaluate(() => v1277Homes());
    if (homes.length > 1) {
      await page.selectOption('#v1277Home', homes[0]); await page.waitForTimeout(300);
      const r = await page.evaluate((h) => [document.querySelectorAll('.v1277-day:first-child .v1277-row[data-cid]').length, visibleClients().filter((c) => c.home === h).length], homes[0]);
      check('a care home narrows the rows to its people', r[0] === r[1] && r[0] > 0, JSON.stringify(r));
      await page.selectOption('#v1277Home', ''); await page.waitForTimeout(300);
    } else check('a care home narrows the rows to its people', true);
    await ctx.close();
  });

  // ---------------- 2. marking ----------------
  await section('2. marking hours', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => go('acct'), null, 500);
    const c0 = await page.evaluate(() => document.querySelector('.v1277-day:first-child .v1277-row[data-cid]').dataset.cid);
    const D = await page.evaluate(() => weekStart()), N = await page.evaluate((d) => iso(addDays(new Date(d + 'T12:00:00'), 1)), D);
    const home = await page.evaluate((c) => client(c).home, c0);
    await drag(page, 1, 0, 2, 8);
    let R = await sheetRows(page);
    check('a drag across 8 AM to 2 PM writes one entry: care home, 8:00 to 3:00, at the person’s home', JSON.stringify(R) === JSON.stringify([[c0, D, '08:00', '15:00', 'C', home]]), JSON.stringify(R));
    check('…and the boxes show C', (await rowText(page, 1, 0)) === '..CCCCCCC.................'.slice(0, 24), await rowText(page, 1, 0));
    await page.click('.v1277-code[data-pick="D"]'); await page.waitForTimeout(150);
    await cell(page, 1, 0, 4).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    R = await sheetRows(page);
    check('another mark on one hour (Enter on the box) splits it: care home, day program, care home', JSON.stringify(R.map((r) => r.slice(2, 5))) === JSON.stringify([['08:00', '10:00', 'C'], ['10:00', '11:00', 'D'], ['11:00', '15:00', 'C']]), JSON.stringify(R));
    await page.click('.v1277-code[data-pick=""]'); await page.waitForTimeout(150);
    await drag(page, 1, 0, 7, 8);
    R = await sheetRows(page);
    check('Clear takes hours off', JSON.stringify(R.map((r) => r.slice(2, 5))) === JSON.stringify([['08:00', '10:00', 'C'], ['10:00', '11:00', 'D'], ['11:00', '13:00', 'C']]), JSON.stringify(R));
    await page.click('.v1277-code[data-pick="V"]'); await page.waitForTimeout(150);
    await drag(page, 1, 0, 16, 20);
    R = await sheetRows(page);
    check('hours across midnight: 10 PM to midnight on the day, midnight to 3 AM on the next date', R.some((r) => r[1] === D && r[2] === '22:00' && r[3] === '23:59' && r[4] === 'V') && R.some((r) => r[1] === N && r[2] === '00:00' && r[3] === '03:00' && r[4] === 'V'), JSON.stringify(R));
    check('…and they show in that day’s row, not the next', (await rowText(page, 1, 0)).slice(16, 21) === 'VVVVV' && (await rowText(page, 2, 0)).replace(/\./g, '') === '', JSON.stringify([await rowText(page, 1, 0), await rowText(page, 2, 0)]));
    await page.click('.v1277-code[data-pick="C"]'); await page.waitForTimeout(150);
    await page.click('.v1277-day:nth-child(3) .v1277-dh button'); await page.waitForTimeout(400);
    const f = await page.evaluate(() => { const D3 = document.querySelectorAll('.v1277-day')[2]; return [...D3.querySelectorAll('.v1277-row[data-cid]')].map((r) => [...r.querySelectorAll('.v1277-c')].every((c) => c.dataset.k === 'C')); });
    check('Fill empty hours marks every empty hour of that day for everyone shown', f.length > 1 && f.every(Boolean), JSON.stringify(f));
    const same = await page.evaluate(() => WHEREABOUTS.length); await page.click('.v1277-day:nth-child(3) .v1277-dh button'); await page.waitForTimeout(300);
    check('…a second time there is nothing left to fill (no new entries)', await page.evaluate(() => WHEREABOUTS.length) === same);
    await ctx.close();
  });

  // ---------------- 3. one record ----------------
  await section('3. the sheet, the entry form and the Calendar are one record', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => go('acct'), null, 400);
    const c0 = await page.evaluate(() => document.querySelector('.v1277-day:first-child .v1277-row[data-cid]').dataset.cid);
    const D = await page.evaluate(() => weekStart());
    await page.evaluate(([c, d]) => { v1277New(c, d); }, [c0, D]); await page.waitForTimeout(300);
    const F = await page.evaluate(() => [el('mdTitle').textContent, !!el('acK'), [...el('acK').options].map((o) => o.textContent)]);
    check('＋ Where someone was opens the entry form with “On the weekly sheet”', /Where were they/.test(F[0]) && F[1] && F[2].length === 6 && /Work it out/.test(F[2][0]), JSON.stringify(F));
    await page.fill('#acS', '09:00'); await page.fill('#acE', '15:00'); await page.fill('#acP', 'Horizons day program'); await page.fill('#acW', 'Maria Lopez');
    await page.click('#modal button:has-text("Log it")'); await page.waitForTimeout(400);
    const t = await rowText(page, 1, 0);
    check('an entry from the form shows on the sheet, its mark worked out from the place (D for a day program)', t.slice(3, 9) === 'DDDDDD' && t[2] === '.' && t[9] === '.', t);
    const cls = await page.evaluate(() => { const c = document.querySelector('.v1277-day:first-child .v1277-row[data-cid] .v1277-c[data-s="3"]'); return [c.classList.contains('dv'), !!c.querySelector('b.det')]; });
    check('…drawn lighter (worked out, not marked) with a dot for the details', cls[0] && cls[1], JSON.stringify(cls));
    const det = await page.evaluate(() => document.querySelector('.v1277-ent').innerText);
    check('…and listed under Details this week with who it was with', /Horizons day program/.test(det) && /Maria Lopez/.test(det) && /D · Day program/.test(det), det.slice(0, 200));
    await run(page, ([c, d]) => { v1277New(c, d); }, [c0, D], 300);
    await page.fill('#acS', '17:00'); await page.fill('#acE', '19:00'); await page.fill('#acP', 'Aunt Rosa'); await page.selectOption('#acK', 'H');
    await page.click('#modal button:has-text("Log it")'); await page.waitForTimeout(400);
    const t2 = await rowText(page, 1, 0);
    check('a mark picked on the form wins over the place (Aunt Rosa, H home visit)', t2.slice(11, 13) === 'HH', t2);
    const w = await page.evaluate(() => { const x = WHEREABOUTS.find((w) => w.place === 'Aunt Rosa'); return [x.code, x.sheet, v1277DbNotes(x), x.notes]; });
    check('…kept as the entry’s mark: the notes stay clean on screen, the tag rides on the stored notes', w[0] === 'H' && w[1] === false && w[2] === '[code:H]' && w[3] === '', JSON.stringify(w));
    await page.click('button:has-text("Add details")'); await page.waitForTimeout(200);
    await cell(page, 1, 0, 4).click(); await page.waitForTimeout(400);
    const e = await page.evaluate(() => [el('mdTitle').textContent, el('acP').value]);
    check('Add details on an hour with an entry opens that entry', /Edit the entry/.test(e[0]) && e[1] === 'Horizons day program', JSON.stringify(e));
    await page.evaluate(() => closeAll()); await page.waitForTimeout(200);
    await cell(page, 2, 0, 8).click(); await page.waitForTimeout(400);
    const e2 = await page.evaluate(() => [el('mdTitle').textContent, el('acS').value, el('acE').value, el('acD').value, el('acC').value]);
    check('…on an empty hour opens a new entry for that person, day and hour (2 PM to 3 PM)', /Where were they/.test(e2[0]) && e2[1] === '14:00' && e2[2] === '15:00' && e2[4] === c0, JSON.stringify(e2));
    await page.evaluate(() => closeAll());
    const cal = await page.evaluate((d) => cxDayItems('calendar', d).filter((i) => i.k === 'where').map((i) => [i.title, i.cat]), D).catch(() => null);
    const cal2 = cal || await page.evaluate((d) => { state.calDay = d; go('calendar'); return document.querySelector('#view').innerText; }, D);
    check('the Calendar’s Where they were items name the mark', Array.isArray(cal) ? cal.some((x) => /Horizons day program/.test(x[0]) && x[1] === 'Day program') : /Day program/.test(cal2), JSON.stringify(cal || '').slice(0, 200));
    await ctx.close();
  });

  // ---------------- 4. print ----------------
  await section('4. print: Alta’s layout', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => go('acct'), null, 400);
    await drag(page, 1, 0, 0, 5);
    await page.evaluate(() => { window.__P = ''; printSheet = (h) => { window.__P = h; }; });
    await page.click('#view button:has-text("Print the sheet")'); await page.waitForTimeout(300);
    const P = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.__P; const pg = [...d.querySelectorAll('.v1277-p')];
      return { n: pg.length, homes: v1277Homes().filter((h) => v1277Clients(h).length).length, t: d.innerText, tables: pg[0] ? pg[0].querySelectorAll('table').length : 0,
        rows: pg[0] ? pg[0].querySelectorAll('table')[0].querySelectorAll('tr').length : 0, cells: pg[0] ? pg[0].querySelectorAll('table')[0].querySelectorAll('tr')[1].querySelectorAll('td.cd').length : 0,
        first: pg[0] ? [...pg[0].querySelectorAll('table')[0].querySelectorAll('tr')[1].querySelectorAll('td')].map((x) => x.textContent).join('|') : '', page: /size:letter portrait/.test(window.__P) }; });
    check('a page per care home (people listed by UCI), on letter paper', P.n >= P.homes && P.page, JSON.stringify([P.n, P.homes]));
    check('Alta’s heading, the care home, the week and the legend', /Weekly Resident Accountability/.test(P.t) && /Care home:/.test(P.t) && /Week:/.test(P.t) && /C= care home/.test(P.t) && /I=independent/.test(P.t), P.t.slice(0, 200));
    check('seven day tables, each a header and six rows of 24 hour boxes', P.tables === 7 && P.rows === 7 && P.cells === 24, JSON.stringify([P.tables, P.rows, P.cells]));
    check('the marks are in the boxes', /\|C\|C\|C\|C\|C\|C\|/.test(P.first), P.first);
    const many = await page.evaluate(() => { const c0 = CLIENTS[0]; for (let i = 0; i < 7; i++) CLIENTS.push(Object.assign({}, c0, { id: 'cx' + i, uci: String(4100000 + i) })); const h = v1277PrintHtml(c0.home, weekStart()); const d = document.createElement('div'); d.innerHTML = h; return [d.querySelectorAll('.v1277-p').length, v1277Clients(c0.home).length]; });
    check('more than six people in a home: another page, six a page', many[0] === Math.ceil(many[1] / 6), JSON.stringify(many));
    await ctx.close();
  });

  // ---------------- 5. File this week ----------------
  await section('5. File this week', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => go('acct'), null, 400);
    const c0 = await page.evaluate(() => document.querySelector('.v1277-day:first-child .v1277-row[data-cid]').dataset.cid);
    await drag(page, 1, 0, 0, 3);
    await page.click('#view button:has-text("File this week")'); await page.waitForTimeout(300);
    const m = await page.evaluate(() => [el('mdTitle').textContent, el('modal').innerText]);
    check('File this week says where: each person’s Daily Logs binder, Weekly Resident Accountability folder; only people with hours marked', /File this week/.test(m[0]) && /Daily Logs binder/.test(m[1]) && /Weekly Resident Accountability/.test(m[1]) && /1 person/.test(m[1]), m[1].slice(0, 200));
    await page.click('#v1277FileGo'); await page.waitForTimeout(400);
    const d = await page.evaluate((c) => { const x = DOCS.find((d) => d.cid === c && /^Weekly Resident Accountability — /.test(d.n)); const t = x && DOCTAG[c + '|' + x.n]; const f = x && FILED_DOCS[x.fid]; return [x && x.n, t, !!(f && /Weekly Resident Accountability/.test(f.html) && /C= care home/.test(f.html)), subsOf('Daily').includes('Weekly Resident Accountability')]; }, c0);
    check('…filed in that person’s Daily Logs binder, in the folder, as Alta’s sheet', d[0] && d[1] && d[1].b === 'Daily' && d[1].sb === 'Weekly Resident Accountability' && d[2], JSON.stringify(d));
    check('every client’s Daily Logs binder has the Weekly Resident Accountability folder', d[3]);
    await run(page, (c) => { openClient(c); v1271TabGo(c, 'Daily'); v1260FGo('client', c, 'Daily', 'Weekly Resident Accountability'); }, c0, 600);
    const v = await page.evaluate(() => document.querySelector('#view').innerText);
    check('…and it is there on the client’s Daily Logs tab', /Weekly Resident Accountability — /.test(v), v.slice(0, 200));
    await ctx.close();
  });

  // ---------------- 6. Consultant Hours ----------------
  await section('6. Consultant Hours (form 23) prints with the care home', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { openClient('c1'); v1271TabGo('c1', 'Behavioral'); v1260FGo('client', 'c1', 'Behavioral', 'Consultant Hours'); }, null, 700);
    const b = await page.evaluate(() => [!!el('v1277C23'), [...document.querySelectorAll('.v1271-ink a,.v1271-ink button')].map((x) => x.textContent.trim())]);
    check('the Consultant Hours folder: Print with the care home filled in, Alta’s PDF, upload and photo as before', b[0] && b[1].some((t) => /Alta’s PDF/.test(t)) && b[1].some((t) => /Upload the signed copy/.test(t)), JSON.stringify(b[1]));
    await page.evaluate(() => { window.__P = ''; printSheet = (h) => { window.__P = h; }; });
    await page.click('#v1277C23'); await page.waitForTimeout(250);
    const P = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.__P; return [d.innerText, client('c1').home, client('c1').uci]; });
    check('…the printout is form 23: the care home, Consultant Hours, the lines and both signatures', P[0].includes(P[1]) && /Consultant Hours/.test(P[0]) && /Type of Consultant/.test(P[0]) && /Total Time Spent/.test(P[0]) && /Consultant’s Signature/.test(P[0]) && /\(RSP\) Signature/.test(P[0]) && P[0].includes(P[2]), P[0].slice(0, 300));
    await run(page, () => v1260FGo('client', 'c1', 'Behavioral', 'Behavior Consultation Log'), null, 500);
    check('the Behavior Consultation Log folder is as before (Alta’s blank)', await page.evaluate(() => !el('v1277C23') && [...document.querySelectorAll('.v1271-ink a')].some((a) => /Print the blank form/.test(a.textContent))));
    await ctx.close();
  });

  // ---------------- 7. staff, family, phone ----------------
  await section('7. staff, family and a phone', async () => {
    let { ctx, page } = await demo('staff');
    await run(page, () => go('acct'), null, 400);
    const n = await page.evaluate(() => visibleClients().length);
    if (n) { await drag(page, 1, 0, 0, 2); check('staff mark hours too', (await sheetRows(page)).length === 1); } else check('staff mark hours too', true);
    await ctx.close();
    ({ ctx, page } = await demo('family'));
    await run(page, () => go('acct'), null, 400);
    check('families do not get the sheet', await page.evaluate(() => !document.querySelector('.v1277-sheet')));
    await ctx.close();
    ({ ctx, page } = await demo('director', { width: 390, height: 844 }));
    await run(page, () => go('acct'), null, 500);
    const m = await page.evaluate(() => { const s = document.querySelector('.v1277-scroll'); return [document.documentElement.scrollWidth, window.innerWidth, s.scrollWidth > s.clientWidth, document.querySelector('.v1277-c').getBoundingClientRect().height]; });
    check('a phone: the sheet scrolls sideways in its box, the page does not; hour boxes are 32 px', m[0] <= m[1] + 1 && m[2] && m[3] >= 32, JSON.stringify(m));
    await page.evaluate(() => { const b = document.querySelector('.v1277-day:first-child .v1277-row[data-cid] .v1277-c[data-s="1"]');   // a finger: pointer events of type touch, then the click
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })); b.click(); });
    await page.waitForTimeout(350);
    check('…a tap marks one hour', JSON.stringify((await sheetRows(page)).map((r) => r.slice(2, 5))) === JSON.stringify([['07:00', '08:00', 'C']]), JSON.stringify(await sheetRows(page)));
    await ctx.close();
  });

  // ---------------- 8. signed in ----------------
  await section('8. signed in: saved, back after a reload', async () => {
    const DIR = 'jordan@example.org';
    const store = makeStore({ np_demo_clients: [{ id: 'c-qa', uci: '4023180', home: 'Home A', since: '2024-01-01', age: 41 }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }, { key: 'onboard', value: { master: [], assign: {} } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2000 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200); };
    const login = async () => { await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
      if (await page.locator('#liPw').isVisible().catch(() => false)) { await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); } await ready(); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await login();
    await run(page, () => go('acct'), null, 500);
    await drag(page, 1, 0, 0, 3);
    await page.click('.v1277-code[data-pick="D"]'); await page.waitForTimeout(150);
    await drag(page, 1, 0, 2, 2);
    await run(page, () => { v1277New('c-qa', weekStart()); }, null, 300);
    await page.fill('#acS', '18:00'); await page.fill('#acE', '19:00'); await page.fill('#acP', 'Bay Dental'); await page.selectOption('#acK', 'C');
    await page.click('#modal button:has-text("Log it")'); await page.waitForTimeout(1500);
    const R = (store.T.np_demo_whereabouts || []).map((r) => [r.log_date, r.start_time, r.end_time, r.place, r.notes]).sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
    check('saved as whereabouts rows, one per run, the mark in the stored notes', JSON.stringify(R.map((r) => [r[1], r[2], r[4]])) === JSON.stringify([['06:00', '08:00', '[sheet:C]'], ['08:00', '09:00', '[sheet:D]'], ['09:00', '10:00', '[sheet:C]'], ['18:00', '19:00', '[code:C]']]), JSON.stringify(R));
    await page.reload({ waitUntil: 'load' }); await login();
    await run(page, () => go('acct'), null, 600);
    const t = await rowText(page, 1, 0);
    check('after a reload the sheet reads the same', t.slice(0, 4) === 'CCDC' && t[12] === 'C', t);
    const w = await page.evaluate(() => WHEREABOUTS.map((w) => [w.place, w.code, w.sheet, w.notes]).find((x) => x[0] === 'Bay Dental'));
    check('…the form’s entry keeps its mark, and its notes read clean', JSON.stringify(w) === JSON.stringify(['Bay Dental', 'C', false, '']), JSON.stringify(w));
    await page.click('.v1277-code[data-pick=""]'); await page.waitForTimeout(150);
    await drag(page, 1, 0, 0, 3); await page.waitForTimeout(1200);
    const R2 = (store.T.np_demo_whereabouts || []).map((r) => r.notes);
    check('clearing the hours deletes their rows (the form’s entry stays)', JSON.stringify(R2) === JSON.stringify(['[code:C]']), JSON.stringify(R2));
    await ctx.close();
  });

  check('no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n'));
  await env.close();
  process.exit(fail ? 1 : 0);
})();
