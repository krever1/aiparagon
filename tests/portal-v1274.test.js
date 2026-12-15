// v12.74 tests for E-&-G-Home-Inc.html (#2, the care portal). Ezra's meeting notes of Dec 14, phase 4 part 3, the MAR
// (parts 1 and 2, Weekly Resident Accountability and the consultant forms, wait for Ezra's forms):
// 1. the printable blank MAR is Ezra's paper MAR: a month, days 1 to 31 (days the month lacks shaded), six medications
//    a page, the Daily Medication Log's fields printed in each Medication box (Drug, Dose, Frequency Given, Side Effects,
//    Reason for Use, Special Instructions, Physician), Start and Stop, Hour, the footer boxes; the client by UCI only
//    (Record #), no medication data from the portal; landscape, one page;
// 2. the MAR template: Print blank prints it, Fill it in opens it (nothing is filled in in the portal), it files to the
//    Medical binder, MAR folder, and its fields are the paper's; the old MAR sheet opens the blank too;
// 3. a client's Medical binder: a MAR folder (first) and a MAR card with Print the blank MAR, Upload the signed MAR and
//    Take a photo; an upload files in the client's Medical binder, MAR folder, named for the UCI and month, and the card
//    counts it; staff can upload, a family member cannot;
// 4. the MAR folder stays: a team's saved Medical list gets it back, it is not deleted or renamed; Daily › MAR points to
//    the Medical binder and keeps what was filed there;
// 5. signed in: the signed MAR goes to the storage bucket and the documents table under Medical / MAR;
// 6. a phone: the card and the print window fit.
// Usage: node tests/portal-v1274.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const PDF = (t) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n% ${t}\ntrailer<</Root 1 0 R>>\n%%EOF`);
const LOG = ['Drug', 'Dose', 'Frequency Given', 'Side Effects', 'Reason for Use', 'Special Instructions', 'Physician'];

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
  // what the MAR sheet holds, read from the page
  const readMar = (page, sel) => page.evaluate((sel) => {
    const m = document.querySelector(sel + ' .v1274-mar') || document.querySelector(sel + ' [data-v1274-mar]');
    if (!m) return null;
    const g = m.querySelector('.v1274-grid'), rows = g ? [...g.querySelectorAll('tr')].slice(1) : [];
    const head = g ? [...g.querySelector('tr').querySelectorAll('th')].map((x) => x.textContent.trim()) : [];
    return { text: m.innerText, key: m.getAttribute('data-v1274-mar'), head, nrows: rows.length,
      labels: rows.map((r) => (r.cells[0] || {}).textContent.trim()), ss: rows.map((r) => (r.cells[1] || {}).textContent.trim()),
      shaded: head.filter((h, i) => g.querySelector('tr').cells[i].classList.contains('v1274-x')),
      cells: rows.length ? rows[0].cells.length : 0 };
  }, sel);

  // ---------------- 1. the printable blank MAR ----------------
  await section('1. the printable blank MAR', async () => {
    const { ctx, page } = await demo('director');
    const c = await page.evaluate(() => { const c = visibleClients()[0]; return { id: c.id, uci: c.uci, name: c.name, home: c.home }; });
    await run(page, (cid) => v1274MarOpen(cid, '2027-02'), c.id, 300);
    const M = await readMar(page, '#v1274Prev');
    check('Print the blank MAR opens a window with Ezra’s MAR in it', !!M && /Medication Administration Record \(MAR\)/.test(M.text), JSON.stringify(M && M.text.slice(0, 80)));
    check('…the grid: Medication, Start/Stop, Hour and days 1 to 31', M && M.head[0] === 'Medication' && M.head[2] === 'Hour' && M.head.slice(3).join(',') === Array.from({ length: 31 }, (_, i) => i + 1).join(','), JSON.stringify(M && M.head));
    check('…six medications a page, each a box of the Daily Medication Log’s seven fields', M && M.nrows === 42 && M.labels.join('|') === Array(6).fill(LOG.map((x) => x + ':').join('|')).join('|'), JSON.stringify(M && M.labels.slice(0, 8)));
    check('…each with Start at the top and Stop at the bottom', M && M.ss.filter((x) => x === 'Start').length === 6 && M.ss.filter((x) => x === 'Stop').length === 6 && M.ss[0] === 'Start' && M.ss[6] === 'Stop', JSON.stringify(M && M.ss.slice(0, 7)));
    check('…the days the month lacks are shaded (February 2027: 29, 30, 31)', M && M.shaded.join(',') === '29,30,31', JSON.stringify(M && M.shaded));
    check('…MO/YR from the month picked', M && M.key === '2027-02' && /MO\/YR\s*02\/2027/.test(M.text), M && M.text.slice(0, 120));
    const foot = ['Diagnosis:', 'DIET', 'Comments', 'Allergies:', 'Physician Name', 'Phone Number', 'Put initials in appropriate box', 'Circle initials when not given', 'State reason for refusal', 'PRN Medications', 'Legend', 'NAME:', 'Record #', 'Date of Birth:', 'Sex:', 'Facility Name:', 'Start/Stop Date'];
    check('…and the paper’s other boxes: diagnosis, diet, comments, allergies, physician, the A to E notes, name, record, birth date, sex', M && foot.every((f) => M.text.includes(f)), JSON.stringify(foot.filter((f) => !(M && M.text.includes(f)))));
    check('the client is named by UCI only: the UCI in Record #, the home as the facility, no name', M && new RegExp('Record #\\s*' + c.uci).test(M.text) && M.text.includes(c.home) && !(c.name && M.text.includes(c.name)), JSON.stringify({ uci: c.uci }));
    const D = await page.evaluate((cid) => { const meds = MEDS.filter((m) => m.cid === cid).map((m) => m.name); const t = el('v1274Prev').innerText; return { meds, hit: meds.filter((n) => n && t.includes(n)) }; }, c.id);
    check('no medication data from the portal on it (the sample medications are not printed)', D.hit.length === 0, JSON.stringify(D));
    // Blank (no client) and the month picker
    await page.selectOption('#v1274Cid', ''); await page.fill('#v1274Ym', '2027-03'); await page.dispatchEvent('#v1274Ym', 'change'); await page.waitForTimeout(150);
    const B = await readMar(page, '#v1274Prev');
    check('Blank (no client) leaves Record # and the facility empty; a 31-day month shades nothing', B && !B.text.includes(c.uci) && B.shaded.length === 0 && B.key === '2027-03', JSON.stringify(B && { k: B.key, s: B.shaded }));
    check('…and Upload the signed MAR waits for a client', await page.evaluate(() => el('v1274Up').disabled));
    // print: landscape, one page
    await page.selectOption('#v1274Cid', c.id); await page.waitForTimeout(100);
    await page.click('#v1274Go'); await page.waitForTimeout(300);
    const PR = await page.evaluate(() => ({ html: (el('printArea') || {}).innerHTML || '', prints: window.__prints || 0, audit: (typeof AUDIT !== 'undefined' ? AUDIT : []).slice(0, 3).map((a) => a.act || a.a || JSON.stringify(a)).join(' | ') }));
    check('Print puts the MAR on the page to print, landscape', PR.prints === 1 && /@page\{size:letter landscape/.test(PR.html) && /v1274-mar/.test(PR.html), JSON.stringify({ p: PR.prints }));
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    check('…and it prints on one landscape page', pages === 1, 'pages ' + pages);
    await page.emulateMedia({ media: 'screen' });
    await ctx.close();
  });

  // ---------------- 2. the MAR template ----------------
  await section('2. the MAR template', async () => {
    const { ctx, page } = await demo('director');
    const T = await page.evaluate(() => { const t = tplById('tp1'); return { dest: t.dest, sub: t.sub, f: t.fields.map((x) => x.l) }; });
    check('the MAR template files to the Medical binder, MAR folder', T.dest === 'Medical' && T.sub === 'MAR', JSON.stringify(T));
    check('…and its fields are the header only (MO/YR, Facility name, Record #): no medication field to type into', JSON.stringify(T.f) === JSON.stringify(['MO/YR', 'Facility name', 'Record # (client ID)']), JSON.stringify(T.f));
    const P = await page.evaluate(() => tplPrintHtml('tp1'));
    check('Print blank on Templates prints the paper MAR', /v1274-mar/.test(P) && /Medication Administration Record \(MAR\)/.test(P) && /Frequency Given:/.test(P), P.slice(0, 100));
    await run(page, () => tplOpenDoc('tp1'), null, 300);
    const F = await page.evaluate(() => ({ prev: !!el('v1274Prev'), title: (document.querySelector('#modal .md-h, #modal h2, #mdTitle') || {}).textContent || '', inputs: document.querySelectorAll('#modal .v1274-mar input').length }));
    check('Fill it in opens the blank MAR to print (nothing about medications is typed into the portal)', F.prev && F.inputs === 0 && /Print the blank MAR/.test(F.title), JSON.stringify(F));
    await run(page, () => { closeAll(); openMAR(); }, null, 300);
    check('the old MAR sheet (which named the client and filled doses in) opens the blank MAR', await page.evaluate(() => !!el('v1274Prev') && !el('marPrev')));
    // New from template on a client's file: no editable draft, the blank to print
    const before = await page.evaluate(() => ({ docs: DOCS.length, filed: Object.keys(FILED_DOCS).length }));
    await run(page, () => { closeAll(); tplStartFor('client', 'c1', 'tp1'); }, null, 300);
    const S = await page.evaluate(() => { const m = el('modal'); return { title: (el('mdTitle') || {}).textContent || '', prev: !!el('v1274Prev'), cid: el('v1274Cid') && el('v1274Cid').value,
      inputs: [...m.querySelectorAll('input,textarea,select')].filter((x) => x.offsetParent).map((x) => x.id || x.type),
      drug: [...m.querySelectorAll('label')].some((l) => /^Drug/.test(l.textContent.trim())) || [...m.querySelectorAll('input,textarea')].some((x) => /drug/i.test((x.getAttribute('aria-label') || '') + (x.placeholder || ''))),
      docs: DOCS.length, filed: Object.keys(FILED_DOCS).length }; });
    check('New from template (tplStartFor) on the MAR opens “Print the blank MAR” on that client, with no input for Drug', /Print the blank MAR/.test(S.title) && S.prev && S.cid === 'c1' && !S.drug
      && S.inputs.every((x) => x === 'v1274Cid' || x === 'v1274Ym'), JSON.stringify(S));
    check('…and makes no draft document', S.docs === before.docs && S.filed === before.filed, JSON.stringify({ before, S }));
    await run(page, () => { closeAll(); openDocEditor('tpl-tp1'); }, null, 300);
    check('opening the MAR template’s fill-in form any other way opens the blank too', await page.evaluate(() => !!el('v1274Prev') && !document.querySelector('#modal [id^="dg"]')));
    // from a client's page the template opens on that client
    const cid = await page.evaluate(() => visibleClients()[1].id);
    await run(page, (cid) => { closeAll(); openClient(cid); tplOpenDoc('tp1'); }, cid, 300);
    check('…opened from a client’s page it is on that client', await page.evaluate((cid) => el('v1274Cid').value === cid, cid));
    await ctx.close();
  });

  // ---------------- 3. the Medical binder ----------------
  await section('3. the client’s Medical binder', async () => {
    const { ctx, page } = await demo('director');
    const c = await page.evaluate(() => { const c = visibleClients()[0]; return { id: c.id, uci: c.uci }; });
    await run(page, (cid) => { openClient(cid); v1271TabGo(cid, 'Medical'); }, c.id, 300);
    const B = await page.evaluate(() => ({ folds: [...document.querySelectorAll('#view .v1256-fgrid [data-fold]')].map((x) => x.getAttribute('data-fold')), subs: subsOf('Medical'),
      card: el('v1274Card') && el('v1274Card').innerText, btns: el('v1274Card') ? [...el('v1274Card').querySelectorAll('button')].map((b) => b.textContent.trim()) : [] }));
    check('every client’s Medical binder has a MAR folder, first', B.subs[0] === 'MAR' && B.folds.includes('MAR'), JSON.stringify({ s: B.subs.slice(0, 3), f: B.folds.slice(0, 3) }));
    check('the Medical binder opens with a MAR card: Print the blank MAR, Upload the signed MAR, Take a photo', !!B.card && /MAR · Medication Administration Record/.test(B.card)
      && JSON.stringify(B.btns) === JSON.stringify(['⎙ Print the blank MAR', '⇧ Upload the signed MAR', '📷 Take a photo']), JSON.stringify(B.btns));
    check('…and says none is on file yet', /No signed MAR on file yet/.test(B.card || ''), B.card);
    await page.click('#v1274Card button >> text=Upload the signed MAR'); await page.waitForTimeout(300);
    const U = await page.evaluate(() => ({ b: el('udBinderKey') && el('udBinderKey').value, sb: el('udSub') && el('udSub').value, title: el('udTitle') && el('udTitle').value,
      head: (document.querySelector('#modal .md-h, #modal h2, #mdTitle') || {}).textContent || '' }));
    const month = await page.evaluate(() => v1274Ym('').label);
    check('Upload the signed MAR opens the upload window on the Medical binder, MAR folder', U.b === 'Medical' && U.sb === 'MAR' && /Medical binder \/ MAR/.test(U.head), JSON.stringify(U));
    check('…named for the UCI and the month', U.title === `Signed MAR — ${c.uci} — ${month}`, U.title);
    await page.setInputFiles('#udFile', { name: 'mar-scan.pdf', mimeType: 'application/pdf', buffer: PDF('mar') });
    await page.click('#udGo'); await page.waitForTimeout(700);
    const D = await page.evaluate((cid) => { const d = v1274Signed(cid)[0]; return { d: d && { n: d.n, cid: d.cid, tag: DOCTAG[d.cid + '|' + d.n], b: docBinderOf(d), sb: docSubOf(d, 'Medical') },
      card: el('v1274Card') && el('v1274Card').innerText, fac: (COMPLETED.Facility || []).filter((x) => /Signed MAR/.test(x.n || '')).length }; }, c.id);
    check('…the signed MAR is filed in the client’s Medical binder, MAR folder', D.d && D.d.cid === c.id && D.d.b === 'Medical' && D.d.sb === 'MAR', JSON.stringify(D.d));
    check('…with no team copy', D.fac === 0, String(D.fac));
    check('…and the card counts it and opens the folder', /1 signed MAR on file/.test(D.card || '') && /Open the MAR folder/.test(D.card || ''), D.card);
    await page.click('#v1274Card a >> text=Open the MAR folder'); await page.waitForTimeout(300);
    const F = await page.evaluate(() => ({ loc: state.fLoc && [state.fLoc.b, state.fLoc.sub], card: el('v1274Card') && el('v1274Card').innerText, rows: document.querySelector('#view').innerText }));
    check('the MAR folder lists it, with the same three buttons above', F.loc && F.loc[0] === 'Medical' && F.loc[1] === 'MAR' && /Signed in ink on site/.test(F.card || '') && /Upload the signed MAR/.test(F.card || '') && F.rows.includes('Signed MAR — ' + c.uci), JSON.stringify(F.loc));
    await page.click('#v1274Card button >> text=Take a photo'); await page.waitForTimeout(300);
    const Ph = await page.evaluate(() => ({ b: el('fpBinder') && el('fpBinder').value, sb: el('fpSub') && el('fpSub').value, n: el('v1260PhN') && el('v1260PhN').value }));
    check('Take a photo files to the Medical binder, MAR folder, named for the UCI', Ph.b === 'Medical' && Ph.sb === 'MAR' && Ph.n.startsWith('Signed MAR — ' + c.uci), JSON.stringify(Ph));
    await run(page, () => closeAll(), null, 100);
    await page.click('#v1274Card button >> text=Print the blank MAR'); await page.waitForTimeout(300);
    check('Print the blank MAR from the binder is on this client', await page.evaluate((cid) => !!el('v1274Prev') && el('v1274Cid').value === cid, c.id));
    await ctx.close();
    // staff upload too; a family member does not
    const st = await demo('staff');
    const cs = await st.page.evaluate(() => visibleClients()[0].id);
    await run(st.page, (cid) => { openClient(cid); v1271TabGo(cid, 'Medical'); }, cs, 300);
    const S = await st.page.evaluate(() => el('v1274Card') ? [...el('v1274Card').querySelectorAll('button')].map((b) => b.textContent.trim()) : null);
    check('staff get the MAR card with Upload the signed MAR', S && S.includes('⇧ Upload the signed MAR'), JSON.stringify(S));
    await st.ctx.close();
    const fm = await demo('family');
    const FM = await fm.page.evaluate(() => { const c = visibleClients()[0]; if (!c) return { none: true }; state.fLoc = { own: 'client:' + c.id, b: 'Medical', sub: null }; const h = v1274Card('client', c); return { up: /Upload the signed MAR/.test(h), photo: /Take a photo/.test(h) }; });
    check('a family member can print the blank but not upload', FM.none || (!FM.up && !FM.photo), JSON.stringify(FM));
    await fm.ctx.close();
  });

  // ---------------- 4. the MAR folder stays; Daily › MAR ----------------
  await section('4. the MAR folder stays', async () => {
    const { ctx, page } = await demo('director');
    const R = await page.evaluate(() => {
      SUB_BINDERS.Medical = ['Lab Works', 'Dental'];
      const after = subsOf('Medical').slice();
      folderDelete('Medical', 'MAR'); const del = { modal: !!document.querySelector('#modal.on, .md-wrap.on, #askDel'), toast: el('toast').textContent, subs: subsOf('Medical').includes('MAR') }; closeAll();
      folderRename('Medical', 'MAR', 'Meds'); const ren = { toast: el('toast').textContent, subs: subsOf('Medical').includes('MAR'), meds: subsOf('Medical').includes('Meds') };
      folderRename('Medical', 'Dental', 'Dental visits'); const other = subsOf('Medical');
      return { after, del, ren, other };
    });
    check('a team’s saved Medical folder list gets the MAR folder back, first', R.after[0] === 'MAR' && R.after.includes('Lab Works'), JSON.stringify(R.after));
    check('the MAR folder is not deleted (it says why)', R.del.subs && /MAR folder stays/.test(R.del.toast), JSON.stringify(R.del));
    check('…nor renamed', R.ren.subs && !R.ren.meds && /keeps its name/.test(R.ren.toast), JSON.stringify(R.ren));
    check('…other Medical folders still rename', R.other.includes('Dental visits') && !R.other.includes('Dental'), JSON.stringify(R.other));
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (cid) => { openClient(cid); v1271TabGo(cid, 'Daily'); v1260FGo('client', cid, 'Daily', 'MAR'); }, cid, 300);
    const D = await page.evaluate(() => ({ card: el('v1274Card') && el('v1274Card').innerText, daily: subsOf('Daily').includes('MAR') }));
    check('Daily › MAR keeps its folder and says the signed MARs go in the Medical binder', D.daily && /Signed MARs go in the Medical binder/.test(D.card || ''), JSON.stringify(D));
    await page.click('#v1274Card button >> text=Open the Medical binder’s MAR folder'); await page.waitForTimeout(250);
    check('…with a button that opens it', await page.evaluate(() => state.fLoc && state.fLoc.b === 'Medical' && state.fLoc.sub === 'MAR'));
    const O = await page.evaluate(() => { const L = state.fLoc; state.fLoc = { own: L.own, b: 'Medical', sub: 'Lab Works' }; const a = v1274Card('client', visibleClients()[0]); state.fLoc = { own: L.own, b: 'Behavioral', sub: null }; const b = v1274Card('client', visibleClients()[0]); return a + b; });
    check('no MAR card in other folders or binders', O === '', O.slice(0, 80));
    await ctx.close();
  });

  // ---------------- 5. signed in: the bucket and the documents table ----------------
  await section('5. signed in', async () => {
    const DIR = 'jordan@example.org';
    const store = makeStore({ np_demo_clients: [{ id: 'cl-a', uci: '1234567', home: 'Maple House', since: '2024-01-01', age: 41 }] });
    const PROG = [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'hidesample', value: { v: true } }, { key: 'onboard', value: { master: [], assign: {} } }];
    const S = { email: DIR, password: 'Qa-pass-1234', role: 'director', program: PROG };
    const { ctx, page } = await H.newPage(env, { session: S, rest: store.rest, viewport: { width: 1440, height: 2000 }, bucket: errors });
    await store.route(ctx); page.on('dialog', (d) => d.accept());
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(1200);
    await run(page, () => { openClient('cl-a'); v1271TabGo('cl-a', 'Medical'); }, null, 400);
    await page.click('#v1274Card button >> text=Upload the signed MAR'); await page.waitForTimeout(300);
    await page.setInputFiles('#udFile', { name: 'mar-dec.pdf', mimeType: 'application/pdf', buffer: PDF('mar-dec') });
    await page.click('#udGo'); await page.waitForTimeout(1200);
    const rows = (store.T.np_demo_documents || []).filter((r) => r.cid === 'cl-a' && /Signed MAR/.test(r.n || ''));
    const r = rows[0] || {};
    const dt = (S.program.find((x) => x.key === 'doctags') || {}).value, tag = dt && dt.map && dt.map['cl-a|' + r.n];
    check('the signed MAR is a documents row for the client, filed in Medical / MAR', rows.length === 1 && tag && tag.b === 'Medical' && tag.sb === 'MAR', JSON.stringify({ r, tag }));
    const keys = Object.keys(store.files || {});
    check('…and its file is in the storage bucket under the client', !!r.storage_path && keys.some((k) => /cl-a/.test(k)), JSON.stringify({ p: r.storage_path, keys }));
    check('…with no team copy row', !(store.T.np_demo_documents || []).some((x) => !x.cid && /Signed MAR/.test(x.n || '')));
    check('…named for the UCI, never the person', /1234567/.test(r.n || ''), r.n);
    await ctx.close();
  });

  // ---------------- 6. a phone ----------------
  await section('6. a phone', async () => {
    const { ctx, page } = await demo('director', { width: 390, height: 844 });
    const cid = await page.evaluate(() => visibleClients()[0].id);
    await run(page, (cid) => { openClient(cid); v1271TabGo(cid, 'Medical'); }, cid, 300);
    const W = await page.evaluate(() => { const k = el('v1274Card'); const r = k && k.getBoundingClientRect(); return { k: !!k, r: r && r.right, w: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth,
      btn: k ? [...k.querySelectorAll('button')].every((b) => b.getBoundingClientRect().right <= document.documentElement.clientWidth + 1) : false }; });
    check('on a phone the MAR card fits the screen, its buttons too', W.k && W.r <= W.w + 1 && W.btn && W.sw <= W.w + 1, JSON.stringify(W));
    await run(page, (cid) => v1274MarOpen(cid), cid, 300);
    const M = await page.evaluate(() => { const p = el('v1274Prev'); const m = el('modal') || p.closest('.modal') || p.parentNode; return { pw: p.getBoundingClientRect().right, w: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, scroll: p.scrollWidth > p.clientWidth }; });
    check('…and the print window keeps the wide sheet inside its own scroll box', M.pw <= M.w + 1 && M.sw <= M.w + 1 && M.scroll, JSON.stringify(M));
    await ctx.close();
  });

  const own = errors.filter((e) => !/favicon|net::ERR|Failed to load resource/i.test(e));
  check('no page errors', own.length === 0, own.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
