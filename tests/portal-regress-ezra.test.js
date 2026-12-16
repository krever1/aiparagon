// Cross-round regression for Ezra's meeting notes (v12.71 to v12.78) in E-&-G-Home-Inc.html (#2, the care portal),
// Dec 16 (Kaeser: make sure everything from the feedback is in, and that dragging, renaming, editing and deleting work).
// One made-up team, signed in for real with its database in memory (lib/portal-store.js), used the way a person
// would: real mouse drags, names typed over with the gear on, forms filled and saved, things deleted, then a reload
// so each change is checked as saved. It walks every item of the notes once more, and the places where two rounds
// meet (a folder renamed with a wet signature mark on it, a home renamed with face sheet details, the MAR folder
// in a client's Medical binder, a binder every client gets added and then deleted).
// Usage: node tests/portal-regress-ezra.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
async function section(name, fn) {
  try { await fn(); } catch (e) { check(name + ' (ran to the end)', false, String(e && e.message || e).split('\n')[0]); }
}
const PDF = (t) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n% ${t}\ntrailer<</Root 1 0 R>>\n%%EOF`);
const DIR = 'jordan@example.org';

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];

  const store = makeStore({
    np_demo_clients: [{ id: 'cl-a', uci: '1234567', init: 'A.B.', home: 'Maple House', since: '2024-01-01', age: 41 },
      { id: 'cl-b', uci: '7654321', init: 'C.D.', home: 'Maple House', since: '2024-03-01', age: 33 }],
    np_demo_staff: [{ id: 's-1', name: 'Robin Park', init: 'RP', role: 'DSP', home: 'Maple House', hired: '2026-11-01', email: 'robin@example.org' },
      { id: 's-2', name: 'Sam Ortiz', init: 'SO', role: 'DSP', home: 'Maple House', hired: '2026-11-15', email: 'sam@example.org' }],
  });
  const PROG = [
    { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
    { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
    { key: 'hidesample', value: { v: true } },
    { key: 'onboard', value: { master: [], assign: {} } }];
  const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
  const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
  await store.route(ctx);
  page.on('dialog', (d) => d.accept());
  const downloads = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1000); };
  const login = async () => {
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    if (await page.locator('#liPw').isVisible().catch(() => false)) { await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); }
    await ready();
  };
  const reload = async () => { await page.waitForTimeout(1200); await page.reload({ waitUntil: 'load' }); await login(); };
  const run = async (fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 300 : ms); };
  const prog = (k) => ((S.program.find((r) => r.key === k) || {}).value);
  const toastTxt = () => page.evaluate(() => (el('toastTxt') || {}).textContent || '');
  const gearOn = async () => { if (await page.evaluate(() => !!state.layoutEdit)) return; await page.click('#layGear'); await page.waitForTimeout(300); };
  const gearOff = async () => { await page.evaluate(() => pageEdit(false)); await page.waitForTimeout(300); };
  async function retype(rnk, text, key) {
    const sp = page.locator(`#view [data-rnk="${rnk}"]`).first();
    if (!(await sp.count())) return 'no name ' + rnk;
    if (!(await sp.evaluate((x) => x.classList.contains('rn-live')))) return 'not live';
    await sp.scrollIntoViewIfNeeded().catch(() => {});
    await sp.click(); await page.waitForTimeout(150);
    if (!(await page.locator('.rn-inp').count())) return 'no input';
    await page.keyboard.press('Control+A'); if (text) await page.keyboard.type(text); else await page.keyboard.press('Backspace');
    await page.keyboard.press(key || 'Enter'); await page.waitForTimeout(450);
    return 'ok';
  }
  async function drag(from, to) {                                     // a real mouse drag, in steps
    await from.scrollIntoViewIfNeeded().catch(() => {});
    const ha = await from.elementHandle().catch(() => null), hb = await to.elementHandle().catch(() => null);
    if (!ha || !hb) return false;
    await ha.evaluate((x, y) => { const A = x.getBoundingClientRect(), B = y.getBoundingClientRect(); const top = Math.min(A.top, B.top) + scrollY, bot = Math.max(A.bottom, B.bottom) + scrollY;
      if (top < scrollY + 10 || bot > scrollY + innerHeight - 10) scrollTo(0, Math.max(0, Math.min(top - 20, bot - innerHeight + 20))); }, hb);
    const a = await from.boundingBox(), b = await to.boundingBox();
    if (!a || !b) return false;
    await page.mouse.move(a.x + Math.min(60, a.width / 2), a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(a.x + Math.min(60, a.width / 2) + 8, a.y + a.height / 2 + 6, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
    await page.mouse.up(); await page.waitForTimeout(500);
    return true;
  }
  // a client document: its binder and folder, as the page reads it
  const cdoc = (cid, re) => page.evaluate(([cid, re]) => { const d = DOCS.find((x) => x.cid === cid && new RegExp(re).test(x.n)); return d ? { n: d.n, b: docBinderOf(d), sb: docSubOf(d, docBinderOf(d)) || '' } : null; }, [cid, re]);
  async function clientUpload(cid, b, sb, file, title) {
    await run(([cid, b, sb]) => { closeAll(); uploadDoc(cid, 'General', { b, sb }); }, [cid, b, sb]);
    await page.setInputFiles('#udFile', { name: file, mimeType: 'application/pdf', buffer: PDF(file) });
    await page.fill('#udTitle', title); await run((c) => uploadDocSave(c), cid, 1000);
  }

  await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
  await login();

  // ================= 1. each client's binders, as tabs on their page =================
  await section('1. client binders', async () => {
    await run(() => openClient('cl-a'), null, 400);
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#view .tabs button')].map((b) => b.textContent.trim()));
    check('a client’s page has Daily Logs, Medical, Agency and Behavioral binder tabs and ＋ Binder, no Files tab', ['Daily Logs binder', 'Medical binder', 'Agency binder', 'Behavioral binder', '＋ Binder'].every((t) => tabs.includes(t)) && !tabs.includes('Files'), JSON.stringify(tabs));
    await run(() => v1271TabGo('cl-a', 'Behavioral'), null, 300);
    const beh = await page.evaluate(() => [...document.querySelectorAll('#view .v1260-files [data-fold]')].map((x) => x.getAttribute('data-fold')));
    check('the Behavioral tab: Behavior Calendar, Behavior Analysis, Risk Analysis, Behavior Data Sheet, Communication Log, the consultant logs', ['Behavior Calendar', 'Behavior Analysis', 'Risk Analysis', 'Behavior Data Sheet', 'Communication Log', 'Behavior Consultation Log', 'Consultant Hours'].every((x) => beh.includes(x)), JSON.stringify(beh));
    await clientUpload('cl-a', 'Behavioral', 'Behavior Calendar', 'beh-cal.pdf', 'December behavior calendar');
    await clientUpload('cl-a', 'Behavioral', 'Behavior Calendar', 'beh-data.pdf', 'Data sheet week 2');
    await clientUpload('cl-a', 'Behavioral', 'Communication Log', 'comm.pdf', 'Comm log Dec');
    check('three uploads in the client’s Behavioral binder, each in its folder', JSON.stringify(await cdoc('cl-a', '^December behavior')) === JSON.stringify({ n: 'December behavior calendar.pdf', b: 'Behavioral', sb: 'Behavior Calendar' }) && (await cdoc('cl-a', '^Comm log')).sb === 'Communication Log', JSON.stringify([await cdoc('cl-a', '^December behavior'), await cdoc('cl-a', '^Comm log')]));
    check('…and none of them shows on the other client', await page.evaluate(() => !DOCS.some((d) => d.cid === 'cl-b' && /behavior|Comm log|Data sheet/i.test(d.n))));
    // drag a document from one folder to another inside the tab
    await run(() => v1260FGo('client', 'cl-a', 'Behavioral', 'Behavior Calendar'), null, 300);
    const rowSel = (re) => page.locator('#view .v1260-files [data-v1260d]').filter({ hasText: re }).first();
    await run(() => v1260FGo('client', 'cl-a', 'Behavioral'), null, 300);
    // the binder page lists its folders as cards and its documents below
    let moved = await drag(rowSel(/Data sheet week 2/), page.locator('#view .v1260-files [data-fdrop="Behavioral::Behavior Data Sheet"]').first());
    check('gear off: a client document dragged onto another folder card in the tab moves there', moved && (await cdoc('cl-a', '^Data sheet week 2')).sb === 'Behavior Data Sheet', JSON.stringify(await cdoc('cl-a', '^Data sheet week 2')));
    await gearOn();
    moved = await drag(rowSel(/Comm log Dec/), page.locator('#view .v1260-files [data-fdrop="Behavioral::Risk Analysis"]').first());
    check('gear ON: dragging a client document still works', moved && (await cdoc('cl-a', '^Comm log')).sb === 'Risk Analysis', JSON.stringify(await cdoc('cl-a', '^Comm log')));
    // rename a document and a folder by typing over them
    const dk = await page.evaluate(() => { const s = [...document.querySelectorAll('#view .v1260-files [data-v1260d] [data-rnk]')].find((x) => /December behavior/.test(x.textContent)); return s && s.dataset.rnk; });
    let r = dk ? await retype(dk, 'Behavior calendar Dec 2026') : 'no doc name';
    check('gear on: a client document renamed by typing over its name (keeps .pdf)', r === 'ok' && !!(await cdoc('cl-a', '^Behavior calendar Dec 2026\\.pdf$')), r + ' ' + JSON.stringify(await cdoc('cl-a', 'alendar')));
    r = await retype('fold:Behavioral:Communication Log', 'Communication notes');
    check('gear on: a Behavioral folder renamed in the tab', r === 'ok' && await page.evaluate(() => subsOf('Behavioral').includes('Communication notes') && !subsOf('Behavioral').includes('Communication Log')), r + ' ' + JSON.stringify(await page.evaluate(() => subsOf('Behavioral'))));
    await run(() => v1271TabGo('cl-b', 'Behavioral'), null, 300);
    check('…the renamed folder shows on the other client too (one list for every client)', await page.evaluate(() => [...document.querySelectorAll('#view .v1260-files [data-fold]')].some((x) => x.getAttribute('data-fold') === 'Communication notes')));
    await gearOff();
    // delete a document from the tab: its stored file goes too
    const before = Object.keys(store.files).filter((k) => /beh-data/.test(k)).length;
    await run(() => { const d = DOCS.find((x) => x.cid === 'cl-a' && /^Data sheet week 2/.test(x.n)); delDoc('cl-a', d.n); }, null, 400);
    const sure = page.locator('#mdFoot button.danger, #mdFoot button:has-text("Delete")').last();
    if (await sure.count()) { await sure.click(); await page.waitForTimeout(900); }
    check('deleting a client document takes it off the tab and deletes its stored file', !(await cdoc('cl-a', '^Data sheet week 2')) && before > 0 && Object.keys(store.files).filter((k) => /beh-data/.test(k)).length === 0, before + ' ' + Object.keys(store.files).join());
    // ＋ Binder: a binder every client gets, renamed, then deleted
    await run(() => openClient('cl-a'), null, 300);
    await page.click('#view .v1271-addb'); await page.waitForTimeout(250);
    await page.fill('#nbN', 'Day program binder'); await page.fill('#nbSub', 'Attendance, Outings');
    await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(500);
    const nb = await page.evaluate(() => { const b = CUSTOM_BINDERS.find((x) => x.name === 'Day program binder'); return b && { key: b.key, for: b.for, subs: subsOf(b.key), tab: state.tab }; });
    check('＋ Binder on a client’s page: a binder every client gets, with its folders, open as a tab', nb && nb.for === 'clients' && nb.tab === 'b:' + nb.key, JSON.stringify(nb));
    await clientUpload('cl-a', nb.key, '', 'attend.pdf', 'Attendance Dec');
    check('…a document uploaded into it lands in it', (await cdoc('cl-a', '^Attendance Dec')).b === nb.key, JSON.stringify(await cdoc('cl-a', '^Attendance Dec')));
    await reload();
    const R = await page.evaluate((k) => ({ subs: subsOf('Behavioral'), nb: !!CUSTOM_BINDERS.find((b) => b.key === k && b.for === 'clients'), docs: DOCS.filter((d) => d.cid === 'cl-a').map((d) => d.n + '|' + docBinderOf(d) + '|' + (docSubOf(d, docBinderOf(d)) || '')) }), nb.key);
    check('after a reload: the renamed Behavioral folder, the new client binder', R.subs.includes('Communication notes') && !R.subs.includes('Communication Log') && R.nb, JSON.stringify(R.subs));
    check('after a reload: the dragged document in Risk Analysis, the renamed one in Behavior Calendar, the deleted one gone, the new binder’s document in it',
      R.docs.includes('Comm log Dec.pdf|Behavioral|Risk Analysis') && R.docs.includes('Behavior calendar Dec 2026.pdf|Behavioral|Behavior Calendar') && !R.docs.some((x) => /Data sheet week 2/.test(x)) && R.docs.includes('Attendance Dec.pdf|' + nb.key + '|'), JSON.stringify(R.docs));
    // delete the new binder from Documents: the client's document in it must not just vanish without a word
    await run(() => { closeAll(); go('templates'); }, null, 400);
    const msg = await page.evaluate((k) => { delBinder(k); return (el('modal') || {}).innerText || ''; }, nb.key);
    await page.waitForTimeout(200);
    check('deleting a binder every client gets says the clients’ documents in it are kept (v12.78.1), and says binder once', /1 document filed in it in one client’s files is kept, under Not in a binder/.test(msg) && !/binder binder/.test(msg), msg.slice(0, 300));
    await page.click('#mdFoot button:has-text("Delete binder")'); await page.waitForTimeout(700);
    check('…deleted: the binder is gone and the client’s document is kept, under Not in a binder', await page.evaluate((k) => !CUSTOM_BINDERS.some((b) => b.key === k) && DOCS.some((d) => d.cid === 'cl-a' && /^Attendance Dec/.test(d.n) && !docBinderOf(d)), nb.key));
    await run(() => openClient('cl-a'), null, 300);
    check('…and the client’s page shows a Not in a binder (1) tab', await page.evaluate(() => [...document.querySelectorAll('#view .tabs button')].some((b) => b.textContent.trim() === 'Not in a binder (1)')));
    await page.evaluate(() => closeAll());
  });

  // ================= 2. the Facility binder: drag, rename, add, delete =================
  await section('2. Facility binder', async () => {
    await run(() => { closeAll(); go('templates'); }, null, 400);
    const shelf = await page.evaluate(() => [...document.querySelectorAll('#view h2.v1256-h2')].map((x) => x.textContent.trim()));
    check('Documents: Client binders first, then the Facility binder', shelf[0] === 'Client binders' && /Facility binder/.test(shelf[1] || ''), JSON.stringify(shelf));
    for (const [f, t] of [['drill-1.pdf', 'Drill Dec 1'], ['drill-2.pdf', 'Drill Dec 8']]) {
      await run(() => { closeAll(); uploadDoc('', 'General', { b: 'Facility', sb: 'Fire Drills & Safety' }); });
      await page.setInputFiles('#udFile', { name: f, mimeType: 'application/pdf', buffer: PDF(f) });
      await page.fill('#udTitle', t); await run(() => uploadDocSave(''), null, 1000);
    }
    const fac = (n) => page.evaluate((n) => { const x = (COMPLETED.Facility || []).find((y) => y.n === n); return x ? x.sb || '' : null; }, n);
    check('two drills uploaded to Facility › Fire Drills & Safety', (await fac('Drill Dec 1.pdf')) === 'Fire Drills & Safety' && (await fac('Drill Dec 8.pdf')) === 'Fire Drills & Safety');
    await run(() => v1256DocGo('Facility'), null, 400);
    await drag(page.locator('#view .v1257-dr[data-ddn="Drill Dec 8.pdf"]').first(), page.locator('#view .v1256-fc[data-dtab="Facility::Inspections"]').first());
    check('a Facility document dragged onto the Inspections card', (await fac('Drill Dec 8.pdf')) === 'Inspections', String(await fac('Drill Dec 8.pdf')));
    // wet signature on the drills folder, then the folder renamed: the mark follows
    await run(() => v1278ToggleFolder('Facility', 'Fire Drills & Safety'), null, 400);
    check('wet signature only on the Fire Drills & Safety folder', await page.evaluate(() => v1278FolderMarked('Facility', 'Fire Drills & Safety')));
    await gearOn();
    const r = await retype('fold:Facility:Fire Drills & Safety', 'Fire drills');
    check('gear on: the folder renamed by typing; its document and its wet signature mark follow', r === 'ok' && (await fac('Drill Dec 1.pdf')) === 'Fire drills' && await page.evaluate(() => v1278FolderMarked('Facility', 'Fire drills') && !v1278FolderMarked('Facility', 'Fire Drills & Safety')), r + ' ' + (await fac('Drill Dec 1.pdf')));
    await gearOff();
    // add a folder, then delete it with a document in it: the document stays in the binder
    await run(() => { const s = folderAdd('Facility', '', true); folderRename('Facility', s, 'Kitchen'); v1256DocGo('Facility'); }, null, 500);
    await drag(page.locator('#view .v1257-dr[data-ddn="Drill Dec 8.pdf"]').first(), page.locator('#view .v1256-fc[data-dtab="Facility::Kitchen"]').first());
    check('a new Kitchen folder with the second drill moved into it', await page.evaluate(() => subsOf('Facility').includes('Kitchen')) && (await fac('Drill Dec 8.pdf')) === 'Kitchen', String(await fac('Drill Dec 8.pdf')));
    await run(() => folderDelete('Facility', 'Kitchen'), null, 300);
    const del = page.locator('#mdFoot button:has-text("Delete folder")').first();
    if (await del.count()) { await del.click(); await page.waitForTimeout(600); }
    check('deleting the Kitchen folder keeps its document, in the binder itself', !(await page.evaluate(() => subsOf('Facility').includes('Kitchen'))) && (await fac('Drill Dec 8.pdf')) === '', String(await fac('Drill Dec 8.pdf')));
    await reload();
    check('after a reload: Fire drills holds Drill Dec 1 and is still wet signature only; Drill Dec 8 loose; no Kitchen',
      (await fac('Drill Dec 1.pdf')) === 'Fire drills' && (await fac('Drill Dec 8.pdf')) === '' && await page.evaluate(() => v1278FolderMarked('Facility', 'Fire drills') && !subsOf('Facility').includes('Kitchen')),
      JSON.stringify([await fac('Drill Dec 1.pdf'), await fac('Drill Dec 8.pdf'), await page.evaluate(() => subsOf('Facility'))]));
  });

  // ================= 3. print and export by date, select all =================
  await section('3. print by date, select all, spreadsheet', async () => {
    await run(() => { closeAll(); go('templates'); v1256DocGo('Facility'); }, null, 400);
    check('a binder page has the Filed date filter', await page.evaluate(() => !!el('v1272DD')));
    await page.selectOption('#v1272DD', 'range'); await page.waitForTimeout(300);
    await page.fill('#view .v1272-df input[aria-label="From"]', '2001-01-01'); await page.locator('#view .v1272-df input[aria-label="From"]').dispatchEvent('change'); await page.waitForTimeout(300);
    await page.fill('#view .v1272-df input[aria-label="To"]', '2001-12-31'); await page.locator('#view .v1272-df input[aria-label="To"]').dispatchEvent('change'); await page.waitForTimeout(300);
    check('a date range with nothing filed in it shows no documents', await page.evaluate(() => document.querySelectorAll('#view .v1257-dr').length === 0), String(await page.evaluate(() => document.querySelectorAll('#view .v1257-dr').length)));
    await page.selectOption('#v1272DD', 'year'); await page.waitForTimeout(300);
    const all = page.locator('#view button.v1272-all').first();
    if (await all.count()) { await all.click(); await page.waitForTimeout(300); }
    check('Pick all picks every document shown', await page.evaluate(() => V1257_SEL.size >= 2), String(await page.evaluate(() => V1257_SEL.size)));
    const sheet = page.locator('#view button:has-text("List as spreadsheet")').first();
    if (await sheet.count()) { await sheet.click(); await page.waitForTimeout(1200); }
    check('List as spreadsheet downloads an .xlsx', downloads.some((n) => /\.xlsx$/.test(n)), JSON.stringify(downloads));
    await run(() => { V1257_SEL.clear(); closeAll(); go('safety'); }, null, 500);
    const Sf = await page.evaluate(() => el('view').innerText);
    check('Safety log: Pick dates with Last 3 years, Print this period, Spreadsheet', /Pick dates/.test(Sf) && /Print this period/.test(Sf) && /Spreadsheet/.test(Sf), Sf.slice(0, 200));
  });

  // ================= 4. the MAR in the Medical binder =================
  await section('4. MAR', async () => {
    await run(() => { closeAll(); openClient('cl-a'); v1271TabGo('cl-a', 'Medical'); }, null, 400);
    const M = await page.evaluate(() => ({ first: (document.querySelector('#view .v1260-files [data-fold]') || {}).getAttribute && document.querySelector('#view .v1260-files [data-fold]').getAttribute('data-fold'), card: !!el('v1274Card') }));
    check('a client’s Medical binder: the MAR folder first, and the MAR card', M.first === 'MAR' && M.card, JSON.stringify(M));
    await run(() => folderRename('Medical', 'MAR', 'Meds'), null, 300);
    check('renaming the MAR folder is refused, with a reason', await page.evaluate(() => subsOf('Medical').includes('MAR') && !subsOf('Medical').includes('Meds')) && /MAR/.test(await toastTxt()), await toastTxt());
    await run(() => folderDelete('Medical', 'MAR'), null, 300);
    const del = page.locator('#mdFoot button:has-text("Delete folder")').first();
    if (await del.count()) { await del.click(); await page.waitForTimeout(400); }
    check('deleting the MAR folder is refused', await page.evaluate(() => subsOf('Medical').includes('MAR')));
    await page.evaluate(() => closeAll());
    await run(() => { openClient('cl-a'); v1271TabGo('cl-a', 'Medical'); }, null, 300);
    await page.click('#v1274Card button:has-text("Upload the signed MAR")'); await page.waitForTimeout(300);
    await page.setInputFiles('#udFile', { name: 'mar-dec.pdf', mimeType: 'application/pdf', buffer: PDF('mar') });
    await run(() => uploadDocSave('cl-a'), null, 1000);
    const m = await cdoc('cl-a', '^Signed MAR');
    check('Upload the signed MAR files it in Medical › MAR, named for the client and month', m && m.b === 'Medical' && m.sb === 'MAR' && /1234567/.test(m.n), JSON.stringify(m));
    await page.click('#v1274Card button:has-text("Print the blank MAR")').catch(() => {}); await page.waitForTimeout(300);
    check('Print the blank MAR opens the blank with Ezra’s fields', await page.evaluate(() => /Drug/.test(el('modal').innerText) && /Facility Name/i.test(el('modal').innerText) && /Record #/.test(el('modal').innerText)));
    await page.evaluate(() => closeAll());
  });

  // ================= 5. the face sheet =================
  await section('5. face sheet', async () => {
    await run(() => { closeAll(); openClient('cl-a'); }, null, 400);
    await page.click('#v1275Fill'); await page.waitForTimeout(250);
    await page.fill('#fs_gender', 'Female'); await page.fill('#fs_lang', 'English'); await page.fill('#fs_faddr', '12 Pine Road, Truckee');
    await page.click('#v1275Save'); await page.waitForTimeout(900);
    await page.click('#v1275Fill'); await page.waitForTimeout(250);
    await page.fill('#fs_gender', 'Woman'); await page.click('#v1275Save'); await page.waitForTimeout(900);
    const fs = prog('facesheet') || {};
    check('face sheet details saved, then edited (Female → Woman), with the home’s address shared', fs.map && fs.map['cl-a'] && fs.map['cl-a'].gender === 'Woman' && fs.map['cl-a'].lang === 'English' && fs.homes && fs.homes['Maple House'] && fs.homes['Maple House'].faddr === '12 Pine Road, Truckee', JSON.stringify(fs));
    await page.click('#v1275Fill'); await page.waitForTimeout(250);
    await page.fill('#fs_marks', 'SSN 123456789'); await page.click('#v1275Save'); await page.waitForTimeout(400);
    check('a detail with an ID number in it is turned away', !(prog('facesheet').map['cl-a'].marks || '').includes('123456789'));
    await page.evaluate(() => closeAll());
    // a photo
    await page.setInputFiles('#view .v1273-up', { name: 'me.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }).catch(() => {});
    await page.waitForTimeout(1500);
    check('a face sheet photo is filed in Agency › Face Sheet', !!(await cdoc('cl-a', '^Face sheet photo')) && (await cdoc('cl-a', '^Face sheet photo')).sb === 'Face Sheet', JSON.stringify(await cdoc('cl-a', '^Face sheet photo')));
    await reload();
    await run(() => openClient('cl-b'), null, 400);
    check('after a reload, the other client in Maple House shows the shared facility address', /12 Pine Road, Truckee/.test(await page.evaluate(() => el('view').innerText)));
    await run(() => openClient('cl-a'), null, 400);
    check('…and the client’s own details are back (Woman, English)', await page.evaluate(() => /Woman/.test(el('view').innerText) && /English/.test(el('view').innerText)));
  });

  // ================= 6. staff: onboarding steps, a training, access levels =================
  await section('6. staff', async () => {
    await run(() => { closeAll(); openStaffPage('s-1'); }, null, 400);
    for (const t of ['Shadow a shift', 'Read the house rules', 'CPR video']) {
      await page.click('#v1271Ob >> text=＋ Add a step'); await page.waitForTimeout(250);
      await page.fill('#v1271ObT', t); await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(300);
    }
    await page.click('#v1271Ob >> text=✎ Edit steps'); await page.waitForTimeout(250);
    const ed = page.locator('#v1271Ob .v1271-obr .inp').first();
    await ed.fill('Shadow two shifts'); await ed.press('Tab'); await page.waitForTimeout(200);
    await page.locator('#v1271Ob .v1271-obr').nth(2).locator('button[aria-label="Move up"]').click(); await page.waitForTimeout(250);
    await page.locator('#v1271Ob .v1271-obr').nth(0).locator('button[aria-label="Remove step"]').click(); await page.waitForTimeout(250);
    await page.evaluate(() => { const b = [...document.querySelectorAll('#mdFoot button, #modal button')].find((x) => /Remove step/.test(x.textContent)); if (b) b.click(); });
    await page.waitForTimeout(400);
    const O = await page.evaluate(() => (OB_ASSIGN['s-1'] || []).map((x) => x.t));
    check('onboarding steps on the staff page: added, renamed, moved up, removed', JSON.stringify(O) === JSON.stringify(['CPR video', 'Read the house rules']), JSON.stringify(O));
    await run(() => obToggle('s-1', 0), null, 400);
    // access level
    await page.click('#view .page-h button:has-text("Access level")'); await page.waitForTimeout(250);
    await page.selectOption('#modal select', 'nurse').catch(() => {}); await page.click('#mdFoot .btn.navy').catch(() => {}); await page.waitForTimeout(500);
    check('Access level: Robin is a Nurse', await page.evaluate(() => v1273Lv('s-1') === 'nurse'), await page.evaluate(() => v1273Lv('s-1')));
    // a training made from the staff page
    await run(() => { TRAINING.length = 0; assignPicker('s-1'); }, null, 300);
    await page.click('#mdFoot >> text=Create a new training'); await page.waitForTimeout(400);
    await page.fill('#v1260B .v1260-ft', 'Med pass basics'); await page.waitForTimeout(100);
    await page.locator('#v1260B .v1260-bact button').filter({ hasText: /Create|Save/ }).last().click(); await page.waitForTimeout(800);
    check('a training created from the staff page is assigned to them', await page.evaluate(() => TRAINING.some((t) => t.n === 'Med pass basics' && (t.asg || []).includes('s-1'))), JSON.stringify(await page.evaluate(() => TRAINING.map((t) => [t.n, t.asg]))));
    await reload();
    const A = await page.evaluate(() => ({ ob: (OB_ASSIGN['s-1'] || []).map((x) => x.t + ':' + x.d), lv: v1273Lv('s-1'), tr: TRAINING.filter((t) => (t.asg || []).includes('s-1')).map((t) => t.n) }));
    check('after a reload: the steps in order with the first ticked, Nurse, the training', A.ob.join('|') === 'CPR video:1|Read the house rules:0' && A.lv === 'nurse' && A.tr.includes('Med pass basics'), JSON.stringify(A));
    await run(() => go('team'), null, 400);
    const SL = await page.evaluate(() => { const th = [...document.querySelectorAll('#view thead th')].map((x) => x.textContent.trim()); const row = document.querySelector('#view tr[onclick*="s-1"]'); return { th, row: row ? row.innerText : '' }; });
    check('the Staff list shows Access (Nurse) and Onboarding (1 of 2)', SL.th.some((x) => /^Access/.test(x)) && SL.th.includes('Onboarding') && /Nurse/.test(SL.row) && /1 of 2/.test(SL.row), JSON.stringify(SL));
  });

  // ================= 7. the SIR =================
  await section('7. SIR', async () => {
    await run(() => { closeAll(); go('incidents'); }, null, 400);
    await run(() => v1276Open('cl-a'), null, 500);
    check('Report incident opens Alta’s SIR form', await page.evaluate(() => !!el('sir_desc') && /Special Incident Report/i.test(el('modal').innerText)));
    await page.evaluate(() => { const s = el('icType'); if (s) { const o = [...s.options].find((x) => /Medication error/i.test(x.textContent)) || s.options[1]; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    await page.waitForTimeout(200);
    await page.fill('#sir_desc', 'Evening dose given an hour late.');
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(1200);
    const inc = await page.evaluate(() => { const i = INCIDENTS.find((x) => x.cid === 'cl-a'); const d = i && DOCS.find((x) => x.n === i.doc); return d ? { b: docBinderOf(d), sb: docSubOf(d, 'Agency') } : null; });
    check('the filed SIR lands in the client’s Agency binder, SIR folder', inc && inc.b === 'Agency' && inc.sb === 'SIR', JSON.stringify(inc));
    const id = await page.evaluate(() => (INCIDENTS.find((i) => i.cid === 'cl-a') || {}).id);
    await run((id) => v1276Edit(id), id, 600);
    await page.fill('#sir_desc', 'Evening dose given an hour late. Prescriber told.');
    await page.locator('#modal button').filter({ hasText: /Save|File report|Update/ }).last().click(); await page.waitForTimeout(1200);
    await reload();
    const saved = await page.evaluate((id) => { const i = INCIDENTS.find((x) => x.id === id); const f = Object.values(FILLED).find((x) => x && x.sir && x.sir.desc && /Evening dose/.test(x.sir.desc)); return { inc: !!i, desc: f && f.sir.desc }; }, id);
    check('after a reload: the incident and its edited SIR', saved.inc && /Prescriber told/.test(saved.desc || ''), JSON.stringify(saved));
  });

  // ================= 8. the weekly accountability sheet and the calendar =================
  await section('8. accountability and calendar', async () => {
    await run(() => { closeAll(); go('acct'); }, null, 500);
    const A = await page.evaluate(() => ({ sheet: !!document.querySelector('.v1277-day'), marks: [...document.querySelectorAll('.v1277-code[data-pick]')].map((x) => x.dataset.pick).join('') }));
    check('Accountability is the Weekly Resident Accountability sheet (C D H V I)', A.sheet && A.marks.includes('CDHVI'), JSON.stringify(A));
    const c = (h) => page.locator('.v1277-day:nth-child(2) .v1277-row[data-cid="cl-a"] .v1277-c').nth(h);
    await page.click('.v1277-code[data-pick="D"]'); await page.waitForTimeout(150);
    await drag(c(3), c(6));
    const n = await page.evaluate(() => WHEREABOUTS.filter((w) => w.cid === 'cl-a').length);
    check('hours dragged on the sheet make an entry', n >= 1, String(n));
    await reload();
    await run(() => go('acct'), null, 600);
    const t = await page.evaluate(() => [...document.querySelectorAll('.v1277-day:nth-child(2) .v1277-row[data-cid="cl-a"] .v1277-c')].map((x) => x.dataset.k || '.').join(''));
    check('after a reload the hours are still marked D', /DDDD/.test(t), t);
    await run(() => { closeAll(); go('calendar'); }, null, 500);
    check('Calendar: no Colors and text button in its header (it is in the gear’s Calendar settings)', await page.evaluate(() => !document.querySelector('#v1259QB') && ![...document.querySelectorAll('#view .page-h button, #view .page-hd button')].some((b) => /Colors and text/.test(b.textContent))));
  });

  // ================= 9. wet signature, on a template, end to end after a reload =================
  await section('9. wet signature', async () => {
    await run(() => { closeAll(); go('forms'); }, null, 500);
    const t = await page.evaluate(() => (TEMPLATES5[0] || {}).id);
    await run((id) => v1278ToggleTpl(id), t, 400);
    await reload();
    check('after a reload the template is still wet signature only', await page.evaluate((id) => v1278TplWet(TEMPLATES5.find((x) => x.id === id)), t));
    await run((id) => { closeAll(); go('forms'); v1278ToggleTpl(id); }, t, 400);
    check('…and Allow e-signing again takes it off', await page.evaluate((id) => !v1278TplWet(TEMPLATES5.find((x) => x.id === id)), t));
  });

  // ================= 10. a built-in client binder renamed; a template dragged into a client binder's folder =================
  await section('10. client binder names and templates', async () => {
    // the top of Documents lists client binders as "Every client has"; they are renamed on a client's tab, on
    // Documents › a client, or on Templates (every one of those with the gear on)
    await run(() => { closeAll(); go('forms'); }, null, 400);
    await gearOn();
    const live = await page.evaluate(() => [...document.querySelectorAll('#view [data-rnk^="binder:"]')].filter((x) => x.classList.contains('rn-live')).map((x) => x.dataset.rnk));
    check('gear on, Templates: every client binder’s name can be typed over', ['binder:Daily', 'binder:Medical', 'binder:Agency', 'binder:Behavioral'].every((k) => live.includes(k)), JSON.stringify(live));
    await gearOff();
    await run(() => { closeAll(); openClient('cl-a'); v1271TabGo('cl-a', 'Medical'); }, null, 400);
    await gearOn();
    let r = await retype('binder:Medical', 'Health binder');
    check('gear on, a client’s Medical tab: the binder renamed Health binder by typing over its name', r === 'ok' && await page.evaluate(() => FOLDER_NAMES.Medical === 'Health binder'), r);
    await gearOff();
    await run(() => openClient('cl-a'), null, 400);
    check('…the client’s page tab reads Health binder', await page.evaluate(() => [...document.querySelectorAll('#view .tabs button')].some((b) => b.textContent.trim() === 'Health binder')));
    // Templates: drag a template onto a client binder's folder card
    await run(() => { closeAll(); go('forms'); v1256TplGo('Medical'); }, null, 500);
    const k1 = await page.evaluate(() => { const r = document.querySelector('#view [data-trow]'); return r && r.dataset.trow; });
    if (k1) await drag(page.locator(`#view [data-trow="${k1}"]`).first(), page.locator('#view [data-tsf="Medical::Dental"]').first());
    const pl = await page.evaluate((k) => tplRowPlace(k), k1);
    check('Templates: a form dragged onto a client binder’s Dental folder card moves there', pl && pl.b === 'Medical' && pl.sub === 'Dental', k1 + ' ' + JSON.stringify(pl));
    await reload();
    check('after a reload: Health binder, and the form still in Dental', await page.evaluate((k) => FOLDER_NAMES.Medical === 'Health binder' && (tplRowPlace(k) || {}).sub === 'Dental', k1));
    await run(() => { closeAll(); go('forms'); }, null, 300);
    await gearOn(); r = await retype('binder:Medical', 'Medical binder'); await gearOff();
    check('…and renamed back from Templates', r === 'ok' && await page.evaluate(() => FOLDER_NAMES.Medical === 'Medical binder'), r);
  });

  // ================= 11. staff: what they can and cannot do; a phone =================
  await section('11. staff and a phone', async () => {
    const { ctx: c2, page: p2 } = await H.newPage(env, { viewport: { width: 390, height: 844 }, bucket: errors });
    p2.on('dialog', (d) => d.accept());
    await p2.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await p2.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    await p2.evaluate(() => signIn('staff')); await p2.waitForFunction(() => state.role === 'staff'); await p2.waitForTimeout(300);
    const fits = async (label, fn) => { await p2.evaluate(fn); await p2.waitForTimeout(400);
      check(`phone, staff: ${label} fits (nothing scrolls sideways)`, await p2.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), await p2.evaluate(() => document.scrollingElement.scrollWidth + ' > ' + innerWidth)); };
    const cid = await p2.evaluate(() => visibleClients()[0].id);
    await p2.evaluate((cid) => { openClient(cid); v1271TabGo(cid, 'Behavioral'); }, cid); await p2.waitForTimeout(400);
    check('phone, staff: a client’s Behavioral tab fits', await p2.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    check('staff: no ＋ Binder on a client’s page, no binder renaming', await p2.evaluate(() => !document.querySelector('#view .v1271-addb') && !document.querySelector('#view .rn-live')));
    await p2.evaluate((cid) => { openClient(cid); v1271TabGo(cid, 'Medical'); }, cid); await p2.waitForTimeout(400);
    check('staff: the MAR card with Upload the signed MAR (staff file MARs)', await p2.evaluate(() => !!el('v1274Card') && /Upload the signed MAR/.test(el('v1274Card').innerText)));
    await fits('the Weekly Resident Accountability sheet', () => go('acct'));
    await fits('Documents', () => go('templates'));
    await fits('Templates', () => go('forms'));
    await fits('the Safety log', () => go('safety'));
    await p2.evaluate(() => go('forms')); await p2.waitForTimeout(300);
    check('staff: no Wet signature only toggles on Templates', await p2.evaluate(() => !/Wet signature only/.test(JSON.stringify(Object.values(RM_ITEMS || {}).flat().map((x) => x && x.l)))));
    await c2.close();
  });

  check('no page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
  await ctx.close();
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n'));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
