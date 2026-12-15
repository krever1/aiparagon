// v12.73 tests for E-&-G-Home-Inc.html (#2, the care portal). Ezra's meeting notes of Dec 14, phase 3 (parts 2 and 3;
// part 1, the SIR as the one incident form, waits for the form itself):
// 1. the face sheet: a client's main record has a photo spot (a placeholder until one is added), Upload photo and
//    Take a photo, the photo stored like any client file (the client's Agency binder, Face Sheet folder, no team copy),
//    made smaller and saved as a JPEG, the newest one shown, printed with the face sheet; no SSN anywhere on it, the
//    UCI as the client's identifier;
// 2. signed in: the photo goes to the storage bucket and the documents table, and shows again after a reload through a
//    signed link;
// 3. Nurse and Administrator: access levels on Add staff, a staff page, the invites and the Staff list; plain staff
//    no longer see a client's Medical binder, a nurse does, directors do; the pages each role may open are unchanged;
// 4. a real team against the stand-in backend: an Administrator's invite gives director access, a Nurse's staff access,
//    the nurse sees the Medical binder and a plain staff member does not; the levels are one team settings row;
// 5. a phone: the face sheet fits.
// Usage: node tests/portal-v1273.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');
const { makeBackend } = require('./lib/portal-backend');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const today = new Date().toISOString().slice(0, 10);
// a photo the page itself draws (a big one, so making it smaller shows), as file bytes for an <input type=file>
const photoOf = (page, w, h, color) => page.evaluate(([w, h, color]) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2.6, h / 6, 0, 7); g.fill();
  return cv.toDataURL('image/png').split(',')[1];
}, [w, h, color]).then((b) => ({ name: 'IMG_2041.png', mimeType: 'image/png', buffer: Buffer.from(b, 'base64') }));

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
  // a section that stops on a missing control (the build before this one) is one failure, and the rest still run
  async function section(name, fn) { try { await fn(); } catch (e) { check(name + ': ran to the end', false, String(e.message || e).split('\n')[0].slice(0, 200)); } }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const until = async (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 8000 }).then(() => true).catch(() => false);
  const tabs = (page) => page.evaluate(() => [...document.querySelectorAll('.v1271-tabs button')].map((b) => b.textContent.trim()));

  // ---------------- 1. the face sheet ----------------
  await section('1. the face sheet', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => openClient('c5'), null, 300);
    const F = await page.evaluate(() => {
      const s = el('v1273Fs'), first = document.querySelector('#view .card'), c = client('c5');
      return { on: !!s, first: first === s, h: s && s.querySelector('h2').textContent, lid: s && s.dataset.lid, none: !!(s && s.querySelector('.v1273-none')),
        noneTx: s && (s.querySelector('.v1273-none') || {}).textContent, up: s && !!s.querySelector('input.v1273-up[type=file][accept="image/*"]'),
        cam: s && (s.querySelector('input.v1273-cam') || { getAttribute: () => null }).getAttribute('capture'), btns: s && [...s.querySelectorAll('.v1273-ph label')].map((l) => l.textContent.trim()),
        text: s && s.innerText, uci: c.uci, name: c.name, init: c.init, label: (s.querySelector('.v1273-fsg > div .muted') || {}).textContent };
    });
    check('a client’s page opens on the face sheet: its own card first, headed Face sheet', F.on && F.first && F.h === 'Face sheet', JSON.stringify(F));
    check('…keeping the old Profile card’s place in a saved layout (its layout id stays “profile”)', F.lid === 'profile', F.lid);
    check('…with a photo spot that says there is no photo yet', F.none && /No photo yet/.test(F.noneTx), F.noneTx);
    check('…and Upload photo and Take a photo (the camera, on a phone)', F.up && F.cam === 'environment' && JSON.stringify(F.btns) === JSON.stringify(['Upload photo', '📷 Take a photo']), JSON.stringify(F.btns));
    check('the face sheet names the client by UCI only (the first line is the UCI; no name or initials field)', /^Client ID \(UCI\)$/i.test(F.label) && F.text.includes(F.uci) && !/\b(name|initials)\b/i.test(F.text), JSON.stringify({ l: F.label }));
    // no SSN: the card, the Face sheet template, Add client and Edit client
    const N = await page.evaluate(() => {
      const ssn = /\bSSN\b|social security/i, t = tplById('tp20') || {}, out = { card: ssn.test(el('v1273Fs').innerText), tpl: (t.fields || []).some((f) => ssn.test(f.l)), tplUci: ((t.fields || [])[0] || {}).l };
      editClient('c5'); out.edit = ssn.test(el('modal').innerText); closeAll();
      try { openClientFormModal(); out.add = ssn.test((el('modal') || {}).innerText || ''); } catch (e) { out.add = 'n/a'; } closeAll();
      out.page = ssn.test(document.documentElement.innerHTML.replace(/<script[\s\S]*?<\/script>/g, ''));
      return out;
    });
    check('no SSN on the face sheet, the Face sheet template, Add client or Edit client', !N.card && !N.tpl && !N.edit && N.add !== true && !N.page, JSON.stringify(N));
    check('…and the Face sheet template starts with the UCI', N.tplUci === 'Client ID (UCI)', N.tplUci);

    // Upload photo
    const before = await page.evaluate(() => ({ docs: DOCS.length, agency: (COMPLETED.Agency || []).length, fac: (COMPLETED.Facility || []).length }));
    await page.setInputFiles('#v1273Fs input.v1273-up', await photoOf(page, 2400, 1800, '#3b6e5a'));
    await until(page, () => !!document.querySelector('#v1273Fs img[data-v1273ph][src]'));
    const P = await page.evaluate(async () => {
      const c = client('c5'), d = v1273Photo('c5'), im = document.querySelector('#v1273Fs img');
      if (im && !im.complete) await new Promise((r) => { im.onload = r; setTimeout(r, 1500); });
      return { n: d && d.n, cid: d && d.cid, tag: d && DOCTAG[(d.cid || '') + '|' + d.n], img: !!im, w: im && im.naturalWidth, h: im && im.naturalHeight, alt: im && im.alt,
        uci: c.uci, docs: DOCS.length, agency: (COMPLETED.Agency || []).length, fac: (COMPLETED.Facility || []).length, btn: [...document.querySelectorAll('#v1273Fs .v1273-ph label')].map((l) => l.textContent.trim())[0],
        toast: el('toast').textContent };
    });
    check('Upload photo: the photo shows in the spot, named for the UCI, not the person', P.img && P.alt === 'Photo of client ' + P.uci, JSON.stringify(P));
    check('…saved like any client file: theirs, named “Face sheet photo — UCI — date.jpg”', P.cid === 'c5' && P.n === `Face sheet photo — ${P.uci} — ${today}.jpg` && P.docs === before.docs + 1, JSON.stringify(P));
    check('…in their Agency binder, Face Sheet folder, with no team copy', P.tag && P.tag.b === 'Agency' && P.tag.sb === 'Face Sheet' && P.agency === before.agency && P.fac === before.fac, JSON.stringify(P));
    check('…made smaller (1200 across at most) and saved as a JPEG', P.w === 1200 && P.h === 900, JSON.stringify([P.w, P.h]));
    check('…the button now says Change photo, and the toast says where it went', P.btn === 'Change photo' && /Agency binder, Face Sheet folder/.test(P.toast), JSON.stringify([P.btn, P.toast]));
    const typ = await page.evaluate(async () => { const d = v1273Photo('c5'); const b = await (await fetch(d._blob)).blob(); return b.type; });
    check('…the file kept is image/jpeg', typ === 'image/jpeg', typ);
    // it is in the Agency binder tab, in the Face Sheet folder
    await run(page, () => { v1271TabGo('c5', 'Agency'); }, null, 300);
    const AT = await page.evaluate(() => { const d = v1273Photo('c5'); v1260FGo('client', 'c5', 'Agency', 'Face Sheet'); return { n: d.n, row: [...document.querySelectorAll('#view .v1260-dr')].some((r) => r.textContent.includes(d.n)) }; });
    check('…and listed in the client’s Agency binder tab, Face Sheet folder', AT.row, JSON.stringify(AT));
    // Take a photo: a second one, the newest shows
    await run(page, () => { state.tab = 'overview'; render(); }, null, 250);
    const first = await page.evaluate(() => v1273Photo('c5').n);
    await page.setInputFiles('#v1273Fs input.v1273-cam', await photoOf(page, 600, 800, '#8a3b3b'));
    await until(page, (f) => v1273Photo('c5').n !== f && !!document.querySelector('#v1273Fs img[src]'), first);
    const P2 = await page.evaluate(async () => { const im = document.querySelector('#v1273Fs img'); if (!im.complete) await new Promise((r) => { im.onload = r; setTimeout(r, 1500); });
      return { n: v1273Photo('c5').n, w: im.naturalWidth, h: im.naturalHeight, both: DOCS.filter((d) => d.cid === 'c5' && /^Face sheet photo/.test(d.n)).length }; });
    check('Take a photo: a second photo, kept under its own name; the newest one shows', P2.both === 2 && P2.n !== first && P2.w === 600 && P2.h === 800, JSON.stringify(P2));
    // not a photo
    const nb = await page.evaluate(() => DOCS.length);
    await page.setInputFiles('#v1273Fs input.v1273-up', { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not really a picture') });
    await page.waitForTimeout(600);
    const NB = await page.evaluate(() => ({ n: DOCS.length, t: el('toast').textContent }));
    check('a file that is not a photo is refused, with nothing saved', NB.n === nb && /could not be read as a photo/.test(NB.t), JSON.stringify(NB));
    // print
    await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    await run(page, () => v1273FsPrint('c5'), null, 700);
    const PR = await page.evaluate(() => { const p = el('printArea'); return { n: window.__printed, h: (p.querySelector('h2') || {}).textContent, img: ((p.querySelector('.v1273-pfs img') || {}).src || '').slice(0, 23), rows: [...p.querySelectorAll('th')].map((x) => x.textContent), audit: AUDIT.some((a) => a.act === 'Printed face sheet') }; });
    check('Print: the face sheet with the photo in it (kept in the printout itself), headed with the UCI', PR.n === 1 && PR.h === 'Face sheet — ' + P.uci && PR.img === 'data:image/jpeg;base64,' && PR.rows[0] === 'Client ID (UCI)' && PR.audit, JSON.stringify(PR));
    await run(page, () => v1273FsPrint('c4'), null, 500);
    const PR2 = await page.evaluate(() => ({ ph: !!el('printArea').querySelector('.v1273-pph'), img: !!el('printArea').querySelector('img') }));
    check('…and a client with no photo yet prints with an empty photo box', PR2.ph && !PR2.img, JSON.stringify(PR2));
    // staff add photos too; families never reach a client page
    await page.evaluate(() => signIn('staff')); await page.waitForTimeout(300);
    await run(page, () => openClient('c5'), null, 300);
    const ST = await page.evaluate(() => ({ spot: !!document.querySelector('#v1273Fs .v1273-ph'), up: !!document.querySelector('#v1273Fs input.v1273-up'), img: !!document.querySelector('#v1273Fs img') }));
    check('staff see the photo and can add one', ST.spot && ST.up && ST.img, JSON.stringify(ST));
    await page.evaluate(() => signIn('family')); await page.waitForTimeout(300);
    const FA = await page.evaluate(() => { openClient('c5'); return { v: state.view, c: state.client, fs: !!el('v1273Fs') }; });
    check('families: no client page, so no face sheet', !FA.fs && !FA.c, JSON.stringify(FA));
    await ctx.close();
  });

  // ---------------- 2. signed in: stored, and back after a reload ----------------
  await section('2. signed in: stored, and back after a reload', async () => {
    const DIR = 'jordan@example.org';
    const store = makeStore({ np_demo_clients: [{ id: 'c-qa', uci: '4023180', home: 'Home A', since: '2024-01-01', age: 41 }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }, { key: 'onboard', value: { master: [], assign: {} } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    await run(page, () => openClient('c-qa'), null, 400);
    await page.setInputFiles('#v1273Fs input.v1273-up', await photoOf(page, 900, 1200, '#2f5d8a'));
    await until(page, () => !!document.querySelector('#v1273Fs img[src]'));
    await page.waitForTimeout(600);
    const keys = Object.keys(store.files || {}), row = (store.T.np_demo_documents || []).find((r) => /^Face sheet photo/.test(r.n)) || {};
    const fk = keys.find((k) => /clients\/c-qa\/.+_photo\.jpg$/.test(k)) || keys.find((k) => /c-qa/.test(k));
    const ft = fk && store.files[fk] && (store.files[fk].type || '');
    check('signed in: the photo is stored in the team’s bucket under the client, as a JPEG', !!fk && /jpeg/.test(ft), JSON.stringify({ keys, ft }));
    check('…with a documents row: theirs, its stored file, the date', row.cid === 'c-qa' && row.n === `Face sheet photo — 4023180 — ${today}.jpg` && !!row.storage_path && row.doc_date === today, JSON.stringify(row));
    check('…and filed in Agency / Face Sheet in the team’s settings, with no team copy row', (() => { const dt = (S.program.find((r) => r.key === 'doctags') || {}).value; const m = dt && dt.map && dt.map['c-qa|' + row.n]; return m && m.b === 'Agency' && m.sb === 'Face Sheet'; })()
      && !(store.T.np_demo_documents || []).some((r) => !r.cid && /^Face sheet photo/.test(r.n)), JSON.stringify((S.program.find((r) => r.key === 'doctags') || {}).value));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    if (await page.locator('#liPw').isVisible().catch(() => false)) { await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); }
    await ready();
    await run(page, () => openClient('c-qa'), null, 400);
    const ok = await until(page, () => { const im = document.querySelector('#v1273Fs img[src]'); return im && im.complete && im.naturalWidth > 0; }, null, 8000);
    const R = await page.evaluate(() => { const im = document.querySelector('#v1273Fs img'); return { src: im && im.getAttribute('src'), w: im && im.naturalWidth }; });
    check('after a reload the photo shows again, through a signed link to the private bucket', ok && /\/storage\/v1\/object\/sign\/np-demo-docs\//.test(R.src || '') && R.w === 900, JSON.stringify(R));
    await ctx.close();
  });

  // ---------------- 3. Nurse and Administrator in the demo ----------------
  await section('3. Nurse and Administrator in the demo', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => go('team'), null, 300);
    const L = await page.evaluate(() => ({ th: [...document.querySelectorAll('#view table.tb thead th')].map((x) => x.textContent.replace(/[↕↑↓]/g, '').trim()),
      nell: [...document.querySelectorAll('#view table.tb tbody tr')].filter((r) => /Nell Harding/.test(r.textContent)).map((r) => r.querySelector('.v1273-lv').textContent)[0] }));
    check('Staff list: an Access column after Role', L.th[1] === 'Role' && L.th[2] === 'Access', JSON.stringify(L.th));
    check('…the sample nurse shows as Nurse', L.nell === 'Nurse', L.nell);
    // Add staff: an Administrator
    await page.click('#view button:has-text("Add staff")'); await page.waitForTimeout(300);
    const AF = await page.evaluate(() => ({ opts: [...el('sfLevel').options].map((o) => o.value + ':' + o.text), note: el('sfLevelNote').textContent }));
    check('Add staff: Access level is Staff, Nurse or Administrator, Staff to start, with what each means', JSON.stringify(AF.opts) === JSON.stringify(['staff:Staff', 'nurse:Nurse', 'admin:Administrator']) && /Staff access/.test(AF.note), JSON.stringify(AF));
    await page.fill('#sfName', 'Quinn Adler'); await page.fill('#sfRole', 'Program Administrator');
    await page.selectOption('#sfLevel', 'admin');
    const AN = await page.evaluate(() => el('sfLevelNote').textContent);
    check('…picking Administrator says it is director access', /Director access/.test(AN), AN);
    await page.click('#modal button:has-text("Add staff member")'); await page.waitForTimeout(400);
    const Q = await page.evaluate(() => { const st = STAFF.find((s) => s.name === 'Quinn Adler'); return { sid: st && st.id, lv: st && v1273Lv(st.id), audit: AUDIT.some((a) => a.act === 'Changed access level') }; });
    check('…saved: Quinn is an Administrator', Q.lv === 'admin' && Q.audit, JSON.stringify(Q));
    await run(page, () => { tblSort && tblSort('staff', 'lv'); }, null, 200).catch(() => {});
    const SO = await page.evaluate(() => { go('team'); const th = [...document.querySelectorAll('#view table.tb thead th')].find((x) => /Access/.test(x.textContent)); th && th.click(); return [...document.querySelectorAll('#view table.tb tbody tr .v1273-lv')].map((x) => x.textContent); });
    check('…the Access column sorts (Administrator, Nurse, then Staff)', SO[0] === 'Administrator' && SO[1] === 'Nurse' && SO.slice(2).every((x) => x === 'Staff') || SO[SO.length - 1] === 'Administrator', JSON.stringify(SO));
    // a staff page: the pill and Access level
    await run(page, (sid) => openStaffPage(sid), Q.sid, 300);
    const SP = await page.evaluate(() => ({ pill: (document.querySelector('#view .page-h .v1273-lv') || {}).textContent, btn: !!document.querySelector('#view .page-h button[onclick^="v1273LvForm"]') }));
    check('a staff page shows the level and has Access level (directors)', SP.pill === 'Administrator' && SP.btn, JSON.stringify(SP));
    await page.click('#view .page-h button:has-text("Access level")'); await page.waitForTimeout(250);
    await page.selectOption('#lvPick', 'nurse'); await page.click('#modal button:has-text("Save")'); await page.waitForTimeout(300);
    const SN = await page.evaluate(() => ({ pill: (document.querySelector('#view .page-h .v1273-lv') || {}).textContent, t: el('toast').textContent }));
    check('…changing Administrator to Nurse says director access stays until the sign-in is removed', SN.pill === 'Nurse' && /keep director access/.test(SN.t), JSON.stringify(SN));
    // Edit details carries the level too
    await run(page, (sid) => openStaffForm(sid), Q.sid, 250);
    const ED = await page.evaluate(() => el('sfLevel').value); await run(page, () => closeAll());
    check('Edit details shows the level', ED === 'nurse', ED);
    // the invite window
    await run(page, (sid) => inviteStaff(sid), Q.sid, 250);
    const IV = await page.evaluate(() => ({ lv: el('ivLevel') && el('ivLevel').value, tx: el('modal').innerText })); await run(page, () => closeAll());
    check('Invite: the level is on the invite window', IV.lv === 'nurse' && /staff view/.test(IV.tx), JSON.stringify(IV.lv));
    // Invite a director: Director or Administrator
    await run(page, () => inviteDirector(), null, 250);
    await page.selectOption('#idLevel', 'admin');
    const ID = await page.evaluate(() => ({ t: el('idTitle').value, opts: [...el('idLevel').options].map((o) => o.text) })); await run(page, () => closeAll());
    check('Invite a director: Director or Administrator (both director access), the title follows', ID.t === 'Administrator' && JSON.stringify(ID.opts) === JSON.stringify(['Director', 'Administrator']), JSON.stringify(ID));
    // what staff and a nurse see
    const DM = await page.evaluate(() => DOCS.filter((d) => d.cid && client(d.cid) && docBinderOf(d) === 'Medical').length);
    await page.evaluate(() => signIn('staff')); await page.waitForTimeout(300);
    await run(page, () => openClient('c5'), null, 300);
    const SS = await page.evaluate(() => { const r = { me: meSid(), lv: v1273Lv(meSid()), keys: v1260Keys('client'), med: DOCS.filter((d) => docBinderOf(d) === 'Medical').length };
      state.tab = 'b:Medical'; render(); r.tabAfter = state.tab; uploadDoc('c5'); r.up = [...el('udBinderKey').options].map((o) => o.value); closeAll();
      go('profile'); r.perm = el('view').innerText.match(/Permission\s*\n?\s*([^\n]+)/); r.perm = r.perm && r.perm[1]; return r; });
    const st1 = await page.evaluate(() => { openClient('c5'); return [...document.querySelectorAll('.v1271-tabs button')].map((b) => b.textContent.trim()); });
    check('staff: a client’s page has no Medical binder tab', !st1.includes('Medical binder') && st1.includes('Daily Logs binder') && st1.includes('Agency binder'), JSON.stringify(st1));
    check('…its documents are out of their lists (so search and Ask Spectrum don’t see them either), and a Medical tab link lands on another binder', SS.lv === 'staff' && SS.med === 0 && DM > 0 && SS.tabAfter !== 'b:Medical', JSON.stringify(SS));
    check('…the upload window offers no Medical binder', !SS.up.includes('Medical') && SS.up.includes('Agency'), JSON.stringify(SS.up));
    check('…Account settings: Care staff', /Care staff/.test(SS.perm || ''), SS.perm);
    await page.evaluate(() => { LEVELS[meSid()] = 'nurse'; render(); }); await page.waitForTimeout(200);
    const NS = await page.evaluate(() => { openClient('c5'); const r = { tabs: [...document.querySelectorAll('.v1271-tabs button')].map((b) => b.textContent.trim()), med: DOCS.filter((d) => d.cid && client(d.cid) && docBinderOf(d) === 'Medical').length };
      go('profile'); r.perm = (el('view').innerText.match(/Permission\s*\n?\s*([^\n]+)/) || [])[1]; go('team'); r.view = state.view; return r; });
    check('a nurse: the Medical binder tab and every Medical document', NS.tabs.includes('Medical binder') && NS.med === DM, JSON.stringify(NS));
    check('…Account settings: Nurse, staff access plus the Medical binder', /Nurse — staff access plus the Medical binder/.test(NS.perm || ''), NS.perm);
    check('…still staff otherwise: the director’s pages stay closed (the Staff page)', NS.view !== 'team', NS.view);
    await page.evaluate(() => { delete LEVELS[meSid()]; signIn('director'); }); await page.waitForTimeout(300);
    const DB = await page.evaluate(() => ({ med: DOCS.filter((d) => d.cid && client(d.cid) && docBinderOf(d) === 'Medical').length, put: V1273_MED.length }));
    check('back as a director: every Medical document is there again', DB.med === DM && DB.put === 0, JSON.stringify(DB));
    // the pages each role may open did not change
    const RV = await page.evaluate(() => ({ staffNo: STAFF_NO.join(','), famOk: FAMILY_OK.join(',') }));
    check('the pages each role may open are as before (STAFF_NO, FAMILY_OK)', RV.staffNo === 'team,trainhub,templates,forms,directory,changelog,stafffiles,compliance,billing,integrations,newclient,staffpage' && RV.famOk === 'home,calendar,docs,messages,profile,meds', JSON.stringify(RV));
    await ctx.close();
  });

  // ---------------- 4. a real team: invites by level ----------------
  await section('4. a real team: invites by level', async () => {
    const B = makeBackend({ roleRules: true });
    async function open() {
      const { ctx, page } = await H.newPage(env, { rest: B.rest, bucket: errors, viewport: { width: 1280, height: 900 } });
      await B.route(ctx); page.on('dialog', (d) => d.accept());
      return { ctx, page };
    }
    const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    const inApp = (page) => page.waitForFunction(() => el('app').classList.contains('on') && typeof state !== 'undefined' && state.role, null, { timeout: 20000 });
    const settle = (page, ms) => page.waitForTimeout(ms || 500);
    const waitFor = async (fn, ms) => { const end = Date.now() + (ms || 6000); while (Date.now() < end) { try { if (fn()) return true; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); } return false; };
    const reload = async (page) => { await page.reload({ waitUntil: 'load' }); await booted(page); await inApp(page); await settle(page, 1300); };
    async function signPilot(page, who) {
      if (!(await page.locator('#pgAccept').count())) return false;
      if (await page.locator('#pgAgency').isVisible()) await page.fill('#pgAgency', who.org || '');
      await page.fill('#pgName', who.name); await page.fill('#pgTitle', who.title || 'Staff');
      await page.check('#pgAccept'); await page.locator('#modal button:has-text("Continue")').click();
      await page.waitForFunction(() => !window._gateLock && !el('modal').classList.contains('on'), null, { timeout: 10000 }).catch(() => {});
      return true;
    }
    const T1 = { org: 'Cedar Lane Care', name: 'Rosa Kim', title: 'Executive Director', email: 'rosa@cedarlane.test', pw: 'Cedar-pass-1' };
    const D = await open();
    await D.page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(D.page);
    await D.page.click('text=Get your team started');
    await D.page.waitForFunction(() => document.activeElement && document.activeElement.id === 'regOrg');
    await D.page.fill('#regOrg', T1.org); await D.page.fill('#regName', T1.name); await D.page.fill('#regRole', T1.title);
    await D.page.fill('#liEmail', T1.email); await D.page.fill('#liPw', T1.pw); await D.page.click('#liGo');
    await D.page.waitForFunction(() => el('onbRoot') && el('onbRoot').classList.contains('on'), null, { timeout: 20000 });
    for (let i = 0; i < 8; i++) {
      if (!(await D.page.evaluate(() => el('onbRoot').classList.contains('on')))) break;
      await D.page.locator('#onbRoot .opt >> visible=true').first().click().catch(() => {});
      await D.page.locator('#onbRoot #next').click(); await settle(D.page, 400);
    }
    await inApp(D.page); await settle(D.page, 1300); await signPilot(D.page, T1);
    const org = B.myOrg(T1.email);
    // a client with a Medical document
    await D.page.evaluate(() => { closeAll(); go('clients'); }); await settle(D.page, 300);
    await D.page.locator('#view button:has-text("Add client")').first().click(); await settle(D.page, 400);
    await D.page.fill('#clUci', '7351234'); await D.page.fill('#clAge', '52');
    await D.page.selectOption('#clHome', '__add__'); const hb = D.page.locator('#clHome ~ .inline-add input, .inline-add input').first(); await hb.fill('Cedar House'); await hb.press('Enter'); await settle(D.page, 250);
    await D.page.locator('#view button:has-text("Save client")').first().click(); await settle(D.page, 700);
    const cid = await D.page.evaluate(() => (CLIENTS.find((c) => c.uci === '7351234') || {}).id);
    await D.page.evaluate(async (cid) => { const f = new File([new Blob(['lab result'], { type: 'application/pdf' })], 'Lab work Dec.pdf', { type: 'application/pdf' });
      await docUploadFile({ f, title: 'Lab work Dec', cid, cat: 'Lab work', when: TODAY ? iso(TODAY) : '', bk: 'Medical', bsub: 'Lab Works', alsoBinder: true }); }, cid);
    await settle(D.page, 500);
    // three staff: an Administrator, a Nurse and a plain staff member, each invited from Add staff
    const PEOPLE = [
      { k: 'adm', name: 'Ivy Park', init: 'I.P.', lv: 'admin', email: 'ivy@cedarlane.test', pw: 'Ivy-pass-1234' },
      { k: 'rn', name: 'Noel Ortiz', init: 'N.O.', lv: 'nurse', email: 'noel@cedarlane.test', pw: 'Noel-pass-123' },
      { k: 'dsp', name: 'Sam Reid', init: 'S.R.', lv: 'staff', email: 'sam@cedarlane.test', pw: 'Sam-pass-1234' }];
    for (const s of PEOPLE) {
      await D.page.evaluate(() => { closeAll(); go('team'); }); await settle(D.page, 300);
      await D.page.locator('#view button:has-text("Add staff")').click(); await settle(D.page, 400);
      await D.page.fill('#sfName', s.name); await D.page.fill('#sfInit', s.init); await D.page.fill('#sfRole', s.lv === 'nurse' ? 'Registered Nurse' : s.lv === 'admin' ? 'Administrator' : 'Direct Support Professional');
      await D.page.selectOption('#sfHome', 'Cedar House').catch(() => {}); await D.page.fill('#sfHired', today); await D.page.fill('#sfEmail', s.email);
      await D.page.selectOption('#sfLevel', s.lv);
      await D.page.locator('#modal button:has-text("Add staff member")').click(); await settle(D.page, 700);
      await waitFor(() => B.relay.some((r) => r.action === 'email' && r.payload && r.payload.kind === 'invite' && r.payload.to === s.email));
      s.sid = (B.rows('np_demo_staff').find((x) => x.email === s.email) || {}).id;
      s.inv = B.rows('np_demo_invites').find((i) => i.email === s.email) || {};
      s.mail = ((B.relay.find((r) => r.action === 'email' && r.payload && r.payload.kind === 'invite' && r.payload.to === s.email) || {}).payload) || {};
    }
    const lv = B.prog(org, 'levels') || {};
    check('team: the levels are one settings row, by staff record (Staff is the default, so not listed)', lv.map && lv.map[PEOPLE[0].sid] === 'admin' && lv.map[PEOPLE[1].sid] === 'nurse' && !(PEOPLE[2].sid in lv.map), JSON.stringify(lv));
    check('team: the Administrator’s invite gives director access and its email says director', PEOPLE[0].inv.access === 'director' && PEOPLE[0].inv.sid === PEOPLE[0].sid && PEOPLE[0].mail.dir === true, JSON.stringify({ a: PEOPLE[0].inv.access, d: PEOPLE[0].mail.dir }));
    check('team: the Nurse’s and the staff member’s invites are staff invites', !PEOPLE[1].inv.access && !PEOPLE[2].inv.access && !PEOPLE[1].mail.dir && !PEOPLE[2].mail.dir, JSON.stringify([PEOPLE[1].inv.access, PEOPLE[2].inv.access]));
    const S = {};
    for (const s of PEOPLE) {
      const P = await open(), sp = P.page;
      await sp.goto(s.mail.link, { waitUntil: 'load' }); await booted(sp);
      await sp.waitForFunction(() => /Join/.test((el('loginTitle') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
      await sp.fill('#liPw', s.pw); if (await sp.locator('#liPw2').count()) await sp.fill('#liPw2', s.pw);
      await sp.click('#liGo');
      await sp.waitForFunction(() => typeof state !== 'undefined' && (state.role === 'staff' || state.role === 'director'), null, { timeout: 20000 }).catch(() => {});
      await settle(sp, 1200); await signPilot(sp, { name: s.name, title: s.lv });
      if (await sp.evaluate(() => el('onbRoot') && el('onbRoot').classList.contains('on'))) {
        for (let i = 0; i < 8; i++) { if (!(await sp.evaluate(() => el('onbRoot').classList.contains('on')))) break; await sp.locator('#onbRoot .opt >> visible=true').first().click().catch(() => {}); await sp.locator('#onbRoot #next').click(); await settle(sp, 400); }
      }
      await reload(sp);
      S[s.k] = Object.assign(P, s);
    }
    const role = (s) => (B.members.find((m) => m.org_id === org && m.user_id === (B.users.find((u) => u.email === s.email) || {}).id) || {}).role;
    check('team: Ivy (Administrator) joins as a director', role(PEOPLE[0]) === 'director' && await S.adm.page.evaluate(() => state.role === 'director'), role(PEOPLE[0]));
    check('team: Noel (Nurse) and Sam (Staff) join as staff', role(PEOPLE[1]) === 'staff' && role(PEOPLE[2]) === 'staff', JSON.stringify([role(PEOPLE[1]), role(PEOPLE[2])]));
    const see = (page) => page.evaluate((cid) => { closeAll(); openClient(cid); return { me: meSid(), lv: v1273Lv(meSid()), tabs: [...document.querySelectorAll('.v1271-tabs button')].map((b) => b.textContent.trim()), lab: DOCS.some((d) => d.n === 'Lab work Dec.pdf') }; }, cid);
    const vN = await see(S.rn.page), vS = await see(S.dsp.page), vA = await see(S.adm.page);
    check('team: Noel, signed in, is a Nurse: the Medical binder tab and its lab work', vN.lv === 'nurse' && vN.me === PEOPLE[1].sid && vN.tabs.includes('Medical binder') && vN.lab, JSON.stringify(vN));
    check('team: Sam, signed in, is staff: no Medical binder tab, no lab work', vS.lv === 'staff' && !vS.tabs.includes('Medical binder') && !vS.lab && vS.tabs.includes('Agency binder'), JSON.stringify(vS));
    check('team: Ivy, a director, sees it all', vA.tabs.includes('Medical binder') && vA.lab, JSON.stringify(vA));
    const team = await S.adm.page.evaluate(() => { closeAll(); go('team'); return { v: state.view, rows: [...document.querySelectorAll('#view table.tb tbody tr')].map((r) => (r.querySelector('.v1273-lv') || {}).textContent) }; });
    check('team: Ivy opens the Staff page, with each level listed', team.v === 'team' && team.rows.includes('Administrator') && team.rows.includes('Nurse') && team.rows.includes('Staff'), JSON.stringify(team));
    const staffTry = await S.rn.page.evaluate(() => { closeAll(); go('team'); return state.view; });
    check('team: Noel (Nurse) cannot open the Staff page', staffTry !== 'team', staffTry);
    for (const s of PEOPLE) await S[s.k].ctx.close();
    await D.ctx.close();
  });

  // ---------------- 5. a phone ----------------
  await section('5. a phone', async () => {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await run(page, () => openClient('c5'), null, 300);
    const P = await page.evaluate(() => { const s = el('v1273Fs').getBoundingClientRect(), ph = document.querySelector('#v1273Fs .v1273-ph').getBoundingClientRect();
      return { w: document.documentElement.scrollWidth, r: s.right, ph: ph.right, btn: [...document.querySelectorAll('#v1273Fs .v1273-ph label')].every((b) => b.getBoundingClientRect().height >= 32) }; });
    check('phone: the face sheet and its photo spot fit, with tap-sized buttons', P.w <= 390 && P.r <= 390 && P.ph <= 390 && P.btn, JSON.stringify(P));
    await run(page, () => go('team'), null, 300);
    const T = await page.evaluate(() => document.documentElement.scrollWidth);
    check('phone: the Staff list with its Access column fits', T <= 390, String(T));
    await ctx.close();
  });

  const real = errors.filter((e) => !/favicon|net::ERR|Failed to load resource/.test(e));
  check('no page errors', !real.length, real.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
