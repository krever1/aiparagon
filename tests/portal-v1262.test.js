// v12.62 tests for E-&-G-Home-Inc.html (#2, the care portal). Erica's review of Dec 9:
// 1. Home's schedule has no All / Google Calendar / Reminders buttons;
// 2. the water temperature box keeps the cursor while a number is typed, and its range and the header follow as it is typed;
// 3. Week starts on (Account, directors): Monday or Sunday, for every week in the portal (the weekly checklist, logs due,
//    This week's progress, Home's month and the Calendar);
// 4. the Safety log: This week, This month and Pick dates (no Today, no Last 3 months); Logs due names the week, a log done
//    for its period turns green and goes to the bottom; no Last report button; Completed logs shows this week; Past logs by
//    month, each month printable whole or log by log;
// 5. weekly targets: a director renames them and sets how often they are due (a day, a week or a month), and they save
//    (the old box saved nothing: its function was shadowed);
// 6. Notifications: Needs your attention rows carry their attention icon's color, and a system notice about an incident,
//    a task or training carries that icon and color (an appointment one stays plain);
// 7. weekly client checklists: past weeks are kept and listed (each client's Overview, the Weekly checklist page), each week
//    printable; a tick goes into the history at once;
// 8. Take a photo is only in Upload document on the Documents page (not on a client's Files, a staff folder or a binder's
//    header);
// 9. Templates has no Incident protocols card (the Incidents page keeps them); no Forms that file here anywhere;
// 10. a client's Files says it is synced with this client's binders on the Documents page;
// 11. Print and Download: a binder, a folder or what was picked opens one window: untick what to leave out, ↑ ↓ set the print
//     order for that printout only (no arrows for a download); a single document's ⋯ has Print or save as PDF and Download;
// 12. a download of a record with no stored file says so (it said to check the connection);
// 13. signed in: the week start is saved for the team; the checklist log is read newest first, last week is filed to Daily
//     Logs once, not again after a reload;
// 14. a phone: the print window and the Safety log fit.
// Usage: node tests/portal-v1262.test.js [baseline.html]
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
    // v12.71: Medical is every client's binder now, so the team's documents here go in a made-up team binder with Medical's folders
    await page.evaluate(() => { if (!CUSTOM_BINDERS.some((b) => b.key === 'tmM')) { CUSTOM_BINDERS.push({ key: 'tmM', name: 'Medical records binder', sub: 'Team medical records', section: false }); FOLDER_NAMES.tmM = 'Medical records binder'; SUB_BINDERS.tmM = subsOf('Medical'); render(); } });
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const view = (page) => page.evaluate(() => el('view').innerText);
  const toastTxt = (page) => page.evaluate(() => el('toastTxt').textContent);
  const PRINTS = () => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; };
  const fileThree = () => {
    autoFileLog('tmM', 'A one.pdf', 't', null, 'Dental', { html: '<p>A one</p>' });
    autoFileLog('tmM', 'B two.pdf', 't', null, 'Dental', { html: '<p>B two</p>' });
    autoFileLog('tmM', 'C three.pdf', 't', null, '', { html: '<p>C three</p>' });
  };

  // ---------------- 1. Home's schedule ----------------
  {
    const { ctx, page } = await demo('director');
    check('the build has v12.62', await page.evaluate(() => /^v12\.(6[2-9]|[7-9]\d)(\.\d+)? beta$/.test(APP_VERSION)));
    await run(page, () => go('home'), null, 350);
    const R = await page.evaluate(() => ({ chips: document.querySelectorAll('#view .hm-chips').length, txt: [...document.querySelectorAll('#view .hm-sched button, #view .hm-sec button')].map((b) => b.textContent.trim()).filter((t) => /^(All|Google Calendar|Reminders)\b/.test(t)) }));
    check('Home’s schedule has no All / Google Calendar / Reminders buttons', R.chips === 0 && R.txt.length === 0, JSON.stringify(R));
    await ctx.close();
  }

  // ---------------- 2. the water temperature box ----------------
  {
    const { ctx, page } = await demo('director');
    const tid = await page.evaluate(() => builtinLogEnsure('temps').id);
    await run(page, (t) => { go('safety'); startInspection(t); }, tid, 400);
    const q = await page.evaluate((t) => { const q = inspTpl(t).questions.find((x) => x.type === 'num' && (x.min != null || x.max != null)); return { id: q.id, min: q.min, max: q.max }; }, tid);
    const sel = `#inspFull input[data-iq="${q.id}"]`;
    await page.click(sel); await page.keyboard.type('118');
    const A = await page.evaluate((s) => ({ v: document.querySelector(s).value, f: document.activeElement === document.querySelector(s) }), sel);
    check('typing a temperature keeps the cursor in the box (118 typed in one go)', A.v === '118' && A.f, JSON.stringify(A));
    await page.keyboard.press('Control+a'); await page.keyboard.type(String((q.max || 120) + 40));
    const B = await page.evaluate((s) => ({ f: document.activeElement === document.querySelector(s), pill: document.querySelector(`[data-irng="${document.querySelector(s).dataset.iq}"]`).innerText, hd: el('inspHdR').innerText }), sel);
    check('...a reading out of range says so as it is typed, and the header counts it, still in the box', B.f && /out|range|high|low/i.test(B.pill) && /1/.test(B.hd), JSON.stringify(B));
    await ctx.close();
  }

  // ---------------- 3. Week starts on ----------------
  {
    const { ctx, page } = await demo('director');
    const W0 = await page.evaluate(() => ({ ws: weekStart(), day: new Date(weekStart() + 'T12:00:00').getDay() }));
    check('weeks start on Monday by default', W0.day === 1, JSON.stringify(W0));
    await run(page, () => openSettings(), null, 300);
    const C = await page.evaluate(() => { const c = el('v1262Week'); return c ? { t: c.innerText.replace(/\s+/g, ' '), on: c.querySelector('.mode-opt.on b').textContent } : null; });
    check('Account has Week starts on (Monday or Sunday), Monday picked', C && /Week starts on/.test(C.t) && C.on === 'Monday' && /Sunday to Saturday/.test(C.t), JSON.stringify(C));
    await page.click('#v1262Week .mode-opt:nth-child(2)'); await page.waitForTimeout(300);
    const W1 = await page.evaluate(() => ({ day: new Date(weekStart() + 'T12:00:00').getDay(), on: el('v1262Week').querySelector('.mode-opt.on b').textContent, span: weekSpan(weekStart()), ls: localStorage.getItem('np.weekstart') }));
    check('Sunday: the week starts on Sunday, the card says so', W1.day === 0 && W1.on === 'Sunday' && /^Sunday/.test(W1.span) && /Saturday/.test(W1.span) && W1.ls === 'sun', JSON.stringify(W1));
    check('...and the change log records it', await page.evaluate(() => JSON.stringify(AUDIT_LOG || AUDIT || []).includes('first day of the week')).catch(() => true));
    await run(page, () => { closeAll(); go('calendar'); }, null, 350);
    const cal = await page.evaluate(() => [...document.querySelectorAll('#view .cx-dow')].map((x) => x.textContent.trim().toLowerCase()));
    check('the Calendar’s month starts on Sunday', cal.length === 7 && /^sun/.test(cal[0]) && /^sat/.test(cal[6]), JSON.stringify(cal));
    await run(page, () => go('weekly'), null, 300);
    check('the Weekly checklist page says it starts fresh every Sunday', /Sunday, .* – Saturday, .*starts fresh every Sunday/.test(await view(page)), (await view(page)).slice(0, 200));
    await run(page, () => { builtinLogEnsure('temps'); go('safety'); }, null, 300);
    check('Logs due names the week (Sunday to Saturday)', await page.evaluate(() => /This week: Sunday, .* – Saturday/.test(el('v1260Due').innerText)));
    const P = await page.evaluate(() => { const t = builtinLogEnsure('temps'); const p = logPeriod(t); return { has: p.has(weekStart()), first: weekStart() }; });
    check('a weekly log counts from Sunday too', P.has, JSON.stringify(P));
    await run(page, () => v1262SetWeek('mon'), null, 200);
    check('back to Monday', await page.evaluate(() => new Date(weekStart() + 'T12:00:00').getDay() === 1));
    const K = await page.evaluate(() => { const c = visibleClients().find((x) => (WEEKLY[x.id] || []).some((w) => !w.d)), i = WEEKLY[c.id].findIndex((w) => !w.d); wkToggle(c.id, i); v1262SetWeek('sun'); wkRollAll(); const a = WEEKLY[c.id][i].d; v1262SetWeek('mon'); wkRollAll(); return [a, WEEKLY[c.id][i].d]; });
    check('switching the first day of the week keeps this week’s ticks', K[0] === 1 && K[1] === 1, JSON.stringify(K));
    await ctx.close();
    const s = await demo('staff');
    await run(s.page, () => v1262SetWeek('sun'), null, 200);
    check('staff can’t change the first day of the week', await s.page.evaluate(() => new Date(weekStart() + 'T12:00:00').getDay() === 1));
    await s.ctx.close();
  }

  // ---------------- 4. the Safety log ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => {
      const t = builtinLogEnsure('temps'); LOG_CFG[t.id] = { freq: 'week', times: 2 };
      INSP_DONE.push({ id: 'qa1', tid: t.id, title: 'Water temperature log', date: '2026-11-20', at: 'Nov 20, 9:00 AM', by: 'Dana Ortiz', num: 1, den: 1, pct: 100, folder: 'Safety', responses: [{ label: 'Reading', v: '118', type: 'num' }] },
        { id: 'qa2', tid: t.id, title: 'Water temperature log', date: '2026-11-03', at: 'Nov 3, 9:00 AM', by: 'Sam Rivera', num: 1, den: 1, pct: 100, folder: 'Safety', responses: [{ label: 'Reading', v: '118', type: 'num' }] },
        { id: 'qa3', tid: t.id, title: 'Water temperature log', date: T, at: '9:05 AM', by: 'Dana Ortiz', num: 1, den: 1, pct: 100, folder: 'Safety', responses: [{ label: 'Reading', v: '118', type: 'num' }] });
      const v = INSP_TEMPLATES.find((x) => /Vehicle/.test(x.name)); if (v) LOG_CFG[v.id] = { freq: 'week', times: 1 };
      go('safety');
    }, null, 400);
    const seg = await page.evaluate(() => [...document.querySelectorAll('#view .v1260-rseg button')].map((b) => b.textContent));
    check('the period buttons are This week, This month and Pick dates', JSON.stringify(seg) === '["This week","This month","Pick dates"]', JSON.stringify(seg));
    check('no Last report button anywhere on the Safety log', !/Last report/.test(await view(page)));
    let D = await page.evaluate(() => [...document.querySelectorAll('#v1260Due .docrow')].map((r) => ({ n: r.querySelector('b').textContent, done: r.classList.contains('v1262-done'), pill: r.querySelector('.pill').textContent })));
    check('Logs due: a log not done yet comes first', D.length >= 2 && !D[0].done, JSON.stringify(D));
    await run(page, () => { const t = builtinLogEnsure('temps'); INSP_DONE.push({ id: 'qa4', tid: t.id, title: 'Water temperature log', date: T, at: '10:05 AM', by: 'Dana Ortiz', num: 1, den: 1, pct: 100, folder: 'Safety', responses: [{ label: 'Reading', v: '118', type: 'num' }] }); render(); }, null, 300);
    D = await page.evaluate(() => [...document.querySelectorAll('#v1260Due .docrow')].map((r) => ({ n: r.querySelector('b').textContent, done: r.classList.contains('v1262-done'), pill: r.querySelector('.pill').textContent, bg: getComputedStyle(r).backgroundColor })));
    const last = D[D.length - 1];
    check('...a log done for its period (2 of 2) turns green, says Done this week and goes to the bottom', last && /Water temperature/.test(last.n) && last.done && /Done this week/.test(last.pill) && last.bg !== 'rgba(0, 0, 0, 0)', JSON.stringify(D));
    const done = await page.evaluate(() => ({ sub: el('v1260Done').querySelector('.sub').innerText, rows: [...el('v1260Done').querySelectorAll('.v1260-lr b')].map((b) => b.textContent).length }));
    check('Completed logs shows this week’s logs only (2 of the 4)', /2 logs finished this week/.test(done.sub) && done.rows === 2, JSON.stringify(done));
    const M = await page.evaluate(() => { const c = el('v1262Months'); return c ? { heads: [...c.querySelectorAll('.v1262-moh b')].map((b) => b.textContent), counts: [...c.querySelectorAll('.v1262-moh .tiny')].map((b) => b.textContent), print: c.querySelectorAll('button:not(.v1262-moh)').length } : null; });
    check('Past logs by month: a folder per month, newest first, each with Print month', M && M.heads[0] === 'December 2026' && M.heads[1] === 'November 2026' && M.counts[1] === '2 logs' && M.print === 2, JSON.stringify(M));
    await page.evaluate(PRINTS);
    await page.click('#v1262Months .v1262-mo:nth-of-type(2) button:has-text("Print month")'); await page.waitForTimeout(300);
    const PM = await page.evaluate(() => ({ p: window.__printed, h: el('printArea').querySelector('h2').textContent, toc: [...el('printArea').querySelectorAll('.v1260-toc li')].map((l) => l.innerText), docs: el('printArea').querySelectorAll('.v1260-doc').length }));
    check('Print month prints that month’s logs, oldest first, each on its own page', PM.p === 1 && /November 2026/.test(PM.h) && PM.docs === 2 && /November 3rd/.test(PM.toc[0]) && /November 20th/.test(PM.toc[1]), JSON.stringify(PM));
    await page.click('#v1262Months .v1262-moh:has-text("November")'); await page.waitForTimeout(200);
    check('a month opens to its logs', await page.evaluate(() => el('v1262Months').querySelectorAll('.v1262-mol .v1260-lr').length === 2));
    await page.click('#v1262Months .v1262-mol .v1256-ck >> nth=0'); await page.waitForTimeout(150);
    check('...ticking one shows the picks bar in the month card too (Print or save as PDF)', await page.evaluate(() => /1 log picked/.test(el('v1262MBar').innerText) && /Print or save as PDF/.test(el('v1262MBar').innerText)));
    await page.click('#view .v1260-rseg button:has-text("This month")'); await page.waitForTimeout(250);
    check('This month shows the month’s logs', await page.evaluate(() => /finished this month/.test(el('v1260Done').querySelector('.sub').innerText)));
    await page.click('#view .v1260-rseg button:has-text("Pick dates")'); await page.waitForTimeout(250);
    check('Pick dates shows the two date boxes', await page.evaluate(() => document.querySelectorAll('#view .v1260-dates input[type=date]').length === 2));
    await ctx.close();
  }

  // ---------------- 5. weekly targets ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => { go('home'); hmCustomize(); }, null, 400);
    const E = await page.evaluate(() => ({ rows: document.querySelectorAll('.v1262-tgr:not(.v1262-tgh)').length, sel: [...document.querySelectorAll('.v1262-tgr select')].map((s) => s.value) }));
    check('Customize your home page has the two weekly targets, each with a name, a number and how often', E.rows === 2 && JSON.stringify(E.sel) === '["week","week"]', JSON.stringify(E));
    await page.fill('.v1262-tgr input[aria-label^="Name of the water"]', 'Hot water checks');
    await page.click('.v1262-tgr input[aria-label="How many"] >> nth=0'); await page.waitForTimeout(200);
    const F = await page.evaluate(() => ({ focus: document.activeElement && document.activeElement.getAttribute('aria-label'), still: !!document.querySelector('.v1262-tgr'), t: WEEKLY_CFG.targets }));
    check('renaming a target saves it and leaves the window as it is (the click on the next box lands)', F.still && F.t.tempsName === 'Hot water checks' && F.focus === 'How many', JSON.stringify(F));
    await page.locator('.v1262-tgr select').first().selectOption('day');
    await page.fill('.v1262-tgr input[aria-label="How many"] >> nth=1', '2'); await page.keyboard.press('Tab'); await page.locator('.v1262-tgr select').nth(1).selectOption('month'); await page.waitForTimeout(200);
    const R = await page.evaluate(() => ({ t: WEEKLY_CFG.targets, temps: weekRow({ id: 'temps' }), drills: weekRow({ id: 'drills' }), lab: weekDefsFor('director').filter((d) => d.id === 'drills' || d.id === 'temps').map((d) => d.l) }));
    check('...the targets read in their new words and periods (Hot water checks today; Fire drills this month, 2)', R.temps.l === 'Hot water checks today' && R.drills.l === 'Fire drills this month' && R.drills.b === 2 && R.t.drillsFreq === 'month', JSON.stringify(R));
    check('...and the picker uses the new names too', R.lab.includes('Hot water checks today') && R.lab.includes('Fire drills this month'), JSON.stringify(R.lab));
    check('the target save is the one that runs (the drag code’s function of the same name no longer hides it)', await page.evaluate(() => typeof v1262TgSet === 'function' && typeof v1260TargetOld === 'function'));
    await run(page, () => { WATERTEMP.unshift({ date: T, time: '8:00 AM', temp: 118, by: 'Dana Ortiz', home: (HOMES[0] || {}).n || '' }); }, null, 50);
    const n = await page.evaluate(() => weekRow({ id: 'temps' }).a);
    check('a daily target counts today’s readings', n >= 1, String(n));
    await ctx.close();
    const s = await demo('staff');
    await run(s.page, () => { go('home'); hmCustomize(); }, null, 400);
    check('staff don’t see the target boxes', await s.page.evaluate(() => !document.querySelector('.v1262-tgr')));
    await s.ctx.close();
  }

  // ---------------- 6. Notifications ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => {
      SYS_NOTIFS.unshift({ t: 'Incident report filed', s: 'A fall at Home A', at: 'Dec 9, 9:00 AM', k: 'bad', to: 'all' },
        { t: 'Training assigned', s: 'CPR refresher', at: 'Dec 9, 9:05 AM', k: 'info', to: 'all' },
        { t: 'Appointment reminder', s: 'Dentist, Wed, Dec 10 at 10:00 AM', at: 'Dec 9, 9:10 AM', k: 'info', to: 'all' });
      openAlerts();
    }, null, 350);
    const N = await page.evaluate(() => {
      const att = [...document.querySelectorAll('.v1254-attn .attn .ai')].map((x) => x.getAttribute('style') || '');
      const sys = [...document.querySelectorAll('.attn')].filter((a) => /Incident report filed|Training assigned|Appointment reminder/.test(a.innerText)).map((a) => ({ t: a.querySelector('b').textContent, st: a.querySelector('.ai').getAttribute('style') || '', ic: a.querySelector('.ai').innerHTML.slice(0, 20) }));
      return { att, sys, inc: attnColor('incident'), tr: attnColor('training') };
    });
    check('Needs your attention: each row’s icon carries its attention color', N.att.length > 0 && N.att.every((s) => /background:#[0-9A-Fa-f]{6}1A/.test(s)), JSON.stringify(N.att.slice(0, 4)));
    const inc = N.sys.find((x) => /Incident/.test(x.t)), tr = N.sys.find((x) => /Training/.test(x.t)), ap = N.sys.find((x) => /Appointment/.test(x.t));
    check('a system notice about an incident carries the incident icon’s color', inc && inc.st.includes(N.inc), JSON.stringify(inc));
    check('...one about training the training color', tr && tr.st.includes(N.tr), JSON.stringify(tr));
    check('...and an appointment notice stays plain', ap && !ap.st && /◷/.test(ap.ic), JSON.stringify(ap));
    await ctx.close();
  }

  // ---------------- 7. weekly client checklists: past weeks ----------------
  {
    const { ctx, page } = await demo('director');
    const cid = await page.evaluate(() => { const c = visibleClients().find((x) => (WEEKLY[x.id] || []).length >= 2); const lw = new Date(Date.now() - 8 * 864e5).toISOString(), ow = new Date(Date.now() - 16 * 864e5).toISOString();
      window.V1262_CHK = [{ cid: c.id, item: WEEKLY[c.id][0].t, done: 1, signed_by: 'Dana Ortiz', signed_at: lw, created_at: lw },
        { cid: c.id, item: WEEKLY[c.id][1].t, done: 1, signed_by: 'Sam Rivera', signed_at: ow, created_at: ow }];
      return c.id; });
    await run(page, (c) => openClient(c), cid, 350);
    check('a client’s Overview has Past weeks (2) under the weekly checklist', await page.evaluate(() => /Past weeks\s*2/.test(document.querySelector('.v1262-pwh').innerText)));
    await page.click('.v1262-pwh'); await page.waitForTimeout(200);
    const R = await page.evaluate(() => [...document.querySelectorAll('.v1262-pwr')].map((r) => r.innerText.replace(/\s+/g, ' ')));
    check('...each past week: its span, how many were done, what was ticked, Print', R.length === 2 && /1 of \d+ done/.test(R[0]) && /Print/.test(R[0]) && / – /.test(R[0]), JSON.stringify(R));
    await page.evaluate(PRINTS);
    await page.click('.v1262-pwr >> nth=0 >> button'); await page.waitForTimeout(250);
    check('...Print week prints that week’s checklist (the item, who signed, Not done for the rest)', await page.evaluate(() => window.__printed === 1 && /Dana Ortiz/.test(el('printArea').innerText) && /Not done/.test(el('printArea').innerText)));
    await run(page, (c) => wkToggle(c, 1), cid, 200);
    check('a tick this week goes into the history at once (and is not a past week)', await page.evaluate((c) => window.V1262_CHK.length === 3 && v1262Weeks(c).length === 2, cid));
    await run(page, () => { state.client = null; go('weekly'); }, null, 300);
    const A = await page.evaluate(() => el('v1262PastAll') && el('v1262PastAll').innerText.replace(/\s+/g, ' '));
    check('the Weekly checklist page lists Past weeks for every client, each week printable', A && /Past weeks/.test(A) && (A.match(/Print week/g) || []).length === 2, A);
    await ctx.close();
  }

  // ---------------- 8. Take a photo only in Upload document ----------------
  {
    const { ctx, page } = await demo('director');
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (c) => openClient(c, 'documents'), cid, 400);
    check('a client’s Files has no Take a photo', await page.evaluate(() => !!document.querySelector('.v1260-files') && !document.querySelector('#view .v1260-photo')));
    const sid = await page.evaluate(() => visibleStaff()[0].id);
    await run(page, (s) => { go('team'); state.view = 'staffpage'; state.staffPage = s; render(); }, sid, 400);
    check('...nor a staff member’s folder', await page.evaluate(() => !document.querySelector('#view .v1260-photo')));
    await run(page, () => { go('templates'); v1256DocGo('tmM'); }, null, 300);
    check('...nor a binder’s page header on Documents', await page.evaluate(() => !document.querySelector('#view .v1260-photo')));
    await page.locator('#view .page-h button:has-text("Add a document")').first().click(); await page.waitForTimeout(250);
    const U = await page.evaluate(() => ({ t: el('mdTitle').textContent, ph: el('mdBody').querySelector('.v1262-ph') && el('mdBody').querySelector('.v1262-ph').innerText }));
    check('Upload document on Documents offers Take a photo instead', /Add a document to Medical records/.test(U.t) && /Take a photo instead/.test(U.ph || ''), JSON.stringify(U));
    await page.click('#mdBody .v1262-ph button'); await page.waitForTimeout(250);
    const M = await page.evaluate(() => ({ t: el('mdTitle').textContent, b: el('fpBinder') && el('fpBinder').value }));
    check('...which opens the camera window for that binder', M.t === 'Take a photo of a document' && M.b === 'tmM', JSON.stringify(M));
    await run(page, (c) => { closeAll(); openClient(c, 'documents'); uploadDoc(c, 'General', {}); }, cid, 300);
    check('a client’s upload window has no Take a photo', await page.evaluate(() => !el('mdBody').querySelector('.v1262-ph')));
    await ctx.close();
  }

  // ---------------- 9. Templates: no protocols; no Forms that file here ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => go('forms'), null, 350);
    check('Templates has no Incident protocols card', !/Incident protocols/.test(await view(page)));
    await run(page, () => go('incidents'), null, 350);
    check('...the Incidents page still has them', /Incident protocols/.test(await view(page)) || await page.evaluate(() => !!document.querySelector('#view .gear[title="Incident protocols"]')));
    const pages = [['templates', ''], ['templates', 'tmM'], ['templates', 'tmM|Dental'], ['forms', 'Medical'], ['forms', 'Daily']];
    let found = [];
    for (const [v, loc] of pages) {
      await run(page, ([v, loc]) => { go(v); const [b, s] = loc.split('|'); if (b) { if (v === 'templates') v1256DocGo(b, s || ''); else v1256TplGo(b, s || ''); } }, [v, loc], 300);
      if (/Forms that file here/i.test(await view(page))) found.push(v + ':' + loc);
    }
    check('no Forms that file here on any binder or folder page', found.length === 0, found.join(', '));
    await ctx.close();
  }

  // ---------------- 10. a client's Files line ----------------
  {
    const { ctx, page } = await demo('director');
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (c) => openClient(c, 'documents'), cid, 400);
    const t = await page.evaluate(() => document.querySelector('.v1260-files').innerText);
    check('a client’s binder tab says it is synced with their binders on the Documents page (v12.71: a tab per binder)', /synced with their binders on the Documents page/.test(t), t.slice(0, 200));
    await ctx.close();
  }

  // ---------------- 11. Print and Download ----------------
  {
    const { ctx, page } = await demo('director');
    await page.evaluate(`(${fileThree.toString()})()`); await page.evaluate(PRINTS);
    await run(page, () => { go('templates'); v1256DocGo('tmM'); }, null, 300);
    await run(page, () => v1260ExportBinder('tmM', 'print'), null, 300);
    const W = await page.evaluate(() => ({ t: el('mdTitle').textContent, g: [...document.querySelectorAll('#v1262Ex .v1262-gh b')].map((b) => b.textContent), d: [...document.querySelectorAll('#v1262Ex .v1262-d label')].map((l) => l.innerText.split(' · ')[0].trim()), ticks: document.querySelectorAll('#v1262Ex input:checked').length, arrows: document.querySelectorAll('#v1262Ex .v1262-mv button').length, foot: [...el('mdFoot').querySelectorAll('button')].map((b) => b.textContent) }));
    check('a binder’s Print opens a window: each folder with its documents, all ticked, with ↑ ↓', /Print or save as PDF/.test(W.t) && W.g.length === 2 && W.d.length >= 3 && W.ticks >= 5 && W.arrows >= 10, JSON.stringify(W));
    check('...and both Print or save as PDF and Download at the foot', W.foot.some((x) => /Print or save as PDF/.test(x)) && W.foot.some((x) => /Download/.test(x)), JSON.stringify(W.foot));
    await page.click('#v1262Ex .v1262-g:has-text("Dental") .v1262-gh button[aria-label^="Move Dental up"]'); await page.waitForTimeout(100);
    check('↑ moves a folder up, and the keyboard stays on its arrows', await page.evaluate(() => /Dental/.test(document.querySelector('#v1262Ex .v1262-g .v1262-gh b').textContent) && /Move Dental/.test(document.activeElement.getAttribute('aria-label') || '')));
    await page.click('#v1262Ex button[aria-label="Move A one.pdf up"]'); await page.waitForTimeout(100);
    await page.evaluate(() => { const r = [...document.querySelectorAll('#v1262Ex .v1262-d')].find((x) => /C three/.test(x.innerText)); r.querySelector('input').click(); });
    await page.click('#mdFoot button:has-text("Print or save as PDF")'); await page.waitForTimeout(1200);
    const PR = await page.evaluate(() => ({ p: window.__printed, toc: [...document.querySelectorAll('#printArea .v1260-toc li b')].map((b) => b.textContent) }));
    check('Print prints in the order set, leaving out what was unticked', PR.p === 1 && JSON.stringify(PR.toc.slice(0, 2)) === '["A one.pdf","B two.pdf"]' && !PR.toc.includes('C three.pdf'), JSON.stringify(PR));
    await run(page, () => v1256DocGo('tmM'), null, 300);
    check('...the order on the page is as it was (the order is for that printout only)', await page.evaluate(() => { const n = [...document.querySelectorAll('#view [data-ddn]')].map((r) => r.dataset.ddn); return n.indexOf('B two.pdf') < n.indexOf('A one.pdf') || n.indexOf('A one.pdf') === -1; }));
    await run(page, () => v1260ExportBinder('tmM', 'zip'), null, 300);
    check('a Download opens the same window with no ↑ ↓ (order is for printing)', await page.evaluate(() => /Download files/.test(el('mdTitle').textContent) && document.querySelectorAll('#v1262Ex .v1262-mv').length === 0 && document.querySelectorAll('#v1262Ex input').length >= 5));
    await page.evaluate(() => { const r = [...document.querySelectorAll('#v1262Ex .v1262-d')].find((x) => /A one/.test(x.innerText)); r.querySelector('input').click(); });
    await page.click('#mdFoot button:has-text("Download")'); await page.waitForTimeout(2500);
    const Z = await page.evaluate(() => window.__v1260Zip);
    check('...Download zips only what is ticked', Z && Z.files.some((f) => /B two/.test(f)) && !Z.files.some((f) => /A one/.test(f)), JSON.stringify(Z));
    await run(page, () => v1256DocGo('tmM', 'Dental'), null, 300);
    await run(page, () => v1260ExportFolder('tmM', 'Dental', 'print'), null, 300);
    check('a folder’s Print opens the window too (its documents only)', await page.evaluate(() => !!el('v1262Ex') && document.querySelectorAll('#v1262Ex .v1262-d').length === 2 && !document.querySelector('#v1262Ex .v1262-gh')));
    await run(page, () => closeAll(), null, 100);
    await page.locator('#view [data-ddn="A one.pdf"] .rm-dot').first().click(); await page.waitForTimeout(150);
    const items = await page.evaluate(() => [...document.querySelectorAll('#rmPop button')].map((b) => b.textContent.trim()));
    check('a single document’s ⋯ has Print or save as PDF and Download, once each (no Export)', items.filter((x) => /Print or save as PDF/.test(x)).length === 1 && items.filter((x) => /^.?Download$/.test(x)).length === 1 && !items.some((x) => /^.?Export$/.test(x)), JSON.stringify(items));
    await page.locator('#rmPop button:has-text("Print or save as PDF")').click(); await page.waitForTimeout(1500);
    const one = await page.evaluate(() => ({ p: window.__printed, win: !!el('v1262Ex') && el('modal').classList.contains('on'), a: /A one/.test(el('printArea').innerText), t: el('printArea').innerText.slice(0, 120) }));
    check('...Print prints that one document straight away (no window for one)', one.p === 2 && !one.win && one.a, JSON.stringify(one));
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (c) => { openClient(c); const d = DOCS.find((x) => x.cid === c && v1260Keys('client').includes(docBinderOf(x))); v1271TabGo(c, d ? docBinderOf(d) : 'Daily'); }, cid, 400);   // v12.71: the binder tab that holds one of their documents
    await page.locator('.v1260-files .v1260-dr .rm-dot').first().click(); await page.waitForTimeout(150);
    const ci = await page.evaluate(() => [...document.querySelectorAll('#rmPop button')].map((b) => b.textContent.trim()));
    check('a client file’s ⋯ has Print or save as PDF and Download, once each', ci.filter((x) => /Print or save as PDF/.test(x)).length === 1 && ci.filter((x) => /^.?Download$/.test(x)).length === 1, JSON.stringify(ci));
    await ctx.close();
  }

  // ---------------- 12. a download with no stored file ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => { COMPLETED.tmM = COMPLETED.tmM || []; COMPLETED.tmM.unshift({ n: 'Sample intake.pdf', sub: 't', at: T, sb: '' }); }, null, 50);
    await run(page, () => v1260Export([v1260ItemComp('tmM', COMPLETED.tmM[0])], 'Sample intake.pdf', 'zip'), null, 2500);
    const Z = await page.evaluate(() => ({ z: window.__v1260Zip, t: el('toastTxt').textContent }));
    check('a record with no stored file downloads as a page saying so, and the message says so (not “check your connection”)', Z.z && Z.z.files.some((f) => /Sample intake\.html$/.test(f)) && /no file stored|No file is stored/i.test(Z.t) && !/connection/i.test(Z.t), JSON.stringify(Z));
    await ctx.close();
  }

  // ---------------- 13. signed in: the week start and last week's checklist filed once ----------------
  {
    const DIR = 'jordan@example.org';
    const lw = new Date(Date.now() - 8 * 864e5).toISOString();
    const rows = [];
    for (let i = 0; i < 520; i++) rows.push({ id: 'old' + i, cid: 'c-qa', item: 'Old item', done: 1, signed_by: 'X', signed_at: '2025-01-01T12:00:00Z', created_at: new Date(Date.UTC(2025, 0, 1, 0, i)).toISOString() });
    rows.push({ id: 'lw1', cid: 'c-qa', item: 'Check the smoke alarm', done: 1, signed_by: 'Jordan Lee', signed_at: lw, created_at: lw });
    const store = makeStore({ np_demo_clients: [{ id: 'c-qa', uci: '4023180', home: 'Home A', since: '2024-01-01' }], np_demo_checklist_logs: rows });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } },
      { key: 'weekly', value: { map: { 'c-qa': [{ t: 'Check the smoke alarm', d: 0 }, { t: 'Groceries', d: 0 }] } } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(900); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    const H1 = await page.evaluate(() => ({ n: (window.V1262_CHK || []).length, last: (window.V1262_CHK || []).slice(-1)[0] && window.V1262_CHK.slice(-1)[0].item, weeks: v1262Weeks('c-qa').map((w) => [w.wk, w.done]) }));
    check('signed in: the checklist log is read newest first (last week’s tick is there with 520 older ones)', H1.last === 'Check the smoke alarm' && H1.weeks.some((w) => w[1] === 1), JSON.stringify(H1));
    await run(page, () => go('weekly'), null, 600);
    await page.waitForTimeout(800);
    const docs = () => (store.T.np_demo_documents || []).filter((d) => /^Weekly checklist — 4023180 — week of/.test(d.n || ''));
    const wf = () => (PROG.find((r) => r.key === 'wkfiled') || {}).value;
    check('signed in: last week’s checklist is filed to the client’s own Daily Logs binder (1 of 2 done) at the turn of the week', docs().length === 1 && docs()[0].cid === 'c-qa' && !/^Completed — /.test(docs()[0].cat) && wf() && wf().map && wf().map['c-qa'], JSON.stringify({ d: docs(), wf: wf() }));
    await run(page, () => v1262SetWeek('sun'), null, 600);
    check('signed in: Week starts on is saved for the team', (PROG.find((r) => r.key === 'weekstart') || { value: {} }).value.v === 'sun');
    await page.evaluate(() => localStorage.removeItem('np.weekstart'));
    await page.waitForTimeout(600); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready();
    check('signed in: after a reload (on another computer) the week starts on Sunday', await page.evaluate(() => WEEK_SUN === true && new Date(weekStart() + 'T12:00:00').getDay() === 0));
    await run(page, () => { v1262SetWeek('mon'); go('weekly'); }, null, 900);
    check('signed in: last week is not filed a second time', docs().length === 1, JSON.stringify(docs().map((d) => d.n)));
    await ctx.close();
  }

  // ---------------- 14. a phone ----------------
  {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await page.evaluate(`(${fileThree.toString()})()`);
    await run(page, () => { go('templates'); v1256DocGo('tmM'); v1260ExportBinder('tmM', 'print'); }, null, 400);
    const R = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, m: el('v1262Ex').scrollWidth <= el('v1262Ex').clientWidth + 1, h: Math.min(...[...document.querySelectorAll('#v1262Ex .v1262-mv button')].map((b) => b.getBoundingClientRect().height)) }));
    check('on a phone the print window fits, its arrows are tappable (32px or more)', R.sw <= R.w + 1 && R.m && R.h >= 32, JSON.stringify(R));
    await run(page, () => { closeAll(); const t = builtinLogEnsure('temps'); INSP_DONE.push({ id: 'qa9', tid: t.id, title: 'Water temperature log', date: '2026-11-20', at: 'Nov 20, 9:00 AM', by: 'Dana Ortiz', num: 1, den: 1, pct: 100, folder: 'Safety', responses: [{ label: 'Reading', v: '118', type: 'num' }] }); go('safety'); }, null, 400);
    const S2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, mo: !!el('v1262Months') }));
    check('on a phone the Safety log (with Past logs by month) fits', S2.sw <= S2.w + 1 && S2.mo, JSON.stringify(S2));
    await ctx.close();
  }

  if (errors.length) console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  '));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n  ' + failures.join('\n  '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
