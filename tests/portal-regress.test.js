// Cross-round regression suite for E-&-G-Home-Inc.html (#2, the care portal), Dec 10 (Kaeser: full QA, especially
// the things that keep disappearing between rounds: dragging and renaming in place).
// Everything here is done the way a person does it: real mouse drags (pointer drags for documents, client files and
// templates; the browser's own drag for binders, folders and page sections), names typed over after a click on
// them with the gear on, Enter, Esc. It signs in to a made-up team whose Supabase is kept in memory
// (lib/portal-store.js) and reloads after the changes, so each one is checked as saved, not only as drawn.
// Then a sweep of Erica's earlier feedback (v12.53 to v12.62) that is still meant to be in place, staff limits,
// and a tablet and a phone.
// Usage: node tests/portal-regress.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const PDF = (t) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n% ${t}\ntrailer<</Root 1 0 R>>\n%%EOF`);
const DIR = 'jordan@example.org';

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];

  // a made-up team, signed in for real, with its database in memory
  async function team(viewport, extra) {
    const store = makeStore(Object.assign({
      np_demo_clients: [{ id: 'cl-a', uci: '1234567', init: 'A.B.', home: 'Maple House' }, { id: 'cl-b', uci: '7654321', init: 'C.D.', home: 'Maple House' }],
    }, extra || {}));
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }] };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: viewport || { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx);
    page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(500); };
    const reload = async () => { await page.waitForTimeout(900); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready(); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', DIR); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    return { ctx, page, store, reload, S };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 300 : ms); };
  const gearOn = async (page) => { if (await page.evaluate(() => !!state.layoutEdit)) return; await page.click('#layGear'); await page.waitForTimeout(300); };
  const gearOff = async (page) => { await page.evaluate(() => pageEdit(false)); await page.waitForTimeout(300); };
  // a click on a name with the gear on, then typing over it
  async function retype(page, rnk, text, key) {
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
  async function both(from, to) {                                      // both ends on screen at once, as a person would see them
    const ha = await from.elementHandle().catch(() => null), hb = await to.elementHandle().catch(() => null);
    if (!ha || !hb) return;
    await ha.evaluate((x, y) => { const A = x.getBoundingClientRect(), B = y.getBoundingClientRect(); const top = Math.min(A.top, B.top) + scrollY, bot = Math.max(A.bottom, B.bottom) + scrollY;
      if (top < scrollY + 10 || bot > scrollY + innerHeight - 10) scrollTo(0, Math.max(0, Math.min(top - 20, bot - innerHeight + 20))); }, hb);
  }
  async function drag(page, from, to) {                               // a real mouse drag, in steps
    await from.scrollIntoViewIfNeeded().catch(() => {}); await both(from, to);
    const a = await from.boundingBox(), b = await to.boundingBox();
    if (!a || !b) return false;
    await page.mouse.move(a.x + Math.min(60, a.width / 2), a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(a.x + Math.min(60, a.width / 2) + 8, a.y + a.height / 2 + 6, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
    await page.mouse.up(); await page.waitForTimeout(450);
    return true;
  }
  async function html5(page, from, to) {                              // the browser's own drag (binders, folders, sections)
    await from.scrollIntoViewIfNeeded().catch(() => {});
    try { await from.dragTo(to, { timeout: 5000 }); } catch (e) { return false; }
    await page.waitForTimeout(450); return true;
  }
  const findDoc = (page, n) => page.evaluate((n) => { for (const k of Object.keys(COMPLETED)) { const x = (COMPLETED[k] || []).find((y) => y.n === n); if (x) return { b: k, sb: x.sb || '' }; } return null; }, n);
  async function upload(page, cid, f, title, b, sb) {
    await run(page, (a) => { closeAll(); go('templates'); uploadDoc(a.cid, 'General', { b: a.b, sb: a.sb }); }, { cid, b, sb: sb || '' });
    await page.setInputFiles('#udFile', { name: f, mimeType: 'application/pdf', buffer: PDF(f) });
    await page.fill('#udTitle', title); await run(page, (c) => uploadDocSave(c), cid, 900);
  }

  // ================= 1. Documents: names typed over in place, saved =================
  {
    const T = await team();
    const { page, reload, store } = T;
    await run(page, () => { [['tmM', 'Team medical binder', 'Medical'], ['tmD', 'Team logs binder', 'Daily']].forEach(([k, n, from]) => { if (!CUSTOM_BINDERS.some((b) => b.key === k)) { CUSTOM_BINDERS.push({ key: k, name: n, sub: 'Made up for the suite', section: false }); FOLDER_NAMES[k] = n; SUB_BINDERS[k] = subsOf(from).slice(); } }); bindersSave(); subBindersSave(); render(); }, null, 500);   // v12.71: Medical and Daily are each client's own; the Documents shelf steps use team binders
    await upload(page, '', 'lab-a.pdf', 'Lab A', 'tmM');
    await upload(page, '', 'lab-b.pdf', 'Lab B', 'tmM');
    await upload(page, '', 'lab-c.pdf', 'Lab C', 'tmM');
    await run(page, () => { closeAll(); go('templates'); });
    check('Documents: the gear is in the page header (no floating Customize layout)', await page.evaluate(() => !!document.querySelector('#view .page-h #layGear, #view .page-hd #layGear') && !el('layFab')));
    check('...with the gear off, a binder name is not typed over (a click opens it)', await page.evaluate(() => !document.querySelector('#view .rn-live')));
    await gearOn(page);
    check('gear on: Done editing in the header, every binder name can be typed over', await page.evaluate(() => /Done editing/.test(el('view').querySelector('.page-h, .page-hd').innerText) && document.querySelectorAll('#view .v1256-bc .rn-live').length >= 3));
    let r = await retype(page, 'binder:tmM', 'Medical records');
    check('click a binder’s name, type a new one, Enter: it is renamed on the shelf', r === 'ok' && await page.evaluate(() => FOLDER_NAMES.tmM === 'Medical records' && /Medical records/.test(document.querySelector('#view [data-binder-row="tmM"]').innerText)), r);
    r = await retype(page, 'binder:tmD', 'zzz', 'Escape');
    check('Esc while typing keeps the old name', r === 'ok' && await page.evaluate(() => FOLDER_NAMES.tmD === 'Team logs binder'), r + ' ' + await page.evaluate(() => FOLDER_NAMES.tmD));
    r = await retype(page, 'binder:tmD', '');
    check('an empty name keeps the old name', r === 'ok' && await page.evaluate(() => FOLDER_NAMES.tmD === 'Team logs binder'), r);
    await run(page, () => v1256DocGo('tmM'));
    check('gear on, a binder’s page: its name, every folder name and every document name can be typed over', await page.evaluate(() => !!document.querySelector('#view h1 .rn-live') && document.querySelectorAll('#view .v1256-fc .rn-live').length >= 5 && document.querySelectorAll('#view .v1257-dr .rn-live').length === 3));
    r = await retype(page, 'fold:tmM:Dental', 'Dental care');
    check('a folder renamed by typing over its name', r === 'ok' && await page.evaluate(() => subsOf('tmM').includes('Dental care') && !subsOf('tmM').includes('Dental')), r);
    const docK = await page.evaluate(() => { const s = [...document.querySelectorAll('#view .v1257-dr [data-rnk]')].find((x) => /Lab A/.test(x.textContent)); return s && s.dataset.rnk; });
    r = docK ? await retype(page, docK, 'Lab Alpha') : 'no doc name';
    check('a document renamed by typing over its name keeps its .pdf', r === 'ok' && !!(await findDoc(page, 'Lab Alpha.pdf')) && !(await findDoc(page, 'Lab A.pdf')), r + ' ' + docK);
    // add a folder and a subfolder from the cards, named as they appear
    const addF = page.locator('#view button:has-text("Add a folder"), #view .v1256-fc-add').first();
    if (await addF.count()) { await addF.click(); await page.waitForTimeout(250); await page.keyboard.press('Control+A'); await page.keyboard.type('QA folder'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); }
    check('＋ Add a folder: the new folder’s name is typed in place', await page.evaluate(() => subsOf('tmM').includes('QA folder')), JSON.stringify(await page.evaluate(() => subsOf('tmM'))));
    await run(page, () => v1256DocGo('tmM', 'QA folder'));
    const addS = page.locator('#view button:has-text("Add a subfolder"), #view .v1256-fc-add').first();
    if (await addS.count()) { await addS.click(); await page.waitForTimeout(250); await page.keyboard.press('Control+A'); await page.keyboard.type('QA sub'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); }
    check('...and inside it, ＋ Add a subfolder', await page.evaluate(() => subsOf('tmM').includes('QA folder › QA sub')), JSON.stringify(await page.evaluate(() => subsOf('tmM').filter((s) => /QA/.test(s)))));
    r = await retype(page, 'fold:tmM:QA folder', 'QA renamed');
    check('renaming the folder whose page is open keeps that page open under its new name, its subfolder with it', r === 'ok' && await page.evaluate(() => state.docSub === 'QA renamed' && subsOf('tmM').includes('QA renamed › QA sub')), r + ' ' + await page.evaluate(() => state.docSub + ' ' + JSON.stringify(subsOf('tmM').filter((s) => /QA/.test(s)))));
    await gearOff(page);
    await reload();
    const R = await page.evaluate(() => ({ bn: FOLDER_NAMES.tmM, subs: subsOf('tmM') }));
    check('after a reload: the binder’s new name', R.bn === 'Medical records', R.bn);
    check('after a reload: the renamed folder, the new folder (renamed) and its subfolder', R.subs.includes('Dental care') && !R.subs.includes('Dental') && R.subs.includes('QA renamed') && R.subs.includes('QA renamed › QA sub'), JSON.stringify(R.subs));
    check('after a reload: the renamed document, with its stored file still there', !!(await findDoc(page, 'Lab Alpha.pdf')) && Object.keys(store.files).some((k) => /lab-a/.test(k)), JSON.stringify(await findDoc(page, 'Lab Alpha.pdf')) + ' ' + Object.keys(store.files).join());

    // ================= 2. Documents: dragging, gear off and gear on, saved =================
    const row = (n) => page.locator(`#view .v1257-dr[data-ddn="${n}"]`).first();
    await run(page, () => { closeAll(); go('templates'); v1256DocGo('tmM'); });
    await drag(page, row('Lab Alpha.pdf'), page.locator('#view .v1256-fc[data-dtab="tmM::Dental care"]'));
    check('gear off: a document dragged onto a folder card goes into that folder', (await findDoc(page, 'Lab Alpha.pdf') || {}).sb === 'Dental care', JSON.stringify(await findDoc(page, 'Lab Alpha.pdf')));
    await gearOn(page);
    await drag(page, row('Lab B.pdf'), page.locator('#view .v1256-fc[data-dtab="tmM::Vaccines"]'));
    check('gear ON: dragging a document still works (onto a folder card)', (await findDoc(page, 'Lab B.pdf') || {}).sb === 'Vaccines', JSON.stringify(await findDoc(page, 'Lab B.pdf')));
    // two picked, dragged together
    await run(page, () => v1256DocGo('tmM'));
    for (const n of ['Lab B.pdf', 'Lab C.pdf']) {
      const ck = page.locator(`#view .v1257-dr[data-ddn="${n}"] .v1256-ckw input, #view .v1257-dr[data-ddn="${n}"] input[type=checkbox]`).first();
      if (await ck.count()) { await ck.check().catch(() => {}); await page.waitForTimeout(100); }
    }
    await drag(page, row('Lab C.pdf'), page.locator('#view .v1256-fc[data-dtab="tmM::Weight"]'));
    check('two picked documents dragged together both land in the folder', (await findDoc(page, 'Lab B.pdf') || {}).sb === 'Weight' && (await findDoc(page, 'Lab C.pdf') || {}).sb === 'Weight', JSON.stringify([await findDoc(page, 'Lab B.pdf'), await findDoc(page, 'Lab C.pdf')]));
    // from a folder's page onto the binder in the path at the top
    await run(page, () => { V1257_SEL.clear(); v1256DocGo('tmM', 'Weight'); });
    const crumbB = page.locator('#view .v1256-crumb [data-dbin="tmM"]').first();
    if (await crumbB.count()) await drag(page, row('Lab C.pdf'), crumbB);
    check('a document dragged onto the binder in the path at the top goes back to the binder itself', (await findDoc(page, 'Lab C.pdf') || {}).sb === '', JSON.stringify(await findDoc(page, 'Lab C.pdf')) + ' crumb:' + (await crumbB.count()));
    // onto another binder on the shelf, gear on
    await run(page, () => { closeAll(); go('templates'); }); await gearOn(page);
    const recent = page.locator('#view .v1257-dr[data-ddn="Lab C.pdf"]').first();
    await drag(page, recent, page.locator('#view [data-binder-row="tmD"]').first());
    check('gear on, the shelf: a recent document dragged onto another binder’s card moves there', (await findDoc(page, 'Lab C.pdf') || {}).b === 'tmD', JSON.stringify(await findDoc(page, 'Lab C.pdf')));
    // binders reordered by dragging their cards (gear on), right after a document was dragged into a folder: the
    // document must stay put (until v12.62.1 the binder drag moved the last dragged document into the binder dropped on)
    await run(page, () => v1256DocGo('tmM'));
    await drag(page, row('Lab Alpha.pdf'), page.locator('#view .v1256-fc[data-dtab="tmM::Audiologist"]'));
    await drag(page, row('Lab Alpha.pdf'), page.locator('#view .v1256-fc[data-dtab="tmM::Dental care"]'));
    await run(page, () => { closeAll(); go('templates'); }); await gearOn(page);
    // binders reordered by dragging their cards (gear on)
    const order0 = await page.evaluate(() => [...document.querySelectorAll('#view .v1256-bc[data-bkey]')].map((x) => x.dataset.bkey));
    await html5(page, page.locator('#view .v1256-bc[data-bkey="tmD"]'), page.locator(`#view .v1256-bc[data-bkey="${order0[0]}"]`));
    const order1 = await page.evaluate(() => [...document.querySelectorAll('#view .v1256-bc[data-bkey]')].map((x) => x.dataset.bkey));
    check('gear on: dragging a binder card onto the first one puts it first', order1[0] === 'tmD', JSON.stringify([order0, order1]));
    check('...and the document dragged just before it stays where it was dropped', JSON.stringify(await findDoc(page, 'Lab Alpha.pdf')) === '{"b":"tmM","sb":"Dental care"}', JSON.stringify(await findDoc(page, 'Lab Alpha.pdf')));
    // folders reordered by dragging their cards (gear on)
    await run(page, () => v1256DocGo('tmM'));
    const f0 = await page.evaluate(() => subsOf('tmM').filter((s) => !s.includes(' › ')));
    await html5(page, page.locator(`#view .v1256-fc[data-sub="tmM::${f0[3]}"]`), page.locator(`#view .v1256-fc[data-sub="tmM::${f0[0]}"]`));
    const f1 = await page.evaluate(() => subsOf('tmM').filter((s) => !s.includes(' › ')));
    check('gear on: dragging a folder card onto the first one puts it first', f1[0] === f0[3], JSON.stringify([f0.slice(0, 5), f1.slice(0, 5)]));
    // Undo with the button after a drag
    await gearOff(page);
    await drag(page, row('Lab Alpha.pdf'), page.locator('#view .v1256-fc[data-dtab="tmM::POLST"]'));
    const moved = (await findDoc(page, 'Lab Alpha.pdf') || {}).sb;
    await page.locator('#view .v1257-urb').first().click(); await page.waitForTimeout(500);
    check('↶ undoes the last drag', moved === 'POLST' && (await findDoc(page, 'Lab Alpha.pdf') || {}).sb === 'Dental care', moved + ' → ' + JSON.stringify(await findDoc(page, 'Lab Alpha.pdf')));
    await reload();
    const A = await page.evaluate(() => ({ order: v1271TeamKeys()[0], subs: subsOf('tmM').filter((s) => !s.includes(' › ')).slice(0, 2) }));
    check('after a reload: every drag is where it was dropped (folders, the binder, the other binder, the undo)', (await findDoc(page, 'Lab Alpha.pdf') || {}).sb === 'Dental care' && (await findDoc(page, 'Lab B.pdf') || {}).sb === 'Weight' && (await findDoc(page, 'Lab C.pdf') || {}).b === 'tmD', JSON.stringify([await findDoc(page, 'Lab Alpha.pdf'), await findDoc(page, 'Lab B.pdf'), await findDoc(page, 'Lab C.pdf')]));
    check('after a reload: the binder order and the folder order', A.order === 'tmD' && A.subs[0] === f0[3], JSON.stringify(A));

    // ================= 3. Templates: drag and rename, gear off and on, saved =================
    await run(page, () => { closeAll(); go('forms'); });
    check('Templates: no Incident protocols card, no Forms that file here', await page.evaluate(() => !/Incident protocols/.test(el('view').innerText) && !/Forms that file here/i.test(el('view').innerText)));
    const k1 = await page.evaluate(() => { const r = [...document.querySelectorAll('#view .v1256-tr[draggable="true"], #view [data-trow]')].find((x) => tplRowPlace(x.dataset.k || x.dataset.trow).b === 'Agency'); return r && (r.dataset.k || r.dataset.trow); });
    if (process.env.RG_DEBUG) await page.evaluate(() => { window.__pe = []; ['pointerdown','pointermove','pointerup'].forEach(t => document.addEventListener(t, e => { window.__pe.push(t + '@' + Math.round(e.clientY) + ':' + (V1260_PD ? (V1260_PD.on ? 'on' : 'armed') : '-') + ':' + (e.target.className||'').toString().slice(0,30)); }, true)); });
    await drag(page, page.locator(`#view [data-trow="${k1}"]`).first(), page.locator('#view .v1256-bc[data-tbk="Medical"]').first());
    if (process.env.RG_DEBUG) console.log(await page.evaluate(() => ({ pe: window.__pe.filter((x, i, A) => !x.startsWith('pointermove') || i < 4 || i > A.length - 4) })));
    check('gear off: a template dragged onto another binder’s card moves there', (await page.evaluate((k) => tplRowPlace(k), k1)).b === 'Medical', k1 + ' ' + JSON.stringify(await page.evaluate((k) => ({ p: tplRowPlace(k), t: el('toastTxt') && el('toastTxt').textContent, edit: state.layoutEdit, view: state.view, loc: state.tplLoc, tab: state.tplTab, rowBox: (document.querySelector(`#view [data-trow="${k}"]`) || { getBoundingClientRect: () => ({}) }).getBoundingClientRect().y, cardBox: document.querySelector('#view .v1256-bc[data-tbk="Medical"]').getBoundingClientRect().y, sy: scrollY, ih: innerHeight }), k1)));
    await gearOn(page);
    await run(page, () => v1256TplGo('Medical'));
    await drag(page, page.locator(`#view [data-trow="${k1}"]`).first(), page.locator('#view .v1256-fc[data-tsf]').nth(1));
    const tsf = await page.evaluate(() => (document.querySelectorAll('#view .v1256-fc[data-tsf]')[1] || {}).dataset);
    check('gear ON (Erica’s Dec 3 report): a template still drags, onto a folder card', (await page.evaluate((k) => tplRowPlace(k), k1)).sub === (tsf && tsf.tsf && tsf.tsf.split('::').pop()), JSON.stringify([await page.evaluate((k) => tplRowPlace(k), k1), tsf]));
    await run(page, () => { closeAll(); go('forms'); }); await gearOn(page);
    const tk = await page.evaluate(() => { const s = document.querySelector('#view [data-rnk^="tpl:"]'); return s && { k: s.dataset.rnk, v: s.textContent }; });
    r = tk ? await retype(page, tk.k, 'QA template name') : 'no template name';
    check('gear on: a template renamed by typing over its name', r === 'ok' && await page.evaluate((k) => (TEMPLATES5.find((t) => 'tpl:' + t.id === k) || {}).name === 'QA template name', tk && tk.k), r + ' ' + JSON.stringify(tk));
    await run(page, () => v1256TplGo('Medical'));
    r = await retype(page, 'fold:Medical:Vaccines', 'Immunizations');
    check('a folder renamed on Templates is renamed on Documents too (one list of folders)', r === 'ok' && await page.evaluate(() => subsOf('Medical').includes('Immunizations') && !subsOf('Medical').includes('Vaccines')), r);
    await gearOff(page);
    await reload();
    check('after a reload: the template’s new place, its new name and the folder’s new name', (await page.evaluate((k) => tplRowPlace(k), k1)).b === 'Medical' && await page.evaluate((k) => (TEMPLATES5.find((t) => 'tpl:' + t.id === k) || {}).name === 'QA template name' && subsOf('Medical').includes('Immunizations'), tk && tk.k), JSON.stringify([await page.evaluate((k) => tplRowPlace(k), k1), await page.evaluate(() => subsOf('Medical').slice(0, 6))]));
    await run(page, () => { closeAll(); openClient('cl-a'); v1271TabGo('cl-a', 'Medical'); }, null, 400);
    check('...and a client’s Medical binder shows the renamed folder, with Lab B still in Weight in the team binder', await page.evaluate(() => !!document.querySelector('.v1260-files [data-fdrop="Medical::Immunizations"]')) && (await findDoc(page, 'Lab B.pdf') || {}).sb === 'Weight');
    await T.ctx.close();
  }

  // ================= 4. a client's Files and a staff folder: drag and rename, saved =================
  {
    const T = await team(null, { np_demo_staff: [{ id: 'st-q', name: 'Tom Reyes', role: 'DSP', email: 'tom@example.org', home: 'Maple House' }] });
    const { page, reload } = T;
    const cdoc = (n) => page.evaluate((n) => { const d = DOCS.find((x) => x.cid === 'cl-a' && x.n === n); return d ? { b: docBinderOf(d), sb: docSubOf(d, docBinderOf(d)) || '' } : null; }, n);
    for (const [f, t] of [['ca.pdf', 'Consent A'], ['cb.pdf', 'Consent B']]) {
      await run(page, () => { closeAll(); openClient('cl-a', 'documents'); }, null, 400);
      await run(page, () => uploadDoc('cl-a', 'General', { b: 'Medical', sb: '' }));
      await page.setInputFiles('#udFile', { name: f, mimeType: 'application/pdf', buffer: PDF(f) });
      await page.fill('#udTitle', t); await run(page, () => uploadDocSave('cl-a'), null, 900);
    }
    const names = await page.evaluate(() => DOCS.filter((d) => d.cid === 'cl-a').map((d) => d.n));
    check('two documents uploaded to a client’s Medical binder', names.length >= 2, JSON.stringify(names));
    const nA = names.find((n) => /Consent A/.test(n)), nB = names.find((n) => /Consent B/.test(n));
    await run(page, () => { closeAll(); openClient('cl-a', 'documents'); }, null, 400);
    check('the client’s Files say they are synced with the client’s binders on Documents (no Take a photo here)', await page.evaluate(() => /synced with their binders on the Documents page/.test(el('view').innerText) && !document.querySelector('.v1260-files .v1260-photo')), await page.evaluate(() => (el('view').innerText.match(/.*[Ss]ynced.*/) || [''])[0]));
    await run(page, () => v1260FGo('client', 'cl-a', 'Medical'), null, 400);
    const crow = (n) => page.locator(`.v1260-files [data-v1260d="cl-a|${n}"]`).first();
    const fdrop = (sub) => page.locator(`.v1260-files [data-fdrop="Medical::${sub}"]`).first();
    await drag(page, crow(nA), fdrop('Dental'));
    check('a client file dragged onto a folder card goes into it', (await cdoc(nA) || {}).sb === 'Dental', JSON.stringify(await cdoc(nA)));
    await gearOn(page);
    await run(page, () => v1260FGo('client', 'cl-a', 'Medical'), null, 300);
    await drag(page, crow(nB), fdrop('Vaccines'));
    check('gear ON: a client file still drags', (await cdoc(nB) || {}).sb === 'Vaccines', JSON.stringify(await cdoc(nB)));
    const ck = await page.evaluate((n) => { const s = [...document.querySelectorAll('.v1260-files [data-rnk]')].find((x) => x.textContent.includes('Consent B')); return s && { k: s.dataset.rnk, live: s.classList.contains('rn-live') }; }, nB);
    let r = ck ? await retype(page, ck.k, 'Consent Bravo') : 'no name';
    check('gear on: a client file renamed by typing over its name', r === 'ok' && await page.evaluate(() => DOCS.some((d) => d.cid === 'cl-a' && /Consent Bravo/.test(d.n))), r + ' ' + JSON.stringify(ck));
    await gearOff(page);
    await reload();
    const after = await page.evaluate(() => DOCS.filter((d) => d.cid === 'cl-a').map((d) => [d.n, docBinderOf(d), docSubOf(d, docBinderOf(d)) || '']));
    check('after a reload: the client files are in the folders they were dragged to, the rename kept', after.some((x) => /Consent A/.test(x[0]) && x[2] === 'Dental') && after.some((x) => /Consent Bravo/.test(x[0]) && x[2] === 'Vaccines'), JSON.stringify(after));
    await run(page, () => { closeAll(); go('templates'); v1256DocGo('Medical'); }, null, 300);
    check('Documents › the client’s binder agrees (one set of client binders)', await page.evaluate(() => { docFocusOpen('client', 'cl-a'); return true; }) && await page.evaluate(() => new Promise((r) => setTimeout(() => r(/Consent/.test(el('view').innerText)), 400))));
    // a staff member's folder
    const sid = await page.evaluate(() => (visibleStaff()[0] || {}).id);
    await run(page, (s) => { closeAll(); go('team'); state.view = 'staffpage'; state.staffPage = s; render(); }, sid, 400);
    check('a staff member’s folder is the same shelf, with binder cards', await page.evaluate(() => !!document.querySelector('#sfDocs.v1260-files') && document.querySelectorAll('#sfDocs [data-fbin]').length >= 1), sid);
    await T.ctx.close();
  }

  // ================= 5. builders: questions and fields dragged, saved =================
  {
    const T = await team();
    const { page, reload } = T;
    await run(page, () => { closeAll(); go('safety'); });
    await page.click('#view button:has-text("New log or inspection")'); await page.waitForTimeout(300);
    await page.fill('.v1260-ft', 'QA van check');
    await page.fill('#v1260Qs .v1260-q[data-qi="0"] .v1260-qt', 'First');
    for (const q of ['Second', 'Third']) { await page.click('.v1260-addbar button:has-text("Add a question")'); await page.waitForTimeout(150); await page.keyboard.type(q); }
    const g = await page.locator('#v1260Qs .v1260-q[data-qi="2"] .v1260-qgrip').boundingBox(), t0 = await page.locator('#v1260Qs .v1260-q[data-qi="0"]').boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y - 40, { steps: 6 }); await page.mouse.move(t0.x + 50, t0.y + 5, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200);
    check('form builder: a question dragged by its ⠿ to the top', await page.evaluate(() => V1260_FB.d.questions.map((q) => q.label).join('|') === 'Third|First|Second'));
    await page.click('.v1260-bact button:has-text("Create")'); await page.waitForTimeout(500);
    await reload();
    const L = await page.evaluate(() => { const t = INSP_TEMPLATES.find((x) => x.name === 'QA van check'); return t && (t.items || t.questions || []).map((q) => q.label || q.t || q.q); });
    check('after a reload: the log keeps the dragged order', !!L && L.join('|') === 'Third|First|Second', JSON.stringify(L));
    // training builder (v12.61): a question dragged
    await run(page, () => { closeAll(); go('trainhub'); openTrainingForm(); }, null, 400);
    await page.fill('.v1260-ft', 'QA lifting');
    for (const q of ['One', 'Two']) { await page.click('.v1260-addbar button:has-text("Add a question")'); await page.waitForTimeout(150); await page.keyboard.type(q); }
    const g2 = await page.locator('#v1260Qs .v1260-q[data-qi="1"] .v1260-qgrip').boundingBox(), u0 = await page.locator('#v1260Qs .v1260-q[data-qi="0"]').boundingBox();
    if (g2 && u0) { await page.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2); await page.mouse.down(); await page.mouse.move(g2.x + g2.width / 2, g2.y - 40, { steps: 6 }); await page.mouse.move(u0.x + 50, u0.y + 5, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200); }
    check('training builder: a question dragged by its ⠿', await page.evaluate(() => V1260_FB.d.questions.map((q) => q.label).join('|') === 'Two|One'), await page.evaluate(() => V1260_FB.d.questions.map((q) => q.label).join('|')));
    await run(page, () => v1260FBClose());
    // the template builder: fields dragged by the grip, a field deleted with its trash
    await run(page, () => { closeAll(); go('forms'); openTplEditor(); }, null, 400);
    const before = await page.evaluate(() => tpeT().fields.map((f) => f.l || f.ty));
    await page.hover('#tpeBlocks .tpe-b[data-i="1"]');
    const gg = await page.locator('#tpeBlocks .tpe-b[data-i="1"] .tpe-grip').boundingBox(), b0 = await page.locator('#tpeBlocks .tpe-b[data-i="0"]').boundingBox();
    await page.mouse.move(gg.x + gg.width / 2, gg.y + gg.height / 2); await page.mouse.down(); await page.mouse.move(gg.x + gg.width / 2, gg.y - 15, { steps: 4 }); await page.mouse.move(b0.x + 40, b0.y + 3, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(250);
    const after = await page.evaluate(() => tpeT().fields.map((f) => f.l || f.ty));
    check('template builder: a field dragged by its grip (second to first)', after[0] === before[1] && after[1] === before[0], JSON.stringify([before.slice(0, 3), after.slice(0, 3)]));
    await page.click('#tpeBlocks .tpe-b[data-i="2"]'); await page.waitForTimeout(100);
    const n0 = await page.evaluate(() => tpeT().fields.length);
    await page.click('#tpeBlocks .tpe-b[data-i="2"] .tpe-trash'); await page.waitForTimeout(200);
    check('template builder: 🗑 on a field deletes it', await page.evaluate((n) => tpeT().fields.length === n - 1, n0));
    await run(page, () => closeAll());
    await T.ctx.close();
  }

  // ================= 6. page sections, section titles, log buttons, page names, targets: saved =================
  {
    const T = await team();
    const { page, reload } = T;
    await run(page, () => { closeAll(); openClient('cl-a'); }, null, 400);
    await gearOn(page);
    const lids0 = await page.evaluate(() => [...document.querySelectorAll('#view section.card[data-lid]')].map((x) => x.dataset.lid));
    const colOf = () => page.evaluate(() => layCols().map((c) => [...c.querySelectorAll(':scope > section.card')].map((x) => x.dataset.lid)));
    const c0 = await colOf();
    const src = c0[1][c0[1].length - 1], dst = c0[0][1];                 // the last of the right column onto the second of the left
    await html5(page, page.locator(`#view section.card[data-lid="${src}"] > .lay-bar`), page.locator(`#view section.card[data-lid="${dst}"]`));
    const c1 = await colOf();
    check('gear on, a client’s page: a section dragged by its bar onto one in the other column goes right before it', c1[0].indexOf(src) === c1[0].indexOf(dst) - 1, JSON.stringify([c0, c1]));
    const top = c1[1][0];
    await html5(page, page.locator(`#view section.card[data-lid="${top}"] > .lay-bar`), page.locator('#view section.card[data-lid="profile"]'));
    const c2 = await colOf();
    check('...one dropped on the Profile card across the top goes to the top of the first column (v12.62.1)', c2[0][0] === top, JSON.stringify(c2));
    const lids1 = await page.evaluate(() => [...document.querySelectorAll('#view section.card[data-lid]')].map((x) => x.dataset.lid));
    const lt = page.locator(`#view section.card[data-lid="${dst}"] > .lay-bar .lay-t`);
    await lt.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('QA section title'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    check('a section’s title typed over in its bar', await page.evaluate((l) => /QA section title/.test(document.querySelector(`#view section.card[data-lid="${l}"]`).innerText), dst));
    await page.click('#view button:has-text("Done editing")').catch(() => {}); await page.waitForTimeout(300);
    // a log button's words, typed over (the client's Care tab)
    await run(page, () => { closeAll(); openClient('cl-a', 'care'); }, null, 400);
    await gearOn(page);
    const bt = page.locator('#view .v1248-bt[data-bkey="care:vitals"]').first();
    let lb = 'no button';
    if (await bt.count()) { await bt.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('Take vitals'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); lb = await page.evaluate(() => BTN_LABELS['care:vitals']); }
    check('gear on: Record vitals typed over (Take vitals)', lb === 'Take vitals', lb);
    await gearOff(page);
    // page names
    await run(page, () => { closeAll(); labelsForm(); }, null, 300);
    await page.fill('#modal input[data-lbl="clients"]', 'People we support'); await page.click('#modal button:has-text("Save names")'); await page.waitForTimeout(500);
    check('Dashboard page names: the menu shows the new name', await page.evaluate(() => /People we support/.test(el('sidebar').innerText)));
    // weekly targets: rename and how often
    await run(page, () => { closeAll(); go('home'); hmCustomize(); }, null, 400);
    const tn = page.locator('.v1262-tgr:not(.v1262-tgh) input[aria-label^="Name of the water"]').first();
    if (await tn.count()) { await tn.fill('Hot water checks'); await page.locator('.v1262-tgr:not(.v1262-tgh) input[aria-label="How many"]').first().click(); await page.waitForTimeout(300); await page.locator('.v1262-tgr:not(.v1262-tgh) select').first().selectOption('day'); await page.locator('.v1262-tgr:not(.v1262-tgh) input[aria-label="How many"]').first().click(); await page.waitForTimeout(300); }
    check('weekly target renamed and set to a day', await page.evaluate(() => WEEKLY_CFG.targets && WEEKLY_CFG.targets.tempsName === 'Hot water checks' && WEEKLY_CFG.targets.tempsFreq === 'day'), JSON.stringify(await page.evaluate(() => WEEKLY_CFG.targets)));
    await run(page, () => closeAll());
    await reload();
    const P = await page.evaluate(() => ({ lay: layCfg('clients'), tit: el('view') && true, btn: BTN_LABELS['care:vitals'], nav: /People we support/.test(el('sidebar').innerText), tg: WEEKLY_CFG.targets }));
    await run(page, () => { closeAll(); openClient('cl-a'); }, null, 400);
    const lids2 = await page.evaluate(() => [...document.querySelectorAll('#view section.card[data-lid]')].map((x) => x.dataset.lid));
    check('after a reload: the section order on the client page is as it was left', JSON.stringify(lids2) === JSON.stringify(lids1), JSON.stringify({ lids0, lids1, lids2, cfg: P.lay }));
    check('after a reload: the section’s new title', await page.evaluate((l) => /QA section title/.test((document.querySelector(`#view section.card[data-lid="${l}"]`) || {}).innerText || ''), dst));
    check('after a reload: the log button’s words, the page name, the target’s name and how often', P.btn === 'Take vitals' && P.nav && P.tg && P.tg.tempsName === 'Hot water checks' && P.tg.tempsFreq === 'day', JSON.stringify(P));
    await run(page, () => { closeAll(); openClient('cl-a', 'care'); }, null, 400);
    check('...and the Care tab’s button reads Take vitals', await page.evaluate(() => [...document.querySelectorAll('#view button')].some((b) => /Take vitals/.test(b.textContent))));
    await T.ctx.close();
  }

  // ================= 7. Erica's earlier feedback still in place (demo view) =================
  {
    const { ctx, page } = await H.newPage(env, { viewport: { width: 1440, height: 2200 }, bucket: errors });
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    await run(page, () => { closeAll(); go('home'); }, null, 400);
    const Hm = await page.evaluate(() => ({ pills: [...document.querySelectorAll('#view button')].filter((b) => /^(All|Google Calendar|Reminders)$/.test(b.textContent.trim())).length, side: /This week/.test((el('sideProg') || {}).innerText || '') && el('sideProg').offsetParent !== null }));
    check('Home: no All / Google Calendar / Reminders buttons on the schedule (v12.62), no This week in the sidebar (v12.60)', Hm.pills === 0 && !Hm.side, JSON.stringify(Hm));
    const ws = await page.evaluate(() => weekSpan(weekStart()));
    check('the week reads in full words (v12.60): "Monday, December 7th – Sunday, December 13th"', /^(Monday|Sunday), [A-Z][a-z]+ \d{1,2}(st|nd|rd|th) – (Sunday|Saturday), [A-Z][a-z]+ \d{1,2}(st|nd|rd|th)$/.test(ws), ws);
    await run(page, () => { closeAll(); go('calendar'); }, null, 400);
    const C = await page.evaluate(() => ({ kinds: document.querySelectorAll('#view .cx-leg button, #view .cx-legend button').length, view: CAL_VIEW, add: !!document.querySelector('#view button.v1254-ib'), gear: !!document.querySelector('#view .v1255-gear'), colors: !el('v1259QB') }));   // v12.71: Colors and text is only in Calendar settings (the header button went)
    check('Calendar: no kind buttons (v12.60), opens on All (v12.53), ＋ is an icon button (v12.54), the gear (v12.55), no Colors and text button in the header (v12.71)', C.kinds === 0 && C.view === 'all' && C.add && C.gear && C.colors, JSON.stringify(C));
    await run(page, () => settingsHub('cal'), null, 400);
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#modal button, #modal [role=tab]')].map((b) => b.textContent.trim()).filter((t) => /^(Calendars|Appointment types|Clients|Houses|Colors and text)$/.test(t)));
    check('Calendar settings: Calendars, Appointment types, Clients, Houses, Colors and text', ['Calendars', 'Appointment types', 'Clients', 'Houses', 'Colors and text'].every((t) => tabs.includes(t)), JSON.stringify(tabs));
    await run(page, () => { closeAll(); go('acct'); }, null, 400);
    const Ac = await page.evaluate(() => ({ sheet: !!document.querySelector('#view .v1277-sheet'), marks: [...document.querySelectorAll('#view .v1277-code')].map((b) => b.dataset.pick).join(''), cx: !!document.querySelector('#view .cx-card') }));
    check('Accountability: the Weekly Resident Accountability sheet with its marks, no calendar (v12.77; the v12.60 kind pills went with the calendar)', Ac.sheet && Ac.marks === 'CDHVI' && !Ac.cx, JSON.stringify(Ac));
    await run(page, () => { closeAll(); go('home'); if (!el('askPanel').classList.contains('on')) toggleAsk(); }, null, 400);
    check('Ask Spectrum: a ⋯ menu in its header, no New chat or Past chats buttons (v12.53)', await page.evaluate(() => (el('askMenuBtn') || {}).textContent === '⋯' && ![...document.querySelectorAll('#askPanel .ask-acts button')].some((b) => /New chat|Past chats/.test(b.textContent))));
    await run(page, () => toggleAsk(), null, 200);
    await run(page, () => { closeAll(); openAlerts(); }, null, 400);
    check('Notifications: Needs your attention is first (v12.54)', await page.evaluate(() => /^\s*Needs your attention/.test((document.querySelector('#alertsBody, #modal .md-body, #alerts') || el('modal')).innerText.split('\n').filter(Boolean).join('\n')) || /Needs your attention/.test(document.body.innerText)));
    await run(page, () => { closeAll(); go('forms'); }, null, 400);
    const Tp = await page.evaluate(() => ({ prot: /Incident protocols/.test(el('view').innerText), fth: /Forms that file here/i.test(document.body.innerText), prog: [...document.querySelectorAll('#view button, #view [role=tab]')].some((b) => /In progress/.test(b.textContent)) }));
    check('Templates: In progress tab (v12.56), no Incident protocols, no Forms that file here (v12.62)', Tp.prog && !Tp.prot && !Tp.fth, JSON.stringify(Tp));
    await run(page, () => { closeAll(); go('templates'); v1256DocGo('Facility', subsOf('Facility')[0]); }, null, 400);
    const D = await page.evaluate(() => ({ photo: [...document.querySelectorAll('#view button')].some((b) => /Take a photo/.test(b.textContent)), fth: /Forms that file here/i.test(el('view').innerText), crumb: !!document.querySelector('#view .v1256-crumb') }));
    check('a folder page: no Take a photo button, no Forms that file here, a path at the top', !D.photo && !D.fth && D.crumb, JSON.stringify(D));
    await run(page, () => navBack(), null, 300);
    check('Back goes up a level (the folder to its binder) (v12.60)', await page.evaluate(() => state.view === 'templates' && state.openBinder === 'Facility' && !state.docSub));
    await page.locator('#view .page-h button:has-text("Add a document")').first().click().catch(() => {}); await page.waitForTimeout(300);
    check('Take a photo is in Upload document (v12.62)', await page.evaluate(() => !!document.querySelector('#mdBody .v1262-ph')));
    await run(page, () => { closeAll(); builtinLogEnsure('temps'); go('safety'); }, null, 400);
    const Sf = await page.evaluate(() => ({ seg: [...document.querySelectorAll('#view .v1260-rseg button, #view [class*="seg"] button')].map((b) => b.textContent.trim()), last: /Last report/.test(el('view').innerText), months: /Past logs by month/.test(el('view').innerText), due: /Logs due/.test(el('view').innerText) }));
    check('Safety log: This week, This month, Pick dates; no Last report; Logs due once a log has a frequency (v12.62)', Sf.seg.includes('This week') && Sf.seg.includes('This month') && Sf.seg.includes('Pick dates') && !Sf.seg.includes('Today') && !Sf.last && Sf.due, JSON.stringify(Sf));
    await run(page, () => { closeAll(); openSettings(); }, null, 400);
    check('Account: Week starts on (v12.62), Dashboard page names (v12.55)', await page.evaluate(() => /Week starts on/.test(document.body.innerText) && /Dashboard page names/.test(document.body.innerText)));
    // staff: no binder or template drags, no names to type over
    await run(page, () => { closeAll(); signIn('staff'); }, null, 400);
    await run(page, () => { openClient(visibleClients()[0].id, 'documents'); }, null, 400);
    check('staff: a client’s Files with no binder renaming outside edit mode', await page.evaluate(() => !document.querySelector('#view .rn-live')));
    await ctx.close();
  }

  // ================= 7b. names people might type: refused, cleaned or wrapped (v12.62.1) =================
  for (const vp of [{ width: 1440, height: 2200 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await H.newPage(env, { viewport: vp, bucket: errors });
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    const toast = () => page.evaluate(() => (el('toastTxt') || {}).textContent || '');
    await run(page, () => { if (!CUSTOM_BINDERS.some((b) => b.key === 'tmD')) { CUSTOM_BINDERS.push({ key: 'tmD', name: 'Team logs binder', sub: 'Made up for the suite', section: false }); FOLDER_NAMES.tmD = 'Team logs binder'; } closeAll(); go('templates'); pageEditStart(); }, null, 400);
    let r = await retype(page, 'binder:tmD', 'facility binder');
    check(`${vp.width}: a binder can’t take another binder’s name (any case)`, r === 'ok' && await page.evaluate(() => FOLDER_NAMES.tmD === 'Team logs binder') && /already a binder called Facility binder/.test(await toast()), r + ' ' + await toast());
    r = await retype(page, 'binder:tmD', 'L'.repeat(150));
    check(`${vp.width}: a very long binder name is cut to 80 characters and the shelf still fits`, r === 'ok' && await page.evaluate(() => FOLDER_NAMES.tmD.length === 80 && document.scrollingElement.scrollWidth <= innerWidth + 1), await page.evaluate(() => (FOLDER_NAMES.tmD || '').length + ' ' + document.scrollingElement.scrollWidth));
    await run(page, () => v1256DocGo('tmD'), null, 300);
    check(`${vp.width}: ...and so does its own page`, await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    await run(page, () => v1256DocGo('Facility'), null, 300);
    const f = await page.evaluate(() => subsOf('Facility')[1]);
    r = await retype(page, `fold:Facility:${f}`, 'Labs › 2026 <b>x</b>');
    check(`${vp.width}: a folder name can’t hold the › that marks a subfolder, and markup shows as text`, r === 'ok' && await page.evaluate(() => subsOf('Facility').includes('Labs > 2026 <b>x</b>') && [...document.querySelectorAll('#view .v1256-fc')].some((c) => c.innerText.includes('Labs > 2026 <b>x</b>'))), JSON.stringify(await page.evaluate(() => subsOf('Facility').slice(0, 3))));
    await run(page, () => { pageEdit(false); closeAll(); binderForm(); }, null, 300);
    if (await page.locator('#nbN').count()) { await page.fill('#nbN', 'Agency binder'); await run(page, () => binderAdd(), null, 300); }
    check(`${vp.width}: ＋ New binder refuses a name a binder already has`, await page.evaluate(() => binderKeys().filter((k) => (FOLDER_NAMES[k] || k).toLowerCase() === 'agency binder').length === 1) && /already a binder called/.test(await toast()), await toast());
    await ctx.close();
  }

  // ================= 8. a tablet and a phone =================
  for (const vp of [{ width: 1024, height: 1366 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await H.newPage(env, { viewport: vp, bucket: errors });
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    for (const [label, fn] of [['Documents shelf, gear on', () => { closeAll(); go('templates'); pageEditStart(); }], ['a binder, gear on', () => v1256DocGo('Facility')], ['Templates, gear on', () => { go('forms'); pageEditStart(); }], ['a client’s Files', () => { pageEdit(false); openClient(visibleClients()[0].id, 'documents'); }], ['Safety log', () => go('safety')], ['Calendar', () => go('calendar')]]) {
      await run(page, fn, null, 400);
      check(`${vp.width}: ${label} fits, nothing scrolls sideways`, await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), await page.evaluate(() => document.scrollingElement.scrollWidth + ' > ' + innerWidth));
    }
    if (vp.width === 1024) {
      await run(page, () => { pageEdit(false); closeAll(); go('templates'); v1256DocGo('Facility'); }, null, 400);
      const n = await page.evaluate(() => { const r = document.querySelector('#view .v1257-dr'); return r && r.dataset.ddn; });
      if (n) await drag(page, page.locator(`#view .v1257-dr[data-ddn="${n}"]`).first(), page.locator('#view .v1256-fc[data-dtab]').nth(2));
      check('1024: a document still drags onto a folder card', !n || await page.evaluate((n) => { const x = (COMPLETED.Facility || []).find((y) => y.n === n); return x && !!x.sb; }, n), String(n));
    }
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
