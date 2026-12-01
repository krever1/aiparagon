// v12.53 tests for E-&-G-Home-Inc.html (#2, the care portal). Kaeser's Dec 1 notes:
// 1. the Calendar page (and Home, which shares its View bar) opens on All every time; the view is no longer saved;
// 2. Ask Spectrum's header has a ⋯ menu: Start a new chat (the last one stays in Past chats), View past chats,
//    Rename this chat and Delete this chat (asks first), in place of the New chat and Past chats buttons;
// 3. Ask's answers open a form itself: each blank form and report template in the snapshot has a token whose
//    button opens it ("Open the … directly from Documents: <binder> · <tab>" for a director), named where the
//    form really is (the SIR form is in Daily Logs binder · Fire Drills & Safety, not the old Health and safety
//    binder), and [go:report] is a File an Incident Report button that opens the report form.
// Usage: node tests/portal-v1253.test.js [baseline.html]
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

  // ---------------- 1. the calendar view starts on All ----------------
  {
    const { ctx, page } = await demo();
    const r = await page.evaluate(() => {
      const out = {};
      go('calendar'); out.first = calViewOf();
      calSetView('portal'); out.picked = calViewOf();
      out.saved = (USER_SET[userKey()] || {}).calView === undefined;
      render(); out.redraw = calViewOf();
      go('calendar'); out.sameAgain = calViewOf();                    // asking for the page you are on is not opening it
      go('tasks'); go('calendar'); out.back = calViewOf();
      calSetView('portal'); go('home'); out.home = calViewOf();
      calSetView('portal'); go('tasks'); out.away = calViewOf();
      return out;
    });
    check('Calendar opens on All', r.first === 'all', JSON.stringify(r));
    check('a view picked holds while you stay on the page', r.picked === 'portal' && r.redraw === 'portal' && r.sameAgain === 'portal', JSON.stringify(r));
    check('the view is no longer saved for the person', r.saved, JSON.stringify(r));
    check('coming back to Calendar opens on All again', r.back === 'all', JSON.stringify(r));
    check('Home (same View bar) opens on All too', r.home === 'all', JSON.stringify(r));
    await ctx.close();
  }

  // ---------------- 2. the Ask Spectrum ⋯ menu ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { if (!el('askPanel').classList.contains('on')) toggleAsk(); });
    await page.waitForTimeout(200);
    const hdr = await page.evaluate(() => ({
      btns: [...document.querySelectorAll('#askPanel .ask-acts button')].map((b) => b.getAttribute('aria-label') || b.title || b.textContent.trim()),
      dots: (el('askMenuBtn') || {}).textContent
    }));
    check('the header has ⋯, expand and close, in that order', hdr.btns.join('|') === 'More options|Expand or shrink the assistant|Close the assistant' && hdr.dots === '⋯', JSON.stringify(hdr));
    const items = async () => {
      await page.click('#askMenuBtn'); await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const p = el('rmPop'); if (!p) return null;
        const b = p.getBoundingClientRect(), a = el('askPanel').getBoundingClientRect();
        const top = document.elementFromPoint(b.left + 20, b.top + 20);
        return { items: [...p.querySelectorAll('button')].map((x) => x.textContent.trim()), onTop: !!(top && top.closest('#rmPop')), inView: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, nearPanel: b.top >= a.top };
      });
      return r;
    };
    let m = await items();
    check('a fresh chat: Start a new chat and View past chats', !!m && m.items.join('|').replace(/[✎↺]/g, '').replace(/\s+/g, ' ').trim() === 'Start a new chat View past chats' || (m && m.items.length === 2 && /Start a new chat/.test(m.items[0]) && /View past chats/.test(m.items[1])), JSON.stringify(m));
    check('the menu shows above the panel, on screen', !!m && m.onTop && m.inView, JSON.stringify(m));
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    check('Esc closes the menu and leaves Ask open', await page.evaluate(() => !el('rmPop') && el('askPanel').classList.contains('on')));

    // ask something, so there is a chat
    await page.fill('#askInput', 'What is on the schedule this week?'); await page.press('#askInput', 'Enter'); await page.waitForTimeout(900);
    m = await items();
    check('with a chat: rename and delete it too', !!m && m.items.length === 4 && /Rename this chat/.test(m.items[2]) && /Delete this chat/.test(m.items[3]) && /View past chats \(1\)/.test(m.items[1]), JSON.stringify(m));
    await page.click('#rmPop button:has-text("Rename this chat")'); await page.waitForTimeout(200);
    const rn = await page.evaluate(() => ({ val: (el('askRnIn') || {}).value, focus: document.activeElement && document.activeElement.id }));
    check('Rename opens with the chat\'s name, ready to type', rn.val === 'What is on the schedule this week?' && rn.focus === 'askRnIn', JSON.stringify(rn));
    await page.fill('#askRnIn', '   '); await page.press('#askRnIn', 'Enter'); await page.waitForTimeout(150);
    check('a blank name is refused', await page.evaluate(() => !!el('askRnIn') && ASK_CUR.title === 'What is on the schedule this week?'));
    await page.fill('#askRnIn', 'This week'); await page.press('#askRnIn', 'Enter'); await page.waitForTimeout(150);
    const rs = await page.evaluate(() => ({ box: !!el('askRnIn'), cur: ASK_CUR && ASK_CUR.title, first: ASK_CHATS[0] && ASK_CHATS[0].title, open: el('modal').classList.contains('on') }));
    check('Rename saves the new name', !rs.open && rs.cur === 'This week' && rs.first === 'This week', JSON.stringify(rs));

    // a new chat keeps the last one
    m = await items();
    await page.click('#rmPop button:has-text("Start a new chat")'); await page.waitForTimeout(250);
    const nw = await page.evaluate(() => ({ cur: ASK_CUR, mine: document.querySelectorAll('#askLog .msg.me').length, kept: ASK_CHATS.filter((c) => c.msgs.length).map((c) => c.title), toast: [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | ') }));
    check('Start a new chat clears the log and keeps the last chat in Past chats', nw.cur === null && nw.mine === 0 && nw.kept.join('|') === 'This week', JSON.stringify(nw));
    check('...and says so', /The last one is saved in Past chats/.test(nw.toast), nw.toast);
    await page.click('#askMenuBtn'); await page.waitForTimeout(150);
    await page.click('#rmPop button:has-text("View past chats")'); await page.waitForTimeout(250);
    const past = await page.evaluate(() => (el('mdBody') || {}).innerText || '');
    check('View past chats lists it by its new name', /This week/.test(past), past.slice(0, 160));
    await page.evaluate(() => closeAll());

    // delete the chat on screen
    await page.evaluate(() => askOpen(ASK_CHATS[0].id)); await page.waitForTimeout(200);
    await page.click('#askMenuBtn'); await page.waitForTimeout(150);
    await page.click('#rmPop button:has-text("Delete this chat")'); await page.waitForTimeout(250);
    const ask1 = await page.evaluate(() => ({ title: (el('mdTitle') || document.querySelector('#modal h3') || {}).textContent || '', still: ASK_CHATS.filter((c) => c.msgs.length).length }));
    check('Delete asks first, and nothing is gone yet', /Delete this chat\?/.test(ask1.title) && ask1.still === 1, JSON.stringify(ask1));
    await page.click('#modal button:has-text("Delete")'); await page.waitForTimeout(250);
    const del = await page.evaluate(() => ({ left: ASK_CHATS.filter((c) => c.msgs.length).length, cur: ASK_CUR, mine: document.querySelectorAll('#askLog .msg.me').length }));
    check('...then the chat goes, and a fresh one starts', del.left === 0 && del.cur === null && del.mine === 0, JSON.stringify(del));
    await ctx.close();
  }

  // ---------------- 3. links that open the form itself ----------------
  {
    const { ctx, page } = await demo();
    const snap = await page.evaluate(() => askOut(askContext(true)));
    const sirLine = (snap.split('\n').find((l) => /Special Incident Report \(SIR\) Form \[open:/.test(l)) || '');
    check('the snapshot lists the SIR form where it really is, with a token', /Daily Logs binder · Fire Drills & Safety \/ Forms: Special Incident Report \(SIR\) Form \[open:frm-x[a-z0-9]+\]/.test(sirLine), sirLine);
    check('...and no longer names the old Health and safety binder for forms', !/Health and safety \/ Forms/.test(snap));
    const tplLine = snap.split('\n').find((l) => /Special incident report \(ACRC 552x\)/.test(l)) || '';
    check('the SIR report template carries a token too, with its place', /\[open:tpl-tp2\]/.test(tplLine) && /Agency binder · SIR/.test(tplLine), tplLine);
    check('the snapshot tells the assistant about [go:report]', /\[go:report\]/.test(snap) && /File an Incident Report/.test(snap));
    const tok = (sirLine.match(/\[open:(frm-x[a-z0-9]+)\]/) || [])[1];
    const again = await page.evaluate(() => askOut(askContext(true)));
    check('a form\'s token is the same on every question', again.includes('[open:' + tok + ']'));

    const reply = 'To file a fall incident:\n[go:report]\nOr open the SIR form directly:\n[open:' + tok + ']\n[open:tpl-tp2]\n[go:incidents]';
    await page.evaluate(() => { if (!el('askPanel').classList.contains('on')) toggleAsk(); });
    const b = await page.evaluate((t) => { el('askLog').insertAdjacentHTML('beforeend', `<div class="msg bot" id="t53">${askLink(t)}</div>`); return [...el('t53').querySelectorAll('button')].map((x) => x.textContent.trim()); }, reply);
    check('[go:report] is a File an Incident Report button', b[0] === 'File an Incident Report', JSON.stringify(b));
    check('the SIR form\'s button opens it straight from where it is', b[1] === 'Open the Special Incident Report (SIR) Form directly from Documents: Daily Logs binder · Fire Drills & Safety', JSON.stringify(b));
    check('the SIR template\'s button names its place', b[2] === 'Open the Special incident report (ACRC 552x) directly from Documents: Agency binder · SIR', JSON.stringify(b));
    check('Go to Incidents stays for lists of incidents', b[3] === 'Go to Incidents', JSON.stringify(b));
    const fit = await page.evaluate(() => [...el('t53').querySelectorAll('button')].map((x) => ({ t: x.textContent.trim().slice(0, 30), over: x.scrollHeight - x.clientHeight, out: x.getBoundingClientRect().right - el('t53').getBoundingClientRect().right })));
    check('each answer button holds its whole label inside it, within the message', fit.every((x) => x.over <= 1 && x.out <= 1), JSON.stringify(fit));

    await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
    await page.click('#t53 button:has-text("Open the Special Incident Report (SIR) Form")'); await page.waitForTimeout(250);
    const op = await page.evaluate(() => window.__opened.slice());
    check('clicking it opens the SIR form itself, not the Documents page', op.length === 1 && /acrc_552x_special_incident_report\.doc/.test(op[0]), JSON.stringify(op));
    await page.click('#t53 button:has-text("Open the Special incident report (ACRC 552x)")'); await page.waitForTimeout(400);
    const fill = await page.evaluate(() => ({ title: ((el('mdTitle') || {}).textContent || '') + ' ' + ((el('formFull') || {}).innerText || '').slice(0, 120), full: !!el('formFull') || !!document.querySelector('#modal.on') }));
    check('the template\'s button opens it to be filled in', fill.full && /Special incident report/i.test(fill.title), JSON.stringify(fill));
    await page.evaluate(() => { closeAll(); const f = el('formFull'); if (f) f.remove(); });
    await page.click('#t53 button:has-text("File an Incident Report")'); await page.waitForTimeout(300);
    const rep = await page.evaluate(() => ({ title: (el('mdTitle') || {}).textContent || '', type: !!el('icType'), ask: el('askPanel').classList.contains('on') }));
    check('File an Incident Report opens the report form (Ask stays open on a computer)', /Report an incident/.test(rep.title) && rep.type && rep.ask, JSON.stringify(rep));
    await page.evaluate(() => closeAll());

    const bad = await page.evaluate(() => askLink('[open:frm-xnope] [open:tpl-nope]'));
    check('a token that matches nothing makes no button', !/<button/.test(bad), bad);
    await ctx.close();
  }

  // staff: no Documents page, so the button just opens the form; family: no form or report buttons
  {
    const { ctx, page } = await demo('staff');
    const snap = await page.evaluate(() => askOut(askContext(true)));
    const tok = (snap.match(/Special Incident Report \(SIR\) Form \[open:(frm-x[a-z0-9]+)\]/) || [])[1];
    const b = await page.evaluate((t) => { const d = document.createElement('div'); d.innerHTML = askLink(`[open:${t}] [go:report]`); return [...d.querySelectorAll('button')].map((x) => x.textContent.trim()); }, tok);
    check('staff: the form\'s button just opens it, and they can file a report', b[0] === 'Open the Special Incident Report (SIR) Form' && b[1] === 'File an Incident Report', JSON.stringify(b));
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('family');
    const r = await page.evaluate(() => { const s = askOut(askContext(true)); const d = document.createElement('div'); d.innerHTML = askLink('[go:report] [open:tpl-tp2]'); return { report: /\[go:report\]/.test(s), forms: /\[open:frm-/.test(s), btns: d.querySelectorAll('button').length }; });
    check('family: no form tokens, no report or template buttons', !r.report && !r.forms && r.btns === 0, JSON.stringify(r));
    await ctx.close();
  }

  // a phone: the report form opens with Ask out of the way
  {
    const { ctx, page } = await demo(null, { width: 390, height: 844 });
    await page.evaluate(() => { if (!el('askPanel').classList.contains('on')) toggleAsk(); askReportIncident(); });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ ask: el('askPanel').classList.contains('on'), form: !!el('icType') }));
    check('phone: File an Incident Report closes Ask and opens the form', !r.ask && r.form, JSON.stringify(r));
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
