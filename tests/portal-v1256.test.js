// v12.56 tests for E-&-G-Home-Inc.html (#2, the care portal): the Binder Shelf (Erica's Templates design, v1.3.5),
// in the portal's colours, on Templates and Documents.
// Templates: a shelf of binder cards, then every template in one table (status, where completed copies file, Fill out,
// a box to pick rows and move them together); a binder opens on its own page (its subfolders as folder cards, then its
// templates), a subfolder the same way, with a crumb back; search; an In progress tab for forms started and not signed.
// Documents: the team binders on the same shelf; a binder opens on its own page (its tabs as folder cards, every
// document in it, its resources), a tab the same way. The fill-in form says its three steps.
// Usage: node tests/portal-v1256.test.js [baseline.html]
const H = require('./lib/portal-harness');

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
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 900 }, bucket: errors });
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const has = (page) => page.evaluate(() => typeof v1256TplGo === 'function');
  const modal = (page) => page.evaluate(() => ({ on: el('modal').classList.contains('on'), t: el('mdTitle').textContent.trim(), b: el('modal').innerText }));
  const toast = (page) => page.evaluate(() => (el('toastTxt') || {}).textContent || '');
  const wide = (page) => page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const shelf = (page) => page.evaluate(() => [...document.querySelectorAll('#view .v1256-shelf .v1256-bc')].map((c) => ({ n: c.querySelector('h3').textContent.trim(), meta: c.querySelector('.v1256-bc-f span').textContent, b: c.dataset.binder || c.dataset.binderRow || '' })));
  const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#view #v1256Rows .v1256-tr')].map((r) => ({ k: r.dataset.k, n: r.querySelector('.row-copy strong').textContent.trim(),
    st: (r.querySelector('.v1256-st .pill') || {}).textContent || '', to: (r.querySelector('.v1256-to') || {}).textContent || '', act: (r.querySelector('.v1256-act .btn') || {}).textContent || '', badge: (r.querySelector('.v1247-b') || {}).textContent || '' })));

  // ---------------- 1. Templates: the shelf, then every template ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('forms'); }); await page.waitForTimeout(300);
    const ok = await has(page);
    const sh = await shelf(page);
    check('Templates opens on a shelf of binder cards: Agency, Medical, Daily Logs, Behavioral, Facility (v12.71), then Other templates', sh.map((x) => x.n).join('|') === 'Agency binder|Medical binder|Daily Logs binder|Behavioral binder|Facility binder|Other templates', JSON.stringify(sh.map((x) => x.n)));
    const R = ok ? await rows(page) : [];
    const want = ok ? await page.evaluate(() => v1256TplRows().length) : -1;
    check('below it, All templates lists every template in one table (the binders, their subfolders and the rest)', R.length > 50 && R.length === want, R.length + ' of ' + want);
    const counts = ok ? await page.evaluate(() => binderKeys().map((b) => [b, v1256TplRows().filter((r) => r.b === b).length, subsOf(b).length])) : [];
    check('each binder card says how many templates and folders it holds', counts.length === 5 && counts.every(([b, n, f]) => { const c = sh.find((x) => x.b === b); return c && c.meta === `${n} template${n === 1 ? '' : 's'} · ${f} folder${f === 1 ? '' : 's'}`; }), JSON.stringify({ counts, sh }));
    const head = await page.evaluate(() => [...document.querySelectorAll('#view .v1256-th span')].map((s) => s.textContent.trim()).filter(Boolean));
    check('the table’s columns: Template, Status, Completed copies file to', head.join('|') === 'Template|Status|Completed copies file to', head.join('|'));
    const face = R.find((r) => r.n === 'Face sheet'), pdf = R.find((r) => r.n === 'Weekly Staff Schedule');
    check('a template made in the portal: FORM, Ready, files to its binder and tab, and Fill out', face && face.badge === 'FORM' && face.st === 'Ready' && face.to === 'Agency binder / Face Sheet' && face.act === 'Fill out', JSON.stringify(face));
    check('a plain PDF from the library: PDF, Print and file, and Open', pdf && pdf.badge === 'PDF' && pdf.st === 'Print and file' && pdf.act === 'Open', JSON.stringify(pdf));
    // an uploaded form with no boxes yet needs setting up
    if (ok) await page.evaluate(() => { TEMPLATES5.push({ id: 'qa-setup', name: 'QA uploaded blank', fields: [], dest: 'Facility', sub: 'Fire Drills & Safety', overlay: { kind: 'pdf', file: 'blank.pdf', pages: [{ w: 612, h: 792 }] } }); render(); });
    const ns = ok ? (await rows(page)).find((r) => r.n === 'QA uploaded blank') : null;
    check('an uploaded form with no boxes yet: Needs setup, and Set up fields', ns && ns.st === 'Needs setup' && ns.act === 'Set up fields' && ns.badge === 'PDF', JSON.stringify(ns));
    if (ok) { await page.click('#view .v1256-tr[data-k="t:qa-setup"] .v1256-act .btn'); await page.waitForTimeout(400); }
    check('Set up fields opens it in the uploaded form editor', (await modal(page)).on && !!(await page.evaluate(() => document.querySelector('#modal .ov-stage, #modal .ov-ed, #modal [class*="ov-"]'))));
    await page.evaluate(() => { closeAll(); const i = TEMPLATES5.findIndex((t) => t.id === 'qa-setup'); if (i > -1) TEMPLATES5.splice(i, 1); render(); });
    // Fill out, with the three steps
    await page.click('#view .v1256-tr[data-k="t:' + (ok ? await page.evaluate(() => (TEMPLATES5.find((t) => t.name === 'Face sheet') || {}).id) : 'x') + '"] .v1256-act .btn').catch(() => {});
    await page.waitForTimeout(400);
    const fm = await modal(page);
    const steps = await page.evaluate(() => [...document.querySelectorAll('#modal .v1256-steps li')].map((l) => l.textContent.replace(/\s+/g, ' ').trim() + (l.classList.contains('on') ? '*' : '')));
    check('Fill out opens the portal’s own fill-in form, its three steps along the top (1 Fill out, 2 Sign, 3 Save to Documents)', fm.on && /Face sheet/.test(fm.t) && steps.join('|') === '1 Fill out*|2 Sign|3 Save to Documents' && /Save draft/.test(fm.b) && /Sign and finalize/.test(fm.b), JSON.stringify({ t: fm.t, steps }));
    await page.evaluate(() => closeAll());
    check('other windows have no steps', await page.evaluate(() => { openModal('QA', '<p>x</p>', '<button class="btn">Close</button>'); const n = document.querySelectorAll('#modal .v1256-steps').length; closeAll(); return n === 0; }));
    // search
    await page.fill('#v1256Q', 'vital'); await page.waitForTimeout(200);
    const sr = await rows(page);
    check('search narrows the table as you type, and keeps the cursor in the box', sr.length >= 1 && sr.every((r) => /vital/i.test(r.n + r.to)) && await page.evaluate(() => document.activeElement && document.activeElement.id === 'v1256Q'), JSON.stringify(sr.map((r) => r.n)));
    check('...and says how many it found', /^\d+ templates?$/.test(await page.evaluate(() => el('v1256Cnt').textContent)) && (await page.evaluate(() => el('v1256Cnt').textContent)).startsWith(String(sr.length)));
    await page.fill('#v1256Q', 'zzqx'); await page.waitForTimeout(150);
    check('nothing found says so', /No template matches “zzqx”/.test(await page.evaluate(() => el('v1256Rows').innerText)));
    await page.fill('#v1256Q', ''); await page.waitForTimeout(150);

    // ---------------- 2. a binder's own page, and a subfolder's ----------------
    await page.click('#view .v1256-bc[data-binder="Facility"] .v1256-open').catch(() => {}); await page.waitForTimeout(300);
    const bp = await page.evaluate(() => ({ h1: document.querySelector('#view h1').textContent, crumb: ((document.querySelector('#view .v1256-crumb') || {}).innerText || '').replace(/\s+/g, ' '),
      folders: [...document.querySelectorAll('#view .v1256-fc:not(.v1256-fadd) .v1256-fc-c b')].map((b) => b.textContent.trim()), tabs: subsOf('Facility'),
      rows: [...document.querySelectorAll('#v1256Rows .v1256-tr')].map((r) => tplRowPlace(r.dataset.k).b), gear: !!el('layGear') }));
    check('a binder opens on its own page: the crumb, its name, its tabs as folder cards (Folder), then its templates only', bp.h1 === 'Facility binder' && bp.crumb === 'All template binders › Facility binder' && bp.folders.join('|') === bp.tabs.join('|') && bp.rows.length >= 2 && bp.rows.every((b) => b === 'Facility'), JSON.stringify(bp).slice(0, 300));
    check('the binder page keeps the Customize layout gear in its header', bp.gear);
    const fc = await page.evaluate(() => [...document.querySelectorAll('#view .v1256-fc:not(.v1256-fadd)')].map((f) => f.querySelector('.v1256-fc-n').textContent.trim()));
    check('each folder card says Folder and how many templates', fc.length && fc.every((t) => /^Folder (\d+ templates?|No templates yet)$/.test(t)), JSON.stringify(fc.slice(0, 4)));
    // the keyboard opens a folder card
    await page.focus('#view .v1256-fc:has-text("Fire Drills & Safety")'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const fp = await page.evaluate(() => ({ loc: state.tplLoc, h1: document.querySelector('#view h1').textContent, crumb: document.querySelector('#view .v1256-crumb').innerText.replace(/\s+/g, ' '), rows: [...document.querySelectorAll('#v1256Rows .v1256-tr')].map((r) => tplRowPlace(r.dataset.k).sub) }));
    check('a folder card opens on Enter: that subfolder’s page, with only its forms and the crumb back', fp.loc && fp.loc.sub === 'Fire Drills & Safety' && fp.h1 === 'Fire Drills & Safety' && fp.crumb === 'All template binders › Facility binder › Fire Drills & Safety' && fp.rows.length && fp.rows.every((s) => s === 'Fire Drills & Safety'), JSON.stringify(fp));
    await page.click('#view .v1256-crumb button:has-text("Facility binder")'); await page.waitForTimeout(250);
    check('the crumb goes back to the binder', await page.evaluate(() => state.tplLoc && state.tplLoc.b === 'Facility' && !state.tplLoc.sub));
    await page.evaluate(() => go('home')); await page.waitForTimeout(100); await page.evaluate(() => go('forms')); await page.waitForTimeout(250);
    check('the sidebar opens Templates at the shelf again', await page.evaluate(() => !state.tplLoc && !!document.querySelector('#view .v1256-shelf')));
    // Other templates
    await page.click('#view .v1256-bc.v1256-other .v1256-open').catch(() => {}); await page.waitForTimeout(250);
    const ot = await page.evaluate(() => ({ h1: document.querySelector('#view h1').textContent, n: document.querySelectorAll('#v1256Rows .v1256-tr').length, want: v1256TplRows().filter((r) => !r.b).length }));
    check('Other templates opens the forms that file outside the binders', ot.h1 === 'Other templates' && ot.n === ot.want && ot.n > 0, JSON.stringify(ot));
    await page.evaluate(() => v1256TplGo('')).catch(() => {}); await page.waitForTimeout(200);

    // ---------------- 3. pick several and move them together ----------------
    const ids = ok ? await page.evaluate(() => TEMPLATES5.filter((t) => ['Face sheet', 'Insurance information'].includes(t.name)).map((t) => 't:' + t.id)) : [];
    for (const k of ids) await page.check(`#view .v1256-tr[data-k="${k}"] .v1256-ck`).catch(() => {});
    await page.waitForTimeout(150);
    check('picking rows shows how many are picked, with Move to and Clear', /2 templates picked/.test(await page.evaluate(() => (el('v1256Bar') || {}).innerText || '')));
    await page.click('#v1256Bar button:has-text("Move to")').catch(() => {}); await page.waitForTimeout(250);
    check('Move to… opens one window for both', /^Move to/.test((await modal(page)).t) && /2 templates/.test((await modal(page)).b));
    await page.selectOption('#fpBinder', 'Medical').catch(() => {}); await page.waitForTimeout(150); await page.selectOption('#fpSub', 'Dental').catch(() => {});
    await page.click('#mdFoot button:has-text("Move")').catch(() => {}); await page.waitForTimeout(400);
    const mv = await page.evaluate((ids) => ids.map((k) => tplRowPlace(k)), ids);
    check('both move to Medical binder / Dental, and it says so once', mv.length === 2 && mv.every((p) => p.b === 'Medical' && p.sub === 'Dental') && /^Moved 2 templates to Medical binder \/ Dental\.$/.test(await toast(page)), JSON.stringify(mv) + ' ' + await toast(page));
    check('...and nothing stays picked', await page.evaluate(() => typeof V1256_SEL !== 'undefined' && V1256_SEL.size === 0 && !document.querySelector('#view .v1256-ck:checked')));
    await ctx.close();
  }

  // ---------------- 4. In progress ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('forms'); }); await page.waitForTimeout(250);
    await page.click('#view .v1256-tabs button:has-text("In progress")').catch(() => {}); await page.waitForTimeout(250);
    check('In progress with nothing started says how to start one, with Browse templates', /Nothing in progress/.test(await page.evaluate(() => el('view').innerText)) && await page.locator('#view button:has-text("Browse templates")').count() === 1);
    const c = await page.evaluate(() => { const cl = visibleClients()[0], t = TEMPLATES5.find((x) => x.name === 'Face sheet'); tplStartFor('client', cl.id, t.id); closeAll(); return cl.uci; });
    await page.evaluate(() => { go('forms'); state.tplTab = 'prog'; render(); }); await page.waitForTimeout(250);
    const pr = await page.evaluate(() => ({ tab: document.querySelector('#view .v1256-tabs button.active').textContent, h1: document.querySelector('#view h1').textContent, rows: [...document.querySelectorAll('#view .v1256-pr')].map((r) => r.innerText.replace(/\s+/g, ' ')) }));
    check('a form started from a template shows under In progress, with the count on the tab', pr.tab === 'In progress · 1' && pr.h1 === 'In progress' && pr.rows.length === 1 && /Face sheet/.test(pr.rows[0]) && pr.rows[0].includes(c + '’s file') && /In progress/.test(pr.rows[0]) && /Resume/.test(pr.rows[0]), JSON.stringify(pr));
    await page.click('#view .v1256-pr .v1256-act .btn'); await page.waitForTimeout(400);
    check('Resume opens it to carry on filling it in', (await modal(page)).on && /Face sheet/.test((await modal(page)).t), (await modal(page)).t);
    await page.evaluate(() => closeAll());
    await page.click('#view .v1256-pr .rm-dot'); await page.waitForTimeout(120); await page.click('#rmPop button:has-text("Open where it is filed")'); await page.waitForTimeout(300);
    check('Open where it is filed opens that client’s binders on Documents', await page.evaluate(() => state.view === 'templates' && state.docFocus && state.docFocus.k === 'client'));
    await page.evaluate(() => { go('forms'); state.tplTab = 'prog'; render(); }); await page.waitForTimeout(250);
    await page.click('#view .v1256-pr .rm-dot'); await page.waitForTimeout(120); await page.click('#rmPop button:has-text("Delete draft")'); await page.waitForTimeout(250);
    await page.evaluate(() => { const b = [...document.querySelectorAll('#mdFoot button')].reverse().find((x) => /delete/i.test(x.textContent)); if (b) b.click(); }); await page.waitForTimeout(300);
    check('Delete draft asks, then takes it out of the client’s file and the list', await page.evaluate(() => !document.querySelector('#view .v1256-pr') && !Object.values(FILED_DOCS).some((f) => f.status !== 'final' && f.name === 'Face sheet')));
    const signed = await page.evaluate(() => { const fid = 'qa-final'; FILED_DOCS[fid] = { id: fid, name: 'QA signed', file: 'QA signed.pdf', status: 'final', refs: [{ b: 'Agency', n: 'QA signed.pdf' }], binder: 'Agency', by: 'QA', at: 'now', date: T }; render(); return !document.querySelector('#view .v1256-pr'); });
    check('a signed copy is not in progress', signed);
    await ctx.close();
  }

  // ---------------- 5. Documents: the same shelf, a binder's page and a tab's ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('templates'); }); await page.waitForTimeout(300);
    const sh = (await shelf(page)).filter((x) => x.b);   // v12.57: client and staff binders are cards too
    check('Documents: the facility binder sits on the shelf, saying its files and folders (v12.71: the others are each client’s)', sh.length === 1 && sh.map((x) => x.b).join('|') === 'Facility' && sh.every((x) => /^\d+ files? · \d+ folders?$/.test(x.meta)), JSON.stringify(sh));
    check('Client binders first, then the Facility binder, Recent documents and Staff binders (v12.71)', await page.evaluate(() => { const t = el('view').innerText, i = (w) => t.indexOf(w); return i('Client binders') > -1 && i('Client binders') < i('Facility binder') && i('Facility binder') < i('Recent documents') && i('Recent documents') < i('Staff binders'); }));
    if (await has(page)) await page.evaluate(() => { (COMPLETED.Facility = COMPLETED.Facility || []).unshift({ n: 'qa-dental-visit.pdf', sub: 'Uploaded by QA', sb: 'Licensing', at: T }); render(); });
    await page.click('#view [data-binder-row="Facility"] .v1256-open').catch(() => {}); await page.waitForTimeout(300);
    const bp = await page.evaluate(() => ({ h1: document.querySelector('#view h1').textContent.trim(), crumb: ((document.querySelector('#view .v1256-crumb') || {}).innerText || '').replace(/\s+/g, ' '),
      tabs: [...document.querySelectorAll('#view .v1256-fc:not(.v1256-fadd) .v1256-fc-c b')].map((b) => b.textContent.trim()), want: topFolders('Facility'),
      tag: (document.querySelector('#view .v1256-fc .v1256-tag') || {}).textContent, doc: ([...document.querySelectorAll('#view .comp-line')].find((r) => /qa-dental-visit/.test(r.innerText)) || {}).innerText || '',
      sec: [...document.querySelectorAll('#view .card-h h2')].map((h) => h.textContent), add: !!document.querySelector('#view .page-h .btn.navy'), gear: !!el('layGear') }));
    check('a binder opens on its own page: All binders › the binder, its name, its folders as folder cards (Folder)', bp.h1 === 'Facility binder' && bp.crumb === 'All binders › Facility binder' && bp.tabs.join('|') === bp.want.join('|') && bp.tag === 'Folder', JSON.stringify(bp).slice(0, 900));
    check('...then every document in it, each saying its tab', /Licensing · Uploaded by QA/.test(bp.doc.replace(/\s+/g, ' ')), bp.doc);
    check('...its resources (v12.62: no Forms that file here), with Add a document and the gear in its header', bp.sec.includes('Documents in this binder') && bp.sec.includes('Resources and guidelines') && !bp.sec.includes('Forms that file here') && bp.add && bp.gear, JSON.stringify(bp.sec));
    await page.click('#view .v1256-fc:has-text("Licensing")'); await page.waitForTimeout(300);
    const tp = await page.evaluate(() => ({ h1: document.querySelector('#view h1').textContent.trim(), crumb: document.querySelector('#view .v1256-crumb').innerText.replace(/\s+/g, ' '), docs: [...document.querySelectorAll('#view .comp-line .row-copy strong')].map((b) => b.textContent.trim()) }));
    check('a tab opens on its own page with only its documents and the crumb back', tp.h1 === 'Licensing' && tp.crumb === 'All binders › Facility binder › Licensing' && tp.docs.length === 1 && /qa-dental-visit/.test(tp.docs[0]), JSON.stringify(tp));
    await page.click('#view .v1256-crumb button:has-text("All binders")'); await page.waitForTimeout(250);
    check('All binders goes back to the shelf', await page.evaluate(() => !state.openBinder && !!document.querySelector('#view .v1256-dshelf')));
    await page.click('#view [data-binder-row="Facility"] .v1256-open'); await page.waitForTimeout(250);
    await page.evaluate(() => go('home')); await page.evaluate(() => go('templates')); await page.waitForTimeout(250);
    check('the sidebar opens Documents at the shelf again', await page.evaluate(() => !state.openBinder && !!document.querySelector('#view .v1256-dshelf')));
    // edit mode: tabs can be dragged to reorder, binders too
    await page.evaluate(() => { pageEdit(true); state.openBinder = 'Facility'; render(); }); await page.waitForTimeout(250);
    check('editing: a tab card can be dragged (⠿) to reorder, and Add a tab is there', await page.evaluate(() => { const c = document.querySelectorAll('#view .v1256-fc[draggable="true"][data-sub]'); return c.length === subsOf('Facility').length && !!document.querySelector('#view .v1256-fc[data-sub] .v1247-h') && !!document.querySelector('#view .v1256-fadd.tab-add'); }));
    await page.evaluate(() => { state.openBinder = ''; render(); }); await page.waitForTimeout(200);
    check('editing: binder cards can be dragged to reorder', await page.evaluate(() => document.querySelectorAll('#view .v1256-bc[draggable="true"][data-bkey]').length === v1271TeamKeys().length));
    await page.evaluate(() => pageEdit(false));
    await ctx.close();
  }

  // ---------------- 6. a phone, and staff ----------------
  {
    const { ctx, page } = await demo(null, { width: 390, height: 844 });
    const spots = [['Templates', () => { closeAll(); go('forms'); }], ['a template binder', () => v1256TplGo('Facility', '')], ['a subfolder', () => v1256TplGo('Facility', 'Fire Drills & Safety')], ['In progress', () => { go('forms'); v1256TplTab('prog'); }],
      ['Documents', () => { closeAll(); go('templates'); }], ['a document binder', () => v1256DocGo('Facility')], ['a tab', () => v1256DocGo('Facility', 'Licensing')]];
    const bad = [];
    for (const [n, fn] of spots) { const ok = await page.evaluate(fn).then(() => true, () => false); await page.waitForTimeout(200); if (!ok || !(await wide(page))) bad.push(n); }
    check('390px: no page scrolls sideways (Templates, a binder, a subfolder, In progress, Documents, a binder, a tab)', !bad.length, bad.join(', '));
    await page.evaluate(() => { go('forms'); }); await page.waitForTimeout(200);
    const ph = await page.evaluate(() => { const r = document.querySelector('#view .v1256-tr'); return { th: getComputedStyle(document.querySelector('#view .v1256-th')).display, act: r && r.querySelector('.v1256-act').getBoundingClientRect().right <= innerWidth, cards: [...document.querySelectorAll('#view .v1256-bc')].every((c) => c.getBoundingClientRect().right <= innerWidth + 1) }; });
    check('390px: the column heads hide, each row keeps its Fill out on screen, the cards stack', ph.th === 'none' && ph.act && ph.cards, JSON.stringify(ph));
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('staff');
    await page.evaluate(() => { closeAll(); go('forms'); }); await page.waitForTimeout(250);
    check('staff: Templates and Documents stay the director’s pages, as before', await page.evaluate(() => state.view !== 'forms' && !document.querySelector('#view .v1256-shelf')));
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
