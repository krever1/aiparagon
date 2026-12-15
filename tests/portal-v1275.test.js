// v12.75 tests for E-&-G-Home-Inc.html (#2, the care portal). Phase 3 of Ezra's meeting notes, the rest of the face
// sheet: the details on Ezra's paper face sheet that are safe to keep in the portal.
// 1. the face sheet card: About the person, Placement and Health, each detail or a dash, and how many are filled in;
//    still no name, initials or SSN on it; Upload the paper face sheet into the Agency binder, Face Sheet folder;
// 2. Fill in details: the form, saved for the client; the facility's details are the home's, so another client in
//    the same home shows them; ID numbers (7 digits or more) and a phone that is not one are turned away;
// 3. the Face sheet template asks no date of birth, and has the paper form's legal status;
// 4. Print: the photo spot, the old rows and the three groups; no SSN;
// 5. roles: staff fill it in (the settings row is one staff may write); family see it and cannot change it;
// 6. signed in: one team settings row, `facesheet`, and back after a reload;
// 7. a phone: the card fits.
// Usage: node tests/portal-v1275.test.js [baseline.html]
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
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 2200 }, bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  async function section(name, fn) { try { await fn(); } catch (e) { check(name + ': ran to the end', false, String(e.message || e).split('\n')[0].slice(0, 200)); } }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const card = (page) => page.evaluate(() => {
    const s = el('v1273Fs'); if (!s) return null;
    const val = (k) => { const d = s.querySelector('[data-fs="' + k + '"] b'); return d ? d.textContent.trim() : null; };
    return { text: s.innerText, groups: [...s.querySelectorAll('.v1275-gh')].map((g) => g.firstChild.textContent.trim()), count: (el('v1275Count') || {}).textContent,
      fill: (el('v1275Fill') || {}).textContent, val: Object.fromEntries(['gender', 'hair', 'eyes', 'marks', 'lang', 'comm', 'facility', 'faddr', 'fphone', 'fcontact', 'admitted', 'from', 'legal', 'allergies', 'ethnicity', 'faith', 'look'].map((k) => [k, val(k)])),
      paper: !!s.querySelector('.v1275-note button'), firstLabel: (s.querySelector('.v1273-fsg > div .muted') || {}).textContent };
  });

  // ---------------- 1. the card ----------------
  await section('1. the face sheet card', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => openClient('c1'), null, 400);
    const C = await card(page);
    check('the face sheet has the paper form’s groups: About the person, Placement, Health', JSON.stringify(C.groups) === JSON.stringify(['About the person', 'Placement', 'Health']), JSON.stringify(C.groups));
    check('…with each detail filled in (the sample client) or a dash', C.val.gender === 'Female' && C.val.allergies === 'Penicillin' && C.val.legal === 'Conservatorship' && C.val.ethnicity === '—' && C.val.faith === '—', JSON.stringify(C.val));
    check('…the admission date with its year', /2021/.test(C.val.admitted) && /Mar/.test(C.val.admitted), C.val.admitted);
    check('…the facility is the home unless named otherwise, shared by everyone in it', C.val.facility === 'Maple House' && /shared by everyone in Maple House/.test(C.text), C.val.facility);
    check('…and says how many of the 17 details are filled in, with Update details', /^\d+ of 17 details filled in$/.test(C.count) && /Update details/.test(C.fill), JSON.stringify([C.count, C.fill]));
    check('the card still starts with the UCI and has no name, initials or SSN on it', C.firstLabel === 'Client ID (UCI)' && !/\b(name|initials)\b/i.test(C.text) && !/\bSSN\b|social security/i.test(C.text), C.firstLabel);
    check('…and says identity details and ID numbers stay on the paper copy, with Upload the paper face sheet', /kept on the paper copy/.test(C.text) && C.paper, C.text.slice(-160));
    await page.click('#v1273Fs .v1275-note button'); await page.waitForTimeout(250);
    const U = await page.evaluate(() => ({ title: (document.querySelector('#modal .md-h h3, #modal h3, #mdTitle') || {}).textContent || el('modal').innerText.split('\n')[0], b: (window._udPreset || {}).b, sb: (window._udPreset || {}).sb }));
    check('Upload the paper face sheet opens the upload window on the Agency binder, Face Sheet folder', U.b === 'Agency' && U.sb === 'Face Sheet', JSON.stringify(U));
    await run(page, () => closeAll());
    // a client with nothing filled in yet
    await run(page, () => openClient('c5'), null, 400);
    const E = await card(page), h5 = await page.evaluate(() => client('c5').home);
    check('a client with no details yet: Fill in details, every detail a dash, the home as facility', /Fill in details/.test(E.fill) && E.val.gender === '—' && E.val.facility === h5 && /^0 of 17/.test(E.count), JSON.stringify([E.fill, E.count, E.val.facility, h5]));
    await ctx.close();
  });

  // ---------------- 2. Fill in details ----------------
  await section('2. fill in, the shared facility, ID numbers turned away', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => openClient('c5'), null, 400);
    const home = await page.evaluate(() => client('c5').home);
    await page.click('#v1275Fill'); await page.waitForTimeout(250);
    const F = await page.evaluate(() => ({ t: el('modal').innerText, ids: [...document.querySelectorAll('#modal [id^=fs_]')].map((e) => e.id), fac: (el('fs_facility') || {}).value }));
    check('Fill in details opens the form: all 17 details in three groups', F.ids.length === 17 && /About the person/.test(F.t) && /Placement/.test(F.t) && /Health/.test(F.t), JSON.stringify(F.ids));
    check('…which says date of birth, Social Security and Medi-Cal numbers stay on paper', /Date of birth, Social Security and Medi-Cal numbers stay on the paper copy/.test(F.t), F.t.slice(0, 200));
    check('…with the facility filled in as the client’s home', F.fac === home, JSON.stringify([F.fac, home]));
    // an SSN typed into identifying marks is turned away
    await page.fill('#fs_gender', 'Male'); await page.fill('#fs_marks', 'SSN 123-45-6789');
    await page.click('#v1275Save'); await page.waitForTimeout(250);
    const B = await page.evaluate(() => ({ open: !!el('fs_marks'), toast: el('toast').textContent, saved: (FS_CL.c5 || {}).gender }));
    check('an ID number (123-45-6789) in a detail is turned away, the form stays open, nothing saved', B.open && /ID numbers .* stay on the paper copy/.test(B.toast) && !B.saved, JSON.stringify(B));
    await page.fill('#fs_marks', 'Birthmark on the right hand'); await page.fill('#fs_fphone', 'call the house');
    await page.click('#v1275Save'); await page.waitForTimeout(250);
    const B2 = await page.evaluate(() => ({ open: !!el('fs_fphone'), toast: el('toast').textContent }));
    check('a facility phone that is not a phone number is turned away', B2.open && /Facility phone should be a phone number/.test(B2.toast), JSON.stringify(B2));
    await page.fill('#fs_fphone', '(530) 555-0144'); await page.fill('#fs_lang', 'Spanish'); await page.fill('#fs_admitted', '2023-06-02');
    await page.fill('#fs_allergies', 'Peanuts\nLatex'); await page.fill('#fs_legal', 'Self');
    await page.click('#v1275Save'); await page.waitForTimeout(350);
    const C = await card(page);
    const A = await page.evaluate(() => ({ toast: el('toast').textContent, audit: (AUDIT[0] || {}), cl: FS_CL.c5, home: FS_HOME[client('c5').home] }));
    const gone = await page.evaluate(() => !el('modal').classList.contains('on'));
    check('Save face sheet: saved, and the card shows it', gone && /Face sheet saved/.test(A.toast) && C.val.gender === 'Male' && C.val.lang === 'Spanish' && C.val.marks === 'Birthmark on the right hand', JSON.stringify({ gone, toast: A.toast, v: C.val }));
    check('…allergies keep their lines; the admission date shows with its year', /Peanuts\s*\n\s*Latex/.test(C.text) && /2023/.test(C.val.admitted), C.val.admitted);
    check('…the facility phone is the home’s (not the client’s), and the home’s name is not stored as its facility', A.home && A.home.fphone === '(530) 555-0144' && !('fphone' in (A.cl || {})) && !A.home.facility, JSON.stringify(A));
    check('…and the change log says the face sheet was updated, by UCI', /face sheet/i.test(JSON.stringify(A.audit)), JSON.stringify(A.audit));
    // another client in the same home shows the shared facility details
    const other = await page.evaluate((h) => { const o = CLIENTS.find((c) => c.home === h && c.id !== 'c5'); return o && o.id; }, home);
    if (other) {
      await run(page, (id) => openClient(id), other, 400);
      const O = await card(page);
      check('another client in ' + home + ' shows the same facility phone (the home’s), and none of c5’s own details', O.val.fphone === '(530) 555-0144' && O.val.marks !== 'Birthmark on the right hand', JSON.stringify(O.val));
    } else check('another client in the same home', false, 'no other client in ' + home);
    // a client in another home does not
    const away = await page.evaluate((h) => { const o = CLIENTS.find((c) => c.home && c.home !== h); return o && o.id; }, home);
    await run(page, (id) => openClient(id), away, 400);
    const W = await card(page);
    check('a client in another home does not get it', W.val.fphone !== '(530) 555-0144', JSON.stringify(W.val));
    // a renamed home keeps its facility details
    await run(page, (h) => { homeMove(h, 'Juniper House'); openClient('c5'); }, home, 400);
    const N = await card(page);
    check('a renamed home keeps its facility details (and its new name is the facility)', N.val.fphone === '(530) 555-0144' && N.val.facility === 'Juniper House', JSON.stringify(N.val));
    await ctx.close();
  });

  // ---------------- 3. the template ----------------
  await section('3. the Face sheet template', async () => {
    const { ctx, page } = await demo('director');
    const T = await page.evaluate(() => (tplById('tp20').fields || []).map((f) => f.l));
    check('the Face sheet template asks no date of birth (clients are known by UCI only)', !T.some((l) => /birth/i.test(l)) && T[0] === 'Client ID (UCI)', JSON.stringify(T));
    check('…and has the paper form’s legal status', T.includes('Legal status'), JSON.stringify(T));
    await ctx.close();
  });

  // ---------------- 4. Print ----------------
  await section('4. print', async () => {
    const { ctx, page } = await demo('director');
    await page.evaluate(() => { window.__printed = ''; const _p = printSheet; printSheet = function (h) { window.__printed = h; }; window.__restore = () => { printSheet = _p; }; });
    await run(page, () => v1273FsPrint('c1'), null, 500);
    const P = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.__printed; return d.innerText || d.textContent; });
    check('Print has the photo spot, the UCI, and the three groups with their details', /4023180/.test(P) && /About the person/.test(P) && /Placement/.test(P) && /Health/.test(P) && /Conservatorship/.test(P) && /Penicillin/.test(P), P.slice(0, 300));
    check('…and no SSN', !/\bSSN\b|social security/i.test(P), '');
    await ctx.close();
  });

  // ---------------- 5. roles ----------------
  await section('5. roles', async () => {
    const st = await demo('staff');
    const sc = await st.page.evaluate(() => { const c = (typeof visibleClients === 'function' ? visibleClients() : CLIENTS)[0]; return c && c.id; });
    await run(st.page, (id) => openClient(id), sc, 400);
    const S = await card(st.page);
    const K = await st.page.evaluate(() => PROG_STAFF_KEYS.includes('facesheet'));
    check('staff see the face sheet with Fill in or Update details (staff may save it)', !!S && /(Fill in|Update) details/.test(S.fill || '') && K, JSON.stringify({ fill: S && S.fill, K }));
    await st.page.click('#v1275Fill'); await st.page.waitForTimeout(200);
    await st.page.fill('#fs_hair', 'Black'); await st.page.click('#v1275Save'); await st.page.waitForTimeout(300);
    check('…and their change is saved', (await card(st.page)).val.hair === 'Black', '');
    await st.ctx.close();
    const fa = await demo('family');
    const fc = await fa.page.evaluate(() => { try { return (ME.family && ME.family.cid) || (typeof familyCid === 'function' ? familyCid() : null) || CLIENTS[0].id; } catch (e) { return CLIENTS[0].id; } });
    await run(fa.page, (id) => { try { openClient(id); } catch (e) {} }, fc, 400);
    const F = await card(fa.page);
    check('family: no Fill in or Upload the paper face sheet (when they see the face sheet at all)', !F || (!F.fill && !F.paper), JSON.stringify(F && { fill: F.fill, paper: F.paper }));
    const fx = await fa.page.evaluate(() => { v1275Form(CLIENTS[0].id); return !!el('fs_gender'); });
    check('…and the form will not open for family', !fx, '');
    await fa.ctx.close();
  });

  // ---------------- 6. signed in ----------------
  await section('6. signed in: one settings row, back after a reload', async () => {
    const DIR = 'jordan@example.org';
    const store = makeStore({ np_demo_clients: [{ id: 'c-qa', uci: '4023180', home: 'Home A', since: '2024-01-01', age: 41 }, { id: 'c-qb', uci: '5182640', home: 'Home A', since: '2024-02-01', age: 30 }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }, { key: 'onboard', value: { master: [], assign: {} } },
      { key: 'facesheet', value: { map: { 'c-other': { gender: 'Kept' } }, homes: {} } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    await run(page, () => openClient('c-qa'), null, 400);
    await page.click('#v1275Fill'); await page.waitForTimeout(200);
    await page.fill('#fs_gender', 'Female'); await page.fill('#fs_faddr', '12 Pine Road, Truckee'); await page.fill('#fs_legal', 'Limited conservatorship');
    await page.click('#v1275Save'); await page.waitForTimeout(900);
    const row = (S.program.find((r) => r.key === 'facesheet') || {}).value || {};
    check('signed in: saved in one team settings row, facesheet, under the client and its home', row.map && row.map['c-qa'] && row.map['c-qa'].gender === 'Female' && row.homes && row.homes['Home A'] && row.homes['Home A'].faddr === '12 Pine Road, Truckee', JSON.stringify(row));
    check('…without touching another client’s entry that was already there', row.map && row.map['c-other'] && row.map['c-other'].gender === 'Kept', JSON.stringify(row.map));
    check('…and no sample client’s details in it', !Object.keys(row.map || {}).some((k) => /^c\d+$/.test(k)), JSON.stringify(Object.keys(row.map || {})));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    if (await page.locator('#liPw').isVisible().catch(() => false)) { await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); }
    await ready();
    await run(page, () => openClient('c-qb'), null, 400);
    const Q = await card(page);
    check('after a reload, another client in Home A shows the home’s address', Q && Q.val.faddr === '12 Pine Road, Truckee' && Q.val.gender === '—', JSON.stringify(Q && Q.val));
    await run(page, () => openClient('c-qa'), null, 400);
    const R = await card(page);
    check('…and the client’s own details are back', R && R.val.gender === 'Female' && R.val.legal === 'Limited conservatorship', JSON.stringify(R && R.val));
    await ctx.close();
  });

  // ---------------- 7. a phone ----------------
  await section('7. a phone', async () => {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await run(page, () => openClient('c1'), null, 400);
    const W = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, card: el('v1273Fs').getBoundingClientRect().right }));
    check('on a phone the face sheet fits: nothing wider than the screen', W.sw <= W.cw + 1 && W.card <= W.cw + 1, JSON.stringify(W));
    await ctx.close();
  });

  const real = errors.filter((e) => !/favicon|ERR_|net::|Failed to load resource/i.test(e));
  check('no page errors', !real.length, real.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); }
  await env.close();
  process.exit(fail ? 1 : 0);
})();
