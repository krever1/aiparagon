// v12.57 tests for E-&-G-Home-Inc.html (#2, the care portal): Documents on Erica's Binder Shelf v1.5, and moving by drag.
// Documents: search, Sort, Undo and Redo, the agency binders, Recent documents across every binder, then client and staff
// binders as cards; a binder's page has its tabs as folder cards and every document in one table.
// A director drags a document (or every picked one) onto a tab, a binder card or the path at the top, edit mode or not;
// Move to… and Delete work on the picked ones. Templates drag the same way, without the gear. Moves and renames undo
// and redo (the toast's Undo, the buttons, Ctrl+Z, Ctrl+Shift+Z). Every drag here is a real mouse drag.
// Section 5 signs in to a made-up team whose Supabase is kept in memory (lib/portal-store.js) and reloads after each
// move, so a drag, an undone drag and a template drag are checked as saved, not only as drawn.
// Usage: node tests/portal-v1257.test.js [baseline.html]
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
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 2400 }, bucket: errors });
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const has = (page) => page.evaluate(() => typeof v1257DocMove === 'function');
  // v12.71: Medical and Daily Logs are every client's binders now, so the team's documents are moved between two made-up team binders
  const MK = () => { if (!CUSTOM_BINDERS.some((b) => b.key === 'tmA')) { CUSTOM_BINDERS.push({ key: 'tmA', name: 'QA records binder', sub: 'Team records', section: false }, { key: 'tmB', name: 'QA logs binder', sub: 'Team logs', section: false });
    FOLDER_NAMES.tmA = 'QA records binder'; FOLDER_NAMES.tmB = 'QA logs binder'; SUB_BINDERS.tmA = ['Intake', 'Reviews', 'Licensing', 'Inspections', 'Contracts', 'Insurance', 'Vendors']; SUB_BINDERS.tmB = ['Drills', 'Temps']; } };
  const seed = (page) => page.evaluate(`(${MK.toString()})()`).then(() => page.evaluate(() => {
    const m = subsOf('tmA'), d = subsOf('tmB');
    COMPLETED.tmA = [{ n: 'qa-lab-nov.pdf', sub: 'Uploaded by QA', sb: m[0], at: '2026-11-24' }, { n: 'qa-lab-oct.pdf', sub: 'Uploaded by QA', sb: m[0], at: '2026-10-20' }, { n: 'qa-dental.pdf', sub: '', sb: '', at: '2026-11-02' }];
    COMPLETED.tmB = [{ n: 'qa-drill.pdf', sub: '', sb: d[0], at: '2026-11-28' }];
    return { m, d };
  }));
  const find = (page, n) => page.evaluate((n) => { for (const k of Object.keys(COMPLETED)) { const x = (COMPLETED[k] || []).find((y) => y.n === n); if (x) return { b: k, sb: x.sb || '' }; } return null; }, n);
  const toast = (page) => page.evaluate(() => ({ t: (el('toastTxt') || {}).textContent || '', undo: !!el('toastUndo') }));
  async function drag(page, from, to) {                                // a real mouse drag, in steps
    await from.scrollIntoViewIfNeeded().catch(() => {});
    const a = await from.boundingBox(), b = await to.boundingBox();
    if (!a || !b) return false;
    await page.mouse.move(a.x + Math.min(60, a.width / 2), a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(a.x + Math.min(60, a.width / 2) + 8, a.y + a.height / 2 + 6, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
    await page.mouse.up(); await page.waitForTimeout(350);
    return true;
  }
  const row = (page, n) => page.locator(`#view .v1257-dr[data-ddn="${n}"]`).first();

  // ---------------- 1. the shelf ----------------
  {
    const { ctx, page } = await demo();
    const ok = await has(page); if (ok) await seed(page);
    await page.evaluate(() => { closeAll(); go('templates'); }); await page.waitForTimeout(300);
    const v = await page.evaluate(() => ({ ver: APP_VERSION, eye: (document.querySelector('#view .page-h .v1256-eye') || {}).textContent, h2: [...document.querySelectorAll('#view h2')].map((h) => h.textContent.trim()),
      head: [...document.querySelectorAll('#view .v1257-th span')].map((s) => s.textContent.trim()).filter(Boolean), recent: [...document.querySelectorAll('#view .v1257-dr')].map((r) => r.dataset.ddn),
      tools: !!document.querySelector('#view #v1257Q') && !!document.querySelector('#view .v1257-sort select') && document.querySelectorAll('#view .v1257-urb').length === 2,
      cli: document.querySelectorAll('#view [data-cbin]').length, stf: document.querySelectorAll('#view [data-sbin]').length, clients: visibleClients().length, staffN: visibleStaff().length }));
    check('APP_VERSION is v12.57 beta or later', /^v12\.(5[7-9]|[6-9]\d)(\.\d+)? beta$/.test(v.ver), v.ver);
    check('Documents opens on the Binder shelf: search, Sort, Undo and Redo at the top', v.eye === 'Binder shelf' && v.tools, JSON.stringify(v).slice(0, 200));
    check('...then Client binders, Facility binders, Recent documents, Staff binders (v12.71: each client’s binders first)', ['Client binders', 'Facility binders', 'Recent documents', 'Staff binders'].every((w, i, a) => v.h2.indexOf(w) > -1 && (i === 0 || v.h2.indexOf(a[i - 1]) < v.h2.indexOf(w))), v.h2.join('|'));
    check('Recent documents: Name, Type, Updated, newest first, across every binder', v.head.join('|') === 'Name|Type|Updated' && v.recent.join('|') === 'qa-drill.pdf|qa-lab-nov.pdf|qa-dental.pdf|qa-lab-oct.pdf', JSON.stringify({ h: v.head, r: v.recent }));
    check('each client and each staff member has a binder card', v.cli === Math.min(15, v.clients) && v.stf === Math.min(15, v.staffN), JSON.stringify(v));
    await page.fill('#v1257Q', 'lab'); await page.waitForTimeout(250);
    const s = await page.evaluate(() => ({ r: [...document.querySelectorAll('#view .v1257-dr')].map((r) => r.dataset.ddn), h2: [...document.querySelectorAll('#view h2')].map((h) => h.textContent.trim()), focus: document.activeElement && document.activeElement.id }));
    check('search keeps the cursor and shows only matching documents, as Search results', s.focus === 'v1257Q' && s.r.join('|') === 'qa-lab-nov.pdf|qa-lab-oct.pdf' && s.h2.includes('Search results') && !s.h2.includes('Client binders'), JSON.stringify(s));
    await page.fill('#v1257Q', ''); await page.waitForTimeout(250);
    await page.selectOption('#view .v1257-sort select', 'name'); await page.waitForTimeout(250);
    check('Sort by Name', (await page.evaluate(() => [...document.querySelectorAll('#view .v1257-dr')].map((r) => r.dataset.ddn).join('|'))) === 'qa-dental.pdf|qa-drill.pdf|qa-lab-nov.pdf|qa-lab-oct.pdf');
    await page.selectOption('#view .v1257-sort select', 'custom'); await page.waitForTimeout(200);
    // a recent document dragged onto another binder's card
    if (ok) await drag(page, row(page, 'qa-dental.pdf'), page.locator('#view [data-binder-row="tmB"]'));
    const d1 = await find(page, 'qa-dental.pdf'), t1 = await toast(page);
    check('drag (no edit mode): a document dropped on a binder card moves into that binder, not under a tab', d1 && d1.b === 'tmB' && d1.sb === '', JSON.stringify(d1));
    check('...and the message says where, with Undo on it', /^Moved qa-dental\.pdf to QA logs binder\.$/.test(t1.t) && t1.undo, JSON.stringify(t1));
    if (ok) { await page.click('#toastUndo'); await page.waitForTimeout(300); }
    const d2 = await find(page, 'qa-dental.pdf');
    check('Undo on the message puts it back where it was', d2 && d2.b === 'tmA' && d2.sb === '' && /^Undone: the move of qa-dental\.pdf\.$/.test((await toast(page)).t), JSON.stringify(d2));
    await page.click('#view .v1257-urb[aria-label^="Redo"]').catch(() => {}); await page.waitForTimeout(300);
    check('Redo (the ↷ button) moves it again', ((await find(page, 'qa-dental.pdf')) || {}).b === 'tmB');
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    check('Ctrl+Z undoes it again', ((await find(page, 'qa-dental.pdf')) || {}).b === 'tmA');
    await page.keyboard.press('Control+Shift+Z'); await page.waitForTimeout(300);
    check('Ctrl+Shift+Z redoes it', ((await find(page, 'qa-dental.pdf')) || {}).b === 'tmB');
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    // picked documents: Move to…, Delete
    await page.check('#view .v1257-dr[data-ddn="qa-lab-nov.pdf"] .v1256-ck'); await page.check('#view .v1257-dr[data-ddn="qa-lab-oct.pdf"] .v1256-ck'); await page.waitForTimeout(150);
    const bar = await page.evaluate(() => (el('v1257Bar') || {}).innerText || '');
    check('picking two shows “2 documents picked” with Move to…, Delete and Clear', /2 documents picked/.test(bar) && /Move to/.test(bar) && /Delete/.test(bar) && /Clear/.test(bar), bar);
    await page.click('#v1257Bar button:has-text("Move to")'); await page.waitForTimeout(250);
    await page.selectOption('#fpBinder', 'Facility'); await page.waitForTimeout(150);
    const ag = await page.evaluate(() => subsOf('Facility')[1]);
    await page.selectOption('#fpSub', ag); await page.click('#mdFoot button:has-text("Move")'); await page.waitForTimeout(350);
    const mv = [await find(page, 'qa-lab-nov.pdf'), await find(page, 'qa-lab-oct.pdf')];
    check('Move to… moves every picked document to the binder and tab chosen', mv.every((x) => x && x.b === 'Facility' && x.sb === ag), JSON.stringify(mv));
    check('...and says so', (await toast(page)).t === `Moved 2 documents to Facility binder / ${ag}.`, (await toast(page)).t);
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    const back = [await find(page, 'qa-lab-nov.pdf'), await find(page, 'qa-lab-oct.pdf')], m0 = await page.evaluate(() => subsOf('tmA')[0]);
    check('one Undo puts both back, in their order', back.every((x) => x && x.b === 'tmA' && x.sb === m0) && (await page.evaluate(() => COMPLETED.tmA.map((x) => x.n).join('|'))).startsWith('qa-lab-nov.pdf|qa-lab-oct.pdf'), JSON.stringify(back) + (await toast(page)).t);
    await page.check('#view .v1257-dr[data-ddn="qa-drill.pdf"] .v1256-ck'); await page.waitForTimeout(100);
    await page.click('#v1257Bar button:has-text("Delete")'); await page.waitForTimeout(200);
    const ask = await page.evaluate(() => ({ t: el('mdTitle').textContent, b: el('mdBody').innerText }));
    check('Delete asks first, says it cannot be undone', /Delete 1 document\?/.test(ask.t) && /cannot be undone/i.test(ask.b), JSON.stringify(ask));
    await page.click('#mdFoot .btn.danger'); await page.waitForTimeout(300);
    check('...then deletes it', !(await find(page, 'qa-drill.pdf')) && (await toast(page)).t === 'Document deleted.');
    check('nothing scrolls sideways at 1440', await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    await ctx.close();
  }

  // ---------------- 2. a binder's page and a tab's ----------------
  {
    const { ctx, page } = await demo();
    const ok = await has(page); const { m } = ok ? await seed(page) : { m: [] };
    await page.evaluate(() => { closeAll(); go('templates'); v1256DocGo('tmA'); }); await page.waitForTimeout(300);
    const b = await page.evaluate(() => ({ tabs: document.querySelectorAll('#view .v1256-fc[data-dtab]').length, cap: ((document.querySelector('#view .v1256-folders .v1257-sh') || {}).innerText || ''), hint: ((document.querySelector('#view .v1257-hint') || {}).textContent || ''), rows: document.querySelectorAll('#view .v1257-dr[draggable="true"]').length, edit: !!state.docEdit }));
    check('a binder’s page: its tabs (“Click a tab to open it.”), and its documents in one table, each draggable without edit mode', b.tabs === m.length + 1 && /Click a folder to open it/.test(b.cap) && b.rows === 3 && !b.edit, JSON.stringify(b));
    check('...with Erica’s line: drag onto a tab, a binder or the path at the top; Move to… does the same', /Drag documents onto a folder, a binder or the path at the top to move them\. Use Move to… to do the same without dragging/.test(b.hint), b.hint);
    if (ok) await drag(page, row(page, 'qa-lab-nov.pdf'), page.locator(`#view .v1256-fc[data-dtab="tmA::${m[3]}"]`));
    check('drag a document onto a tab card: it moves under that tab', ((await find(page, 'qa-lab-nov.pdf')) || {}).sb === m[3], JSON.stringify(await find(page, 'qa-lab-nov.pdf')));
    check('...and keeps its place in the binder', (await page.evaluate(() => COMPLETED.tmA[0].n)) === 'qa-lab-nov.pdf');
    // two picked, dragged as one
    await page.check('#view .v1257-dr[data-ddn="qa-lab-oct.pdf"] .v1256-ck'); await page.check('#view .v1257-dr[data-ddn="qa-dental.pdf"] .v1256-ck'); await page.waitForTimeout(100);
    if (ok) await drag(page, row(page, 'qa-dental.pdf'), page.locator(`#view .v1256-fc[data-dtab="tmA::${m[5]}"]`));
    const two = [await find(page, 'qa-lab-oct.pdf'), await find(page, 'qa-dental.pdf')];
    check('dragging one of two picked documents moves both', two.every((x) => x && x.sb === m[5]), JSON.stringify(two));
    // a tab's page: back out to the binder through the path at the top
    await page.click(`#view .v1256-fc[data-dtab="tmA::${m[5]}"]`); await page.waitForTimeout(300);
    const tp = await page.evaluate(() => ({ h1: document.querySelector('#view h1').textContent.trim(), rows: [...document.querySelectorAll('#view .v1257-dr')].map((r) => r.dataset.ddn) }));
    check('a tab opens with only its documents', tp.rows.length === 2, JSON.stringify(tp));
    if (ok) await drag(page, row(page, 'qa-dental.pdf'), page.locator('#view .v1256-cr[data-dbin="tmA"]'));
    check('drag onto the binder in the path at the top: it leaves the tab (not under a tab)', ((await find(page, 'qa-dental.pdf')) || {}).sb === '', JSON.stringify(await find(page, 'qa-dental.pdf')));
    // rename can be undone
    await page.evaluate(() => v1256DocGo('tmA')); await page.waitForTimeout(250);
    await page.evaluate(() => renameFiledTo('tmA', 'qa-lab-oct.pdf', 'qa-lab-october')); await page.waitForTimeout(200);
    const rn = await page.evaluate(() => COMPLETED.tmA.some((x) => x.n === 'qa-lab-october.pdf'));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    check('a rename can be undone too (Ctrl+Z)', rn && await page.evaluate(() => COMPLETED.tmA.some((x) => x.n === 'qa-lab-oct.pdf') && !COMPLETED.tmA.some((x) => x.n === 'qa-lab-october.pdf')));
    // the scroll follows a drag near the edge of the window
    await page.setViewportSize({ width: 1440, height: 700 }); await page.evaluate(() => window.scrollTo(0, 400)); await page.waitForTimeout(150);
    const r0 = row(page, 'qa-lab-nov.pdf'); await r0.scrollIntoViewIfNeeded(); const y0 = await page.evaluate(() => scrollY), bb = await r0.boundingBox();
    await page.mouse.move(bb.x + 60, bb.y + bb.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + 70, bb.y + bb.height / 2 + 6, { steps: 3 });
    for (let i = 0; i < 25; i++) { await page.mouse.move(bb.x + 70, 12 + (i % 2)); await page.waitForTimeout(25); }
    const y1 = await page.evaluate(() => scrollY); await page.mouse.up(); await page.waitForTimeout(200);
    check('dragging to the top edge of the window scrolls the page up, so a tab above can be reached', y1 < y0, y0 + ' → ' + y1);
    await ctx.close();
  }

  // ---------------- 3. Templates: drag without the gear ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('forms'); }); await page.waitForTimeout(300);
    const t0 = await page.evaluate(() => ({ edit: !!state.docEdit, drag: document.querySelectorAll('#view .v1256-tr[draggable="true"]').length, rows: document.querySelectorAll('#view .v1256-tr').length,
      sort: !!document.querySelector('#view .v1257-sort select'), ur: document.querySelectorAll('#view .v1257-urb').length, hint: ((document.querySelector('#view .v1257-hint') || {}).textContent || '') }));
    check('Templates: every row can be dragged without turning on editing', !t0.edit && t0.drag === t0.rows && t0.rows > 50, JSON.stringify(t0));
    check('...with Sort, Undo, Redo and the drag line', t0.sort && t0.ur === 2 && /Drag templates onto a binder, a folder or the path at the top/.test(t0.hint), JSON.stringify(t0));
    const k = await page.evaluate(() => { const t = TEMPLATES5.find((x) => !hid('template', x.id) && normBinder(x.dest || 'Agency').b === 'Agency'); return t && 't:' + t.id; });
    await drag(page, page.locator(`#view .v1256-tr[data-k="${k}"]`), page.locator('#view .v1256-bc[data-tbk="Medical"]'));
    const p1 = await page.evaluate((k) => tplRowPlace(k), k);
    check('a template dragged onto a binder card moves there (signed copies file there next)', p1.b === 'Medical' && p1.sub === '', JSON.stringify(p1));
    check('...with Undo on the message', (await toast(page)).undo && /^Moved to Medical binder\.$/.test((await toast(page)).t), JSON.stringify(await toast(page)));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    check('Ctrl+Z moves it back', (await page.evaluate((k) => tplRowPlace(k), k)).b === 'Agency');
    // the gear on: still drags
    await page.evaluate(() => pageEdit(true)); await page.waitForTimeout(250);
    await drag(page, page.locator(`#view .v1256-tr[data-k="${k}"]`), page.locator('#view .v1256-bc[data-tbk="Daily"]'));
    check('with the gear on (editing), dragging works the same', (await page.evaluate((k) => tplRowPlace(k), k)).b === 'Daily');
    await page.evaluate(() => pageEdit(false)); await page.waitForTimeout(200);
    // two picked, dragged together, then the path at the top
    const ks = await page.evaluate(() => [...document.querySelectorAll('#view .v1256-tr[data-k^="t:"]')].slice(3, 5).map((r) => r.dataset.k));
    for (const x of ks) await page.check(`#view .v1256-tr[data-k="${x}"] .v1256-ck`);
    await drag(page, page.locator(`#view .v1256-tr[data-k="${ks[0]}"]`), page.locator('#view .v1256-bc[data-tbk="Medical"]'));
    const ps = await page.evaluate((ks) => ks.map((x) => tplRowPlace(x)), ks);
    check('dragging one of two picked templates moves both', ps.every((x) => x.b === 'Medical'), JSON.stringify(ps));
    check('...and says so', (await toast(page)).t === 'Moved 2 templates to Medical binder.', (await toast(page)).t);
    const sub = await page.evaluate(() => subsOf('Medical')[0]);
    await page.evaluate((s) => v1256TplGo('Medical', s), sub); await page.waitForTimeout(250);
    const k2 = await page.evaluate((s) => { const t = TEMPLATES5.find((x) => !hid('template', x.id) && normBinder(x.dest || 'Agency').b === 'Medical' && (x.sub || '') === s); return t && 't:' + t.id; }, sub);
    if (k2) {
      await drag(page, page.locator(`#view .v1256-tr[data-k="${k2}"]`), page.locator('#view .v1256-cr[data-tbk="Medical"]'));
      check('in a subfolder, dragging onto the binder in the path at the top takes it out of the subfolder', (await page.evaluate((k) => tplRowPlace(k), k2)).sub === '');
    } else check('in a subfolder, dragging onto the binder in the path at the top takes it out of the subfolder', false, 'no template in ' + sub);
    await page.evaluate(() => v1256TplGo('')); await page.waitForTimeout(200);
    await page.selectOption('#view .v1257-sort select', 'name'); await page.waitForTimeout(250);
    const names = await page.evaluate(() => [...document.querySelectorAll('#view #v1256Rows .v1256-tr .row-copy strong')].map((s) => s.textContent.trim()));
    check('Sort by Name on Templates', names.length > 50 && names.every((n, i) => i === 0 || names[i - 1].localeCompare(n, undefined, { numeric: true, sensitivity: 'base' }) <= 0), names.slice(0, 5).join('|'));
    // a renamed template can be undone
    const tid = k.slice(2), old = await page.evaluate((id) => tplById(id).name, tid);
    await page.evaluate((id) => tplRenameTo(id, 'QA renamed template'), tid); await page.waitForTimeout(150);
    await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
    check('a template rename can be undone', (await page.evaluate((id) => tplById(id).name, tid)) === old);
    await ctx.close();
  }

  // ---------------- 4. staff, and a phone ----------------
  {
    const { ctx, page } = await demo('staff');
    await page.evaluate(() => { closeAll(); go('forms'); }); await page.waitForTimeout(300);
    const st = await page.evaluate(() => ({ drag: document.querySelectorAll('#view [draggable="true"][data-trow], #view [data-ddn]').length, ur: document.querySelectorAll('#view .v1257-urb').length, hint: !!document.querySelector('#view .v1257-hint') }));
    check('staff: nothing to drag, no Undo or Redo, no drag line', st.drag === 0 && st.ur === 0 && !st.hint, JSON.stringify(st));
    await ctx.close();
  }
  {
    const { ctx, page } = await demo(null, { width: 390, height: 844 });
    if (await has(page)) await seed(page);
    for (const [label, fn] of [['the shelf', () => { closeAll(); go('templates'); }], ['a binder', () => v1256DocGo('tmA')], ['a tab', () => v1256DocGo('tmA', subsOf('tmA')[0])], ['Templates', () => go('forms')]]) {
      await page.evaluate(fn); await page.waitForTimeout(300);
      check('phone (390): ' + label + ' fits, nothing scrolls sideways', await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    }
    await ctx.close();
  }

  // ---------------- 5. signed in: every move is saved (read back after a reload) ----------------
  {
    const DIR = 'jordan@example.org';
    const PDF = (t) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n% ${t}\ntrailer<</Root 1 0 R>>\n%%EOF`);
    const store = makeStore({ np_demo_clients: [{ id: 'cl-a', uci: '1234567', init: 'A.B.', home: 'Maple House' }] });
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }] };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx);
    page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(500); };
    const reload = async () => { await page.waitForTimeout(800); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready(); };
    const run = async (fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 300 : ms); };
    const saved = (re) => JSON.stringify(store.rows('np_demo_documents').filter((r) => re.test(r.n)).map((r) => [r.n, r.cat, r.sub_binder]));
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', DIR); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    const ok = await has(page);
    await page.evaluate(`(${MK.toString()})()`); await page.evaluate(() => { bindersSave(); subBindersSave(); }); await page.waitForTimeout(300);
    for (const [f, t] of [['lab-a.pdf', 'Lab A'], ['lab-b.pdf', 'Lab B']]) {             // two uploads in a team binder, no tab
      await run(() => { go('templates'); uploadDoc('', 'General', { b: 'tmA', sb: '' }); });
      await page.setInputFiles('#udFile', { name: f, mimeType: 'application/pdf', buffer: PDF(f) });
      await page.fill('#udTitle', t); await run(() => uploadDocSave(''), null, 900);
    }
    await reload();
    const tabs = await page.evaluate(() => subsOf('tmA'));
    check('signed in: two uploads in a team binder, under no tab, after a reload', JSON.stringify(await find(page, 'Lab A.pdf')) === '{"b":"tmA","sb":""}' && (await find(page, 'Lab B.pdf') || {}).b === 'tmA', saved(/Lab/));

    await run(() => { closeAll(); go('templates'); v1256DocGo('tmA'); });
    if (ok) await drag(page, row(page, 'Lab A.pdf'), page.locator(`#view .v1256-fc[data-dtab="tmA::${tabs[2]}"]`));
    await reload();
    check('a document dragged onto a tab is still under it after a reload (saved)', (await find(page, 'Lab A.pdf') || {}).sb === tabs[2], JSON.stringify(await find(page, 'Lab A.pdf')) + ' ' + saved(/Lab A/));

    await run(() => { closeAll(); go('templates'); });
    if (ok) await drag(page, row(page, 'Lab B.pdf'), page.locator('#view [data-binder-row="tmB"]').first());
    await reload();
    check('a document dragged onto another binder is still there after a reload', (await find(page, 'Lab B.pdf') || {}).b === 'tmB', JSON.stringify(await find(page, 'Lab B.pdf')) + ' ' + saved(/Lab B/));

    await run(() => { closeAll(); go('templates'); v1256DocGo('tmA'); });
    if (ok) await drag(page, row(page, 'Lab A.pdf'), page.locator(`#view .v1256-fc[data-dtab="tmA::${tabs[4]}"]`));
    const moved = (await find(page, 'Lab A.pdf') || {}).sb;
    await page.keyboard.press('Control+z'); await page.waitForTimeout(600);
    await reload();
    check('a drag undone with Ctrl+Z stays undone after a reload', moved === tabs[4] && (await find(page, 'Lab A.pdf') || {}).sb === tabs[2], moved + ' → ' + JSON.stringify(await find(page, 'Lab A.pdf')) + ' ' + saved(/Lab A/));
    check('...and the moved files are still in storage', Object.keys(store.files).filter((k) => /lab-a|lab-b/.test(k)).length === 2, Object.keys(store.files).join());

    await run(() => { closeAll(); go('forms'); });
    const k = await page.evaluate(() => { const r = document.querySelector('#view .v1256-tr[draggable="true"]'); return r && r.dataset.k; });
    const to = (await page.evaluate((k) => tplRowPlace(k), k)).b === 'Medical' ? 'Daily' : 'Medical';
    await drag(page, page.locator(`#view .v1256-tr[data-k="${k}"]`), page.locator(`#view .v1256-bc[data-tbk="${to}"]`));
    await reload();
    check('a template dragged onto another binder is still there after a reload', (await page.evaluate((k) => tplRowPlace(k), k)).b === to, k + ' ' + JSON.stringify(await page.evaluate((k) => tplRowPlace(k), k)));
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
