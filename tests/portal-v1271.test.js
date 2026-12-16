// v12.71 tests for E-&-G-Home-Inc.html (#2, the care portal). Ezra's meeting notes of Dec 14:
// 1. every client has their own Daily Logs, Medical, Agency and Behavioral binders, and nothing sits in those binders
//    without a client; the team's own paperwork goes in one Facility binder. Documents shows the client binders first,
//    then the Facility binder; a client binder has no team page of its own;
// 2. a client's page has a tab for each of their binders in place of Files (and Not in a binder while something is),
//    with ＋ Binder for directors; a binder made there is every client's and opens as its tab; Providers & contacts
//    moved to Directory;
// 3. filing: a team log filed to a client binder lands in Facility (same folder); an upload, a signed template and an
//    incident report filed for a client go in that client's binder only (no team copy); the weekly checklist files in
//    the client's own Daily Logs binder; a facility document can be filed in a client's binder; team copies left in
//    client binders before are moved to Facility on the next load (or dropped when the client's own copy is the same);
// 4. the Behavioral binder's folders (Behavior Calendar … Consultant Hours); the two consultant logs are signed in ink
//    on site: print the blank, upload or photograph the signed page;
// 5. the staff page: Create a new training from Assign a course (the library may be empty), onboarding steps added,
//    renamed, reordered and removed for that one person, an Onboarding column on the Staff list, notices to the
//    directors when staff tick a step or finish a training, and progress read again while the page is open;
// 6. the calendar: Colors and text only in the Calendar settings gear, and a Google calendar picked per appointment;
// 7. signed in: an old team copy moves to Facility in the database; a client upload is in their binder after a reload;
// 8. a phone: the client's binder tabs and the staff page fit.
// Usage: node tests/portal-v1271.test.js [baseline.html]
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
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const toastTxt = (page) => page.evaluate(() => el('toastTxt').textContent);

  // ---------------- 1. binders by client, and the Facility binder ----------------
  {
    const { ctx, page } = await demo('director');
    const K = await page.evaluate(() => ({ kinds: ['Daily', 'Medical', 'Agency', 'Behavioral', 'Facility'].map((k) => BINDER_FOR(k)),
      client: v1260Keys('client').map((k) => FOLDER_NAMES[k]), team: v1260Keys('team'), staff: v1260Keys('staff') }));
    check('Daily Logs, Medical, Agency and Behavioral are every client’s binders; Facility is the team’s', JSON.stringify(K.kinds) === JSON.stringify(['clients', 'clients', 'clients', 'clients', '']), JSON.stringify(K));
    check('a client’s binders, in Ezra’s order: Daily Logs, Medical, Agency, Behavioral', JSON.stringify(K.client) === JSON.stringify(['Daily Logs binder', 'Medical binder', 'Agency binder', 'Behavioral binder']), JSON.stringify(K.client));
    check('the team’s binders are Facility only; a staff member’s are the team’s and staff binders, never a client binder', JSON.stringify(K.team) === '["Facility"]' && JSON.stringify(K.staff) === '["Facility"]', JSON.stringify(K));
    const B = await page.evaluate(() => ({ beh: subsOf('Behavioral'), daily: subsOf('Daily'), fac: subsOf('Facility') }));
    check('the Behavioral binder has the folders Ezra listed, the consultant logs included', ['Behavior Calendar', 'Behavior Analysis', 'Risk Analysis', 'Behavior Data Sheet', 'Communication Log', 'Behavior Consultation Log', 'Consultant Hours'].every((x) => B.beh.includes(x)), JSON.stringify(B.beh));
    check('fire drills and water temperatures are Facility folders, not a client’s Daily Logs folders', !B.daily.includes('Fire Drills & Safety') && !B.daily.includes('Water Temp Logs') && B.fac.includes('Fire Drills & Safety') && B.fac.includes('Water Temp Logs'), JSON.stringify(B));
    await run(page, () => go('templates'), null, 300);
    const D = await page.evaluate(() => ({ h: [...document.querySelectorAll('#view h2.v1256-h2')].map((x) => x.textContent.trim()),
      team: [...document.querySelectorAll('#view .v1271-fsec [data-binder-row]')].map((x) => x.getAttribute('data-binder-row')),
      pills: [...document.querySelectorAll('#view .v1260-cbl .pill')].map((x) => x.textContent.trim()),
      cards: document.querySelectorAll('#view .v1271-csec [data-cbin]').length, clients: visibleClients().length }));
    check('Documents: Client binders first, then the Facility binder, then Staff binders; no Agency binders heading', D.h[0] === 'Client binders' && D.h[1] === 'Facility binder' && D.h.includes('Staff binders') && !D.h.includes('Agency binders'), JSON.stringify(D.h));
    check('Documents: the team shelf holds the Facility binder only; every client has a card', JSON.stringify(D.team) === '["Facility"]' && D.cards === D.clients, JSON.stringify(D));
    check('Documents: “Every client has” lists the four binders in order', JSON.stringify(D.pills) === JSON.stringify(['Daily Logs binder', 'Medical binder', 'Agency binder', 'Behavioral binder']), JSON.stringify(D.pills));
    await run(page, () => { state.openBinder = 'Medical'; render(); }, null, 200);
    check('a client binder has no team page: asked for, Documents shows the shelf', await page.evaluate(() => !state.openBinder && !!document.querySelector('#view .v1271-csec')));
    await run(page, () => { state.openBinder = 'Facility'; render(); }, null, 200);
    check('the Facility binder opens on its own page', await page.evaluate(() => /Facility binder/.test(document.querySelector('#view h1').textContent) && /Fire Drills/.test(el('view').innerText)));
    await ctx.close();
  }

  // ---------------- 2. a client's page: a tab per binder ----------------
  {
    const { ctx, page } = await demo('director');
    const T = await page.evaluate(() => { const c = visibleClients()[0]; openClient(c.id, 'documents');
      return { cid: c.id, tabs: [...document.querySelectorAll('#view .tabs button')].map((b) => b.textContent.trim()), tab: state.tab,
        h: (document.querySelector('#view .v1260-files .card-h h2') || {}).textContent }; });
    check('a client’s page: Overview, Care, Appointments, a tab per binder, Incidents, Directory, ＋ Binder; no Files', JSON.stringify(T.tabs) === JSON.stringify(['Overview', 'Care', 'Appointments', 'Daily Logs binder', 'Medical binder', 'Agency binder', 'Behavioral binder', 'Incidents', 'Directory', '＋ Binder']), JSON.stringify(T.tabs));
    check('an old link to the Files tab opens the Daily Logs binder tab', T.tab === 'b:Daily' && T.h === 'Daily Logs binder', JSON.stringify(T));
    await page.click('#view .tabs button[data-btab="Medical"]'); await page.waitForTimeout(250);
    const M = await page.evaluate(() => ({ tab: state.tab, h: document.querySelector('#view .v1260-files .card-h h2').textContent, folders: [...document.querySelectorAll('#view .v1256-fgrid [data-fold]')].map((x) => x.getAttribute('data-fold')), crumb: !!document.querySelector('#view .v1260-files .v1256-crumb') }));
    check('clicking Medical binder shows that binder with its folders, and no path above it (it is the top)', M.tab === 'b:Medical' && M.h === 'Medical binder' && M.folders.includes('Dental') && !M.crumb, JSON.stringify(M));
    await run(page, (cid) => v1260FGo('client', cid, 'Medical', 'Dental'), T.cid, 250);
    const F = await page.evaluate(() => ({ tab: state.tab, crumb: [...document.querySelectorAll('#view .v1260-files .v1256-crumb button, #view .v1260-files .v1256-crumb span')].map((x) => x.textContent.trim()).filter(Boolean), up: v1260FilesCanUp() }));
    check('a folder in the tab: the path names the binder, and Back goes up to it', F.tab === 'b:Medical' && F.crumb.join('|').includes('Medical binder') && F.up, JSON.stringify(F));
    await run(page, () => v1260FilesUp(), null, 200);
    check('…and at the binder (the tab’s top) Back goes no further inside the files', await page.evaluate(() => state.fLoc.b === 'Medical' && state.fLoc.sub == null && !v1260FilesCanUp()));
    await run(page, (cid) => { state.tab = 'directory'; render(); }, T.cid, 200);
    check('Providers & contacts is under Directory now', await page.evaluate(() => /Providers/i.test(el('view').innerText)));
    // a document in no binder of theirs: Not in a binder tab
    await run(page, (cid) => { DOCS.unshift({ id: 'docqa1', cid, n: 'Loose note.pdf', cat: 'Other', by: 'QA', at: T, s: '1 KB' }); openClient(cid); }, T.cid, 250);
    const L = await page.evaluate(() => [...document.querySelectorAll('#view .tabs button')].map((b) => b.textContent.trim()));
    check('a document in none of their binders shows under a Not in a binder tab', L.includes('Not in a binder (1)'), JSON.stringify(L));
    // ＋ Binder from the client's page
    await page.click('#view .v1271-addb'); await page.waitForTimeout(250);
    await page.fill('#nbN', 'Day program binder'); await page.fill('#nbSub', 'Attendance sheets');
    await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(300);
    const N = await page.evaluate(() => ({ tab: state.tab, key: (CUSTOM_BINDERS.find((b) => b.name === 'Day program binder') || {}).key, for: (CUSTOM_BINDERS.find((b) => b.name === 'Day program binder') || {}).for, tabs: [...document.querySelectorAll('#view .tabs button')].map((b) => b.textContent.trim()) }));
    check('＋ Binder on a client’s page: every client gets it, and it opens as the new tab', N.for === 'clients' && N.tab === 'b:' + N.key && N.tabs.includes('Day program binder'), JSON.stringify(N));
    const N2 = await page.evaluate(() => { const c2 = visibleClients()[1]; openClient(c2.id); return [...document.querySelectorAll('#view .tabs button')].map((b) => b.textContent.trim()); });
    check('…and another client has it too', N2.includes('Day program binder'), JSON.stringify(N2));
    await ctx.close();
  }

  // ---------------- 3. filing: nothing in a client binder without a client ----------------
  {
    const { ctx, page } = await demo('director');
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, () => autoFileLog('Daily', 'Water temperature log — QA', 't', null, 'Water Temp Logs', { html: '<p>x</p>' }), null, 100);
    const A = await page.evaluate(() => ({ fac: (COMPLETED.Facility || []).map((x) => x.n + '|' + x.sb), daily: (COMPLETED.Daily || []).length }));
    check('a team log filed to the Daily Logs binder lands in Facility, in the same folder', A.fac.includes('Water temperature log — QA.pdf|Water Temp Logs') && A.daily === 0, JSON.stringify(A));
    await run(page, () => autoFileLog('Safety', 'Fire drill log — QA', 't', null, null, { html: '<p>x</p>' }), null, 100);
    check('a fire drill log (the old Safety binder) files in Facility / Fire Drills & Safety', await page.evaluate(() => (COMPLETED.Facility || []).some((x) => x.n === 'Fire drill log — QA.pdf' && x.sb === 'Fire Drills & Safety')));
    // an upload for a client, into their Medical binder: their copy only
    const U = await page.evaluate(async (cid) => {
      const before = Object.keys(COMPLETED).reduce((n, k) => n + (COMPLETED[k] || []).length, 0);
      const f = new File(['%PDF-1.4 qa'], 'lab.pdf', { type: 'application/pdf' });
      await docUploadFile({ f, title: 'Lab results QA', cid, cat: 'Lab work', bk: 'Medical', bsub: 'Lab Works', alsoBinder: true });
      const after = Object.keys(COMPLETED).reduce((n, k) => n + (COMPLETED[k] || []).length, 0);
      const d = DOCS.find((x) => x.cid === cid && x.n === 'Lab results QA.pdf');
      return { team: after - before, b: d && docBinderOf(d), sb: d && docSubOf(d, 'Medical') };
    }, cid);
    check('an upload for a client goes in their Medical binder only (no team copy)', U.team === 0 && U.b === 'Medical' && U.sb === 'Lab Works', JSON.stringify(U));
    await run(page, (cid) => uploadDoc(cid, 'General', {}), cid, 250);
    const UD = await page.evaluate(() => ({ opts: [...el('udBinderKey').options].map((o) => o.textContent), lbl: el('udBinder').closest('label').textContent.replace(/\s+/g, ' ').trim() }));
    check('the upload window for a client offers their binders only (no ＋ New binder) and says it files in one of them', JSON.stringify(UD.opts) === JSON.stringify(['Daily Logs binder', 'Medical binder', 'Agency binder', 'Behavioral binder']) && /File it in a binder/.test(UD.lbl), JSON.stringify(UD));
    await run(page, () => { closeAll(); uploadDoc('', 'General', {}); }, null, 250);
    const UT = await page.evaluate(() => [...el('udBinderKey').options].map((o) => o.value));
    check('…and with no client, the team’s binders (Facility)', UT[0] === 'Facility' && !UT.includes('Daily') && !UT.includes('Medical'), JSON.stringify(UT));
    await run(page, () => closeAll(), null, 100);
    // a signed template for a client, filed to their Daily Logs binder
    const S = await page.evaluate((cid) => {
      const d = EXAMPLE_DOCS.find((x) => (x.fields || []).length) || EXAMPLE_DOCS[0];
      const before = { d: (COMPLETED.Daily || []).length, f: (COMPLETED.Facility || []).length };
      docSave(d.id, false, true);
      el('fpBinder').value = 'Daily'; fpSubs(); el('fpClient').value = cid; el('fpName').value = 'QA signed form';
      const note = !!document.querySelector('#modal .v1271-fpn');
      fpGo();
      const x = DOCS.find((y) => y.cid === cid && y.n === 'QA signed form.pdf');
      const f = x && FILED_DOCS[x.fid];
      return { note, before, after: { d: (COMPLETED.Daily || []).length, f: (COMPLETED.Facility || []).length }, b: x && docBinderOf(x), refs: f && f.refs, t: el('toastTxt').textContent };
    }, cid);
    check('signing a form for a client into Daily Logs: their copy only, no team copy anywhere', S.b === 'Daily' && S.after.d === S.before.d && S.after.f === S.before.f && S.refs && S.refs.length === 1 && S.refs[0].cid === cid, JSON.stringify(S));
    check('…the window says client binders need their client, and the message names the client’s binder', S.note && /’s Daily Logs binder/.test(S.t), JSON.stringify(S));
    const S2 = await page.evaluate(() => {
      const d = EXAMPLE_DOCS.find((x) => (x.fields || []).length) || EXAMPLE_DOCS[0];
      docSave(d.id, false, true);
      el('fpBinder').value = 'Daily'; fpSubs(); el('fpClient').value = ''; el('fpName').value = 'QA team form';
      fpGo();
      const asked = el('modal').classList.contains('on') && /Pick the client: the Daily Logs binder is kept per client/.test(el('toastTxt').textContent);
      el('fpBinder').value = 'Facility'; fpSubs(); fpGo();
      return { asked, fac: (COMPLETED.Facility || []).some((x) => x.n === 'QA team form.pdf'), daily: (COMPLETED.Daily || []).some((x) => x.n === 'QA team form.pdf') };
    });
    check('…with no client picked it asks for the client (or the Facility binder), and Facility files it for the team', S2.asked && S2.fac && !S2.daily, JSON.stringify(S2));
    // the weekly checklist: in the client's own Daily Logs binder
    const W = await page.evaluate((cid) => {
      WEEKLY[cid] = [{ t: 'Check smoke alarm', d: 0 }, { t: 'Groceries', d: 0 }];
      wkToggle(cid, 0); wkToggle(cid, 1);
      const x = DOCS.find((d) => d.cid === cid && /^Weekly checklist — /.test(d.n));
      return { b: x && docBinderOf(x), fid: !!(x && x.fid), team: ['Daily', 'Facility'].some((k) => (COMPLETED[k] || []).some((f) => /^Weekly checklist — /.test(f.n))), t: el('toastTxt').textContent };
    }, cid);
    check('a finished weekly checklist files in the client’s own Daily Logs binder (no team copy)', W.b === 'Daily' && W.fid && !W.team && /Daily Logs binder/.test(W.t), JSON.stringify(W));
    // an incident report with a form: in the client's Agency binder, under SIR
    const I = await page.evaluate((cid) => {
      openIncidentForm(cid);
      const ty = el('icType'); const opt = [...ty.options].find((o) => o.value && o.value !== '__add__'); ty.value = opt.value; ty.dispatchEvent(new Event('change'));
      return { has: !!(el('tg0') || el('sir_desc')) };   // v12.76: the SIR form
    }, cid);
    await page.waitForTimeout(250);
    const I2 = await page.evaluate((cid) => {
      if (el('tg0') || el('sir_desc')) { const ta = [...document.querySelectorAll('#modal textarea')]; ta.forEach((t) => { t.value = 'QA: a fall in the kitchen, no injury.'; t.dispatchEvent(new Event('input')); }); }
      else if (el('icSum')) el('icSum').value = 'QA: a fall in the kitchen, no injury.';
      const before = (COMPLETED.Agency || []).length;
      saveIncident();
      const r = INCIDENTS[0], x = r && r.doc && DOCS.find((d) => d.cid === cid && d.n === r.doc);
      return { doc: r && r.doc, b: x && docBinderOf(x), sb: x && docSubOf(x, 'Agency'), team: (COMPLETED.Agency || []).length - before, t: el('toastTxt').textContent };
    }, cid);
    check('an incident report’s form files in the client’s Agency binder, under SIR, with no team copy', I.has && (I2.b === 'Agency' && I2.sb === 'SIR' && I2.team === 0 && /Agency binder, under SIR/.test(I2.t)), JSON.stringify({ I, I2 }));
    await run(page, () => { try { closeAll(); } catch (e) {} }, null, 400);
    // old team copies in client binders: moved to Facility, or dropped when the client's own copy is the same
    const R = await page.evaluate((cid) => {
      COMPLETED.Daily = COMPLETED.Daily || []; COMPLETED.Medical = COMPLETED.Medical || [];
      COMPLETED.Daily.unshift({ n: 'Old house log.pdf', sub: 't', sb: 'Staff Notes', at: '2026-11-01' });
      DOCS.unshift({ id: 'docdup', cid, n: 'Med order dup.pdf', cat: 'General', by: 'QA', at: T, s: '1 KB' });
      COMPLETED.Medical.unshift({ n: 'Med order dup.pdf', sub: 't', sb: 'Dental', at: T });
      render();
      return { fac: (COMPLETED.Facility || []).find((x) => x.n === 'Old house log.pdf'), daily: (COMPLETED.Daily || []).length, med: (COMPLETED.Medical || []).length, facDup: (COMPLETED.Facility || []).some((x) => x.n === 'Med order dup.pdf') };
    }, cid);
    check('a team copy left in a client binder moves to Facility on the next draw, keeping its folder', R.fac && R.fac.sb === 'Staff Notes' && R.daily === 0, JSON.stringify(R));
    check('…and one that is the same as the client’s own copy is dropped (the client’s copy is the record)', R.med === 0 && !R.facDup, JSON.stringify(R));
    // a facility document filed in a client's binder
    const C = await page.evaluate((cid) => {
      v1271ToClient('Facility', 'Old house log.pdf');
      el('v1271TcC').value = cid; el('fpBinder').value = 'Agency'; fpSubs(); el('fpSub').value = 'Face Sheet';
      v1271ToClientGo();
      const x = DOCS.find((d) => d.cid === cid && d.n === 'Old house log.pdf');
      return { b: x && docBinderOf(x), sb: x && docSubOf(x, 'Agency'), gone: !(COMPLETED.Facility || []).some((f) => f.n === 'Old house log.pdf'), t: el('toastTxt').textContent };
    }, cid);
    check('“File in a client’s binder…” moves a facility document into that client’s binder and folder', C.b === 'Agency' && C.sb === 'Face Sheet' && C.gone, JSON.stringify(C));
    await run(page, () => go('templates'), null, 200);
    await run(page, () => { state.openBinder = 'Facility'; render(); }, null, 200);
    const menu = await page.evaluate(() => { const b = document.querySelector('#view .comp-line .rm-btn, #view .comp-line [aria-label="Document actions"]'); if (b) b.click(); return [...document.querySelectorAll('.rm-menu button, .rm-pop button, [role="menu"] button')].map((x) => x.textContent.trim()); });
    check('a facility document’s ⋯ menu has File in a client’s binder…', menu.some((x) => /File in a client’s binder/.test(x)), JSON.stringify(menu));
    await ctx.close();
  }

  // ---------------- 4. the Behavioral binder and the ink-signed consultant logs ----------------
  {
    const { ctx, page } = await demo('director');
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (cid) => { openClient(cid); v1271TabGo(cid, 'Behavioral'); }, cid, 250);
    const B = await page.evaluate(() => [...document.querySelectorAll('#view .v1256-fgrid [data-fold]')].map((x) => x.getAttribute('data-fold')));
    check('a client’s Behavioral binder tab lists its seven folders', B.length >= 7 && B.includes('Behavior Calendar') && B.includes('Consultant Hours'), JSON.stringify(B));
    check('…a folder that is not signed in ink has no ink note', await page.evaluate((cid) => { v1260FGo('client', cid, 'Behavioral', 'Risk Analysis'); return !document.querySelector('.v1271-ink'); }, cid));
    await run(page, (cid) => v1260FGo('client', cid, 'Behavioral', 'Behavior Consultation Log'), cid, 250);
    const K = await page.evaluate(() => { const n = document.querySelector('.v1271-ink'); return n && { t: n.innerText, href: (n.querySelector('a') || {}).href || '', photo: !!n.querySelector('.v1260-photo') }; });
    check('the Behavior Consultation Log folder says it is signed in ink on site, with the blank form to print', K && /Signed in ink on site/.test(K.t) && /22_residential_behavior_consultation_log\.pdf/.test(K.href), JSON.stringify(K));
    check('…and Upload the signed copy and Take a photo', K && /Upload the signed copy/.test(K.t) && K.photo, JSON.stringify(K));
    await page.click('.v1271-ink .btn.navy'); await page.waitForTimeout(250);
    const P = await page.evaluate(() => ({ b: el('udBinderKey') && el('udBinderKey').value, sb: el('udSub') && el('udSub').value, title: (document.querySelector('#modal .md-h, #modal h2, #mdTitle') || {}).textContent }));
    check('Upload the signed copy opens the upload window on that binder and folder', P.b === 'Behavioral' && P.sb === 'Behavior Consultation Log', JSON.stringify(P));
    await run(page, (cid) => { closeAll(); v1260FGo('client', cid, 'Behavioral', 'Consultant Hours'); }, cid, 250);
    check('Consultant Hours links the Individual Consultant Log blank', await page.evaluate(() => { const a = document.querySelector('.v1271-ink a'); return !!a && /23_individual_consultant_log_form\.pdf/.test(a.href); }));
    // the SIR forms and the drill and water temperature templates are where they belong
    const TP = await page.evaluate(() => ({ t4: tplById('tp4').dest, t5: tplById('tp5').dest,
      sir: (() => { const fl = binderKeys().flatMap((k) => binderBlankFormsRaw(k)).find((x) => /Special Incident Report \(SIR\) Form/.test(x.n)); return fl && tplPlaceOf(fl); })() }));
    check('Templates: the fire drill and water temperature forms file to Facility; the SIR forms sit in Agency / SIR', TP.t4 === 'Facility' && TP.t5 === 'Facility' && TP.sir && TP.sir.b === 'Agency' && TP.sir.sub === 'SIR', JSON.stringify(TP));
    await ctx.close();
  }

  // ---------------- 5. the staff page: training and onboarding ----------------
  {
    const { ctx, page } = await demo('director');
    const sid = await page.evaluate(() => visibleStaff()[1].id);
    await run(page, (sid) => { TRAINING.length = 0; openStaffPage(sid); assignPicker(sid); }, sid, 250);
    const E = await page.evaluate(() => ({ body: el('modal').innerText, foot: el('mdFoot').innerText }));
    check('Assign a course with an empty library: no dead end, Create a new training is right there', /Create one here/.test(E.body) && /Create a new training/.test(E.foot) && !/Save/.test(E.foot), JSON.stringify(E));
    await page.click('#mdFoot >> text=Create a new training'); await page.waitForTimeout(300);
    const FB = await page.evaluate((sid) => ({ open: !!el('v1260B'), who: [...document.querySelectorAll('#v1261W [data-sid]')].filter((x) => x.checked || x.classList.contains('on') || x.getAttribute('aria-pressed') === 'true').map((x) => x.getAttribute('data-sid')) }), sid);
    check('…it opens the training builder with this person assigned', FB.open && FB.who.includes(sid), JSON.stringify(FB));
    await run(page, (sid) => { try { v1260FBClose(); } catch (e) {} closeAll(); openStaffPage(sid); }, sid, 250);
    check('the staff page has an Onboarding checklist card with ＋ Add a step even before anything is shared', await page.evaluate(() => !!el('v1271Ob') && /Add a step/.test(el('v1271Ob').innerText)));
    await page.click('#v1271Ob >> text=＋ Add a step'); await page.waitForTimeout(250);
    await page.fill('#v1271ObT', 'Shadow a shift at Maple House'); await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(250);
    await page.click('#v1271Ob >> text=＋ Add a step'); await page.waitForTimeout(250);
    await page.fill('#v1271ObT', 'Read the house rules'); await page.fill('#v1271ObL', 'javascript:alert(1)'); await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(200);
    check('a step link that is not a web address is refused', /web address/.test(await toastTxt(page)));
    await page.fill('#v1271ObL', 'example.org/rules'); await page.click('#mdFoot .btn.navy'); await page.waitForTimeout(250);
    const O = await page.evaluate((sid) => ({ list: (OB_ASSIGN[sid] || []).map((x) => x.t + '|' + (x.link || '')), card: el('v1271Ob').innerText, pings: SYS_NOTIFS.filter((n) => n.t === 'Onboarding step added').length }), sid);
    check('steps added on the staff page are that person’s, with the link made https', O.list[0] === 'Shadow a shift at Maple House|' && O.list[1] === 'Read the house rules|https://example.org/rules' && /0 of 2/.test(O.card), JSON.stringify(O));
    await page.click('#v1271Ob >> text=✎ Edit steps'); await page.waitForTimeout(200);
    const ed = page.locator('#v1271Ob .v1271-obr .inp').first();
    await ed.fill('Shadow two shifts at Maple House'); await ed.press('Tab'); await page.waitForTimeout(150);
    await page.locator('#v1271Ob .v1271-obr').nth(1).locator('button[aria-label="Move up"]').click(); await page.waitForTimeout(200);
    const O2 = await page.evaluate((sid) => (OB_ASSIGN[sid] || []).map((x) => x.t), sid);
    check('✎ Edit steps: a step is renamed in place and moved up', JSON.stringify(O2) === JSON.stringify(['Read the house rules', 'Shadow two shifts at Maple House']), JSON.stringify(O2));
    const rm = await page.evaluate(() => { const b = document.querySelector('#v1271Ob button[aria-label="Remove step"]'); return b ? getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().width > 0 : false; });
    check('…the remove button shows on the Staff page (the edit gate keeps it)', rm);
    await page.locator('#v1271Ob button[aria-label="Remove step"]').first().click(); await page.waitForTimeout(250);
    await page.evaluate(() => { const b = [...document.querySelectorAll('#mdFoot button, #modal button')].find((x) => /Remove step/.test(x.textContent)); if (b) b.click(); });
    await page.waitForTimeout(250);
    check('…and removed', await page.evaluate((sid) => (OB_ASSIGN[sid] || []).map((x) => x.t).join('|') === 'Shadow two shifts at Maple House', sid));
    await run(page, () => go('team'), null, 250);
    const SL = await page.evaluate((sid) => { const th = [...document.querySelectorAll('#view thead th')].map((x) => x.textContent.trim()); const row = document.querySelector(`#view tr[onclick*="${sid}"]`); return { th, cell: row ? row.children[th.indexOf('Onboarding')].textContent.trim() : '' }; }, sid);
    check('the Staff list has an Onboarding column: 0 of 1', SL.th.includes('Onboarding') && SL.cell === '0 of 1', JSON.stringify(SL));
    // staff tick a step and finish a training: the directors are told
    const N = await page.evaluate((sid) => {
      OB_ASSIGN[sid] = [{ t: 'One', d: 0 }, { t: 'Two', d: 0 }];
      const n0 = SYS_NOTIFS.length; state.role = 'staff';
      obToggle(sid, 0); const a = SYS_NOTIFS.slice(0, SYS_NOTIFS.length - n0).map((n) => n.t + '|' + (n.sid || ''));
      obToggle(sid, 1); const b = SYS_NOTIFS[0];
      state.role = 'director'; obToggle(sid, 1); obToggle(sid, 1); const c = SYS_NOTIFS[0];
      return { a, b: b && b.t + '|' + b.sid + '|' + b.s, c: c && c.t };
    }, sid);
    check('staff tick a step: the directors get Onboarding item completed (n of N)', N.a.length === 1 && N.a[0] === 'Onboarding item completed|@director', JSON.stringify(N));
    check('…the last step: Onboarding checklist complete, 2 of 2', /^Onboarding checklist complete\|@director\|.*2 of 2 done/.test(N.b || ''), JSON.stringify(N));
    check('…a director ticking it themselves tells nobody', N.c === 'Onboarding checklist complete', JSON.stringify(N));
    check('Notification settings list Training completed', await page.evaluate(() => NOTIF_EVENTS.some((e) => e[0] === 'trainingdone') && ruleOf('trainingdone').who.includes('director')));
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('staff');
    const T = await page.evaluate(async () => {
      const sid = meSid(); const t = { id: 'qa-t1', n: 'QA hand washing', mins: 5, req: true, asg: [sid], done: [], sign: false, questions: [] };
      TRAINING.push(t); const n0 = SYS_NOTIFS.length;
      const ok = await v1261Done(t, null);
      return { ok, n: SYS_NOTIFS.slice(0, SYS_NOTIFS.length - n0).map((x) => x.t + '|' + (x.sid || '') + '|' + x.s) };
    });
    check('staff finish a training: the directors get Training completed', T.ok && T.n.some((x) => /^Training completed\|@director\|.*QA hand washing/.test(x)), JSON.stringify(T));
    await ctx.close();
  }

  // ---------------- 6. the calendar ----------------
  {
    const { ctx, page } = await demo('director');
    await run(page, () => go('calendar'), null, 300);
    check('Calendar: no Colors and text button in the header; the settings gear is there', await page.evaluate(() => !el('v1259QB') && !!document.querySelector('#view .v1255-gear')));
    await run(page, () => calendarSettings(), null, 250);
    check('…Colors and text is in Calendar settings', await page.evaluate(() => /Colors and text/.test(el('modal').innerText)));
    await run(page, () => closeAll(), null, 100);
    const G = await page.evaluate(() => {
      GCAL.connected = true; GCAL.token = 'x'; GCAL.main = 'a1111111111111111';
      GCAL.accts = [{ id: 'a1111111111111111', email: 'me@example.org', token: 'x', exp: Date.now() + 3e6 }];
      userSetSave({ gcals: [{ id: 'abc123@group.calendar.google.com', name: 'ENG Home', color: '#336699' }, { id: 'shared9@group.calendar.google.com', name: 'Their calendar', color: '#993366', ro: true }] });
      window.__posts = []; gcalApi = (url, opts) => { window.__posts.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'gev1' }) }); };
      const c = visibleClients()[0]; openApptForm(c.id);
      const s = el('v1271GCal'); return { opts: s ? [...s.options].map((o) => o.textContent) : null };
    });
    check('booking with Google connected: pick the Google calendar it goes in (the main one, or their own), never a shared one', G.opts && JSON.stringify(G.opts) === JSON.stringify(['Main calendar', 'ENG Home']), JSON.stringify(G));
    await page.evaluate(() => { const s = el('v1271GCal'); s.value = [...s.options].find((o) => o.textContent === 'ENG Home').value; el('apTitle').value = 'QA dentist'; saveAppt(); });
    await page.waitForTimeout(300);
    const P = await page.evaluate(() => ({ posts: window.__posts, after: gcalTarget().cal }));
    check('…the appointment goes to ENG Home, and the usual calendar stays the main one', P.posts.some((u) => /calendars\/abc123%40group\.calendar\.google\.com\/events/.test(u)) && P.after === 'primary', JSON.stringify(P));
    const G2 = await page.evaluate(() => { userSetSave({ gcals: [] }); openApptForm(visibleClients()[0].id); return !!el('v1271GCal'); });
    check('…with only the main calendar there is nothing to pick', !G2);
    await ctx.close();
  }

  // ---------------- 7. signed in: old team copies move in the database; a client upload stays in their binder ----------------
  {
    const DIR = 'jordan@example.org';
    const store = makeStore({
      np_demo_clients: [{ id: 'c-qa', uci: '4023180', home: 'Home A', since: '2024-01-01' }],
      np_demo_documents: [
        { id: 'd1', cid: null, n: 'Water log Dec 1.pdf', cat: 'Completed — Daily', uploaded_by: 'JL', doc_date: '2026-12-01', size: '8 KB', sub_binder: 'Water Temp Logs' },
        { id: 'd2', cid: null, n: 'Old safety walk.pdf', cat: 'Completed — Safety', uploaded_by: 'JL', doc_date: '2026-11-20', size: '8 KB', sub_binder: null },
        { id: 'd3', cid: 'c-qa', n: 'Med reason.docx', cat: 'General', uploaded_by: 'JL', doc_date: '2026-12-02', size: '9 KB' },
        { id: 'd4', cid: null, n: 'Med reason.docx', cat: 'Completed — Medical', uploaded_by: 'JL', doc_date: '2026-12-02', size: '9 KB', sub_binder: 'Medication Reason For Use' }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } },
      { key: 'onboard', value: { master: [], assign: {} } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2200 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    const M = await page.evaluate(() => ({ fac: (COMPLETED.Facility || []).map((x) => x.n + '|' + x.sb), daily: (COMPLETED.Daily || []).length, med: (COMPLETED.Medical || []).length }));
    const row = (id) => (store.T.np_demo_documents || []).find((r) => r.id === id) || {};
    check('signed in: old team copies in client binders show in Facility, with their folders', M.fac.includes('Water log Dec 1.pdf|Water Temp Logs') && M.fac.includes('Old safety walk.pdf|Fire Drills & Safety') && M.daily === 0 && M.med === 0, JSON.stringify(M));
    check('signed in: …and the database rows say Facility now (the old Safety key too)', row('d1').cat === 'Completed — Facility' && row('d2').cat === 'Completed — Facility', JSON.stringify([row('d1').cat, row('d2').cat]));
    check('signed in: a team copy that duplicates the client’s own document is left alone in the database, and not shown', row('d4').cat === 'Completed — Medical' && !M.fac.some((x) => /^Med reason/.test(x)), JSON.stringify(row('d4')));
    await page.evaluate(async () => { const f = new File(['%PDF-1.4 qa'], 'iep.pdf', { type: 'application/pdf' }); await docUploadFile({ f, title: 'IPP 2026', cid: 'c-qa', cat: 'General', bk: 'Agency', bsub: 'IPP', alsoBinder: true }); });
    await page.waitForTimeout(800);
    check('signed in: a client upload saves no team copy', !(store.T.np_demo_documents || []).some((r) => r.n === 'IPP 2026.pdf' && !r.cid));
    // the staff page reads onboarding progress again while it is open
    await page.evaluate(() => { STAFF.push({ id: 's-qa', name: 'Robin Park', init: 'RP', role: 'DSP', home: 'Home A', hired: '2026-11-01' }); });
    await page.waitForTimeout(300);
    PROG.find((r) => r.key === 'onboard').value = { master: [], assign: { 's-qa': [{ t: 'Read the house rules', d: 1, by: 'Robin Park', at: 'Dec 15, 9:00 AM' }, { t: 'Shadow a shift', d: 0 }] } };
    const live = await page.evaluate(async () => { const r = await v1271Pull(true); return { r, list: (OB_ASSIGN['s-qa'] || []).map((x) => x.t + ':' + x.d) }; });
    check('signed in: the onboarding progress another person saved is read again (the 30-second refresh)', live.list.join('|') === 'Read the house rules:1|Shadow a shift:0', JSON.stringify(live));
    await page.waitForTimeout(500); await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready();
    const A = await page.evaluate(() => { const x = DOCS.find((d) => d.cid === 'c-qa' && d.n === 'IPP 2026.pdf'); return { b: x && docBinderOf(x), sb: x && docSubOf(x, 'Agency'), fac: (COMPLETED.Facility || []).length }; });
    check('signed in: after a reload the upload is in the client’s Agency binder / IPP, and Facility still holds the two moved', A.b === 'Agency' && A.sb === 'IPP' && A.fac === 2, JSON.stringify(A));
    await ctx.close();
  }

  // ---------------- 8. a phone ----------------
  {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    await run(page, () => { openClient(visibleClients()[0].id, 'documents'); }, null, 300);
    const R = await page.evaluate(() => { const t = document.querySelector('#view .tabs'); return { sw: document.documentElement.scrollWidth, w: innerWidth, scroll: t.scrollWidth > t.clientWidth, ov: getComputedStyle(t).overflowX }; });
    check('on a phone the client’s binder tabs scroll inside their row; the page does not scroll sideways', R.sw <= R.w + 1 && R.scroll && /auto|scroll/.test(R.ov), JSON.stringify(R));
    await run(page, () => { const st = visibleStaff()[1]; OB_ASSIGN[st.id] = [{ t: 'A long onboarding step that wraps onto a second line on a phone', d: 0 }]; state.obEdit = st.id; openStaffPage(st.id); }, null, 300);
    const S = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, card: el('v1271Ob').scrollWidth <= el('v1271Ob').clientWidth + 1 }));
    check('on a phone the onboarding card, in edit mode, fits', S.sw <= S.w + 1 && S.card, JSON.stringify(S));
    await ctx.close();
  }

  if (errors.length) console.log('page errors:\n  ' + errors.slice(0, 10).join('\n  '));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('Failures:\n  ' + failures.join('\n  '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
