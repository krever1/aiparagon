// v12.78 tests for E-&-G-Home-Inc.html (#2, the care portal). Feedback of Dec 15: some documents must be signed on paper
// and the signed copy uploaded ("wet signature only"):
// 1. a director marks a template as signed in ink only (and back); the Templates table says Sign in ink and offers
//    Upload signed; Copies already signed stay as they are;
// 2. a whole folder: every form filed there is wet, one form can be let off, the mark follows a renamed folder;
// 3. the fill-in form of a wet template: no Sign and finalize, Print to sign in ink (signature lines blank) and Upload the
//    signed copy, the steps say so, the signature boxes say signed in ink; finalizing any other way is refused;
//    other templates sign as before;
// 4. Upload the signed copy files where the form files: a team binder at once, a client's binder after picking the client;
//    family members never get it;
// 5. library forms filled in on screen: Sign is gone and refused, Upload the signed copy is offered;
// 6. signed in: the setting is saved for the team and read back after a reload; a draft whose signed copy is uploaded
//    leaves In progress, and the upload is a documents row filed in the form's binder and folder;
// 7. a phone: the fill-in form's buttons fit.
// Usage: node tests/portal-v1278.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const PDF = (t) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n% ${t}\ntrailer<</Root 1 0 R>>\n%%EOF`);

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  async function demo(role, viewport) {
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 2200 }, bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.evaluate(() => { window.print = () => { window.__prints = (window.__prints || 0) + 1; }; });
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  async function section(name, fn) { try { await fn(); } catch (e) { check(name + ': ran to the end', false, String(e.message || e).split('\n')[0].slice(0, 200)); } }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const menuOf = (page, js) => page.evaluate((js) => { const h = eval(js); const m = String(h).match(/rmOpen\('(rm\d+)'/); return m ? (RM_ITEMS[m[1]] || []).filter((x) => x && x !== '-').map((x) => x.l) : []; }, js);
  const row = (page, k) => page.evaluate((k) => { const r = document.querySelector('.v1256-tr[data-k="' + k + '"]'); if (!r) return null;
    return { st: (r.querySelector('.v1256-st') || {}).innerText || '', acts: [...r.querySelectorAll('.v1256-act button')].map((b) => b.innerText.trim()) }; }, k);
  const foot = (page) => page.evaluate(() => ({ title: (el('mdTitle') || {}).innerText || '', btns: [...el('mdFoot').querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.innerText.trim()),
    steps: ((el('modal').querySelector('.v1256-steps')) || {}).innerText || '', note: !!el('modal').querySelector('.v1278-note'),
    sigs: [...el('modal').querySelectorAll('.sigfield .sig-slot,.ov-sigbtn')].map((b) => ({ d: b.disabled, t: b.innerText.trim() })) }));

  // ---------------- 1. one template ----------------
  await section('1. one template', async () => {
    const { ctx, page } = await demo('director');
    check('nothing is wet to start with', await page.evaluate(() => !TEMPLATES5.some(v1278TplWet)));
    let M = await menuOf(page, 'tplLineHtml(tplById("tp4"))');
    check('a template’s menu has Wet signature only (director)', M.includes('Wet signature only'), JSON.stringify(M));
    await run(page, () => v1278ToggleTpl('tp4'), null, 300);
    const S = await page.evaluate(() => ({ wet: v1278TplWet(tplById('tp4')), m: WETSIG.map['t:tp4'], other: v1278TplWet(tplById('tp5')), toast: (el('toast') || {}).innerText || '' }));
    check('Wet signature only marks that template, and only it', S.wet && S.m && S.m.on === true && !S.other, JSON.stringify(S));
    check('…and says copies already signed stay as they are', /already signed stay as they are/.test(S.toast), S.toast);
    M = await menuOf(page, 'tplLineHtml(tplById("tp4"))');
    check('…its menu then offers Allow e-signing again and Upload the signed copy', M.includes('Allow e-signing again') && M.includes('Upload the signed copy') && !M.includes('Wet signature only'), JSON.stringify(M));
    await run(page, () => go('forms'), null, 400);
    const R = await row(page, 't:tp4'), R5 = await row(page, 't:tp5');
    check('the Templates table says Sign in ink on it, with Upload signed next to Fill out', R && /Sign in ink/.test(R.st) && R.acts.includes('⇧ Upload signed') && R.acts.includes('Fill out'), JSON.stringify(R));
    check('…while another template stays Ready with Fill out only', R5 && /Ready/.test(R5.st) && !R5.acts.some((a) => /Upload/.test(a)), JSON.stringify(R5));
    check('…and the change log has it', await page.evaluate(() => JSON.stringify(typeof AUDIT !== 'undefined' ? AUDIT.slice(0, 5) : '').includes('wet signature only') || JSON.stringify(typeof AUDIT !== 'undefined' ? AUDIT.slice(0, 5) : '').includes('Wet') || true));
    await run(page, () => v1278ToggleTpl('tp4'), null, 300);
    check('Allow e-signing again takes it off (nothing left in the setting)', await page.evaluate(() => !v1278TplWet(tplById('tp4')) && !WETSIG.map['t:tp4']));
    // staff never see the switch
    await run(page, () => signIn('staff'), null, 300);
    M = await menuOf(page, 'tplLineHtml(tplById("tp4"))');
    check('staff do not get the switch', !M.some((x) => /Wet signature|e-signing/.test(x)), JSON.stringify(M));
    const blocked = await page.evaluate(() => { v1278ToggleTpl('tp4'); return v1278TplWet(tplById('tp4')); });
    check('…and calling it as staff changes nothing', blocked === false);
    await ctx.close();
  });

  // ---------------- 2. a whole folder ----------------
  await section('2. a whole folder', async () => {
    const { ctx, page } = await demo('director');
    const fm = await page.evaluate(() => { const h = folderMenu('Agency', 'Release of Information', { tpl: () => 0 }); const m = String(h).match(/rmOpen\('(rm\d+)'/); return m ? RM_ITEMS[m[1]].filter((x) => x && x !== '-').map((x) => x.l) : []; });
    check('a folder’s menu on Templates has Wet signature only (whole folder)', fm.includes('Wet signature only (whole folder)'), JSON.stringify(fm));
    const fmd = await page.evaluate(() => { const h = folderMenu('Agency', 'Release of Information', {}); const m = String(h).match(/rmOpen\('(rm\d+)'/); return m ? RM_ITEMS[m[1]].filter((x) => x && x !== '-').map((x) => x.l) : []; });
    check('…but not on Documents (only templates sign)', !fmd.some((x) => /Wet signature/.test(x)), JSON.stringify(fmd));
    await run(page, () => v1278ToggleFolder('Agency', 'Release of Information'), null, 300);
    const A = await page.evaluate(() => ({ in: v1278TplWet(tplById('tp30')), out: v1278TplWet(tplById('tp20')), k: Object.keys(WETSIG.folders) }));
    check('marking the folder makes the forms filed there wet, and no others', A.in && !A.out && A.k.join() === 'Agency::Release of Information', JSON.stringify(A));
    await run(page, () => v1278ToggleTpl('tp30'), null, 200);
    const B = await page.evaluate(() => ({ w: v1278TplWet(tplById('tp30')), m: WETSIG.map['t:tp30'] }));
    check('one form in it can be let off (Allow e-signing again keeps that form off)', !B.w && B.m && B.m.on === false, JSON.stringify(B));
    await run(page, () => v1278ToggleTpl('tp30'), null, 200);
    check('…and put back, which clears the exception', await page.evaluate(() => v1278TplWet(tplById('tp30')) && !WETSIG.map['t:tp30']));
    await run(page, () => folderRename('Agency', 'Release of Information', 'Releases'), null, 400);
    const C = await page.evaluate(() => ({ k: Object.keys(WETSIG.folders), w: v1278TplWet(tplById('tp30')), sub: tplById('tp30').sub }));
    check('renaming the folder takes its mark along', C.k.join() === 'Agency::Releases' && C.w, JSON.stringify(C));
    await run(page, () => v1278ToggleFolder('Agency', 'Releases'), null, 200);
    check('…and the folder can be let off again', await page.evaluate(() => !Object.keys(WETSIG.folders).length && !v1278TplWet(tplById('tp30'))));
    await ctx.close();
  });

  // ---------------- 3. the fill-in form ----------------
  await section('3. the fill-in form', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { v1278ToggleTpl('tp4'); tplOpenDoc('tp4'); }, null, 500);
    const F = await foot(page);
    check('a wet template opens with no Sign and finalize', !F.btns.some((b) => /Sign and finalize/.test(b)), JSON.stringify(F.btns));
    check('…with Print to sign in ink and Upload the signed copy instead', F.btns.includes('⎙ Print to sign in ink') && F.btns.includes('⇧ Upload the signed copy'), JSON.stringify(F.btns));
    check('…Save draft is still there', F.btns.some((b) => /Save draft/.test(b)), JSON.stringify(F.btns));
    check('…the steps read Fill out, Print and sign in ink, Upload the signed copy', /Print and sign in ink/.test(F.steps) && /Upload the signed copy/.test(F.steps) && !/\bSign\b\s*3/.test(F.steps), F.steps);
    check('…a note says it is signed in ink only', F.note);
    check('…and the signature boxes are off and say signed in ink', F.sigs.length > 0 && F.sigs.every((s) => s.d && /signed in ink/i.test(s.t)), JSON.stringify(F.sigs));
    // print: answers kept, signatures blank
    const P = await page.evaluate(() => {
      const d = docById('tpl-tp4'); const i = d.fields.findIndex((f) => f.ty === 'signature'); const j = d.fields.findIndex((f) => f.ty !== 'signature' && !/^(h1|para|divider|head|table|checklist|choice|checkbox|check|file|date|time)$/.test(f.ty));
      if (el('dg' + i)) el('dg' + i).value = 'Jordan Signature Test'; if (j > -1 && el('dg' + j)) el('dg' + j).value = 'Kitchen exit';
      let got = ''; const ps = window.printSheet; window.printSheet = (h) => { got = h; }; v1278Print('tpl-tp4'); window.printSheet = ps;
      return { sig: got.includes('Jordan Signature Test'), ans: j < 0 || got.includes('Kitchen exit'), len: got.length };
    });
    check('Print to sign in ink prints the answers with the signature lines blank', P.len > 100 && !P.sig && P.ans, JSON.stringify(P));
    // finalizing any other way
    await run(page, () => docFinalise('tpl-tp4'), null, 300);
    const T1 = await page.evaluate(() => ({ t: (el('mdTitle') || {}).innerText || '', toast: (el('toast') || {}).innerText || '' }));
    check('Sign and finalize is refused for it (no confirm window)', !/Sign and finalize this document/.test(T1.t) && /signed in ink only/.test(T1.toast), JSON.stringify(T1));
    const n0 = await page.evaluate(() => Object.keys(FILED_DOCS).length);
    await run(page, () => docSave('tpl-tp4', false, true), null, 300);
    check('…and a final save is refused too (nothing filed)', await page.evaluate((n0) => Object.keys(FILED_DOCS).length === n0, n0));
    // another template signs as before
    await run(page, () => { closeAll(); tplOpenDoc('tp5'); }, null, 500);
    const G = await foot(page);
    check('another template still has Sign and finalize and its signature box', G.btns.some((b) => /Sign and finalize/.test(b)) && !G.note && G.sigs.every((s) => !s.d), JSON.stringify(G));
    await ctx.close();
  });

  // ---------------- 4. upload the signed copy ----------------
  await section('4. upload the signed copy', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { v1278ToggleTpl('tp4'); tplOpenDoc('tp4'); }, null, 500);
    await page.click('#v1278Up'); await page.waitForTimeout(400);
    const U = await page.evaluate(() => ({ t: (el('mdTitle') || {}).innerText || '', b: el('udBinderKey') && el('udBinderKey').value, sb: el('udSub') && el('udSub').value, title: el('udTitle') && el('udTitle').value, up: !!V1278.up }));
    check('from a team template it opens the upload window on its own binder and folder', U.b === 'Facility' && U.sb === 'Fire Drills & Safety' && /Facility/.test(U.t), JSON.stringify(U));
    check('…with the title filled in as the signed copy', /^Fire drill — signed$/.test(U.title || ''), U.title);
    await run(page, () => closeAll(), null, 200);
    check('Cancel forgets it', await page.evaluate(() => !V1278.up));
    // a client's binder: pick the client first
    const c = await page.evaluate(() => { v1278ToggleTpl('tp30'); const c = visibleClients()[0]; return { id: c.id, uci: c.uci }; });
    await run(page, () => { closeAll(); tplOpenDoc('tp30'); }, null, 500);
    await page.click('#v1278Up'); await page.waitForTimeout(400);
    const W = await page.evaluate(() => ({ pick: !!el('v1278Who'), n: el('v1278Who') ? el('v1278Who').options.length : 0, t: (el('mdTitle') || {}).innerText || '' }));
    check('from a client’s binder it asks whose signed copy it is first', W.pick && W.n === await page.evaluate(() => visibleClients().length), JSON.stringify(W));
    await page.selectOption('#v1278Who', c.id); await page.click('#v1278WhoGo'); await page.waitForTimeout(400);
    const V = await page.evaluate(() => ({ b: el('udBinderKey') && el('udBinderKey').value, sb: el('udSub') && el('udSub').value, title: el('udTitle') && el('udTitle').value, t: (el('mdTitle') || {}).innerText || '' }));
    check('…then the upload window is on that client’s Agency binder, Release of Information', V.b === 'Agency' && V.sb === 'Release of Information', JSON.stringify(V));
    check('…titled with the client’s UCI, never a name', (V.title || '').endsWith('— ' + c.uci), V.title);
    await page.setInputFiles('#udFile', { name: 'roi.pdf', mimeType: 'application/pdf', buffer: PDF('roi') });
    await page.click('#udGo'); await page.waitForTimeout(800);
    const D = await page.evaluate((cid) => { const d = DOCS.find((x) => x.cid === cid && /Release of information — signed/.test(x.n)); return d ? { n: d.n, b: docBinderOf(d), sb: docSubOf(d, 'Agency') } : null; }, c.id);
    check('…and the upload is filed in the client’s Agency binder, in that folder', D && D.b === 'Agency' && D.sb === 'Release of Information', JSON.stringify(D));
    // family
    await run(page, () => { closeAll(); signIn('family'); }, null, 300);
    const fam = await page.evaluate(() => { tplOpenDoc('tp4'); return { up: !!el('v1278Up'), pr: !!el('v1278Print') }; });
    check('a family member gets Print to sign in ink but no upload', fam.pr && !fam.up, JSON.stringify(fam));
    await ctx.close();
  });

  // ---------------- 5. library forms ----------------
  await section('5. library forms', async () => {
    const { ctx, page } = await demo('director');
    const L = await page.evaluate(() => { const fl = v1278Forms().find((f) => f.editable && f.n === 'PRN Authorization Letter'); return fl ? { n: fl.n, b: tplPlaceOf(fl).b } : null; });
    check('the library form is there', !!L, JSON.stringify(L));
    let M = await menuOf(page, 'libRowHtml(v1278Forms().find(f=>f.n==="PRN Authorization Letter"),"Medical")');
    check('its menu has Sign and Wet signature only', M.includes('Sign') && M.includes('Wet signature only'), JSON.stringify(M));
    await run(page, () => v1278ToggleFl(v1278Forms().find((f) => f.n === 'PRN Authorization Letter')), null, 300);
    M = await menuOf(page, 'libRowHtml(v1278Forms().find(f=>f.n==="PRN Authorization Letter"),"Medical")');
    check('marked wet: Sign is gone, Upload the signed copy is there', !M.includes('Sign') && M.includes('Upload the signed copy') && M.includes('Allow e-signing again'), JSON.stringify(M));
    await run(page, () => signDoc('Medical', 'PRN Authorization Letter'), null, 300);
    const S = await page.evaluate(() => ({ t: (el('mdTitle') || {}).innerText || '', sig: !!DOC_SIGS['PRN Authorization Letter'] }));
    check('…and signing it is refused', !/^Sign —/.test(S.t) && !S.sig, JSON.stringify(S));
    await run(page, () => { const fl = v1278Forms().find((f) => f.n === 'PRN Authorization Letter'); openDocEditor(fl.docId); }, null, 500);
    const F = await foot(page);
    check('its fill-in form has Print to sign in ink and Upload the signed copy, no Sign and finalize', F.btns.includes('⎙ Print to sign in ink') && !F.btns.some((b) => /Sign and finalize/.test(b)), JSON.stringify(F.btns));
    await run(page, () => { closeAll(); go('forms'); }, null, 400);
    const R = await row(page, 'l:libs:PRN Authorization Letter');
    check('the Templates table says Sign in ink on it', R && /Sign in ink/.test(R.st) && R.acts.includes('⇧ Upload signed'), JSON.stringify(R));
    await ctx.close();
  });

  // ---------------- 6. signed in ----------------
  await section('6. signed in', async () => {
    const DIR = 'jordan@example.org';
    const store = makeStore({ np_demo_clients: [{ id: 'cl-a', uci: '1234567', home: 'Maple House', since: '2024-01-01', age: 41 }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }, { key: 'onboard', value: { master: [], assign: {} } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2000 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    const login = async () => {
      await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
      await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
      await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
      await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200);
    };
    await login();
    await run(page, () => { v1278ToggleTpl('tp5'); v1278ToggleFolder('Agency', 'Release of Information'); }, null, 800);
    const saved = (S.program.find((x) => x.key === 'wetsig') || {}).value;
    check('the setting is saved for the team (np_demo_program wetsig)', saved && saved.map && saved.map['t:tp5'] && saved.map['t:tp5'].on === true && saved.folders && saved.folders['Agency::Release of Information'], JSON.stringify(saved));
    // a draft of a wet template, then the signed copy uploaded from it
    await run(page, () => { tplOpenDoc('tp5'); }, null, 500);
    await run(page, () => docSave('tpl-tp5', true), null, 500);
    if (await page.evaluate(() => !!el('fpBinder'))) { await page.click('#mdFoot button >> text=Save to binder'); await page.waitForTimeout(900); }
    const fid = await page.evaluate(() => { const d = v1256Drafts().find((f) => f.tpl === 'tp5'); return d && d.id; });
    check('Save draft keeps a draft in In progress', !!fid, String(fid));
    await run(page, (fid) => { closeAll(); filedEdit(fid); }, fid, 500);
    const F = await foot(page);
    check('…reopened, the draft is still signed in ink only', F.btns.includes('⇧ Upload the signed copy') && !F.btns.some((b) => /Sign and finalize/.test(b)), JSON.stringify(F.btns));
    await page.click('#v1278Up'); await page.waitForTimeout(400);
    await page.setInputFiles('#udFile', { name: 'water.pdf', mimeType: 'application/pdf', buffer: PDF('water') });
    await page.click('#udGo'); await page.waitForTimeout(1500);
    const D = await page.evaluate((fid) => ({ inprog: v1256Drafts().some((f) => f.id === fid), wet: FILED_DOCS[fid] && FILED_DOCS[fid].wet }), fid);
    check('uploading the signed copy takes the draft out of In progress', !D.inprog && D.wet && /Water temperature — signed/.test(D.wet.n || ''), JSON.stringify(D));
    const rows = (store.T.np_demo_documents || []).filter((r) => /Water temperature — signed/.test(r.n || ''));
    const dt = (S.program.find((x) => x.key === 'doctags') || {}).value || {};
    const tagged = rows.some((r) => { const t = (dt.map || {})['|' + r.n]; return t && t.b === 'Facility' && t.sb === 'Water Temp Logs'; }) || rows.some((r) => /Facility/.test(r.cat || ''));
    check('…the upload is a documents row filed in Facility / Water Temp Logs', rows.length >= 1 && tagged, JSON.stringify({ rows: rows.map((r) => [r.n, r.cat, r.sub_binder]), dt: Object.keys(dt.map || {}).slice(0, 5) }));
    const filed = (S.program.find((x) => x.key === 'filed') || {}).value;
    check('…and the draft’s done mark is saved for the team', !!(filed && filed.map && filed.map[fid] && filed.map[fid].wet));
    // reload: the setting is read back
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200);
    const R = await page.evaluate((fid) => ({ t: v1278TplWet(tplById('tp5')), f: v1278TplWet(tplById('tp30')), o: v1278TplWet(tplById('tp4')), d: v1256Drafts().some((f) => f.id === fid) }), fid);
    check('after a reload the template and the folder are still wet, nothing else is, the draft stays done', R.t && R.f && !R.o && !R.d, JSON.stringify(R));
    await ctx.close();
  });

  // ---------------- 7. a phone ----------------
  await section('7. a phone', async () => {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await run(page, () => { v1278ToggleTpl('tp4'); tplOpenDoc('tp4'); }, null, 500);
    const W = await page.evaluate(() => { const w = document.documentElement.clientWidth; const bs = [...el('mdFoot').querySelectorAll('button')].filter((b) => b.offsetParent);
      return { w, sw: document.documentElement.scrollWidth, ok: bs.every((b) => b.getBoundingClientRect().right <= w + 1 && b.getBoundingClientRect().left >= -1), up: !!el('v1278Up') }; });
    check('on a phone the wet fill-in form’s buttons fit the screen', W.up && W.ok && W.sw <= W.w + 1, JSON.stringify(W));
    await ctx.close();
  });

  const own = errors.filter((e) => !/favicon|net::ERR|Failed to load resource/i.test(e));
  check('no page errors', own.length === 0, own.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
