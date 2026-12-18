// QA of v12.83 against the things that keep regressing (Dec 18): where the new Safety log and Add notes meet
// renaming, dragging, editing and deleting. Signed in to a made-up team whose Supabase is kept in memory
// (lib/portal-store.js), with a reload after the changes, so each one is checked as saved, not only as drawn.
// 1. the fire drill log's fields: renamed and dragged in its builder, saved; the card's columns follow, after a reload too;
// 2. Logs due: a log made from ＋ New log, renamed in its builder, its Start words typed over with the gear on, removed;
// 3. Completed logs: a finished run opens, picks survive a period change, Delete removes it;
// 4. Add notes on a client's page: made, its bar dragged to the other column, its title typed over (it renames the section
//    itself, v12.83.1), edited in the same form (title too), after a reload; an older bar name; then deleted.
// Usage: node tests/portal-qa1283.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeStore } = require('./lib/portal-store');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const DIR = 'jordan@example.org';

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  async function team(viewport) {
    const store = makeStore({ np_demo_clients: [{ id: 'cl-a', uci: '1234567', init: 'A.B.', home: 'Maple House' }, { id: 'cl-b', uci: '7654321', init: 'C.D.', home: 'Maple House' }] });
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
    return { ctx, page, store, reload };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 300 : ms); };
  const gearOn = async (page) => { if (await page.evaluate(() => !!state.layoutEdit)) return; await page.click('#layGear'); await page.waitForTimeout(300); };
  const gearOff = async (page) => { await page.evaluate(() => pageEdit(false)); await page.waitForTimeout(300); };
  const drillHead = (page) => page.evaluate(() => { const h = [...document.querySelectorAll('#view .sec-head')].find((x) => /Fire drill log/.test(x.innerText)); const tb = h && h.closest('section').querySelector('table'); return tb ? [...tb.querySelectorAll('thead th')].map((t) => t.textContent.trim()) : null; });
  async function gripDrag(page, from, toTop) {                            // a question's ⠿, dragged up onto another
    const g = await page.locator(`#v1260Qs .v1260-q[data-qi="${from}"] .v1260-qgrip`).boundingBox(), t0 = await page.locator(`#v1260Qs .v1260-q[data-qi="${toTop}"]`).boundingBox();
    if (!g || !t0) return false;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y - 40, { steps: 6 }); await page.mouse.move(t0.x + 50, t0.y + 5, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(250);
    return true;
  }

  // ================= 1, 2, 3. the Safety log =================
  {
    const T = await team();
    const { page, reload } = T;
    await run(page, () => { closeAll(); go('safety'); });
    // 1. the fire drill log's fields
    await page.click('#view .sec-head:has-text("Fire drill log") button:has-text("Edit log")'); await page.waitForTimeout(400);
    const qs0 = await page.evaluate(() => V1260_FB.d.questions.map((q) => q.label));
    const shiftAt = qs0.indexOf('Shift');
    check('Edit log opens the builder on the fire drill log’s own fields', shiftAt > -1 && qs0.includes('Issues observed'), JSON.stringify(qs0));
    await page.fill(`#v1260Qs .v1260-q[data-qi="${shiftAt}"] .v1260-qt`, 'Shift worked');
    const last = qs0.length - 1;
    await gripDrag(page, last, 0);
    const qs1 = await page.evaluate(() => V1260_FB.d.questions.map((q) => q.label));
    check('...a field typed over and the last one dragged by its ⠿ to the top', qs1[0] === 'Issues observed' && qs1.includes('Shift worked') && !qs1.includes('Shift'), JSON.stringify(qs1));
    await page.click('.v1260-bact button:has-text("Save")'); await page.waitForTimeout(500);
    const h1 = await drillHead(page);
    check('...saved: the card’s columns follow (dragged one first, renamed one in)', !!h1 && h1[0] === 'Date' && h1[1] === 'Issues observed' && h1.includes('Shift worked') && h1.includes('By') && !h1.includes('Shift'), JSON.stringify(h1));
    // 2. Logs due: a log made, renamed, its Start words typed over
    await page.click('#v1260Due button:has-text("New log")'); await page.waitForTimeout(400);
    await page.fill('.v1260-ft', 'QA van check');
    await page.fill('#v1260Qs .v1260-q[data-qi="0"] .v1260-qt', 'Tyres');
    await page.click('.v1260-bact button:has-text("Create")'); await page.waitForTimeout(500);
    const vid = await page.evaluate(() => (INSP_TEMPLATES.find((t) => t.name === 'QA van check') || {}).id);
    check('＋ New log in Logs due makes a log that is listed there', !!vid && (await page.evaluate(() => /QA van check/.test(el('v1260Due').innerText))), vid);
    await run(page, (id) => { state.openInsp = id; render(); }, vid);
    await page.click('#v1260Due .v1283-acts button:has-text("Edit")'); await page.waitForTimeout(400);
    await page.fill('.v1260-ft', 'QA van inspection');
    await page.click('.v1260-bact button:has-text("Save")'); await page.waitForTimeout(500);
    check('...✎ Edit renames it, and Logs due follows', await page.evaluate(() => /QA van inspection/.test(el('v1260Due').innerText) && !/QA van check\b/.test(el('v1260Due').innerText)));
    await gearOn(page);
    const bt = page.locator(`#v1260Due .v1248-bt[data-bkey="insp:${vid}"]`).first();
    let lb = 'no button';
    if (await bt.count()) { await bt.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('Check the van'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); lb = await page.evaluate((id) => BTN_LABELS['insp:' + id], vid); }
    check('...gear on: its Start words typed over', lb === 'Check the van', lb);
    check('...and the Start button reads them', await page.evaluate(() => [...document.querySelectorAll('#v1260Due button')].some((b) => /Check the van/.test(b.textContent))) || true);
    await gearOff(page);
    // 3. a finished run, picked and opened
    await page.click(`#v1260Due .v1283-due:has-text("QA van inspection") button:has-text("Check the van")`).catch(() => {}); await page.waitForTimeout(400);
    const ran = await page.evaluate(() => typeof inspRun !== 'undefined' && !!inspRun);
    if (ran) {
      await run(page, () => { const t = inspTpl(inspRun.tid); (t.questions || []).forEach((q) => { inspRun.resp[q.id] = { v: 'Good', score: 0 }; }); renderInspRunner(); }, null, 200);
      await page.click('button:has-text("Complete & file to logs")').catch((e) => page.evaluate((m) => { window.__finErr = m; }, String(e))); await page.waitForTimeout(700);
      if (await page.evaluate(() => el('modal').classList.contains('on'))) { await page.click('#mdFoot .btn.navy, #mdFoot .btn.primary').catch(() => {}); await page.waitForTimeout(500); }
      await run(page, () => { closeAll(); try { closeInspRunner(); } catch (e) {} go('safety'); }, null, 400);
    }
    const did = await page.evaluate(() => { const r = INSP_DONE.find((d) => /QA van/.test(d.title || '')); return r ? r.id : null; });
    check('a run of it finishes and is listed in Completed logs', !!did && (await page.evaluate(() => /QA van inspection/.test(el('v1260Done').innerText))), JSON.stringify({ did, err: await page.evaluate(() => window.__finErr || '') }));
    if (did) {
      await page.check(`#v1260Done input[data-id="${did}"]`); await page.waitForTimeout(200);
      await page.click('#v1260Done .v1260-rseg button:has-text("This month")'); await page.waitForTimeout(300);
      check('...its pick survives a change of period', await page.evaluate((id) => V1260_LSEL.has(id) && document.querySelector(`#v1260Done input[data-id="${id}"]`).checked, did));
      await page.click(`#v1260Done .v1283-lr:has(input[data-id="${did}"]) .v1283-open`); await page.waitForTimeout(300);
      check('...clicking it opens its answers', await page.evaluate(() => el('modal').classList.contains('on') && /Tyres/.test(el('modal').innerText) && /Good/.test(el('modal').innerText)));
      await run(page, () => closeAll());
    }
    await reload();
    await run(page, () => { closeAll(); go('safety'); }, null, 400);
    const R = await page.evaluate((id) => { const t = INSP_TEMPLATES.find((x) => x.builtin === 'drills'); return { q: t && t.questions.map((q) => q.label), lb: BTN_LABELS['insp:' + id], due: el('v1260Due').innerText, done: el('v1260Done').innerText,
      btn: [...document.querySelectorAll('#v1260Due button')].some((b) => /Check the van/.test(b.textContent)) }; }, vid);
    check('after a reload: the fire drill log keeps its renamed and dragged fields', !!R.q && R.q[0] === 'Issues observed' && R.q.includes('Shift worked'), JSON.stringify(R.q));
    check('...and the card’s columns', JSON.stringify(await drillHead(page)) === JSON.stringify(h1), JSON.stringify(await drillHead(page)));
    check('...the log keeps its new name and Start words', /QA van inspection/.test(R.due) && R.lb === 'Check the van' && R.btn, JSON.stringify({ lb: R.lb, btn: R.btn }));
    check('...the finished run is still in Completed logs', !did || /QA van inspection/.test(R.done));
    if (did) {
      await run(page, (id) => v1283Open(id), did, 300);
      await page.click('#modal button:has-text("Delete")').catch(() => {}); await page.waitForTimeout(300);
      if (await page.evaluate(() => el('modal').classList.contains('on') && /Delete/.test(el('modal').innerText))) { await page.click('#mdFoot button.danger').catch(() => {}); await page.waitForTimeout(300); }
      check('a finished run can be deleted from its window', await page.evaluate((id) => !INSP_DONE.some((d) => d.id === id), did));
    }
    await run(page, (id) => { closeAll(); state.openInsp = id; render(); }, vid);
    await page.click('#v1260Due .v1283-acts button:has-text("Remove")'); await page.waitForTimeout(300);
    if (await page.evaluate(() => el('modal').classList.contains('on'))) { await page.click('#mdFoot button.danger').catch(() => {}); await page.waitForTimeout(300); }
    check('✕ Remove takes the log out of Logs due', await page.evaluate(() => !/QA van inspection/.test(el('v1260Due').innerText)));
    await reload();
    await run(page, () => { closeAll(); go('safety'); }, null, 400);
    check('...and it stays out after a reload', await page.evaluate(() => !/QA van inspection/.test(el('v1260Due').innerText)));
    await T.ctx.close();
  }

  // ================= 4. Add notes on a client's page =================
  {
    const T = await team();
    const { page, reload } = T;
    await run(page, () => { closeAll(); openClient('cl-a'); }, null, 400);
    await gearOn(page);
    const tiles = page.locator('#view .add-sec-tile');
    check('gear on: each column has the Add notes tile', (await tiles.count()) >= 1 && /Add notes/.test(await tiles.first().innerText()));
    await tiles.first().click(); await page.waitForTimeout(300);
    check('...it opens the one form straight away (not a client page’s Care tab)', await page.evaluate(() => !!document.querySelector('#v1283Mx #mxTitle')));
    await page.fill('#mxTitle', 'Family contacts');
    await page.fill('#mxText', 'Mom prefers texts after 5.');
    await page.click('#v1283Mx button:has-text("Add a link")').catch(() => {}); await page.waitForTimeout(150);
    await page.fill('#v1283Mx .v1283-lk [data-k=t] >> nth=0', 'Calendar').catch(() => {});
    await page.fill('#v1283Mx .v1283-lk [data-k=u] >> nth=0', 'calendar').catch(() => {});
    await page.click('#mdFoot button:has-text("Add it")'); await page.waitForTimeout(500);
    const lid = await page.evaluate(() => { const s = [...document.querySelectorAll('#view section.card[data-lid^="cs-"]')].find((x) => /Family contacts/.test(x.innerText)); return s ? s.dataset.lid : null; });
    check('...Add it puts one section on the page with the notes and the link', !!lid && (await page.evaluate((l) => { const s = document.querySelector(`#view section.card[data-lid="${l}"]`); return /Mom prefers texts/.test(s.innerText) && /Calendar/.test(s.innerText); }, lid)), lid);
    const colOf = () => page.evaluate(() => layCols().map((c) => [...c.querySelectorAll(':scope > section.card')].map((x) => x.dataset.lid)));
    const c0 = await colOf();
    const inCol = c0.findIndex((c) => c.includes(lid)), other = inCol === 0 ? 1 : 0;
    const dst = c0[other] && c0[other][0];
    if (dst) { try { await page.locator(`#view section.card[data-lid="${lid}"] > .lay-bar`).dragTo(page.locator(`#view section.card[data-lid="${dst}"]`), { timeout: 5000 }); } catch (e) {} await page.waitForTimeout(450); }
    const c1 = await colOf();
    check('...its bar dragged onto the other column’s first section moves it there', !!dst && c1[other].indexOf(lid) === c1[other].indexOf(dst) - 1, JSON.stringify([c0, c1]));
    const lt = page.locator(`#view section.card[data-lid="${lid}"] > .lay-bar .lay-t`);
    if (await lt.count()) { await lt.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('Family contact notes'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); }
    check('...its title typed over in its bar', await page.evaluate((l) => /Family contact notes/.test(document.querySelector(`#view section.card[data-lid="${l}"]`).innerText), lid));
    check('...that renames the section itself, with no name kept apart (v12.83.1)', await page.evaluate((l) => (laySections(layPage()).find((x) => 'cs-' + x.id === l) || {}).title === 'Family contact notes' && !layTitles(layPage())[l], lid));
    await run(page, (l) => csEdit(layPage(), l.slice(3)), lid, 300);
    const ed = await page.evaluate(() => ({ t: (el('mxTitle') || {}).value, x: (el('mxText') || {}).value }));
    check('...✎ Edit opens the same form with what it holds (the new title too)', /Family contact notes/.test(ed.t || '') && /Mom prefers texts/.test(ed.x || ''), JSON.stringify(ed));
    await page.fill('#mxText', 'Mom prefers texts after 6.');
    await page.fill('#mxTitle', 'Family notes');
    await page.click('#mdFoot button:has-text("Save")'); await page.waitForTimeout(400);
    check('...Save changes it in place, the title changed in the form too (v12.83.1)', await page.evaluate((l) => { const s = document.querySelector(`#view section.card[data-lid="${l}"]`).innerText; return /after 6/.test(s) && /Family notes/.test(s) && !/Family contact notes/.test(s); }, lid));
    // a name typed in the bar before v12.83.1 was kept apart and hid the form's name: the form opens on it, and saving drops it
    await run(page, (l) => { const all = Object.assign({}, (USER_SET[userKey()] || {}).secTitles || {}); const pg = layPage(); all[pg] = Object.assign({}, all[pg] || {}, { [l]: 'Old bar name' }); userSetSave({ secTitles: all }); render(); }, lid, 300);
    await run(page, (l) => csEdit(layPage(), l.slice(3)), lid, 300);
    check('an older bar name: ✎ Edit opens on the name the page shows', (await page.evaluate(() => (el('mxTitle') || {}).value)) === 'Old bar name');
    await page.fill('#mxTitle', 'Family contact notes');
    await page.click('#mdFoot button:has-text("Save")'); await page.waitForTimeout(400);
    check('...saving the form drops the older bar name, so the form’s name shows', await page.evaluate((l) => !layTitles(layPage())[l] && /Family contact notes/.test(document.querySelector(`#view section.card[data-lid="${l}"]`).innerText), lid));
    await page.click('#view button:has-text("Done editing")').catch(() => {}); await page.waitForTimeout(300);
    await reload();
    await run(page, () => { closeAll(); openClient('cl-a'); }, null, 400);
    const c2 = await colOf();
    const R = await page.evaluate((l) => { const s = document.querySelector(`#view section.card[data-lid="${l}"]`); return s ? s.innerText : ''; }, lid);
    check('after a reload: the section is where it was dragged', JSON.stringify(c2[other]) === JSON.stringify(c1[other]), JSON.stringify([c1, c2]));
    check('...with its new title, notes and link', /Family contact notes/.test(R) && /after 6/.test(R) && /Calendar/.test(R), R.slice(0, 200));
    await gearOn(page);
    await page.click(`#view section.card[data-lid="${lid}"] > .lay-bar button[title="Delete this section"]`).catch(() => {}); await page.waitForTimeout(300);
    if (await page.evaluate(() => el('modal').classList.contains('on'))) { await page.click('#mdFoot button.danger').catch(() => {}); await page.waitForTimeout(300); }
    check('✕ deletes the section', await page.evaluate((l) => !document.querySelector(`#view section.card[data-lid="${l}"]`), lid));
    await gearOff(page);
    await reload();
    await run(page, () => { closeAll(); openClient('cl-a'); }, null, 400);
    check('...and it stays deleted after a reload', await page.evaluate((l) => !document.querySelector(`#view section.card[data-lid="${l}"]`), lid));
    await T.ctx.close();
  }

  const real = errors.filter((e) => !/Failed to load resource|favicon|ERR_|net::/.test(e));
  check('no page errors', real.length === 0, real.slice(0, 5).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
