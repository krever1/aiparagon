// v12.72 tests for E-&-G-Home-Inc.html (#2, the care portal). Ezra's meeting notes of Dec 14, phase 2:
// 1. the Safety log: any period (Pick dates with Last 3 months, This year, Last year, Last 3 years), a card that says what
//    the period holds, Print this period (one packet: drills, water readings, signed paper logs, every finished log) and
//    a spreadsheet of it (.xlsx: a summary, drills, water readings, a sheet per log with a column per line), opened here
//    by a real spreadsheet library; the full drill or reading log follows the period; families get no print or download;
// 2. documents by date: a date filter on the Documents page and on a client's binder tabs, Pick all shown (every page),
//    and List as spreadsheet for what is picked;
// 3. signed in: every reading of the last 13 months is read (more than 1000 rows, a page at a time), and an older period
//    reads the rest back (3 years and more), with nothing read twice;
// 4. a phone: the period card, the quick picks and the date filter fit.
// Usage: node tests/portal-v1272.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
// open the .xlsx the page made with openpyxl (a real reader), and say what each sheet holds
function readXlsx(b64) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v1272-')), f = path.join(dir, 'out.xlsx');
  fs.writeFileSync(f, Buffer.from(b64, 'base64'));
  const py = 'import sys,json,openpyxl\nwb=openpyxl.load_workbook(sys.argv[1])\nprint(json.dumps({ws.title:{"rows":[[c for c in r] for r in ws.iter_rows(values_only=True)],"bold":bool(ws["A1"].font.b),"frozen":ws.freeze_panes} for ws in wb.worksheets},default=str))';
  try { return JSON.parse(execFileSync('python3', ['-I', '-c', py, f], { encoding: 'utf8' })); } catch (e) { return { error: String(e.stderr || e.message).slice(0, 300) }; }
}
const xlsxB64 = (page, fn) => page.evaluate(async (src) => {
  const sheets = (0, eval)('(' + src + ')')(); const out = await v1272XlsxBlob(sheets);
  const buf = new Uint8Array(await out.blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s);
}, fn.toString());

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  async function demo(role, viewport) {
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 2200 }, bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  /* made-up logs across three years: drills, readings and finished logs of one inspection, at fixed days back */
  const seed = () => {
    const back = (n) => iso(addDays(TODAY, -n));
    FIREDRILLS.length = 0; WATERTEMP.length = 0; INSP_DONE.length = 0; SIGNED_LOGS.length = 0;
    [[1, 'Home A'], [40, 'Home B'], [500, 'Home A'], [1000, 'Home B']].forEach(([n, h], i) => FIREDRILLS.push({ date: back(n), time: '10:00', home: h, shift: 'Day', evac: '2 min', by: 'QA', notes: i === 0 ? 'Everyone out fast' : '' }));
    [[1, 118], [3, 124], [45, 116], [600, 119.5]].forEach(([n, t]) => WATERTEMP.push({ date: back(n), home: 'Home A', temp: t, fridge: 38, freezer: 0, by: 'QA' }));
    const t = INSP_TEMPLATES.find((x) => !x.builtin) || INSP_TEMPLATES[0];
    [[0, 'a'], [20, 'b'], [700, 'c']].forEach(([n, k]) => INSP_DONE.push({ id: 'qa-' + k, tid: t.id, title: t.name, folder: 'Facility', num: 4, den: 5, pct: 80, by: 'QA ' + k, at: 'Dec 1, 9:05 AM', date: back(n),
      responses: [{ label: 'Exits clear', v: 'Yes', type: 'yn' }, { label: 'Extinguisher pressure', v: '150', type: 'num', note: 'In the green' }] }));
    SIGNED_LOGS.push({ id: 'sl1', kind: 'drills', name: 'Fire drill log', home: 'Home A', from: back(10), to: back(4), by: 'QA', signed: true, note: '' });
    return { t: t.name };
  };

  // ---------------- 1. the Safety log: any period, print it, download it ----------------
  {
    const { ctx, page } = await demo('director');
    const S = await page.evaluate(seed);
    await run(page, () => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; go('safety'); }, null, 300);
    const W = await page.evaluate(() => ({ card: !!el('v1272Per'), h: (document.querySelector('#v1272Per h2') || {}).textContent, sub: (document.querySelector('#v1272Per .sub') || {}).textContent,
      keep: (document.querySelector('#v1272Per .v1272-keep') || {}).textContent, quick: document.querySelectorAll('.v1272-quick button').length }));
    check('Safety log: a card says what this week holds', W.card && /this week/.test(W.h) && /fire drill/.test(W.sub) && /water reading/.test(W.sub), JSON.stringify(W));
    check('…and that every log is kept for at least 3 years', /at least 3 years/.test(W.keep), W.keep);
    check('…the quick picks show only once Pick dates is on', W.quick === 0);
    await page.click('#view .v1260-rseg button:has-text("Pick dates")'); await page.waitForTimeout(250);
    const Q = await page.evaluate(() => [...document.querySelectorAll('.v1272-quick button')].map((b) => b.textContent.trim()));
    check('Pick dates offers Last 3 months, This year, Last year and Last 3 years', JSON.stringify(Q) === JSON.stringify(['Last 3 months', 'This year', 'Last year', 'Last 3 years']), JSON.stringify(Q));
    await page.click('.v1272-quick button:has-text("Last 3 years")'); await page.waitForTimeout(300);
    const P3 = await page.evaluate(() => { const P = v1272Period(); return { a: P.a, b: P.b, d: P.drills.length, t: P.temps.length, l: P.done.length, s: P.signed.length,
      want: iso(new Date(TODAY.getFullYear() - 3, TODAY.getMonth(), TODAY.getDate(), 12)), T, on: document.querySelector('.v1272-quick button.on').textContent,
      from: document.querySelector('.v1272-dates input[aria-label="From"]').value, sub: document.querySelector('#v1272Per .sub').textContent }; });
    check('Last 3 years: from three years ago to today, the dates show in the boxes, the pick is marked', P3.a === P3.want && P3.b === P3.T && P3.from === P3.want && P3.on === 'Last 3 years', JSON.stringify(P3));
    check('…and the period holds every drill, reading and log of those years', P3.d === 4 && P3.t === 4 && P3.l === 3 && P3.s === 1 && /^4 fire drills · 4 water readings · 3 finished logs · 1 signed paper log$/.test(P3.sub), JSON.stringify(P3));
    await page.click('.v1272-quick button:has-text("Last 3 months")'); await page.waitForTimeout(300);
    const P1 = await page.evaluate(() => { const P = v1272Period(); return { d: P.drills.length, t: P.temps.length, l: P.done.length, done: [...document.querySelectorAll('#v1260Done .v1260-lr b')].length }; });
    check('Last 3 months: only the drills, readings and logs of those months; Completed logs follows', P1.d === 2 && P1.t === 3 && P1.l === 2 && P1.done === 2, JSON.stringify(P1));
    await page.click('#v1272Per button:has-text("Print this period")'); await page.waitForTimeout(400);
    const PR = await page.evaluate(() => { const p = el('printArea'); return { n: window.__printed, h: [...p.querySelectorAll('h2')].map((x) => x.textContent), toc: p.querySelectorAll('.v1260-toc li').length,
      rows: p.querySelectorAll('.v1260-doc table tbody tr').length, note: /Everyone out fast/.test(p.innerHTML), old: /Home B/.test(p.querySelector('.v1260-doc').innerHTML) }; });
    check('Print this period: one printout, a contents page, then drills, water readings, signed logs and each finished log', PR.n === 1 && PR.h[0] === 'Safety logs' && PR.h.includes('Fire drills') && PR.h.includes('Water temperatures') && PR.h.includes('Signed paper logs') && PR.h.filter((x) => x === S.t).length === 2 && PR.toc === 5, JSON.stringify(PR));
    check('…with each drill’s notes, and nothing from outside the period', PR.note && PR.rows >= 5, JSON.stringify(PR));
    check('…and the change log says so', await page.evaluate(() => AUDIT.some((a) => a.act === 'Printed safety logs')));
    await page.evaluate(() => { window.__v1272Xlsx = null; }); await page.click('#v1272Per button:has-text("Spreadsheet")'); await page.waitForTimeout(800);
    const X = await page.evaluate(() => window.__v1272Xlsx);
    check('Spreadsheet: a .xlsx named for the period, with a summary, drills, water readings, the log and signed logs', X && /^Safety logs \d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}\.xlsx$/.test(X.name) && JSON.stringify(X.sheets.map((s) => s.name)) === JSON.stringify(['Summary', 'Fire drills', 'Water temperatures', S.t.slice(0, 31), 'Signed paper logs']), JSON.stringify(X && X.sheets.map((s) => s.name)));
    const R = readXlsx(await xlsxB64(page, () => v1272Sheets(v1272Period())));
    check('…a spreadsheet program opens it (openpyxl reads every sheet)', !R.error && Object.keys(R).length === 5, R.error || Object.keys(R).join(','));
    const wt = R['Water temperatures'] || { rows: [] }, lg = R[S.t.slice(0, 31)] || { rows: [] };
    check('…bold, frozen headers; temperatures are numbers, not text', wt.bold && wt.frozen === 'A2' && JSON.stringify(wt.rows[0]) === JSON.stringify(['Date', 'Home', 'Fixtures °F', 'Fridge °F', 'Freezer °F', 'Result', 'Recorded by', 'Comment']) && wt.rows.slice(1).every((r) => typeof r[2] === 'number' && typeof r[3] === 'number'), JSON.stringify(wt.rows.slice(0, 2)));
    check('…a finished log gets a column per line, notes kept, the percent as a number', JSON.stringify(lg.rows[0]) === JSON.stringify(['Date', 'Time', 'Completed by', 'Score', 'Percent', 'Exits clear', 'Extinguisher pressure']) && lg.rows.length === 3 && lg.rows[1][3] === '4/5' && lg.rows[1][4] === 0.8 && lg.rows[1][6] === '150 · Note: In the green', JSON.stringify(lg.rows));
    // a name that breaks a sheet name, and two logs with the same first 31 letters
    const N = await page.evaluate(() => v1272SheetNames([{ name: 'Fire: drills / [Home A]?' }, { name: 'A very long inspection name that keeps going on' }, { name: 'A very long inspection name that keeps going on and on' }, { name: "'quoted'" }]));
    check('…sheet names are made safe and kept apart', JSON.stringify(N) === JSON.stringify(['Fire- drills - -Home A--', 'A very long inspection name tha', 'A very long inspection name t 2', 'quoted']), JSON.stringify(N));
    const R2 = readXlsx(await xlsxB64(page, () => [{ name: 'Odd', rows: [['A', 'B'], ['<b>&"x"</b>', '=1+1'], ['line\u0001break', 12.5], [null, '']] }]));
    check('…odd text survives as text: tags, ampersands, a leading equals sign, control characters', !R2.error && JSON.stringify(R2.Odd.rows) === JSON.stringify([['A', 'B'], ['<b>&"x"</b>', '=1+1'], ['linebreak', 12.5]]), JSON.stringify(R2));
    // the full log follows the period
    await page.click('.v1272-quick button:has-text("Last 3 months")'); await page.waitForTimeout(200);
    await run(page, () => logOpen('drills'), null, 300);
    const LP = await page.evaluate(() => ({ n: document.querySelectorAll('#logPane .lrow').length, p: (document.querySelector('#logPane .sec-head p') || {}).textContent }));
    check('the full fire drill log lists the period’s drills and says so', LP.n === 2 && /^Entries between/.test(LP.p), JSON.stringify(LP));
    await run(page, () => { state.safeRange = ''; render(); }, null, 200);
    const WK = await page.evaluate(() => document.querySelectorAll('#logPane .lrow').length);
    check('…and this week’s, when the period is this week', WK === 1, String(WK));
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('family');
    await page.evaluate(seed); await run(page, () => go('safety'), null, 300);
    const F = await page.evaluate(() => ({ v: state.view, btn: !!document.querySelector('#v1272Per button') }));
    check('families: no print or download on the Safety log', F.v !== 'safety' || !F.btn, JSON.stringify(F));
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('staff');
    await page.evaluate(seed); await run(page, () => go('safety'), null, 300);
    check('staff: can print the period and download it', await page.evaluate(() => !!document.querySelector('#v1272Per button') && /Print this period/.test(el('v1272Per').textContent)));
    await ctx.close();
  }

  // ---------------- 2. documents by date ----------------
  {
    const { ctx, page } = await demo('director');
    await page.evaluate(() => { const L = (COMPLETED.Facility = COMPLETED.Facility || []); L.length = 0;
      for (let i = 0; i < 24; i++) L.push({ n: 'Old walk-through ' + (i + 1) + '.pdf', sub: 'Uploaded · QA', at: iso(addDays(TODAY, -400 - i)), sb: 'Licensing' });
      for (let i = 0; i < 3; i++) L.push({ n: 'This month ' + (i + 1) + '.pdf', sub: 'Uploaded · QA', at: T, sb: 'Licensing' }); });
    await run(page, () => { go('templates'); state.openBinder = 'Facility'; render(); }, null, 300);
    const D0 = await page.evaluate(() => ({ sel: !!el('v1272DD'), opts: [...el('v1272DD').options].map((o) => o.textContent), rows: document.querySelectorAll('#view .v1257-dr').length, all: !!document.querySelector('.v1272-all') }));
    check('Documents: a binder’s page has a date filter, Any date to Pick dates', D0.sel && JSON.stringify(D0.opts) === JSON.stringify(['Any date', 'This week', 'This month', 'Last 3 months', 'This year', 'Last year', 'Pick dates']) && !D0.all, JSON.stringify(D0));
    await page.selectOption('#v1272DD', 'month'); await page.waitForTimeout(300);
    const D1 = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#view .v1257-dr strong')].map((x) => x.textContent.trim()), note: (document.querySelector('#view .v1257-tbl .sub') || {}).textContent, focus: document.activeElement && document.activeElement.id, all: (document.querySelector('.v1272-all') || {}).textContent }));
    check('This month: only this month’s documents, and the table says so', D1.rows.length === 3 && D1.rows.every((x) => /^This month/.test(x)) && /^Filed this month/.test(D1.note), JSON.stringify(D1));
    check('…the filter keeps the focus, and offers Pick all 3 shown', D1.focus === 'v1272DD' && /Pick all 3 shown/.test(D1.all), JSON.stringify(D1));
    await page.selectOption('#v1272DD', 'lastyear'); await page.waitForTimeout(300);
    const ly = await page.evaluate(() => { const y = TODAY.getFullYear() - 1; return { want: COMPLETED.Facility.filter((x) => x.at.startsWith(String(y))).length, all: (document.querySelector('.v1272-all') || {}).textContent }; });
    await page.click('.v1272-all'); await page.waitForTimeout(250);
    const D2 = await page.evaluate(() => ({ n: V1257_SEL.size, bar: (el('v1257Bar') || {}).textContent, page: document.querySelectorAll('#view .v1257-dr').length }));
    check('Last year: Pick all shown picks every one of them, past the first page', ly.want > 10 && D2.n === ly.want && D2.page < ly.want && new RegExp(ly.want + ' documents picked').test(D2.bar), JSON.stringify([ly, D2]));
    check('…and the bar offers List as spreadsheet', /List as spreadsheet/.test(D2.bar));
    await page.evaluate(() => { window.__v1272Xlsx = null; }); await page.click('#v1257Bar button:has-text("List as spreadsheet")'); await page.waitForTimeout(700);
    const L1 = await page.evaluate(() => window.__v1272Xlsx);
    check('…the list: a row per document with where it is, its type and its date', L1 && L1.sheets[0].rows.length === ly.want + 1 && JSON.stringify(L1.sheets[0].rows[0]) === JSON.stringify(['Document', 'Where', 'Type', 'Filed', 'Filed by', 'Signed by', 'Signed']) && L1.sheets[0].rows.slice(1).every((r) => /Facility binder \/ Licensing/.test(r[1]) && /^\d{4}-/.test(r[3]) && r[4] === 'QA'), JSON.stringify(L1 && L1.sheets[0].rows.slice(0, 2)));
    await run(page, () => V1257_SEL.clear(), null, 0);
    await page.selectOption('#v1272DD', 'range'); await page.waitForTimeout(250);
    const pr = await page.evaluate(() => [...document.querySelectorAll('.v1272-df input[type=date]')].map((i) => i.value));
    await page.fill('.v1272-df input[aria-label="From"]', await page.evaluate(() => iso(addDays(TODAY, -402)))); await page.dispatchEvent('.v1272-df input[aria-label="From"]', 'change'); await page.waitForTimeout(250);
    await page.fill('.v1272-df input[aria-label="To"]', await page.evaluate(() => iso(addDays(TODAY, -400)))); await page.dispatchEvent('.v1272-df input[aria-label="To"]', 'change'); await page.waitForTimeout(250);
    const D3 = await page.evaluate(() => [...document.querySelectorAll('#view .v1257-dr strong')].map((x) => x.textContent.trim()));
    check('Pick dates: two date boxes (the last 30 days to start), and only the documents between them', pr.length === 2 && D3.length === 3 && D3.every((x) => /^Old walk-through [123]\.pdf/.test(x)), JSON.stringify([pr, D3]));
    await run(page, () => go('templates'), null, 250);
    check('…leaving Documents clears the filter', await page.evaluate(() => !state.docDate.r && el('v1272DD').value === ''));
    // a client's binder tab
    const cid = await page.evaluate(() => { const c = visibleClients()[0];
      [['Lab old.pdf', -900], ['Lab new.pdf', 0], ['Lab new 2.pdf', -3]].forEach(([n, d], i) => { DOCS.push({ id: 'qa-d' + i, cid: c.id, n, cat: 'General', by: 'QA', at: iso(addDays(TODAY, d)), s: '8 KB' }); DOCTAG[n] = { b: 'Medical', sb: 'Lab Works' }; });
      openClient(c.id, 'documents'); v1271TabGo(c.id, 'Medical'); return c.id; });
    await page.waitForTimeout(250);
    check('a client’s binder tab has the same date filter', await page.evaluate(() => !!el('v1272FD')));
    await page.selectOption('#v1272FD', 'month'); await page.waitForTimeout(300);
    const C1 = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#view .v1260-dr strong')].map((x) => x.textContent.trim()), head: !!document.querySelector('#view .v1260-th .v1256-ck') }));
    check('…This month: the client’s documents of this month only, and a tick box to pick them all', C1.rows.length >= 1 && C1.rows.every((x) => !/Lab old/.test(x)) && C1.rows.some((x) => /Lab new/.test(x)) && C1.head, JSON.stringify(C1));
    await page.click('#view .v1260-th .v1256-ck'); await page.waitForTimeout(250);
    const C2 = await page.evaluate((cid) => ({ n: V1260_DSEL.size, old: V1260_DSEL.has(cid + '|Lab old.pdf'), bar: (el('v1260DBar') || {}).textContent }), cid);
    check('…the tick picks every one shown and none outside the period; the bar lists them as a spreadsheet', C2.n === C1.rows.length && !C2.old && /List as spreadsheet/.test(C2.bar), JSON.stringify(C2));
    await page.evaluate(() => { window.__v1272Xlsx = null; }); await page.click('#v1260DBar button:has-text("List as spreadsheet")'); await page.waitForTimeout(700);
    const L2 = await page.evaluate(() => window.__v1272Xlsx);
    check('…the client’s list names their binder and folder', L2 && L2.sheets[0].rows.length === C2.n + 1 && L2.sheets[0].rows.slice(1).every((r) => /Medical binder/.test(r[1])), JSON.stringify(L2 && L2.sheets[0].rows));
    await page.selectOption('#v1272FD', 'lastyear'); await page.waitForTimeout(250);
    check('…a period with nothing in it says so', await page.evaluate(() => /Nothing here was filed last year/.test(el('view').innerText)));
    await ctx.close();
  }
  {
    // v12.73: plain staff no longer see a client's Medical binder; a nurse (staff access plus Medical) does
    const { ctx, page } = await demo('staff');
    await page.evaluate(() => { LEVELS[meSid()] = 'nurse'; const c = visibleClients()[0]; DOCS.push({ id: 'qa-s', cid: c.id, n: 'Lab staff.pdf', cat: 'General', by: 'QA', at: T, s: '8 KB' }); DOCTAG['Lab staff.pdf'] = { b: 'Medical', sb: 'Lab Works' }; openClient(c.id, 'documents'); v1271TabGo(c.id, 'Medical'); });
    await page.waitForTimeout(250);
    const SF = await page.evaluate(() => { const s = el('v1272FD'); if (!s) return { s: false }; s.value = 'year'; s.dispatchEvent(new Event('change'));
      return { s: true, rows: document.querySelectorAll('#view .v1260-dr').length, all: !!document.querySelector('.v1272-all'), head: !!document.querySelector('#view .v1260-th .v1256-ck') }; });
    check('staff: a client’s binder tab has the date filter, with nothing to pick (they don’t change a client’s documents)', SF.s && SF.rows >= 1 && !SF.all && !SF.head, JSON.stringify(SF));
    await ctx.close();
  }

  // ---------------- 3. signed in: every reading of 13 months, then three years back on request ----------------
  {
    const DIR = 'jordan@example.org';
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
    const temps = []; let id = 1;
    for (let n = 0; n < 390; n++) ['Home A', 'Home B', 'Home C'].forEach((h) => temps.push({ id: id++, reading_date: day(n), home: h, temp: 110 + (n % 9), recorded_by: 'QA', wet: 0 }));   // 1170 rows in 13 months
    for (let n = 420; n < 1100; n += 10) temps.push({ id: id++, reading_date: day(n), home: 'Home A', temp: 115, recorded_by: 'QA', wet: 0 });   // 68 older ones
    const drills = [{ id: 1, drill_date: day(3), drill_time: '10:00', home: 'Home A', shift: 'Day', evac: '2 min', conducted_by: 'QA' }, { id: 2, drill_date: day(800), drill_time: '10:00', home: 'Home B', shift: 'Day', evac: '3 min', conducted_by: 'QA' }];
    const insps = [{ id: 'tpl-qa', kind: 'template', template_id: 'tpl-qa', title: 'QA walk-through', folder: 'Facility', questions: [{ q: 'Exits clear', type: 'yn' }], per_week: 1, created_at: day(900) + 'T09:00:00Z' },
      { id: 'run-new', kind: 'completed', template_id: 'tpl-qa', title: 'QA walk-through', folder: 'Facility', score_num: 1, score_den: 1, responses: [{ label: 'Exits clear', v: 'Yes' }], created_by: 'QA', created_at: day(5) + 'T09:00:00Z' },
      { id: 'run-old', kind: 'completed', template_id: 'tpl-qa', title: 'QA walk-through', folder: 'Facility', score_num: 0, score_den: 1, responses: [{ label: 'Exits clear', v: 'No' }], created_by: 'QA', created_at: day(700) + 'T09:00:00Z' }];
    const store = makeStore({ np_demo_water_temps: temps, np_demo_fire_drills: drills, np_demo_inspections: insps });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200);
    const A = await page.evaluate(() => ({ t: WATERTEMP.length, d: FIREDRILLS.length, done: INSP_DONE.map((x) => x.id), floor: V1272.floor, f0: v1272Floor0(), tpl: !!inspTpl('tpl-qa') }));
    check('signed in: every reading of the last 13 months is read, past the first 1000 rows', A.t === 1170, JSON.stringify(A));
    check('…the drills and finished logs of those months, and every log form however old', A.d === 1 && JSON.stringify(A.done) === '["run-new"]' && A.tpl && A.floor === A.f0, JSON.stringify(A));
    await run(page, () => { go('safety'); v1272Quick('3y'); }, null, 2500);
    const B = await page.evaluate(() => ({ t: WATERTEMP.length, d: FIREDRILLS.length, done: INSP_DONE.map((x) => x.id).sort(), floor: V1272.floor, want: v1272QuickRange('3y')[0],
      ids: new Set(WATERTEMP.map((w) => w.dbId)).size, sub: el('v1272Per').querySelector('.sub').textContent, keep: el('v1272Per').querySelector('.v1272-keep').textContent }));
    const older = temps.filter((r) => r.reading_date >= B.want).length;
    check('signed in: Last 3 years reads the older readings, drills and logs back', B.t === older && B.d === 2 && JSON.stringify(B.done) === '["run-new","run-old"]' && B.floor === B.want, JSON.stringify(B) + ' want ' + older);
    check('…with nothing read twice', B.ids === B.t, B.ids + ' of ' + B.t);
    check('…the card counts them and no longer says it is reading', new RegExp(older + ' water readings').test(B.sub) && /at least 3 years/.test(B.keep), JSON.stringify(B));
    await run(page, () => v1272Quick('year'), null, 600);
    check('…a shorter period after it reads nothing more', await page.evaluate(() => V1272.floor === v1272QuickRange('3y')[0] && !V1272.busy));
    await page.evaluate(() => { window.__v1272Xlsx = null; return v1272Quick('3y'); }); await page.waitForTimeout(300);
    await page.click('#v1272Per button:has-text("Spreadsheet")'); await page.waitForTimeout(1500);
    const X = await page.evaluate(() => window.__v1272Xlsx && window.__v1272Xlsx.sheets.map((s) => s.name + ':' + (s.rows.length - 1)));
    check('…and three years of readings download as one spreadsheet', X && X.includes('Water temperatures:' + older) && X.includes('Fire drills:2') && X.includes('QA walk-through:2'), JSON.stringify(X));
    await ctx.close();
  }

  // ---------------- 4. a phone ----------------
  {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await page.evaluate(seed); await run(page, () => { go('safety'); state.safeRange = 'range'; render(); }, null, 300);
    const P = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, card: el('v1272Per').getBoundingClientRect().right, q: [...document.querySelectorAll('.v1272-quick button')].every((b) => b.getBoundingClientRect().height >= 32 && b.getBoundingClientRect().right <= 390) }));
    check('phone: the Safety log period card and quick picks fit, with tap-sized picks', P.w <= 390 && P.card <= 390 && P.q, JSON.stringify(P));
    await run(page, () => { go('templates'); state.openBinder = 'Facility'; render(); }, null, 300);
    await page.selectOption('#v1272DD', 'range'); await page.waitForTimeout(250);
    const D = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, r: Math.max(...[...document.querySelectorAll('.v1272-df > *')].map((x) => x.getBoundingClientRect().right)) }));
    check('phone: the date filter with its two dates fits', D.w <= 390 && D.r <= 390, JSON.stringify(D));
    await ctx.close();
  }

  const real = errors.filter((e) => !/favicon|net::ERR|Failed to load resource/.test(e));
  check('no page errors', !real.length, real.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
