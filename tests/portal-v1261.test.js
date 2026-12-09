// v12.61 tests for E-&-G-Home-Inc.html (#2, the care portal). Kaeser (Dec 9): Add a training uses the form builder too.
// 1. Add training opens the builder (#v1260B): the name and what it covers, the length, a due date, the course link,
//    materials, Required for everyone or who it is assigned to, a signature switch and optional questions; Preview;
//    Create saves it and tells the people assigned;
// 2. a course's ✎ Edit opens the same builder with everything filled in, and keeps who has completed it;
// 3. materials: picked files are listed (uploaded on save), ✕ takes one off;
// 4. a staff page's Add training: pick from the library, or Create a new training (the builder, that person assigned);
// 5. completing: a training with questions or a signature opens a window to answer and sign; a plain one is marked
//    complete at once; the director sees who signed and what they answered on the course's page;
// 6. signed in: the director's training (a file uploaded, a question, a signature) is still there after a reload; a
//    staff login completes it with an answer and a signature, saved for the team; the director reads it after a reload;
// 7. a phone: the builder for a training fits (no sideways scroll).
// Usage: node tests/portal-v1261.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  async function demo(role, viewport) {
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 2000 }, bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const view = (page) => page.evaluate(() => el('view').innerText);
  const toastTxt = (page) => page.evaluate(() => el('toastTxt').textContent);
  const save = async (page) => { await page.click('#v1260B .v1260-bact .btn.navy'); await page.waitForTimeout(350); };

  // ---------------- 1. Add training opens the form builder ----------------
  {
    const { ctx, page } = await demo('director');
    check('the build has v12.61 (a training in the form builder)', await page.evaluate(() => typeof v1260FormTraining === 'function' && (([a, b]) => a > 12 || b >= 61)(APP_VERSION.slice(1).split(' ')[0].split('.').map(Number))));
    await run(page, () => go('trainhub'), null, 350);
    await page.locator('#view button:has-text("Add training")').first().click(); await page.waitForTimeout(350);
    const B = await page.evaluate(() => ({ b: !!el('v1260B'), lab: (el('v1260B') || { getAttribute: () => '' }).getAttribute('aria-label'), modal: el('modal').classList.contains('on'), old: !!el('trName'),
      f: ['v1261M', 'v1261D', 'v1261L', 'v1261F', 'v1261R', 'v1261S', 'v1261W'].filter((id) => !el(id)), sign: el('v1261S') && el('v1261S').checked,
      who: document.querySelectorAll('#v1261W button').length, staff: visibleStaff().length, tabs: [...document.querySelectorAll('#v1260B .v1260-btabs button')].map((b) => b.textContent),
      ph: document.querySelector('#v1260B .v1260-ft').placeholder, empty: (document.querySelector('#v1260Qs .v1260-empty') || {}).textContent || '' }));
    check('Add training opens the form builder (New training), not the old window', B.b && B.lab === 'New training' && !B.modal && !B.old, JSON.stringify(B));
    check('...with the length, due date, course link, materials, Required for everyone, who it is assigned to and the signature switch', B.f.length === 0 && B.who === B.staff && B.who > 1, JSON.stringify(B));
    check('...staff sign a new training by default, and it starts with no questions', B.sign && /No questions/.test(B.empty) && /Training name/.test(B.ph), JSON.stringify(B));
    check('...with Questions and Preview tabs', JSON.stringify(B.tabs) === '["Questions","Preview"]', JSON.stringify(B.tabs));
    await save(page);
    check('Create with no name asks for one and keeps the builder open', /Name the training/.test(await toastTxt(page)) && await page.evaluate(() => !!el('v1260B')));
    await page.fill('#v1260B .v1260-ft', 'Ladder safety'); await page.fill('#v1260B .v1260-fd', 'Setting up and climbing a ladder safely.');
    await page.fill('#v1261M', '45'); await page.fill('#v1261D', 'Jan 15'); await page.fill('#v1261L', 'javascript:alert(1)');
    const who = await page.evaluate(() => visibleStaff().slice(0, 2).map((s) => s.id));
    for (const sid of who) await page.click(`#v1261W button[data-sid="${sid}"]`);
    const P = await page.evaluate(() => [...document.querySelectorAll('#v1261W button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.sid));
    check('a click on a person assigns them (pressed), and the button keeps its place', JSON.stringify(P) === JSON.stringify(who), JSON.stringify(P));
    await page.click('.v1260-addbar button:has-text("Add a question")'); await page.keyboard.type('Which comes first?');
    const q0 = '#v1260Qs .v1260-q[data-qi="0"]';
    check('a training question starts as Multiple choice', await page.evaluate((q) => document.querySelector(q + ' .v1260-qk').value === 'choice', q0));
    await page.fill(q0 + ' .v1260-opt input >> nth=0', 'Check the feet'); await page.click(q0 + ' .v1260-addopt'); await page.fill(q0 + ' .v1260-opt input >> nth=1', 'Climb');
    await page.click(q0 + ' .v1260-req input');
    await page.click('.v1260-addbar button:has-text("Add a question")'); await page.keyboard.type('One thing you will do differently');
    await page.selectOption('#v1260Qs .v1260-q[data-qi="1"] .v1260-qk', 'text');
    const kinds = await page.evaluate((q) => [...document.querySelector(q + ' .v1260-qk').options].map((o) => o.value), q0);
    check('...and takes the answer kinds a guide takes (Yes / No, the choices, Paragraph, Section title)', JSON.stringify(kinds) === '["yn","choice","check","drop","text","head"]', JSON.stringify(kinds));
    await save(page);
    check('a course link that is not a web address is refused, nothing saved', /web address/.test(await toastTxt(page)) && await page.evaluate(() => !!el('v1260B') && !TRAINING.some((t) => t.n === 'Ladder safety')));
    await page.fill('#v1261L', 'example.org/ladder');
    await page.click('#v1260B .v1260-btabs button:has-text("Preview")'); await page.waitForTimeout(250);
    const pv = await page.evaluate(() => el('v1260B').innerText);
    check('Preview shows the training as staff will see it: length, who, due date, the link, the questions and the signature', /45 min · assigned to 2 staff · due Jan 15/.test(pv) && /Open the course link/.test(pv) && /Which comes first\?/.test(pv) && /Check the feet/.test(pv) && /I have completed this training/.test(pv), pv.slice(0, 400));
    await page.click('#v1260B .v1260-btabs button:has-text("Questions")'); await page.waitForTimeout(200);
    const before = await page.evaluate(() => SYS_NOTIFS.length);
    await save(page);
    const T = await page.evaluate(() => TRAINING.find((t) => t.n === 'Ladder safety'));
    check('Create saves the training: what it covers, 45 min, the due date, the link as https://, two people, the signature', T && T.desc === 'Setting up and climbing a ladder safely.' && T.mins === 45 && T.due === 'Jan 15' && T.link === 'https://example.org/ladder' && JSON.stringify(T.asg) === JSON.stringify(who) && T.sign === true && !T.req, JSON.stringify(T));
    check('...and its two questions, each with an id (the first required, with its two options)', T && T.questions.length === 2 && T.questions.every((q) => q.id) && T.questions[0].req && JSON.stringify(T.questions[0].opts) === '["Check the feet","Climb"]' && T.questions[1].type === 'text', JSON.stringify(T && T.questions));
    const N = await page.evaluate((n) => SYS_NOTIFS.slice(0, SYS_NOTIFS.length - n).filter((x) => x.t === 'Training assigned' && /Ladder safety/.test(x.s)).map((x) => x.sid), before);
    check('...the builder closes, the toast says who has it, and each person assigned is told', await page.evaluate(() => !el('v1260B')) && /assigned to 2 staff/.test(await toastTxt(page)) && N.length === 2, JSON.stringify(N));
    check('...it shows in the training library', /Ladder safety/.test(await view(page)));

    // ---------------- 2. ✎ Edit on the course opens the same builder ----------------
    const tid = T.id;
    await run(page, (id) => { const t = TRAINING.find((x) => x.id === id); t.done = [t.asg[0]]; t.doneAt = { [t.asg[0]]: 'Dec 9, 9:00 AM' }; state.openTrain = id; render(); }, tid, 300);
    await page.locator('#view button:has-text("✎ Edit")').first().click(); await page.waitForTimeout(350);
    const E = await page.evaluate(() => ({ lab: el('v1260B').getAttribute('aria-label'), n: document.querySelector('#v1260B .v1260-ft').value, d: document.querySelector('#v1260B .v1260-fd').value, m: el('v1261M').value, due: el('v1261D').value, l: el('v1261L').value, s: el('v1261S').checked, q: document.querySelectorAll('#v1260Qs .v1260-q').length, p: document.querySelectorAll('#v1261W button[aria-pressed="true"]').length, act: [...document.querySelectorAll('#v1260B .v1260-bact button')].map((b) => b.textContent) }));
    check('✎ Edit on a course opens the builder (Edit training) with everything filled in', E.lab === 'Edit training' && E.n === 'Ladder safety' && /ladder safely/.test(E.d) && E.m === '45' && E.due === 'Jan 15' && E.l === 'https://example.org/ladder' && E.s && E.q === 2 && E.p === 2 && E.act.includes('Save'), JSON.stringify(E));
    await page.fill('#v1260B .v1260-ft', 'Ladder safety refresher');
    await page.click('#v1261R'); await page.waitForTimeout(150);
    check('Required for everyone puts "Everyone on the team has it" in place of the people', /Everyone on the team has it/.test(await page.evaluate(() => el('v1261W').textContent)));
    await save(page);
    const T2 = await page.evaluate((id) => TRAINING.find((t) => t.id === id), tid);
    check('Save updates the course (its new name, required for everyone) and keeps who has completed it', T2.n === 'Ladder safety refresher' && T2.req && T2.done.length === 1 && T2.questions.length === 2 && /Training updated/.test(await toastTxt(page)), JSON.stringify(T2));
    check('...the course page shows the new name', /Ladder safety refresher/.test(await view(page)));

    // ---------------- 3. materials ----------------
    await run(page, (id) => { const t = TRAINING.find((x) => x.id === id); t.docs = [{ n: 'Ladder checklist.pdf', s: '12 KB', path: '', url: '' }]; t.files = 1; courseForm(id); }, tid, 350);
    check('an existing material is listed in the builder, with ✕', await page.evaluate(() => /Ladder checklist\.pdf/.test(el('v1261Mats').textContent) && !!document.querySelector('#v1261Mats .v1260-del')));
    await page.setInputFiles('#v1261F', { name: 'Ladder video notes.pdf', mimeType: 'application/pdf', buffer: PDF }); await page.waitForTimeout(200);
    const M = await page.evaluate(() => el('v1261Mats').innerText);
    check('a picked file is listed with "uploads when you save"', /Ladder video notes\.pdf/.test(M) && /uploads when you save/.test(M), M);
    await page.click('#v1261Mats .v1261-mat:has-text("Ladder video notes") .v1260-del'); await page.waitForTimeout(150);
    await page.click('#v1261Mats .v1261-mat:has-text("Ladder checklist") .v1260-del'); await page.waitForTimeout(150);
    check('✕ takes a material off the list', await page.evaluate(() => el('v1261Mats').children.length === 0));
    await save(page);
    check('...and off the training once saved', await page.evaluate((id) => (TRAINING.find((x) => x.id === id).docs || []).length === 0, tid));
    await page.keyboard.press('Escape');

    // ---------------- 4. a staff page's Add training ----------------
    const sid = await page.evaluate(() => visibleStaff()[2].id);
    await run(page, (s) => courseFormFor(s), sid, 300);
    const F = await page.evaluate(() => ({ title: el('mdTitle').textContent, pick: !!el('cxPick'), old: !!el('cxName'), btn: !!document.querySelector('#modal .v1261-or button') }));
    check("a staff page's Add training: pick from the library, or Create a new training (no old name and length fields)", /Add training/.test(F.title) && F.pick && !F.old && F.btn, JSON.stringify(F));
    await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(200);
    check('...Assign with nothing picked asks for a course', /Pick a course/.test(await toastTxt(page)));
    await page.click('#modal .v1261-or button'); await page.waitForTimeout(350);
    const C = await page.evaluate((s) => ({ b: !!el('v1260B'), modal: el('modal').classList.contains('on'), on: [...document.querySelectorAll('#v1261W button[aria-pressed="true"]')].map((b) => b.dataset.sid) }), sid);
    check('...Create a new training opens the builder with that person already assigned', C.b && !C.modal && JSON.stringify(C.on) === JSON.stringify([sid]), JSON.stringify(C));
    await page.click('#v1260B .v1260-bact .btn.ghost'); await page.waitForTimeout(200);
    check('Cancel closes the builder and saves nothing', await page.evaluate(() => !el('v1260B') && !TRAINING.some((t) => t.n === '')));
    await ctx.close();
  }

  // ---------------- 5. completing a training ----------------
  {
    const { ctx, page } = await demo('director');
    const me = await page.evaluate(() => (STAFF.find((x) => x.name === ME.staff.name) || STAFF[0]).id);
    await run(page, (me) => {
      v1260FormTraining(null, { asg: [me] }); const d = V1260_FB.d; d.n = 'Hand hygiene'; d.mins = 15;
      d.questions = [{ id: 'qh1', label: 'How long do you scrub?', type: 'choice', opts: ['5 seconds', '20 seconds'], req: true }, { id: 'qh2', label: 'Anything unclear?', type: 'text', req: false }];
      v1261Save();
      v1260FormTraining(null, { asg: [me] }); const e = V1260_FB.d; e.n = 'Fire extinguisher video'; e.mins = 5; e.sign = false; v1261Save();
    }, me, 400);
    await run(page, () => { signIn('staff'); go('home'); }, null, 400);
    const card = await page.evaluate(() => trainCard(meSid()));
    check('staff see the two trainings to finish, each with Mark complete', /Hand hygiene/.test(card) && /Fire extinguisher video/.test(card) && /Mark complete/.test(card));
    const plain = await page.evaluate(() => TRAINING.find((t) => t.n === 'Fire extinguisher video').id);
    await run(page, (id) => courseSelfDone(id), plain, 400);
    check('a training with no questions and no signature is marked complete at once, no window', await page.evaluate((id) => !el('modal').classList.contains('on') && TRAINING.find((t) => t.id === id).done.includes(meSid()), plain) && /Marked complete/.test(await toastTxt(page)));
    const hid = await page.evaluate(() => TRAINING.find((t) => t.n === 'Hand hygiene').id);
    await run(page, (id) => courseSelfDone(id), hid, 350);
    const W = await page.evaluate(() => ({ t: el('mdTitle').textContent, q: document.querySelectorAll('#modal [data-ta]').length, sig: !!el('v1261Sig'), btn: el('mdFoot').innerText }));
    check('a training with questions and a signature opens a window: Complete, its questions, the signature', /Complete: Hand hygiene/.test(W.t) && W.q >= 3 && W.sig && /Mark complete/.test(W.btn), JSON.stringify(W));
    await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(200);
    check('...a required answer is asked for first', /Answer “How long do you scrub\?” first/.test(await toastTxt(page)) && await page.evaluate((id) => !TRAINING.find((t) => t.id === id).done.includes(meSid()), hid));
    await page.check('#modal input[data-ta="0"][value="20 seconds"]'); await page.fill('#modal textarea[data-ta="1"]', 'Nothing, thanks');
    await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(200);
    check('...then the signature', /Sign with your full name/.test(await toastTxt(page)) && await page.evaluate(() => el('modal').classList.contains('on')));
    await page.fill('#v1261Sig', 'Tom Reyes'); await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(400);
    const A = await page.evaluate((id) => { const t = TRAINING.find((x) => x.id === id); return { done: t.done.includes(meSid()), at: (t.doneAt || {})[meSid()], a: (t.answers || {})[meSid()], open: el('modal').classList.contains('on') }; }, hid);
    check('...then it is marked complete, with the answers and the signature kept', A.done && A.at && !A.open && A.a && A.a.by === 'Tom Reyes' && A.a.a.qh1 === '20 seconds' && A.a.a.qh2 === 'Nothing, thanks', JSON.stringify(A));
    check('...and the toast says it was signed', /Signed and marked complete/.test(await toastTxt(page)));
    await run(page, (id) => { signIn('director'); go('trainhub'); state.openTrain = id; render(); }, hid, 400);
    const D = await view(page);
    check('the director sees who signed, when, and what they answered on the course page', /Signed and answered/.test(D) && /Tom Reyes/.test(D) && /20 seconds/.test(D) && /How long do you scrub\?/i.test(D), D.slice(-400));
    await run(page, (id) => { state.openTrain = id; render(); }, plain, 300);
    check('a plain training (no questions, no signature) has no answers section', !/Signed and answered|Answers\n/.test(await view(page)));
    await ctx.close();
  }

  // ---------------- 6. signed in: saved for the team, completed by a staff login ----------------
  {
    const DIR = 'jordan@example.org', STF = 'sam@example.org';
    const store = makeStore({ np_demo_staff: [{ id: 'st-a', name: 'Sam Rivera', init: 'S.R.', role: 'Direct Support Professional', email: STF }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' }, [STF]: { name: 'Sam Rivera', role: 'staff', sid: 'st-a' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' }, ['u:' + STF]: { by: 'Sam Rivera', at: 'Oct 2, 2026', role: 'Staff' } } } },
      { key: 'hidesample', value: { v: true } }];
    const login = async (S) => {
      const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
      await store.route(ctx); page.on('dialog', (d) => d.accept());
      const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(500); };
      const reload = async () => { await page.waitForTimeout(900); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready(); };
      await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
      await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
      await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
      return { ctx, page, reload };
    };
    const course = () => ((PROG.find((r) => r.key === 'training') || { value: {} }).value.courses || []).find((c) => c.n === 'Medication passes');
    const SD = { email: DIR, password: 'qa-pass-1234', role: 'director', program: PROG };
    const d1 = await login(SD);
    await run(d1.page, () => go('trainhub'), null, 300);
    await d1.page.locator('#view button:has-text("Add training")').first().click(); await d1.page.waitForTimeout(300);
    await d1.page.fill('#v1260B .v1260-ft', 'Medication passes'); await d1.page.fill('#v1261M', '30');
    await d1.page.click('#v1261W button[data-sid="st-a"]');
    await d1.page.setInputFiles('#v1261F', { name: 'Med pass steps.pdf', mimeType: 'application/pdf', buffer: PDF }); await d1.page.waitForTimeout(150);
    await d1.page.click('.v1260-addbar button:has-text("Add a question")'); await d1.page.keyboard.type('What do you check first?');
    await d1.page.selectOption('#v1260Qs .v1260-q[data-qi="0"] .v1260-qk', 'text'); await d1.page.click('#v1260Qs .v1260-q[data-qi="0"] .v1260-req input');
    await d1.page.click('#v1260B .v1260-bact .btn.navy'); await d1.page.waitForTimeout(900);
    const c1 = course();
    check('signed in: the training is saved for the team, with its question, signature and the file uploaded to storage', c1 && c1.sign && c1.questions.length === 1 && c1.docs.length === 1 && /^training\//.test(String(c1.docs[0].path).replace(/^[^/]*\/(?=training\/)/, '')) && Object.keys(store.files).some((k) => /Med_pass_steps\.pdf$/.test(k)), JSON.stringify(c1));
    await d1.reload();
    check('signed in: it is all still there after a reload', await d1.page.evaluate(() => { const t = TRAINING.find((x) => x.n === 'Medication passes'); return !!t && t.sign && t.questions.length === 1 && t.docs.length === 1 && (t.asg || []).includes('st-a'); }));
    const s1 = await login({ email: STF, password: 'qa-pass-5678', role: 'staff', program: PROG });
    const tid = await s1.page.evaluate(() => (TRAINING.find((x) => x.n === 'Medication passes') || {}).id);
    check('signed in as staff: Sam sees it to finish', await s1.page.evaluate(() => meSid() === 'st-a' && /Medication passes/.test(trainCard('st-a'))));
    await run(s1.page, (id) => courseSelfDone(id), tid, 350);
    await s1.page.fill('#modal textarea[data-ta="0"]', 'The name and the time'); await s1.page.fill('#v1261Sig', 'Sam Rivera');
    await s1.page.click('#mdFoot .btn.navy'); await s1.page.waitForTimeout(900);
    const c2 = course();
    check('signed in as staff: Mark complete saves Sam’s completion, answer and signature for the team', c2 && (c2.done || []).includes('st-a') && c2.answers && c2.answers['st-a'] && c2.answers['st-a'].by === 'Sam Rivera' && Object.values(c2.answers['st-a'].a)[0] === 'The name and the time', JSON.stringify(c2 && { done: c2.done, answers: c2.answers }));
    check('...and keeps the director’s course as it was (the question, the file)', c2 && c2.questions.length === 1 && c2.docs.length === 1);
    await d1.reload();
    await run(d1.page, (id) => { go('trainhub'); state.openTrain = id; render(); }, tid, 400);
    const DV = await view(d1.page);
    check('signed in: after a reload the director reads Sam’s signature and answer on the course page', /Signed and answered/.test(DV) && /Sam Rivera/.test(DV) && /The name and the time/.test(DV), DV.slice(-300));
    await s1.ctx.close(); await d1.ctx.close();
  }

  // ---------------- 7. a phone ----------------
  {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await run(page, () => { go('trainhub'); openTrainingForm(); }, null, 350);
    const R = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, b: el('v1260B').scrollWidth <= el('v1260B').clientWidth + 1, wrap: getComputedStyle(el('v1261W')).flexWrap }));
    check('on a phone the training builder fits, and the people wrap', R.sw <= R.w + 1 && R.b && R.wrap === 'wrap', JSON.stringify(R));
    await ctx.close();
  }

  if (errors.length) console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  '));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n  ' + failures.join('\n  '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
