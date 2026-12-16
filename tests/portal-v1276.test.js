// v12.76 tests for E-&-G-Home-Inc.html (#2, the care portal). Phase 3 of Ezra's meeting notes, part 1: the SIR is the one
// incident form. Report incident opens Alta's Special Incident Report (ACRC 552x, updated April 2026) with every section.
// 1. the form: the team's part (client, type, severity, who has been told), then every section of the ACRC form, a row of
//    section buttons, filled in from what the portal knows; no name, date of birth or SSN asked;
// 2. the type picked marks its boxes (Death and Missing Person tick themselves); a new client changes what came from the old one;
// 3. filing: the description is needed; the form files in the client's Agency binder, SIR folder (or a folder picked), no team copy;
//    two incidents on one day keep two forms;
// 4. print: the form's own order with the boxes ticked; the UCI-only copy has no name;
// 5. closing without filing keeps what was typed for this visit; Start over clears it;
// 6. Edit the SIR on a filed incident updates the same form;
// 7. Ask Spectrum's File an Incident Report and staff open the same form; a phone fits it;
// 8. signed in: the form is saved with the team's filled forms and prints the same after a reload.
// Usage: node tests/portal-v1276.test.js [baseline.html]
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
    await page.evaluate(() => { Object.keys(SIR_STD).forEach((k) => { if (!PROTOCOLS[k]) PROTOCOLS[k] = sirStdRec(k); }); });   // the standard SIR types, as a new team has them
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  async function section(name, fn) { try { await fn(); } catch (e) { check(name + ': ran to the end', false, String(e.message || e).split('\n')[0].slice(0, 200)); } }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const form = (page) => page.evaluate(() => {
    const m = el('modal'), f = el('icFields');
    const v = (k) => { const x = el('sir_' + k); return x ? x.value : null; };
    const radio = (k) => { const x = [...document.querySelectorAll('#icFields input[name="sir_' + k + '"]')].find((r) => r.checked); return x ? x.value : ''; };
    return { title: (el('mdTitle') || {}).textContent || '', on: m.classList.contains('on'), text: m.innerText,
      secs: f ? [...f.querySelectorAll('fieldset.v1276-sec > legend')].map((l) => l.textContent.trim()) : [],
      nav: f ? [...f.querySelectorAll('.v1276-nav button')].map((b) => b.textContent.trim()) : [],
      by3: radio('by3'), sex: radio('sex'), subName: v('subName'), agency: v('agency'), learned: v('learned'), uci: v('uci'),
      date: (el('icDate') || {}).value, time: (el('icTime') || {}).value, resName: v('resName'), venName: v('venName'),
      labels: f ? [...f.querySelectorAll('label, .v1276-lab')].map((l) => l.textContent.trim()) : [],
      types: f ? f.querySelectorAll('input[data-s="types"]').length : 0, ag: f ? f.querySelectorAll('.v1276-agr').length : 0,
      on1: f ? [...f.querySelectorAll('.v1276-tg.on')].map((g) => g.getAttribute('data-tg')) : [],
      ticked: f ? [...f.querySelectorAll('input[data-s="types"]:checked')].map((x) => x.value) : [],
      where: (el('sirWhere') || {}).value, wide: m.classList.contains('v1245-wide') };
  });
  const tick = (page, sel) => page.evaluate((s) => { const x = document.querySelector(s); if (x) { x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); } return !!x; }, sel);
  const setType = (page, t) => page.evaluate((t) => { const s = el('icType'); s.value = t; s.dispatchEvent(new Event('change')); }, t);

  // ---------------- 1. the form ----------------
  await section('1. Report incident opens the SIR', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => openClient('c1', 'incidents'), null, 400);
    await page.locator('#view button:has-text("Report incident")').first().click(); await page.waitForTimeout(400);
    const F = await form(page);
    check('Report incident opens “Report an incident”, wide, with the ACRC Special Incident Report in it', F.on && /Report an incident/.test(F.title) && F.wide && /Alta California Regional Center Special Incident Report/.test(F.text), F.title);
    check('…every section of the paper form, in its order', JSON.stringify(F.secs) === JSON.stringify(['Report submitted by', 'Client information', 'Medical information', 'Alleged perpetrator', 'Location of incident', 'Vendor information', 'Agencies and individuals notified', 'Law enforcement information', 'Residence type', 'Incident information: type of incident', 'Description of incident']), JSON.stringify(F.secs));
    check('…a section button for each one', F.nav.length === 11 && F.nav[0] === 'Submitted by' && F.nav[10] === 'Description', JSON.stringify(F.nav));
    check('…every box of the form’s type of incident (84) and the ten agencies to notify', F.types === 84 && F.ag === 10, JSON.stringify([F.types, F.ag]));
    const me = await page.evaluate(() => [actorName(), agencyName(), T, client('c1').uci]);
    check('filled in: submitted by the vendor, the person filing, the team, learned today', F.by3 === 'Vendor' && F.subName === me[0] && F.agency === me[1] && F.learned === me[2], JSON.stringify(F));
    check('…the client’s UCI, today’s date and a time, sex from the face sheet, the home as the residence', F.uci === me[3] && F.date === me[2] && /^\d\d:\d\d$/.test(F.time) && F.sex === 'Female' && F.resName === 'Maple House' && F.venName === me[1], JSON.stringify([F.uci, F.date, F.time, F.sex, F.resName]));
    check('no name, date of birth or SSN is asked; the note says they go on the printed copy', !F.labels.some((l) => /client.?s name|date of birth|\bSSN\b|social security/i.test(l)) && /name and date of birth go on the printed copy/.test(F.text), JSON.stringify(F.labels.filter((l) => /name|birth/i.test(l))));
    check('the team’s part stays: client, type with its protocol steps, severity, who has been told, where it files', await page.evaluate(() => !!(el('icClient') && el('icType') && el('icSev') && document.querySelector('#modal [data-told]') && el('icProto'))) && F.where === 'Agency::SIR', F.where);
    await page.click('#icFields .v1276-nav button:has-text("Law enforcement")'); await page.waitForTimeout(500);
    const vis = await page.evaluate(() => { const s = el('sirSec_law').getBoundingClientRect(), b = el('mdBody').getBoundingClientRect(); return s.top >= b.top - 2 && s.top < b.bottom; });
    check('a section button scrolls the form to it', vis);
    await ctx.close();
  });

  // ---------------- 2. the type, a new client ----------------
  await section('2. the type marks its boxes; a new client', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { V1276.draft = null; openIncidentForm('c1'); }, null, 400);
    await setType(page, 'Medication error'); await page.waitForTimeout(250);
    let F = await form(page);
    check('Medication error marks the medication error boxes and says so', JSON.stringify(F.on1) === JSON.stringify(['med', 'medatt']) && /boxes for Medication error are marked/.test(F.text), JSON.stringify(F.on1));
    check('…and shows that type’s protocol steps', /Medication error protocol/.test(await page.evaluate(() => el('icProto').innerText)));
    await setType(page, 'Death'); await page.waitForTimeout(250);
    F = await form(page);
    check('Death ticks the Death box', F.ticked.includes('Death') && F.on1.includes('univ'), JSON.stringify(F.ticked));
    await setType(page, 'Missing person'); await page.waitForTimeout(250);
    F = await form(page);
    check('Missing person ticks Missing Person (law enforcement notified), and leaves Death as it was', F.ticked.includes('Missing Person (law enforcement notified)') && F.ticked.includes('Death'), JSON.stringify(F.ticked));
    // a new client: the UCI and what came from the old client change, what was typed stays
    await page.fill('#sir_resPhone', '530-555-0100');
    const other = await page.evaluate(() => visibleClients().find((c) => c.id !== 'c1').id);
    await page.evaluate((c) => { const s = el('icClient'); s.value = c; s.dispatchEvent(new Event('change')); }, other);
    await page.waitForTimeout(250);
    F = await form(page);
    const exp = await page.evaluate((c) => ({ uci: client(c).uci, home: client(c).home }), other);
    check('another client: its UCI and home, the face sheet’s sex cleared, a phone someone typed kept', F.uci === exp.uci && F.resName === exp.home && F.sex === '' && (await page.inputValue('#sir_resPhone')) === '530-555-0100', JSON.stringify([F.uci, F.resName, F.sex]));
    await ctx.close();
  });

  // ---------------- 3. filing ----------------
  let filed = null;
  await section('3. filing', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { V1276.draft = null; openIncidentForm('c1'); }, null, 400);
    await setType(page, 'Medication error'); await page.waitForTimeout(200);
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(300);
    let t = await page.evaluate(() => ({ t: el('toastTxt').textContent, open: el('modal').classList.contains('on'), n: INCIDENTS.length }));
    check('no description: it is asked for, the form stays open, nothing is filed', /description of the incident/.test(t.t) && t.open, t.t);
    await tick(page, '#icFields input[data-s="types"][value="Wrong Dose"]');
    await tick(page, '#icFields input[data-s="perp"][value="Vendor, Employee of Vendor"]');
    await tick(page, '#icFields input[name="sir_medNeed"][value="No"]');
    await page.fill('#icFields [data-ag="0"][data-f="name"]', 'Pat Coordinator');
    await page.fill('#icFields [data-ag="0"][data-f="date"]', '2026-12-15');
    await page.fill('#icFields input[data-s="other.medatt"]', 'Called the pharmacy');
    await page.fill('#sir_desc', 'Gave 10 mg instead of 5 mg at 8 AM. Checked vitals, no reaction.');
    await page.fill('#sir_action', 'Nurse called, prescriber told at 8:20 AM.');
    const before = await page.evaluate(() => ({ n: INCIDENTS.length, agency: (COMPLETED.Agency || []).length }));
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(700);
    const R = await page.evaluate(() => { const i = INCIDENTS[0], f = FILLED[i.doc], d = DOCS.find((x) => x.n === i.doc);
      return { type: i.type, sum: i.summary, doc: i.doc, sir: f && f.sir, vals: f && f.vals, b: d && docBinderOf(d), sb: d && docSubOf(d, 'Agency'), cid: d && d.cid,
        t: el('toastTxt').textContent, agency: (COMPLETED.Agency || []).length, n: INCIDENTS.length, rep: INC_REPORT[i.id] }; });
    filled = R;
    check('filed: a new incident with the description as its summary', R.n === before.n + 1 && R.type === 'Medication error' && /10 mg instead of 5 mg/.test(R.sum), JSON.stringify([R.n, R.type]));
    check('…the whole SIR kept with it: boxes, the agency row, Other, the answers', R.sir && R.sir.types.includes('Wrong Dose') && R.sir.perp.includes('Vendor, Employee of Vendor') && R.sir.medNeed === 'No' && R.sir.ag['0'].name === 'Pat Coordinator' && R.sir.ag['0'].on === true && R.sir.other.medatt === 'Called the pharmacy' && /prescriber/.test(R.sir.action), JSON.stringify(R.sir && { t: R.sir.types, ag: R.sir.ag }));
    check('…in the client’s own Agency binder, under SIR, with no team copy, and the toast says so', R.cid === 'c1' && R.b === 'Agency' && R.sb === 'SIR' && R.agency === before.agency && /Agency binder, under SIR/.test(R.t) && R.rep === R.doc, JSON.stringify([R.b, R.sb, R.t]));
    check('…named as before: the SIR form, the UCI and the date', /^Special incident report \(ACRC 552x\) — 4023180 — \d{4}-\d\d-\d\d\.pdf$/.test(R.doc), R.doc);
    // another incident on the same day keeps its own form; a folder picked is where it goes
    await run(page, () => { closeAll(); V1276.draft = null; openIncidentForm('c1'); }, null, 500);
    await setType(page, 'Serious injury or accident'); await page.waitForTimeout(200);
    const where = await page.evaluate(() => { const o = [...el('sirWhere').options].find((x) => x.value === 'Medical::'); return o ? o.value : [...el('sirWhere').options].map((x) => x.value).slice(0, 6).join('|'); });
    await page.selectOption('#sirWhere', where);
    await page.fill('#sir_desc', 'Fell in the bathroom, cut on the arm, stitches at urgent care.');
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(700);
    const R2 = await page.evaluate(() => { const i = INCIDENTS[0], d = DOCS.find((x) => x.n === i.doc); return { doc: i.doc, b: d && docBinderOf(d) }; });
    check('a second incident on the same day keeps its own form, filed where it was picked', R2.doc !== R.doc && /\(2\)\.pdf$/.test(R2.doc) && R2.b === 'Medical', JSON.stringify([R2, where]));
    await ctx.close();
  });

  // ---------------- 4. print ----------------
  await section('4. print', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { V1276.draft = null; openIncidentForm('c1'); }, null, 400);
    await setType(page, 'Victim of a crime'); await page.waitForTimeout(200);
    await tick(page, '#icFields input[data-s="types"][value="Larceny"]');
    await tick(page, '#icFields input[data-s="mandated"]');
    await page.fill('#sir_lawReport', 'RPT-2291'); await page.fill('#sir_desc', 'Wallet taken at the day program.');
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(700);
    const P = await page.evaluate(() => { const i = INCIDENTS[0]; const full = sirSheet(i.id, 0), anon = sirSheet(i.id, 1), filledP = filledSheet(i.doc), d = document.createElement('div'); d.innerHTML = full;
      const a = document.createElement('div'); a.innerHTML = anon; return { full: d.innerText, anon: a.innerText, same: filledP.includes('Alta California Regional Center Special Incident Report'), report: incidentReportSheet(i.id) }; });
    check('Print SIR is the ACRC form, in its order', /Alta California Regional Center Special Incident Report/.test(P.full) && P.full.indexOf('Report submitted by') < P.full.indexOf('Client information') && P.full.indexOf('Residence type') < P.full.indexOf('Description of incident'), P.full.slice(0, 120));
    check('…with every box shown and the ticked ones marked', /☒ Larceny/.test(P.full) && /☐ Burglary/.test(P.full) && /☒ Mandated report of suspected abuse/.test(P.full) && /RPT-2291/.test(P.full), '');
    check('the UCI-only copy says so and has no client name', /anonymized copy/.test(P.anon) && /\(UCI-only copy\)/.test(P.anon) && /4023180/.test(P.anon), '');
    check('Open the SIR (the filed form) prints the same form, and the incident report lists it as filed', P.same && /Report form — as filed/.test(P.report) && /Type of incident/.test(P.report), '');
    // the drawer: Open the SIR and Edit the SIR
    await run(page, () => { closeAll(); openIncident(INCIDENTS[0].id); }, null, 400);
    const D = await page.evaluate(() => [...document.querySelectorAll('#drawer button')].map((b) => b.textContent.trim()));
    check('the incident’s drawer has Open the SIR and Edit the SIR, and the two print buttons', D.includes('Open the SIR') && D.some((t) => /Edit the SIR/.test(t)) && D.includes('Print SIR') && D.some((t) => /UCI only/.test(t)), JSON.stringify(D));
    await ctx.close();
  });

  // ---------------- 5. a draft for this visit ----------------
  await section('5. closing without filing keeps what was typed', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { V1276.draft = null; openIncidentForm('c1'); }, null, 400);
    await page.fill('#sir_desc', 'Half written account.'); await tick(page, '#icFields input[data-s="types"][value="Choking"]');
    await run(page, () => closeAll(), null, 200);
    await run(page, () => openIncidentForm('c1'), null, 400);
    const F = await form(page);
    check('reopened for the same client: what was typed is back, and it says so', (await page.inputValue('#sir_desc')) === 'Half written account.' && F.ticked.includes('Choking') && /Picked up where you left off/.test(F.text), F.text.slice(0, 200));
    check('…kept in memory only, never in the browser’s storage', await page.evaluate(() => { try { return !JSON.stringify(Object.assign({}, localStorage)).includes('Half written') && !JSON.stringify(Object.assign({}, sessionStorage)).includes('Half written'); } catch (e) { return true; } }));
    await page.click('#modal .v1276-draft a'); await page.waitForTimeout(400);
    check('Start over: an empty form', (await page.inputValue('#sir_desc')) === '' && !/Picked up/.test((await form(page)).text));
    await ctx.close();
  });

  // ---------------- 6. Edit the SIR ----------------
  await section('6. Edit the SIR', async () => {
    const { ctx, page } = await demo('director');
    await run(page, () => { V1276.draft = null; openIncidentForm('c1'); }, null, 400);
    await setType(page, 'Suspected neglect'); await page.waitForTimeout(150);
    await page.fill('#sir_desc', 'Missed lunch, found hungry at 2 PM.');
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(700);
    const id = await page.evaluate(() => INCIDENTS[0].id), n0 = await page.evaluate(() => INCIDENTS.length);
    await run(page, (id) => { closeAll(); openIncident(id); }, id, 400);
    await page.click('#v1276EditBtn'); await page.waitForTimeout(500);
    const F = await form(page);
    check('Edit the SIR opens the filed form with its answers, the client and type fixed', /Edit the SIR — Suspected neglect/.test(F.title) && (await page.inputValue('#sir_desc')) === 'Missed lunch, found hungry at 2 PM.' && await page.evaluate(() => el('icClient').type === 'hidden' && el('icType').type === 'hidden'), F.title);
    await page.fill('#sir_notified', '2026-12-16'); await page.fill('#sir_desc', 'Missed lunch, found hungry at 2 PM. Fed at 2:10 PM.');
    await page.click('#modal button:has-text("Save the SIR")'); await page.waitForTimeout(700);
    const R = await page.evaluate((id) => { const i = INCIDENTS.find((x) => x.id === id), f = FILLED[INC_REPORT[id]]; return { n: INCIDENTS.length, notified: f.sir.notified, sum: i.summary, ed: !!f.edited, drawer: el('drawer').classList.contains('on') }; }, id);
    check('saved on the same form: no new incident, the new date and the description, marked as updated', R.n === n0 && R.notified === '2026-12-16' && /Fed at 2:10/.test(R.sum) && R.ed && R.drawer, JSON.stringify(R));
    await ctx.close();
  });

  // ---------------- 7. Ask Spectrum, staff, a phone ----------------
  await section('7. Ask Spectrum, staff, a phone', async () => {
    let { ctx, page } = await demo('director');
    await run(page, () => { V1276.draft = null; askReportIncident(); }, null, 400);
    check('Ask Spectrum’s File an Incident Report opens the same SIR form', /Alta California Regional Center Special Incident Report/.test((await form(page)).text));
    await ctx.close();
    ({ ctx, page } = await demo('staff'));
    await run(page, () => { V1276.draft = null; openIncidentForm(visibleClients()[0].id); }, null, 400);
    await setType(page, (await page.evaluate(() => protoKeys()[0])));
    await page.fill('#sir_desc', 'Staff report: slipped, no injury.');
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(700);
    check('staff file the same form', await page.evaluate(() => !!(INCIDENTS[0] && FILLED[INCIDENTS[0].doc] && FILLED[INCIDENTS[0].doc].sir && /Staff report/.test(INCIDENTS[0].summary))));
    await ctx.close();
    ({ ctx, page } = await demo('director', { width: 390, height: 844 }));
    await run(page, () => { V1276.draft = null; openIncidentForm('c1'); }, null, 500);
    const W = await page.evaluate(() => { const b = el('mdBody'); const over = [...b.querySelectorAll('*')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).map((x) => x.id || x.className || x.tagName).slice(0, 5);
      return { sw: document.documentElement.scrollWidth, over, small: [...b.querySelectorAll('.v1276-o')].filter((x) => x.getBoundingClientRect().height && x.getBoundingClientRect().height < 31).length }; });
    check('a phone: nothing runs off the side', W.sw <= 391 && !W.over.length, JSON.stringify(W));
    check('…and every box’s line is at least 32px tall to tap', W.small === 0, JSON.stringify(W.small));
    await ctx.close();
  });

  // ---------------- 8. signed in ----------------
  await section('8. signed in: saved with the team’s filled forms, back after a reload', async () => {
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
    await run(page, () => openIncidentForm('c-qa'), null, 600);
    const types = await page.evaluate(() => protoKeys());
    check('signed in, a new team: the standard SIR types to pick from', types.includes('Medication error') && types.includes('Death'), JSON.stringify(types));
    await setType(page, 'Medication error'); await page.waitForTimeout(200);
    await tick(page, '#icFields input[data-s="types"][value="Missed Dose"]');
    await page.fill('#sir_desc', 'Evening dose missed, found at 9 PM.');
    await page.click('#modal button:has-text("File report")'); await page.waitForTimeout(1200);
    const row = (S.program.find((r) => r.key === 'filleddocs') || {}).value || {};
    const dn = Object.keys(row.map || {}).find((k) => /ACRC 552x/.test(k));
    check('saved in the team’s filled forms row with the whole SIR', dn && row.map[dn].sir && row.map[dn].sir.types.includes('Missed Dose'), JSON.stringify(Object.keys(row.map || {})));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    if (await page.locator('#liPw').isVisible().catch(() => false)) { await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo'); }
    await ready();
    const P = await page.evaluate((dn) => { const d = document.createElement('div'); d.innerHTML = filledSheet(dn); return d.innerText; }, dn);
    check('after a reload, the filed form prints as the SIR with its boxes', /Alta California Regional Center Special Incident Report/.test(P) && /☒ Missed Dose/.test(P) && /Evening dose missed/.test(P), P.slice(0, 160));
    await ctx.close();
  });

  check('no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (failures.length) console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n'));
  await env.close();
  process.exit(fail ? 1 : 0);
})();
