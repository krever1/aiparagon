// v12.83 tests for E-&-G-Home-Inc.html (#2, the care portal). Erica's notes on the Safety log and Add a section (Dec 18):
// 1. Logs due lists every log (Not scheduled for one with no frequency), full width at the top, each with Start and, opened,
//    Preview, ✎ Edit and ✕ Remove; the Digital inspections card is gone;
// 2. ✎ Edit log next to Log a drill and Add reading opens the form builder for that log; the card's columns follow its fields;
// 3. a fire drill or water reading row opens that entry (its fields, Comment, Edit, Print);
// 4. one Completed logs card: This week, This month, Pick dates inside it; what the period holds; Print this period and the
//    spreadsheet; All shown, a whole month and one at a time; a row opens the log; no Past logs by month or period card;
// 5. the built-in logs file to the Facility binder (a log saved as Daily is shown and filed as Facility);
// 6. Add notes: one form for notes, links and a table; a section made before opens in it; a bad link is refused;
//    directors on a client's Care tab still get Client log;
// 7. staff and family; a phone fits.
// Usage: node tests/portal-v1283.test.js [baseline.html]
const H = require('./lib/portal-harness');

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
    await page.evaluate(() => {
      window.print = () => { window.__printed = (window.__printed || 0) + 1; };
      const t = builtinLogEnsure('temps'), d = builtinLogEnsure('drills');
      const mk = (id, date, tid, title, resp) => ({ id, tid, title, date, at: '9:00 AM', by: 'Dana Ortiz', num: 1, den: 1, pct: 100, folder: 'Daily', responses: resp });
      const tr = [{ label: 'Home', v: 'Maple House' }, { label: 'Kitchen sink (°F)', v: '118', type: 'num' }];
      INSP_DONE.push(mk('q1', '2026-10-05', t.id, 'Water temperature log', tr), mk('q2', '2026-11-03', t.id, 'Water temperature log', tr), mk('q3', '2026-11-20', t.id, 'Water temperature log', tr),
        mk('q4', T, d.id, 'Fire drill log', [{ label: 'Home', v: 'Maple House' }, { label: 'Shift', v: 'Evening' }, { label: 'Evacuation time (minutes)', v: '3' }, { label: 'All residents accounted for', v: 'Yes' }, { label: 'Issues observed', v: 'Back door stuck' }]));
      FIREDRILLS.unshift({ date: T, time: '16:55', home: 'Maple House', shift: 'Evening', evac: '3', by: 'D.O.', wet: 0 });
      go('safety');
    });
    await page.waitForTimeout(400);
    return { ctx, page };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const picked = (page) => page.evaluate(() => [...V1260_LSEL].filter((id) => /^q\d$/.test(id)).sort());
  const modal = (page) => page.evaluate(() => el('modal').classList.contains('on') ? el('modal').innerText : '');

  // ---------------- 1. Logs due ----------------
  {
    const { ctx, page } = await demo('director');
    const D = await page.evaluate(() => {
      const c = el('v1260Due'), v = el('view'), dc = el('v1260Done');
      const vis = INSP_TEMPLATES.filter((t) => !hid('insp', String(t.id || t.name)));
      return { digital: /Digital inspections/.test(v.innerText), rows: c ? c.querySelectorAll('.v1283-due').length : 0, n: vis.length,
        notSched: c ? /Not scheduled/.test(c.innerText) : false, inGrid: !!(c && c.closest('.grid2')), before: !!(c && dc && (c.compareDocumentPosition(dc) & 4)),
        start: c ? c.querySelectorAll('.v1283-due button').length : 0 };
    });
    check('the Digital inspections card is gone', !D.digital);
    check('Logs due lists every log, full width, above Completed logs', D.rows === D.n && D.n >= 3 && !D.inGrid && D.before, JSON.stringify(D));
    check('...a log with no frequency says Not scheduled', D.notSched);
    const tid = await page.evaluate(() => INSP_TEMPLATES.find((t) => !t.builtin && !hid('insp', String(t.id))).id);
    await page.click(`#v1260Due .v1283-due:has(button[aria-label^="More for"]) >> nth=2 >> button.v1283-more`).catch(() => {});
    await run(page, (id) => { state.openInsp = ''; v1283DueToggle(id); }, tid);
    const A = await page.evaluate(() => { const a = document.querySelector('#v1260Due .v1283-acts'); return a ? [...a.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim(), shown: getComputedStyle(b).display !== 'none' })) : null; });
    check('opening a log shows Preview, ✎ Edit and ✕ Remove', A && A.map((x) => x.t).join('|') === 'Preview|✎ Edit|✕ Remove' && A.every((x) => x.shown), JSON.stringify(A));
    await page.click('#v1260Due .v1283-acts button:has-text("Edit")'); await page.waitForTimeout(300);
    check('...✎ Edit opens the form builder for that log', await page.evaluate((id) => !!el('v1260B') && getComputedStyle(el('v1260B')).display !== 'none' && (el('v1260B').querySelector('.v1260-ft') || {}).value === inspTpl(id).name, tid));
    await run(page, () => { closeAll(); v1260FBClose && v1260FBClose(); }).catch(() => {});
    await run(page, () => { const b = el('v1260B'); if (b) b.remove(); go('safety'); }, null, 300);
    await run(page, (id) => { state.openInsp = id; render(); }, tid);
    await page.click('#v1260Due .v1283-acts button:has-text("Preview")'); await page.waitForTimeout(300);
    check('...Preview opens the log on screen', await page.evaluate(() => typeof inspRun !== 'undefined' && !!inspRun && !!inspRun.preview));
    await run(page, () => { closeInspRunner(); go('safety'); }, null, 300);
    const n0 = await page.evaluate(() => INSP_TEMPLATES.length);
    await run(page, (id) => { state.openInsp = id; render(); }, tid);
    await page.click('#v1260Due .v1283-acts button:has-text("Remove")'); await page.waitForTimeout(300);
    check('...✕ Remove removes it', (await page.evaluate(() => INSP_TEMPLATES.length)) === n0 - 1 && (await page.evaluate((id) => !inspTpl(id), tid)));
    const sid = await page.evaluate(() => INSP_TEMPLATES.find((t) => t.builtin === 'drills').id);
    await page.click(`#v1260Due .v1283-due:has-text("Fire drill log") button:has-text("Start")`); await page.waitForTimeout(300);
    check('Start runs the log', await page.evaluate((id) => !!inspRun && inspRun.tid === id && !inspRun.preview, sid));
    await run(page, () => { closeInspRunner(); go('safety'); }, null, 300);
    await ctx.close();
  }

  // ---------------- 2, 3. the built-in logs' cards ----------------
  {
    const { ctx, page } = await demo('director');
    const B = await page.evaluate(() => [...document.querySelectorAll('#view .sec-head')].filter((h) => /Fire drill log|Water temperature log/.test(h.innerText)).map((h) => [...h.querySelectorAll('button')].map((b) => b.textContent.trim())));
    check('✎ Edit log sits next to Log a drill and Add reading', B.length === 2 && B[0].join('|') === '✎ Edit log|＋ Log a drill' && /✎ Edit log\|＋ Add reading/.test(B[1].join('|')), JSON.stringify(B));
    await page.click('#view .sec-head:has-text("Fire drill log") button:has-text("Edit log")'); await page.waitForTimeout(300);
    const E = await page.evaluate(() => ({ open: !!el('v1260B') && getComputedStyle(el('v1260B')).display !== 'none', name: (el('v1260B').querySelector('.v1260-ft') || {}).value, qs: [...el('v1260B').querySelectorAll('#v1260Qs .v1260-qt')].map((q) => q.value), pane: state.logPane }));
    check('...it opens the form builder on the fire drill log’s fields (and not the full log)', E.open && E.name === 'Fire drill log' && E.qs.includes('Shift') && !E.pane, JSON.stringify(E));
    await run(page, () => { const b = el('v1260B'); if (b) b.remove(); const t = INSP_TEMPLATES.find((x) => x.builtin === 'drills'); t.questions.find((q) => q.label === 'Shift').label = 'Shift worked'; t.questions = t.questions.filter((q) => !/^Evacuation/.test(q.label)); t.questions.push({ id: 'qx', label: 'Extinguisher checked', type: 'yn' }); go('safety'); }, null, 300);
    const H1 = await page.evaluate(() => { const tb = document.querySelector('#view .sec-head.soft-sage').closest('section').querySelector('table'); return [...tb.querySelectorAll('thead th')].map((t) => t.textContent.trim()); });
    check('the card’s columns follow the log’s fields (renamed, removed, added)', H1.includes('Shift worked') && !H1.some((h) => /Evacuation/.test(h)) && H1[0] === 'Date' && H1.includes('By'), JSON.stringify(H1));
    const cell = await page.evaluate(() => { const tb = document.querySelector('#view .sec-head.soft-sage').closest('section').querySelector('table'); const r = tb.querySelector('tbody tr'); return r ? [...r.querySelectorAll('td')].map((t) => t.innerText.trim()) : null; });
    check('...a drill run as a form fills its columns from what was answered', cell && cell.includes('Maple House') && cell.includes('Evening'), JSON.stringify(cell));
    await page.click('#view .sec-head.soft-sage >> xpath=ancestor::section >> tbody tr >> nth=0'); await page.waitForTimeout(300);
    let M = await modal(page);
    check('clicking a fire drill row opens it, with every field', /Fire drill/.test(M) && /Back door stuck/.test(M) && /Shift worked/.test(M) && /Comment/.test(M) && /Edit/.test(M) && /Print/.test(M), M.slice(0, 300));
    await page.click('#modal button:has-text("Print")'); await page.waitForTimeout(250);
    check('...Print prints that entry', await page.evaluate(() => window.__printed === 1 && /Back door stuck/.test(el('printArea').innerText)));
    await run(page, () => closeAll());
    await page.focus('#view .soft-blue >> xpath=ancestor::section >> tbody tr >> nth=0'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    M = await modal(page);
    check('a water reading row opens from the keyboard too, with its highest fixture reading', /Water temperature/.test(M) && /Highest fixture reading/.test(M), M.slice(0, 200));
    await page.click('#modal button:has-text("Edit")'); await page.waitForTimeout(300);
    check('...its Edit opens the reading to change', /Edit/.test(await modal(page)) && (await page.evaluate(() => !!document.querySelector('#modal input, #modal select'))));
    await run(page, () => closeAll());
    await ctx.close();
  }

  // ---------------- 4, 5. one Completed logs card ----------------
  {
    const { ctx, page } = await demo('director');
    const C = await page.evaluate(() => ({ per: !!el('v1272Per'), mo: !!el('v1262Months'), seg: !!document.querySelector('#v1260Done .v1260-rseg'), hdrSeg: !!document.querySelector('.page-hd .v1260-rseg'),
      title: el('v1260Done').querySelector('h2').textContent, sub: el('v1260Done').querySelector('.sub').innerText, btns: [...el('v1260Done').querySelectorAll('.card-h button')].map((b) => b.textContent.trim()) }));
    check('one card: no period card, no Past logs by month', !C.per && !C.mo, JSON.stringify(C));
    check('...This week, This month and Pick dates are in the Completed logs card, not the page header', C.seg && !C.hdrSeg, JSON.stringify(C));
    check('...it says what the period holds and has Print this period and the spreadsheet', C.title === 'Completed logs' && /finished log|fire drill/.test(C.sub) && C.btns.some((b) => /Print this period/.test(b)) && C.btns.some((b) => /Spreadsheet/.test(b)), JSON.stringify(C));
    const F = await page.evaluate(() => el('v1260Done').innerText);
    check('the built-in logs are filed to the Facility binder (one saved as Daily too)', /Facility binder \/ Fire Drills & Safety/.test(F) && !/Daily Logs binder/.test(F), F.slice(0, 400));
    check('...and their templates say so', await page.evaluate(() => INSP_TEMPLATES.filter((t) => t.builtin).every((t) => t.folder === 'Facility' && logSub(t))));
    await page.click('#v1260Done .v1260-rseg button:has-text("Pick dates")'); await page.waitForTimeout(250);
    await page.fill('#v1260Done .v1260-dates input[aria-label="From"]', '2026-10-01'); await page.dispatchEvent('#v1260Done .v1260-dates input[aria-label="From"]', 'change'); await page.waitForTimeout(250);
    const M = await page.evaluate(() => ({ heads: [...document.querySelectorAll('#v1260Done .v1283-moh b')].map((b) => b.textContent), boxes: document.querySelectorAll('#v1260Done [data-v1283mo]').length }));
    check('picking dates across months lists them under each month, each with its own box', M.heads[0] === 'December 2026' && M.heads.includes('November 2026') && M.heads.includes('October 2026') && M.boxes === M.heads.length, JSON.stringify(M));
    await page.check('#v1283All'); await page.waitForTimeout(250);
    check('All shown ticks every log in the period', JSON.stringify(await picked(page)) === '["q1","q2","q3","q4"]', JSON.stringify(await picked(page)));
    await page.click('#v1260LBar button:has-text("Print or save as PDF")'); await page.waitForTimeout(250);
    check('...and the bar prints them, each on its own page', await page.evaluate(() => el('printArea').querySelectorAll('.v1260-doc').length >= 4));
    await page.uncheck('#v1283All'); await page.waitForTimeout(250);
    check('...unticking clears them', (await picked(page)).length === 0);
    await page.check('#v1260Done [data-v1283mo="2026-11"]'); await page.waitForTimeout(250);
    check('a month’s box ticks that month’s logs', JSON.stringify(await picked(page)) === '["q2","q3"]', JSON.stringify(await picked(page)));
    const S = await page.evaluate(() => ({ all: el('v1283All').indeterminate, rows: [...document.querySelectorAll('#v1260Done input[data-id]')].filter((c) => c.checked).map((c) => c.dataset.id).sort().join() }));
    check('...All shown shows mixed, and the rows are ticked', S.all && S.rows === 'q2,q3', JSON.stringify(S));
    await run(page, () => { V1260_LSEL.clear(); render(); });
    await page.check('#v1260Done input[data-id="q1"]'); await page.waitForTimeout(200);
    check('one at a time still works, and its month box follows', JSON.stringify(await picked(page)) === '["q1"]' && (await page.evaluate(() => document.querySelector('#v1260Done [data-v1283mo="2026-10"]').checked)));
    await page.click('#v1260Done .v1283-lr:has(input[data-id="q4"]) .dt span'); await page.waitForTimeout(300);
    let W = await modal(page);
    check('clicking a finished log opens it with its answers', /Fire drill log/.test(W) && /All residents accounted for/.test(W) && /Back door stuck/.test(W) && /Facility binder/.test(W), W.slice(0, 300));
    check('...with Print, File and Delete for a director', /Print/.test(W) && /File/.test(W) && /Delete/.test(W));
    await run(page, () => closeAll());
    await page.click('#v1260Done .v1283-lr:has(input[data-id="q3"]) button:has-text("View")'); await page.waitForTimeout(300);
    check('...View opens the same window', /Water temperature log/.test(await modal(page)) && /Kitchen sink/.test(await modal(page)));
    await page.click('#modal button:has-text("Print")'); await page.waitForTimeout(250);
    check('...and Print in it prints the log', await page.evaluate(() => /Kitchen sink/.test(el('printArea').innerText)));
    await run(page, () => closeAll());
    await page.click('#v1260Done .v1260-rseg button:has-text("This week")'); await page.waitForTimeout(250);
    check('This week lists this week’s logs without month headings', await page.evaluate(() => document.querySelectorAll('#v1260Done .v1283-moh').length === 0 && !!document.querySelector('#v1260Done input[data-id="q4"]')));
    await ctx.close();
  }

  // ---------------- 6. Add notes ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => { go('home'); csAddMenu('home'); }, null, 300);
    check('Add notes opens one form straight away: title, notes, links, a table', await page.evaluate(() => /Add notes/.test(el('modal').innerText) && !!el('mxTitle') && !!el('mxText') && /Links/.test(el('modal').innerText) && /Add a table/.test(el('modal').innerText)));
    await page.fill('#mxTitle', 'Night shift'); await page.fill('#mxText', 'Check the back door.');
    await page.click('#modal button:has-text("Add a link")'); await page.fill('#v1283Mx .v1283-lk [data-k=t]', 'Safety'); await page.fill('#v1283Mx .v1283-lk [data-k=u]', 'safety');
    await page.click('#modal button:has-text("Add a link")'); await page.fill('#v1283Mx .v1283-lk:nth-of-type(2) [data-k=t]', 'Regional center'); await page.fill('#v1283Mx .v1283-lk:nth-of-type(2) [data-k=u]', 'javascript:alert(1)');
    await page.click('#modal button:has-text("Add it")'); await page.waitForTimeout(250);
    check('a link that is neither a web address nor a portal page is refused', /isn’t a web address/.test(await page.evaluate(() => el('toastTxt').textContent)) && (await page.evaluate(() => el('modal').classList.contains('on'))));
    await page.fill('#v1283Mx .v1283-lk:nth-of-type(2) [data-k=u]', 'www.altaregional.org');
    await page.click('#modal button:has-text("Add a table")'); await page.fill('#v1283Mx [data-cell="0"]', 'Dr. Chen'); await page.fill('#v1283Mx [data-cell="1"]', '916-555-0142');
    await page.click('#modal button:has-text("Add a column")'); await page.fill('#v1283Mx [data-col="2"]', 'Notes');
    await page.click('#modal button:has-text("Add it")'); await page.waitForTimeout(300);
    const S = await page.evaluate(() => { const s = laySections('home').find((x) => x.title === 'Night shift'); const c = s && document.querySelector(`[data-lid="cs-${s.id}"]`); return { s, txt: c ? c.textContent : '', web: c ? [...c.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [] }; });
    check('...it saves one section with the notes, both links and the table', S.s && S.s.type === 'mix' && /Check the back door/.test(S.txt) && /Safety/.test(S.txt) && /Regional center/.test(S.txt) && /Dr\. Chen/.test(S.txt) && /Notes/.test(S.txt) && S.web.includes('https://www.altaregional.org'), JSON.stringify(S).slice(0, 400));
    const id = S.s && S.s.id;
    await run(page, (i) => csEdit('home', i), id);
    check('✎ opens the same form with what was saved', await page.evaluate(() => el('mxTitle').value === 'Night shift' && document.querySelectorAll('#v1283Mx .v1283-lk').length === 2 && document.querySelectorAll('#v1283Mx [data-col]').length === 3));
    await page.click('#modal button[aria-label="Remove column 3"]'); await page.click('#modal button:has-text("Save")'); await page.waitForTimeout(250);
    check('...a column removed is saved', await page.evaluate((i) => laySections('home').find((x) => x.id === i).data.cols.join() === 'Name,Details', id));
    await run(page, () => { const L = laySections('home'); laySaveSections('home', L.concat([{ id: 'old1', type: 'links', title: 'Old links', data: { items: [{ t: 'Tasks', u: 'tasks' }] } }])); render(); csEdit('home', 'old1'); }, null, 300);
    check('a quick links section made before opens in the same form', await page.evaluate(() => !!el('mxTitle') && el('mxTitle').value === 'Old links' && document.querySelectorAll('#v1283Mx .v1283-lk').length === 1));
    await page.fill('#mxText', 'Now with notes'); await page.click('#modal button:has-text("Save")'); await page.waitForTimeout(250);
    check('...and saves as one section with its links kept', await page.evaluate(() => { const s = laySections('home').find((x) => x.id === 'old1'); return s.type === 'mix' && s.data.items.length === 1 && s.data.text === 'Now with notes'; }));
    await run(page, () => { go('clients'); state.client = CLIENTS[0].id; state.tab = 'care'; render(); csAddMenu('client-care'); }, null, 300);
    const T2 = await page.evaluate(() => [...document.querySelectorAll('#modal .checkrow b')].map((b) => b.textContent));
    check('on a client’s Care tab a director picks Add notes or Client log', T2.join('|') === '✎ Add notes|▤ Client log', JSON.stringify(T2));
    await run(page, () => closeAll());
    const tile = await page.evaluate(() => { pageEdit && pageEdit(); render(); const t = document.querySelector('.as-tile, [class*="as-"] b'); return document.body.innerText.includes('Add notes') && !document.body.innerText.includes('Add a section'); });
    check('the edit-mode tile says Add notes', tile);
    await ctx.close();
  }

  // ---------------- 7. staff, family, phone ----------------
  {
    const s = await demo('staff');
    const R = await s.page.evaluate(() => ({ edit: /Edit log/.test(el('view').innerText), start: document.querySelectorAll('#v1260Due .v1283-due button').length > 0, rm: (() => { state.openInsp = INSP_TEMPLATES[0].id; render(); const a = document.querySelector('#v1260Due .v1283-acts'); return a ? a.innerText : ''; })() }));
    check('staff: no Edit log, Start and Preview but no Edit or Remove', !R.edit && R.start && /Preview/.test(R.rm) && !/Edit|Remove/.test(R.rm), JSON.stringify(R));
    await s.ctx.close();
    const f = await demo('family');
    check('family members can’t start logs or tick them', await f.page.evaluate(() => !document.querySelector('#v1260Due button[onclick^="startInspection"]') && !document.querySelector('#v1260Done input[type=checkbox]')));
    await f.ctx.close();
    const p = await demo('director', { width: 390, height: 844 });
    await run(p.page, () => { state.safeRange = 'range'; state.safeFrom = '2026-10-01'; render(); });
    const W = await p.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
    check('on a phone the Safety log fits', W.sw <= W.w + 1, JSON.stringify(W));
    await run(p.p ? p.p : p.page, () => { go('home'); csAddMenu('home'); csAddMenu; v1283MxDo('al'); v1283MxDo('at'); }, null, 300);
    const W2 = await p.page.evaluate(() => { const m = document.querySelector('#modal .md, #modal > div'); return { sw: document.documentElement.scrollWidth, w: innerWidth }; });
    check('on a phone the Add notes form fits', W2.sw <= W2.w + 1, JSON.stringify(W2));
    await p.ctx.close();
  }

  if (errors.length) console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  '));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n  ' + failures.join('\n  '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
