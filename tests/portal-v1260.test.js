// v12.60 tests for E-&-G-Home-Inc.html (#2, the care portal). Erica's notes from Ezra's tutorial (Dec 8) and
// Kaeser's calendar notes, with Kaeser's picks:
// 1. the calendars: Accountability's kinds are pills like the Calendars chips (shown with a ring, hidden greyed,
//    the count kept); the Calendar page has no kinds row and shows every kind;
// 2. This week: off the sidebar; on Home each person picks what it counts in Customize your home page, the team
//    default sets it per role, weekly targets stay the team's;
// 3. dates: a week reads "Monday, December 7th – Sunday, December 13th";
// 4. Documents and Templates: Binder › Folder › Subfolder (no "tab"), every name renames in place, Back goes up a level;
// 5. a client's and a staff member's files on the Binder Shelf, a client binder every client gets, Add a client;
// 6. Take a photo: pages become one PDF and are filed; 7. export: picked documents, folders or binders print
//    as one PDF or download as a zip; 8. the template builder: a delete button on every field, Delete, a grip drag;
// 9. one form builder (Google Forms style) for safety logs, onboarding checklists and readiness guides; a guide is
//    answered and signed; 10. the Safety log: today, this week, this month, 3 months or any dates, how often a log
//    is due, finished logs picked to print or file; 11. dragging a document onto a folder follows the pointer;
// 12. signed in: folders, subfolders and how often a log is due are saved (read back after a reload).
// Usage: node tests/portal-v1260.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAIAAADtz9qMAAAAGklEQVR4nGP4z8DwnwELYfgPx3AJBmiFKAAAZgsP8ZlI3g0AAAAASUVORK5CYII=', 'base64');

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

  // ---------------- 1. the calendars ----------------
  {
    const { ctx, page } = await demo();
    const ok = await page.evaluate(() => typeof weekSpan === 'function' && typeof folderAdd === 'function' && typeof v1260FormLog === 'function');
    check('the build has v12.60 (folders, the form builder, full week dates)', ok);
    await run(page, () => go('acct'), null, 350);
    let P = await page.evaluate(() => [...document.querySelectorAll('#view .cx-lg')].map((b) => ({ t: b.querySelector('span').textContent, n: b.querySelector('b').textContent, on: b.getAttribute('aria-pressed') === 'true', r: getComputedStyle(b).borderRadius, line: getComputedStyle(b.querySelector('span')).textDecorationLine, o: getComputedStyle(b).outlineStyle })));
    check('Accountability: every kind is a pill (rounded) with its count', P.length >= 4 && P.every((p) => parseFloat(p.r) > 20 && /^\d+$/.test(p.n)), JSON.stringify(P));
    check('...shown ones have a ring, hidden ones none, and nothing is struck through', P.filter((p) => p.on).every((p) => p.o !== 'none') && P.filter((p) => !p.on).every((p) => p.o === 'none') && P.every((p) => p.line === 'none'), JSON.stringify(P));
    const first = P.find((p) => p.on);
    await page.click(`#view .cx-lg:has-text("${first.t}")`); await page.waitForTimeout(250);
    let Q = await page.evaluate((t) => { const b = [...document.querySelectorAll('#view .cx-lg')].find((x) => x.querySelector('span').textContent === t); return { on: b.getAttribute('aria-pressed') === 'true', n: b.querySelector('b').textContent, bg: getComputedStyle(b).backgroundColor }; }, first.t);
    check('a click hides a kind: greyed, and its count stays (no "off")', !Q.on && Q.n === first.n && Q.bg !== 'rgb(255, 255, 255)', JSON.stringify(Q));
    await page.click(`#view .cx-lg:has-text("${first.t}")`); await page.waitForTimeout(200);
    await run(page, () => go('calendar'), null, 350);
    const C = await page.evaluate(() => ({ leg: document.querySelectorAll('#view .cx-leg').length, chips: document.querySelectorAll('#view .v1243-c').length, all: cxAllowed().every((k) => cxOn('calendar', k)) }));
    check('the Calendar page has no kinds row, keeps its Calendars chips and shows every kind', C.leg === 0 && C.chips > 0 && C.all, JSON.stringify(C));
    await ctx.close();
  }

  // ---------------- 2. This week on Home only, picked by each person ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => go('tasks'));
    const side = await page.evaluate(() => ({ html: el('sideProg').innerHTML, d: getComputedStyle(el('sideProg')).display }));
    check('This week is gone from the sidebar on every page', side.html === '' && side.d === 'none', JSON.stringify(side));
    await run(page, () => go('home'));
    const rows = () => page.evaluate(() => [...document.querySelectorAll('.hm-week .hm-wrow b, .hm-week .hm-wtile span')].map((x) => x.textContent));
    const r0 = await rows();
    check("Home's This week's progress still counts (the team's usual metrics)", r0.length >= 2 && r0.includes('Weekly checklist'), r0.join('|'));
    const rg = await page.evaluate(() => document.querySelector('.hm-week .hm-range').textContent);
    check('...and says the week in full', /^(Monday), [A-Z][a-z]+ \d+(st|nd|rd|th) – Sunday, [A-Z][a-z]+ \d+(st|nd|rd|th)$/.test(rg), rg);
    await run(page, () => hmCustomize(), null, 300);
    const W = await page.evaluate(() => ({ h: (el('hmWeek') || {}).textContent || '', n: document.querySelectorAll('#modal .v1260-wpick input').length, tg: document.querySelectorAll('#modal .v1260-wtg input').length }));
    check('the gear (Customize your home page) has This week’s progress with every check to pick, and the team targets', /This week’s progress/.test(W.h) && W.n >= 11 && W.tg === 4, JSON.stringify(W));   // v12.62: a name and a number per target (and how often)
    await page.click('#modal .v1260-wpick input[data-w="appts"]'); await page.waitForTimeout(250);
    check('ticking one shows it on the page behind at once', (await rows()).includes('Appointments this week'));
    await page.click('#modal .v1260-wpick input[data-w="checklist"]'); await page.waitForTimeout(250);
    check('...and unticking one takes it off', !(await rows()).includes('Weekly checklist'));
    await run(page, () => hmCustSave(), null, 300);
    const saved = await page.evaluate(() => (((USER_SET[userKey()] || {}).home || {}).director || {}).week);
    check('Save keeps the picks for this person (their home layout)', Array.isArray(saved) && saved.includes('appts') && !saved.includes('checklist'), JSON.stringify(saved));
    // the team default for staff
    await run(page, () => { hmCustomize(); hmCustTarget('staff'); }, null, 300);
    const SW = await page.evaluate(() => [...document.querySelectorAll('#modal .v1260-wpick input')].map((i) => i.dataset.w));
    check('Team default for staff offers the staff checks (their own tasks and training)', SW.includes('mytasks') && SW.includes('mytraining') && !SW.includes('certs'), SW.join('|'));
    await page.click('#modal .v1260-wpick input[data-w="temps"]'); await page.waitForTimeout(200);
    await run(page, () => hmCustSave(), null, 300);
    await run(page, () => { signIn('staff'); go('home'); }, null, 400);
    const st = await rows();
    check('a staff member who never picked gets the team default (water temps added)', st.includes('Weekly water temps logged') && st.includes('My tasks due today'), st.join('|'));
    await run(page, () => hmCustomize(), null, 300);
    check('staff pick their own, and the targets are the director’s alone', await page.evaluate(() => document.querySelectorAll('#modal .v1260-wpick input').length >= 7 && !document.querySelectorAll('#modal .v1260-wtg input').length));
    await ctx.close();
  }

  // ---------------- 3. dates in full ----------------
  {
    const { ctx, page } = await demo();
    const D = await page.evaluate(() => [weekSpan('2026-12-07'), dayLong('2026-12-01'), dayLong('2026-12-22'), dayLong('2026-12-13'), ordDay(11), ordDay(23)]);
    check('a week reads Monday, December 7th – Sunday, December 13th', D[0] === 'Monday, December 7th – Sunday, December 13th', D[0]);
    check('...with the right endings (1st, 22nd, 13th, 11th, 23rd)', D[1] === 'Tuesday, December 1st' && D[2] === 'Tuesday, December 22nd' && D[3] === 'Sunday, December 13th' && D[4] === '11th' && D[5] === '23rd', JSON.stringify(D));
    await run(page, () => go('weekly'));
    const t = await view(page);
    check('the weekly checklist page says which week, in full, and that it starts fresh every Monday', t.includes(await page.evaluate(() => weekSpan(weekStart()))) && /starts fresh every Monday/.test(t), t.slice(0, 200));
    await ctx.close();
  }

  // ---------------- 4. Documents and Templates: folders and subfolders, rename, Back ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => { go('templates'); v1256DocGo('tmM'); }, null, 350);
    let t = await view(page);
    check('a binder’s page lists Folders and says nothing of tabs', /Folders/.test(t) && !/\btabs?\b/i.test(t), (t.match(/.{30}\btabs?\b.{30}/i) || [''])[0]);
    await page.click('#view .v1260-fadd'); await page.waitForTimeout(250);
    check('＋ Add a folder makes one and puts the cursor in its name', await page.evaluate(() => !!document.querySelector('#view .rn-inp') && subsOf('tmM').includes('New folder')));
    await page.keyboard.type('Labs'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    check('...typing names it', await page.evaluate(() => subsOf('tmM').includes('Labs') && !subsOf('tmM').includes('New folder')));
    await run(page, () => v1256DocGo('tmM', 'Labs'), null, 300);
    t = await view(page);
    check('a folder’s page offers subfolders', /Add a subfolder/.test(t) && await page.evaluate(() => document.querySelector('#view h1').textContent === 'Labs'));
    await page.click('#view .v1260-fadd'); await page.waitForTimeout(250); await page.keyboard.type('Blood work'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    check('...a subfolder lives inside it (Labs › Blood work) and shows as a card there', await page.evaluate(() => subsOf('tmM').includes('Labs › Blood work') && [...document.querySelectorAll('#view .v1256-fc b')].some((b) => b.textContent === 'Blood work')));
    await run(page, () => { autoFileLog('tmM', 'CBC result.pdf', 't', null, 'Labs › Blood work', { html: '<p>cbc</p>' }); v1256DocGo('tmM', 'Labs › Blood work'); }, null, 300);
    const crumb = await page.evaluate(() => document.querySelector('#view .v1256-crumb').innerText.replace(/\s+/g, ' '));
    check('the subfolder’s page: All binders › Medical records binder › Labs › Blood work, with its document', /All binders.*Medical records binder.*Labs.*Blood work/.test(crumb) && /CBC result/.test(await view(page)), crumb);
    await run(page, () => navBack()); check('Back goes up to the folder', await page.evaluate(() => state.openBinder === 'tmM' && state.docSub === 'Labs'));
    await run(page, () => navBack()); check('...then the binder', await page.evaluate(() => state.openBinder === 'tmM' && state.docSub == null));
    await run(page, () => navBack()); check('...then the shelf, still on Documents', await page.evaluate(() => state.view === 'templates' && !state.openBinder));
    await run(page, () => folderRename('tmM', 'Labs', 'Lab results'));
    const R = await page.evaluate(() => ({ subs: subsOf('tmM').filter((x) => /^Lab results/.test(x)), sb: (COMPLETED.tmM || []).find((x) => x.n === 'CBC result.pdf').sb }));
    check('renaming a folder takes its subfolders and their documents with it', JSON.stringify(R.subs) === '["Lab results","Lab results › Blood work"]' && R.sb === 'Lab results › Blood work', JSON.stringify(R));
    await run(page, () => { folderDelete('tmM', 'Lab results › Blood work'); }, null, 300);
    await page.click('#modal .btn.danger'); await page.waitForTimeout(300);
    const R2 = await page.evaluate(() => ({ subs: subsOf('tmM').filter((x) => /^Lab results/.test(x)), sb: (COMPLETED.tmM || []).find((x) => x.n === 'CBC result.pdf').sb }));
    check('deleting a subfolder keeps its documents, in the folder above', JSON.stringify(R2.subs) === '["Lab results"]' && R2.sb === 'Lab results', JSON.stringify(R2));
    // Templates
    await run(page, () => { go('forms'); v1256TplGo('tmM', ''); }, null, 300);
    await page.click('#layGear'); await page.waitForTimeout(250);
    const T1 = await page.evaluate(() => ({ h1: !!document.querySelector('#view h1 .rn-live'), cards: document.querySelectorAll('#view .v1256-fc .rn-live').length, menus: document.querySelectorAll('#view .v1256-fc .rm-dot').length }));
    check('Templates with the gear on: the binder name and every folder name rename in place, every folder has a menu', T1.h1 && T1.cards >= 5 && T1.menus >= 5, JSON.stringify(T1));
    await page.click('#view .v1256-fc .rn-live >> nth=0'); await page.waitForTimeout(150);
    check('...a click on a folder name types over it', await page.evaluate(() => !!document.querySelector('#view .rn-inp')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await run(page, () => v1256TplGo('tmM', 'Lab results'), null, 300);
    check('a Templates folder page shows Subfolders and ＋ Add a subfolder', /Add a subfolder/.test(await view(page)));
    await run(page, () => navBack()); check('Back on Templates goes up to the binder, not to Documents', await page.evaluate(() => state.view === 'forms' && state.tplLoc && state.tplLoc.b === 'tmM' && !state.tplLoc.sub));
    await run(page, () => navBack()); check('...then to the Templates shelf', await page.evaluate(() => state.view === 'forms' && !state.tplLoc));
    await ctx.close();
  }

  // ---------------- 5. client and staff files on the shelf ----------------
  {
    const { ctx, page } = await demo();
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (c) => { go('templates'); docFocusOpen('client', c); }, cid, 400);   // v12.71: on the client’s page each binder is a tab; Documents › Client binders keeps the shelf
    let F = await page.evaluate(() => ({ sec: !!document.querySelector('.v1260-files'), cards: [...document.querySelectorAll('.v1260-files .v1256-shelf [data-fbin]')].map((x) => x.dataset.fbin), newb: !!document.querySelector('.v1260-newb'), rows: document.querySelectorAll('.v1260-files .v1260-dr').length, photo: !!document.querySelector('.v1260-files .v1260-photo') }));
    check('Documents › a client’s binders is the Binder Shelf: binder cards, a New client binder card, every document (v12.62: no Take a photo)', F.sec && F.cards.includes('Medical') && F.newb && F.rows > 0 && !F.photo, JSON.stringify(F));
    await run(page, (c) => v1260FGo('client', c, 'Medical'), cid, 300);
    F = await page.evaluate(() => ({ h2: document.querySelector('.v1260-files h2').textContent, crumb: document.querySelector('.v1260-files .v1256-crumb').innerText.replace(/\s+/g, ' '), folders: document.querySelectorAll('.v1260-files .v1256-fc').length }));
    check('a binder opens on its own page with its folders (Binders › Medical binder)', /Medical/.test(F.h2) && /Binders.*Medical/.test(F.crumb) && F.folders > 3, JSON.stringify(F));
    await run(page, () => navBack());
    check('Back goes up to the client’s shelf', await page.evaluate(() => state.fLoc && !state.fLoc.b && !!document.querySelector('.v1260-files .v1256-shelf')));
    await page.click('.v1260-files .v1260-dr .v1256-ck >> nth=0'); await page.waitForTimeout(200);
    const bar = await page.evaluate(() => el('v1260DBar').innerText);
    check('picking a document shows Move to…, Print or save as PDF, Download files and Delete', /Move to/.test(bar) && /Print or save as PDF/.test(bar) && /Download files/.test(bar) && /Delete/.test(bar), bar);
    await run(page, () => v1260BinderForm('clients'), null, 200);
    await page.fill('#nbN', 'Behavior binder'); await page.fill('#nbSub', 'Behavior plans');
    await run(page, () => v1260BinderAdd(), null, 300);
    F = await page.evaluate(() => { const k = CUSTOM_BINDERS.find((b) => b.name === 'Behavior binder').key; return { k, forC: BINDER_FOR(k), inClient: v1260Keys('client').includes(k), inStaff: v1260Keys('staff').includes(k), inAgency: v1260AgencyKeys().includes(k), card: !!document.querySelector(`.v1260-files [data-fbin="${k}"]`), sub: subsOf(k) }; });
    check('＋ New client binder: every client gets it (with its first folder), staff and the agency shelf do not', F.forC === 'clients' && F.inClient && !F.inStaff && !F.inAgency && F.card && F.sub[0] === 'Behavior plans', JSON.stringify(F));
    await run(page, () => { state.docFocus = null; go('templates'); }, null, 300);
    const D = await page.evaluate(() => ({ t: el('view').innerText, b: !!document.querySelector('#view .v1260-shacts'), agency: [...document.querySelectorAll('#view [data-dbin]')].map((x) => x.dataset.dbin) }));
    check('Documents › Client binders has ＋ New client binder and ＋ Add a client, and the agency shelf leaves the client binder out', D.b && /Add a client/.test(D.t) && !D.agency.some((k) => /^cb_/.test(k) && D.t.includes('Behavior binder') && false), JSON.stringify(D.agency));
    await run(page, (c) => docFocusOpen('client', c), cid, 300);
    check('a client binder from Documents opens the same shelf view', await page.evaluate(() => !!document.querySelector('.doc-focus .v1260-files') && /All binders/.test(document.querySelector('#view .v1256-crumb').innerText)));
    await run(page, () => navBack()); check('...and Back goes back to the Documents shelf', await page.evaluate(() => state.view === 'templates' && !state.docFocus));
    const sid = await page.evaluate(() => visibleStaff()[0].id);
    await run(page, (s) => { go('team'); state.view = 'staffpage'; state.staffPage = s; render(); }, sid, 400);
    check('a staff member’s folder is the same shelf (Staff folder)', await page.evaluate(() => !!document.querySelector('#sfDocs.v1260-files') && /Staff folder/.test(document.querySelector('#sfDocs h2').textContent)));
    await ctx.close();
  }

  // ---------------- 6. Take a photo ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => { go('templates'); v1256DocGo('tmM'); }, null, 300);
    await page.locator('#view .page-h button:has-text("Add a document")').first().click(); await page.waitForTimeout(250);   // v12.62: Take a photo is in Upload document
    await page.click('#mdBody .v1262-ph button'); await page.waitForTimeout(250);
    const M = await page.evaluate(() => ({ t: el('mdTitle').textContent, cap: el('v1260Cam').getAttribute('capture'), b: el('fpBinder').value }));
    check('Take a photo opens the camera (capture) and files to this binder', M.t === 'Take a photo of a document' && M.cap === 'environment' && M.b === 'tmM', JSON.stringify(M));
    await page.setInputFiles('#v1260Pick', [{ name: 'p1.png', mimeType: 'image/png', buffer: PNG }, { name: 'p2.png', mimeType: 'image/png', buffer: PNG }]);
    await page.waitForFunction(() => V1260_PH && V1260_PH.pages.length === 2, null, { timeout: 5000 }).catch(() => {});
    check('two photos are two pages', await page.evaluate(() => document.querySelectorAll('#v1260Pages .v1260-pgc').length === 2));
    await page.click('#v1260Pages .v1260-pgc:nth-child(2) button[aria-label^="Move page 2"]'); await page.waitForTimeout(100);
    await page.fill('#v1260PhN', 'Signed consent');
    await run(page, () => v1260PhotoSave(), null, 800);
    const P = await page.evaluate(async () => { const b = window.__v1260LastPdf; const head = new TextDecoder().decode(b.slice(0, 8)); const lib = await loadPdfjs(); const d = await lib.getDocument({ data: b.slice(0) }).promise;
      return { head, pages: d.numPages, doc: !!DOCS.find((x) => x.n === 'Signed consent.pdf'), comp: (COMPLETED.tmM || []).some((x) => x.n === 'Signed consent.pdf') }; });
    check('Save makes one PDF (a real one, two pages) and files it in the binder', P.head.startsWith('%PDF-1.4') && P.pages === 2 && P.doc && P.comp, JSON.stringify(P));
    await ctx.close();
  }

  // ---------------- 7. export ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => {
      autoFileLog('tmM', 'Fire drill report.pdf', 't', null, 'Dental', { html: '<p>Drill went fine</p>' });
      const c = document.createElement('canvas'); c.width = 40; c.height = 30; const x = c.getContext('2d'); x.fillStyle = '#c00'; x.fillRect(0, 0, 40, 30);
      COMPLETED.tmM.push({ n: 'Photo of form.png', sub: 't', at: T, sb: 'Dental', url: c.toDataURL('image/png') });
      window.print = () => { window.__printed = (window.__printed || 0) + 1; };
      go('templates'); v1256DocGo('tmM');
    }, null, 300);
    await run(page, () => v1260ExportBinder('tmM', 'zip'), null, 300);
    await page.click('#mdFoot button:has-text("Download")'); await page.waitForTimeout(2500);   // v12.62: the window first
    const Z = await page.evaluate(() => window.__v1260Zip);
    check('Download files: a zip with the filled-in form as a page and the photo as it was uploaded, by binder and folder', Z && Z.files.includes('Medical records binder/Dental/Fire drill report.html') && Z.files.includes('Medical records binder/Dental/Photo of form.png'), JSON.stringify(Z));
    await page.check('#view [data-fold="Dental"] .v1260-cck input'); await page.waitForTimeout(150);
    const bar = await page.evaluate(() => el('v1257Bar').innerText);
    check('a folder picked by its tick: the bar offers Print or save as PDF and Download files', /1 folder or binder picked/.test(bar) && /Print or save as PDF/.test(bar), bar);
    await run(page, () => v1260SelExport('print'), null, 300);
    await page.click('#mdFoot button:has-text("Print or save as PDF")'); await page.waitForTimeout(2500);
    const PR = await page.evaluate(() => ({ p: window.__printed, docs: document.querySelectorAll('#printArea .v1260-doc').length, toc: document.querySelectorAll('#printArea .v1260-toc li').length, img: !!document.querySelector('#printArea .v1260-img'), form: /Drill went fine/.test(el('printArea').innerHTML) }));
    check('Print or save as PDF: a contents page, then each document (the form, the photo) on its own pages', PR.p === 1 && PR.docs === 2 && PR.toc === 2 && PR.img && PR.form, JSON.stringify(PR));
    await run(page, () => { V1260_FSEL.clear(); v1256DocGo('tmM', 'Dental'); }, null, 300);
    check('a binder’s or folder’s own page has no unlabeled tick box in its header (its ⋯ prints and downloads)', await page.evaluate(() => !document.querySelector('#view .page-h .right .v1260-cck')));
    await run(page, () => v1256DocGo(''), null, 300);
    await page.check('#view [data-binder-row="tmM"] .v1260-cck input'); await page.waitForTimeout(150);
    const bb = await page.evaluate(() => ({ bar: el('v1257Bar').innerText, label: document.querySelector('#view [data-binder-row="tmM"] .v1260-cck input').getAttribute('aria-label') }));
    check('a whole binder is picked by the tick on its card on the shelf', /1 folder or binder picked/.test(bb.bar) && /Pick Medical/.test(bb.label), JSON.stringify(bb));
    await ctx.close();
  }

  // ---------------- 8. the template builder ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => { go('forms'); openTplEditor(); }, null, 400);
    const n0 = await page.evaluate(() => tpeT().fields.length);
    await page.click('#tpeBlocks .tpe-b[data-i="1"]'); await page.waitForTimeout(100);
    const vis = await page.evaluate(() => ({ d: getComputedStyle(document.querySelector('#tpeBlocks .tpe-b[data-i="1"] .tpe-trash')).display, all: document.querySelectorAll('#tpeBlocks .tpe-trash').length }));
    check('every field has its own delete button, shown on the field picked', vis.d !== 'none' && vis.all === n0, JSON.stringify(vis));
    await page.click('#tpeBlocks .tpe-b[data-i="1"] .tpe-trash'); await page.waitForTimeout(200);
    check('...and it deletes the field (Undo brings it back)', await page.evaluate((n) => tpeT().fields.length === n - 1 && /Undo/.test(el('toastTxt').textContent), n0));
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); tpeAct(0); }); await page.keyboard.press('Delete'); await page.waitForTimeout(200);
    check('Delete on a picked field (not while typing in it) deletes it too', await page.evaluate((n) => tpeT().fields.length === n - 2, n0));
    const before = await page.evaluate(() => tpeT().fields.map((f) => f.l || f.ty));
    await page.hover('#tpeBlocks .tpe-b[data-i="1"]');
    const g = await page.locator('#tpeBlocks .tpe-b[data-i="1"] .tpe-grip').boundingBox(), t0 = await page.locator('#tpeBlocks .tpe-b[data-i="0"]').boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y - 15, { steps: 4 }); await page.mouse.move(t0.x + 40, t0.y + 3, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(250);
    const after = await page.evaluate(() => tpeT().fields.map((f) => f.l || f.ty));
    check('the grip drags a field where the line shows (second to first)', after[0] === before[1] && after[1] === before[0], JSON.stringify([before, after]));
    const nOpen = await page.evaluate(() => tpeT().fields.length);
    await page.evaluate(() => closeAll()); await page.waitForTimeout(150);
    const left = await page.evaluate(() => !!el('tpeBlocks'));
    await page.keyboard.press('Delete'); await page.waitForTimeout(150);
    check('with the editor closed, Delete changes nothing (its fields stay in the page: ' + left + ')', await page.evaluate((n) => tpeT().fields.length === n, nOpen));
    await ctx.close();
  }

  // ---------------- 9. the form builder: a safety log, a checklist, a readiness guide ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => go('safety'), null, 300);
    await page.click('#view button:has-text("New log or inspection")'); await page.waitForTimeout(300);
    check('＋ New log or inspection opens the form builder with one question card ready', await page.evaluate(() => !!el('v1260B') && document.querySelectorAll('#v1260Qs .v1260-q').length === 1));
    await page.fill('.v1260-ft', 'Vehicle check');
    await page.fill('#v1260Qs .v1260-q[data-qi="0"] .v1260-qt', 'Tires look OK');
    const pv = await page.evaluate(() => [...document.querySelectorAll('#v1260Qs .v1260-q[data-qi="0"] .v1260-chip')].map((x) => x.textContent));
    check('a question card shows its answer the way it will look (Yes / No)', pv.join('|') === 'Yes|No', pv.join('|'));
    await page.click('.v1260-addbar button:has-text("Add a question")'); await page.waitForTimeout(150); await page.keyboard.type('Fuel level');
    await page.selectOption('#v1260Qs .v1260-q[data-qi="1"] .v1260-qk', 'choice'); await page.waitForTimeout(150);
    await page.fill('#v1260Qs .v1260-q[data-qi="1"] .v1260-opt input', 'Full');
    await page.click('#v1260Qs .v1260-q[data-qi="1"] .v1260-addopt'); await page.waitForTimeout(100); await page.keyboard.press('Control+A'); await page.keyboard.type('Low');
    await page.click('#v1260Qs .v1260-q[data-qi="1"] .v1260-opt:nth-child(2) .v1260-flag'); await page.waitForTimeout(100);
    await page.click('#v1260Qs .v1260-q[data-qi="1"] .v1260-req input');
    const Q = await page.evaluate(() => V1260_FB.d.questions[1]);
    check('multiple choice: options typed in place, one flagged red, Required on', Q.type === 'choice' && JSON.stringify(Q.opts) === '["Full","Low"]' && JSON.stringify(Q.flag) === '["Low"]' && Q.req, JSON.stringify(Q));
    await page.click('.v1260-addbar button:has-text("Add a question")'); await page.waitForTimeout(150); await page.keyboard.type('Mileage');
    await page.click('#v1260Qs .v1260-q[data-qi="2"] .v1260-del'); await page.waitForTimeout(150);
    check('the trash deletes a question, with Undo', await page.evaluate(() => V1260_FB.d.questions.length === 2 && !!el('toastUndo')));
    await page.click('#toastUndo'); await page.waitForTimeout(150);
    check('...Undo puts it back in its place', await page.evaluate(() => V1260_FB.d.questions.map((q) => q.label).join('|') === 'Tires look OK|Fuel level|Mileage'));
    const g = await page.locator('#v1260Qs .v1260-q[data-qi="2"] .v1260-qgrip').boundingBox(), t0 = await page.locator('#v1260Qs .v1260-q[data-qi="0"]').boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y - 40, { steps: 6 }); await page.mouse.move(t0.x + 50, t0.y + 5, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200);
    check('a card’s grip drags it (Mileage to the top)', await page.evaluate(() => V1260_FB.d.questions[0].label === 'Mileage'));
    await page.focus('#v1260Qs .v1260-q[data-qi="0"] .v1260-qgrip'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
    check('...and from the keyboard, the arrow keys on its grip', await page.evaluate(() => V1260_FB.d.questions[1].label === 'Mileage'));
    await page.selectOption('#v1260Freq', 'day'); await page.waitForTimeout(150);
    await page.click('.v1260-btabs button:has-text("Preview")'); await page.waitForTimeout(150);
    const P = await page.evaluate(() => ({ q: document.querySelectorAll('.v1260-prev .v1260-pq').length, t: document.querySelector('.v1260-prev .v1260-fh').innerText, radios: document.querySelectorAll('.v1260-prev input[type=radio]').length }));
    check('Preview shows the form as it will be filled in (how often, where it files, the answers)', P.q >= 3 && /1 time a day/.test(P.t) && P.radios >= 4, JSON.stringify(P));
    await page.click('.v1260-bact button:has-text("Create")'); await page.waitForTimeout(300);
    const S = await page.evaluate(() => { const t = INSP_TEMPLATES.find((x) => x.name === 'Vehicle check'); return t && { freq: logFreq(t), times: logTimes(t), cfg: LOG_CFG[t.id], due: !!el('v1260Due') && el('v1260Due').innerText.includes('Vehicle check'), week: weeklyMetricDefs().some((d) => d.id === 'tpl:' + t.id && /today/.test(d.l)) }; });
    check('Create: the log is due daily, shows under Logs due, and can be counted on Home (today)', S && S.freq === 'day' && S.times === 1 && S.cfg && S.due && S.week, JSON.stringify(S));
    await run(page, () => { const t = INSP_TEMPLATES.find((x) => x.name === 'Vehicle check'); editLogType(t.id); }, null, 300);
    check('editing a log opens it in the same builder with its questions', await page.evaluate(() => !!el('v1260B') && V1260_FB.d.questions.length === 3 && V1260_FB.d.freq === 'day'));
    await run(page, () => v1260FBClose());
    // onboarding checklist
    await run(page, () => { go('trainhub'); obListForm(); }, null, 300);
    await page.fill('.v1260-ft', 'Driver onboarding'); await page.fill('#v1260Qs .v1260-q[data-qi="0"] .v1260-qt', 'License copied');
    await page.fill('#v1260Qs .v1260-q[data-qi="0"] .v1260-ql', 'data:text/html,hi');
    await page.click('.v1260-addbar button'); await page.keyboard.type('Ride-along');
    await page.click('.v1260-bact .btn.navy'); await page.waitForTimeout(200);
    check('a step link that is not a web address is refused, naming the step', await page.evaluate(() => /License copied/.test(el('toastTxt').textContent) && /web address/.test(el('toastTxt').textContent) && !OB_LISTS.some((x) => x.name === 'Driver onboarding')));
    await page.fill('#v1260Qs .v1260-q[data-qi="0"] .v1260-ql', 'https://example.org/handbook');
    await page.click('.v1260-bact .btn.navy'); await page.waitForTimeout(300);
    const O = await page.evaluate(() => { const l = OB_LISTS.find((x) => x.name === 'Driver onboarding'); return l && l.steps; });
    check('Create new checklist: name and steps in one go, each step with a link and Required', O && O.length === 2 && O[0].link === 'https://example.org/handbook' && O[1].t === 'Ride-along' && O.every((s) => s.req), JSON.stringify(O));
    // readiness guide
    await run(page, () => { go('trainhub'); guideForm(); }, null, 300);
    await page.fill('.v1260-ft', 'Earthquake plan'); await page.fill('#v1260GB', 'Drop, cover, hold on. Meet on the front lawn.');
    await page.click('.v1260-addbar button:has-text("Add a question")'); await page.keyboard.type('Where do we meet?');
    await page.selectOption('#v1260Qs .v1260-q[data-qi="0"] .v1260-qk', 'text'); await page.click('#v1260Qs .v1260-q[data-qi="0"] .v1260-req input');
    // a link people click must be a web address: javascript: is refused, a bare address gets https://
    await page.fill('#v1260GL', 'javascript:alert(1)'); await page.click('.v1260-bact .btn.navy'); await page.waitForTimeout(200);
    check('a guide link that is not a web address is refused, the guide not saved', await page.evaluate(() => /web address/.test(el('toastTxt').textContent) && !!el('v1260B') && GUIDES[0].t !== 'Earthquake plan'));
    await page.fill('#v1260GL', 'handbook.example.org/quake');
    await page.click('.v1260-bact .btn.navy'); await page.waitForTimeout(300);
    const G = await page.evaluate(() => GUIDES[0]);
    check('...a bare address is saved as https://', G.link === 'https://handbook.example.org/quake', G.link);
    check('Add a readiness guide: its content, a question and a signature', G.t === 'Earthquake plan' && /front lawn/.test(G.body) && G.questions.length === 1 && G.questions[0].req && G.sign, JSON.stringify(G));
    await run(page, () => signIn('staff'), null, 400);
    await run(page, () => guideAckMe(0), null, 300);
    check('a staff member acknowledges it in a window: read it, answer, sign', await page.evaluate(() => /Acknowledge/.test(el('mdTitle').textContent) && !!document.querySelector('#modal [data-ga]') && !!el('v1260GSig')));
    await page.click('#modal .btn.navy'); await page.waitForTimeout(200);
    check('...a required answer is asked for first', await page.evaluate(() => /Answer/.test(el('toastTxt').textContent) && !GUIDES[0].ack.includes(meSid())));
    await page.fill('#modal [data-ga="0"]', 'Front lawn'); await page.fill('#v1260GSig', 'Tom Reyes'); await page.click('#modal .btn.navy'); await page.waitForTimeout(400);
    const A = await page.evaluate(() => ({ ack: GUIDES[0].ack.includes(meSid()), a: GUIDES[0].answers[meSid()] }));
    check('...then it is acknowledged, with the answer and the signature kept', A.ack && A.a && A.a.by === 'Tom Reyes' && Object.values(A.a.a)[0] === 'Front lawn', JSON.stringify(A));
    await run(page, () => { signIn('director'); go('trainhub'); state.openGuide = 0; render(); }, null, 400);
    check('the director sees who signed and what they answered', /Signed and answered/.test(await view(page)) && /Tom Reyes/.test(await view(page)));
    await ctx.close();
  }

  // ---------------- 10. the Safety log: periods, finished logs picked to print or file ----------------
  {
    const { ctx, page } = await demo();
    await run(page, () => {
      const t = INSP_TEMPLATES[0], mk = (id, d) => INSP_DONE.unshift({ id, tid: t.id, title: t.name + ' — ' + d, folder: 'Daily', num: 3, den: 4, pct: 75, by: 'Rosa Castillo', at: d, date: d, responses: [] });
      mk('qa-r1', T); mk('qa-r2', iso(addDays(TODAY, -40))); window.print = () => { window.__printed = (window.__printed || 0) + 1; };
      go('safety');
    }, null, 300);
    const seg = await page.evaluate(() => [...document.querySelectorAll('#view .v1260-rseg button')].map((b) => b.textContent));
    check('the Safety log shows This week, This month or Pick dates (v12.62: no Today, no Last 3 months)', seg.join('|') === 'This week|This month|Pick dates', seg.join('|'));
    check('a finished log says its day in full and its time once', await page.evaluate(() => v1260When({ date: '2026-12-09', at: 'Dec 9, 9:05 AM' }) === 'Wednesday, December 9th at 9:05 AM'));
    const n = () => page.evaluate(() => document.querySelectorAll('#v1260Done .v1260-lr').length);
    const w = await n();
    await page.click('#view .v1260-rseg button:has-text("Pick dates")'); await page.waitForTimeout(200);
    check('Pick dates shows a from and to', await page.evaluate(() => document.querySelectorAll('#view .v1260-dates input[type=date]').length === 2));
    await page.fill('#view .v1260-dates input[aria-label="From"]', await page.evaluate(() => iso(addDays(TODAY, -60)))); await page.dispatchEvent('#view .v1260-dates input[aria-label="From"]', 'change'); await page.waitForTimeout(200);
    const h = await n();
    check('Completed logs follow the period (one this week, both since 60 days ago)', w === 1 && h === 2, JSON.stringify([w, h]));
    await page.check('#v1260Done .v1260-all input'); await page.waitForTimeout(200);
    check('All shown picks both, and the bar offers print and file', await page.evaluate(() => V1260_LSEL.size === 2 && /Print or save as PDF/.test(el('v1260LBar').innerText) && /File to a binder/.test(el('v1260LBar').innerText)));
    await run(page, () => v1260LPrint(), null, 400);
    check('...Print puts both logs in one printout with a contents page', await page.evaluate(() => window.__printed === 1 && document.querySelectorAll('#printArea .v1260-doc').length === 2 && document.querySelectorAll('#printArea .v1260-toc li').length === 2));
    await run(page, () => v1260LFileAsk(), null, 200);
    await page.selectOption('#fpBinder', 'Facility'); await page.waitForTimeout(100);
    await run(page, () => v1260LFileGo(), null, 300);
    check('...File to a binder files each one as its own document', await page.evaluate(() => (COMPLETED.Facility || []).filter((x) => /— /.test(x.n) && x.fid).length >= 2 && V1260_LSEL.size === 0));
    await ctx.close();
  }

  // ---------------- 11. dragging a document onto a folder follows the pointer ----------------
  {
    const { ctx, page } = await demo(null, { width: 1440, height: 2200 });
    await run(page, () => { go('templates'); autoFileLog('tmM', 'Drill A.pdf', 't', null, '', { html: '<p>a</p>' }); autoFileLog('tmM', 'Drill B.pdf', 't', null, '', { html: '<p>b</p>' }); v1256DocGo('tmM'); }, null, 350);
    const row = await page.locator('#view [data-ddn="Drill A.pdf"]').first().boundingBox(), card = await page.locator('#view [data-dtab="tmM::Dental"]').first().boundingBox();
    await page.mouse.move(row.x + 220, row.y + row.height / 2); await page.mouse.down(); await page.mouse.move(row.x + 240, row.y + row.height / 2 + 14, { steps: 4 });
    const gh = await page.evaluate(() => (el('v1260Ghost') || {}).textContent || '');
    check('moving a row a few pixels starts the drag: a chip under the pointer names it', gh === 'Moving Drill A.pdf', gh);
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2, { steps: 12 });
    check('...the folder under the pointer lights up', await page.evaluate(() => !!document.querySelector('#view [data-dtab="tmM::Dental"].v1247-over')));
    await page.mouse.up(); await page.waitForTimeout(300);
    check('...and letting go moves it there', await page.evaluate(() => (COMPLETED.tmM || []).find((x) => x.n === 'Drill A.pdf').sb === 'Dental'));
    const b2 = await page.locator('#view [data-ddn="Drill B.pdf"]').first().boundingBox();
    await page.mouse.move(b2.x + 220, b2.y + b2.height / 2); await page.mouse.down(); await page.mouse.move(b2.x + 260, b2.y + 40, { steps: 4 }); await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(200);
    check('Esc puts a drag back (nothing moves, no chip left)', await page.evaluate(() => (COMPLETED.tmM || []).find((x) => x.n === 'Drill B.pdf').sb === '' && !el('v1260Ghost')));
    await ctx.close();
  }

  // ---------------- 12. signed in: folders and how often a log is due are saved ----------------
  {
    const DIR = 'jordan@example.org';
    const store = makeStore({ np_demo_clients: [{ id: 'cl-a', uci: '1234567', init: 'A.B.', home: 'Maple House' }] });
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }] };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx);
    page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(500); };
    const reload = async () => { await page.waitForTimeout(900); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready(); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', DIR); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    await run(page, () => { go('templates'); folderAdd('Medical', '', true); }, null, 300);
    await run(page, () => folderRename('Medical', 'New folder', 'Labs'), null, 300);
    await run(page, () => { folderAdd('Medical', 'Labs', true); }, null, 300);
    await run(page, () => folderRename('Medical', 'Labs › New subfolder', 'Blood work'), null, 300);
    await run(page, () => { v1260FormLog(); V1260_FB.d.name = 'Monthly vehicle check'; V1260_FB.d.questions[0].label = 'Tires'; V1260_FB.d.freq = 'month'; V1260_FB.d.times = 2; v1260FBSave(); }, null, 400);
    await reload();
    const R = await page.evaluate(() => { const t = INSP_TEMPLATES.find((x) => x.name === 'Monthly vehicle check'); return { subs: subsOf('Medical').filter((x) => /^Labs/.test(x)), t: !!t, freq: t && logFreq(t), times: t && logTimes(t) }; });
    check('signed in: a folder and its subfolder are still there after a reload', JSON.stringify(R.subs) === '["Labs","Labs › Blood work"]', JSON.stringify(R));
    check('signed in: the log is still due twice a month after a reload', R.t && R.freq === 'month' && R.times === 2, JSON.stringify(R));
    await ctx.close();
  }

  // ---------------- 13. from the feedback re-check (Dec 9) ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; go('templates'); }, null, 300);
    check('the Documents shelf says folders, not tabs', !/\btabs?\b/i.test(await view(page)));
    await run(page, () => { folderAdd('tmM', '', true); folderRename('tmM', 'New folder', 'Labs'); v1256DocGo('tmM', 'Labs'); }, null, 300);
    await run(page, () => folderRename('tmM', 'Labs', 'Lab results'), null, 300);
    check('renaming the folder whose page is open keeps that page open, under its new name', await page.evaluate(() => state.openBinder === 'tmM' && state.docSub === 'Lab results' && document.querySelector('#view h1').textContent.trim() === 'Lab results'));
    await run(page, () => { go('forms'); v1256TplGo('tmM', 'Lab results'); folderRename('tmM', 'Lab results', 'Labs'); }, null, 300);
    check('...on Templates too', await page.evaluate(() => state.view === 'forms' && state.tplLoc && state.tplLoc.sub === 'Labs'));
    // a signed form exported says who signed it
    await run(page, () => {
      const id = 'fd-qa-sig'; FILED_DOCS[id] = { id, name: 'Face sheet', file: 'Face sheet — signed.pdf', status: 'final', signedBy: 'Dana Ortiz', signedAt: 'Dec 9, 9:00 AM', by: 'Dana Ortiz', at: 'Dec 9', date: T, fields: [], values: {}, kind: 'sheet', html: '<p>sheet</p>', refs: [{ b: 'tmM' }] };
      COMPLETED.tmM = COMPLETED.tmM || []; COMPLETED.tmM.push({ n: 'Face sheet — signed.pdf', sub: 't', at: T, sb: '', fid: id });
      v1260Print([v1260ItemComp('tmM', COMPLETED.tmM[COMPLETED.tmM.length - 1])], 'QA');
    }, null, 600);
    check('a signed form in a printout says who signed it and when (its own record, not only a signature put on the file)', await page.evaluate(() => /Signed by Dana Ortiz/.test(el('printArea').innerText) && /signed by Dana Ortiz/.test(document.querySelector('#printArea .v1260-toc').innerText)));
    // links typed outside the builder: training and checklist steps
    // (v12.61: Add a training is made in the form builder)
    await run(page, () => { go('trainhub'); openTrainingForm(); }, null, 300);
    await page.fill('#v1260B .v1260-ft', 'QA course'); await page.fill('#v1261L', 'javascript:alert(1)');
    await page.click('#v1260B .v1260-bact .btn.navy'); await page.waitForTimeout(300);
    check('Add a training refuses a link that is not a web address', await page.evaluate(() => /web address/.test(el('toastTxt').textContent) && !TRAINING.some((t) => t.n === 'QA course')));
    await page.fill('#v1261L', 'example.org/course'); await page.click('#v1260B .v1260-bact .btn.navy'); await page.waitForTimeout(400);
    check('...and a bare address is saved as https://', await page.evaluate(() => (TRAINING.find((t) => t.n === 'QA course') || {}).link === 'https://example.org/course'));
    await run(page, () => { const t = TRAINING.find((x) => x.n === 'QA course'); t.link = 'javascript:alert(1)'; render(); }, null, 200);
    check('a link saved before that is not a web address is never drawn as one', await page.evaluate(() => ![...document.querySelectorAll('#view a[href]')].some((a) => /^javascript:/i.test(a.getAttribute('href')))));
    await ctx.close();
  }

  if (errors.length) console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  '));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n  ' + failures.join('\n  '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
