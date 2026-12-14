// v171 tests for new-aiparagon-dashboard.html (#1): Erica's notes on the Meeting Intelligence video v9 (Dec 14).
// 1. A stage run's question lists every recorded call with the client, each ticked, and a call unticked is left out of
//    the run's notes. 2. A follow-up email per stage: a template on Templates, a question on Today and in the bell once a
//    call is filed under a stage, a window that fills the template from the call and opens it in Gmail, Outlook or the
//    email app (nothing is sent from the dashboard), or swaps in the post-call actions' own draft. 3. The onboarding
//    checklist: the team's items (Templates) and each client's tracker on its lead page, statuses, due dates, a file, the
//    client update email and its reminder. 4. Client reviews on a schedule: the next review on Today a week before, the
//    review brief reading the earlier reviews, the next date moved on once it runs. 5. A transcript from another tool,
//    added from Calls into the client's workspace. Layout at 390 wide.
// Supabase answers from an in-memory store (lib/rest-stub.js) filled with synthetic data (lib/qa-fixtures.js), and
// n8n webhooks (Fathom included) answer from stubs, so no real account, data, call or workflow is touched.
// Usage: node tests/dashboard-v171.test.js   (ONLY=picker,email,templates,onboarding,reviews,transcript,phone)
const path = require('path');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const FX = require('./lib/qa-fixtures');

const ROOT = path.resolve(__dirname, '..');
const ONLY = process.env.ONLY || '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const L1 = FX.L1, L2 = FX.L2;   // Pat QA (QA Firm LLC), Robin Test (Testwell Partners)
const ME = 'qa@aiparagonconsulting.com';
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const ymd = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const call = (id, h, title, guests, mins) => ({ id, title, start: ago(h), end: new Date(Date.now() - h * 3600e3 + (mins || 40) * 60e3).toISOString(),
  share_url: 'https://fathom.video/share/' + id + 'abcdef', recorded_by: { name: 'QA Tester', email: ME },
  invitees: guests.map((g) => ({ name: g[0], email: g[1], external: true })).concat([{ name: 'QA Tester', email: ME, external: false }]) });
const CA = call('fx-a', 30, 'Intro call · Testwell', [['Robin Test', L2]], 38);
const CF = call('fx-f', 3, 'Consultation · Testwell', [['Robin Test', L2]], 45);
const CG = call('fx-g', 50, 'Pricing chat · Testwell', [['Robin Test', L2]], 20);
const CR = call('fx-r', 24 * 80, 'Quarterly review · QA Firm', [['Pat QA', L1]], 50);
const TX = {
  'fx-a': [{ speaker: 'Robin Test', text: 'Our month-end reports take two days.' }],
  'fx-f': [{ speaker: 'Robin Test', text: 'We approve every invoice by hand.' }],
  'fx-g': [{ speaker: 'Robin Test', text: 'PRICING-SECRET we only talked price.' }],
  'fx-r': [{ speaker: 'Pat QA', text: 'The North office overtime is down.' }],
};
const out = (id, c, extra) => Object.assign({ id: '00000000-0000-4000-8000-0000000ca' + id, call_id: c.id, call_title: c.title, call_start: c.start, meeting_type: 'discovery',
  summary: [], tasks: [], deliverable: null, follow_up: null, status: 'done', error: null, source: 'auto', created_by: 'auto', asana: null, slack_posted_at: null, created_at: c.start, updated_at: c.start }, extra || {});
const meta = (c, email, stage) => ({ call_id: c.id, lead_email: email, lead_stage: stage, folder: null, tags: [], created_at: c.start, updated_at: c.start, updated_by: ME });

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(addr, o) {
    o = o || {};
    const t = FX.tables();
    t.call_meta = t.call_meta || []; t.call_outputs = t.call_outputs || [];
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hooks = [];
    const hook = (u, m, b) => {
      let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      const p = u.replace(/^https:\/\/n8n\.aiparagonconsulting\.com\/webhook\//, '');
      hooks.push({ p, b: j });
      if (/fathom-proxy$/.test(u)) {
        if (j && j.action === 'list') return { body: { ok: true, items: o.calls || [] } };
        if (j && j.action === 'status') return { body: { ok: true, connected: true, hint: 'abcd' } };
        if (j && j.action === 'transcript') return TX[j.id] ? { body: { ok: true, transcript: TX[j.id] } } : { body: { ok: false, message: 'no' } };
        return { body: { ok: true } };
      }
      return { body: { ok: true, started: true } };
    };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: false });
    const storage = [];
    await ctx.route('**/storage/v1/**', (route) => {
      const r = route.request();
      if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      storage.push({ method: r.method(), at: r.url().split('/storage/v1/object/')[1] || '' });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"Key":"x"}' });
    });
    page.on('dialog', (d) => d.accept(o.prompt || undefined));
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + addr, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(1500);
    await page.evaluate(async () => { window.__opened = []; window.__v171Open = (u) => window.__opened.push(u); V171.since = '2000-01-01'; await v137Load(true); apBuildNotifs(); if (nwOn('home.today')) nwRepaint(); });
    await page.waitForTimeout(500);
    return { ctx, page, store, hooks, storage };
  }
  const setting = (store, k) => { const v = (store.db.ai_settings.find((r) => r.key === k) || {}).value; return (typeof v === 'string' ? JSON.parse(v) : v) || {}; };
  const today = (page) => page.evaluate(() => [...document.querySelectorAll('.v137-today .v137-in-r')].map((r) => ({ t: r.querySelector('b').textContent, s: r.querySelector('small').textContent, b: r.querySelector('button').textContent })));
  const toTab = async (page, email, label) => {
    await page.evaluate((e) => openE1Lead(e), email); await page.waitForTimeout(3000);
    await page.locator('#apChrome .rd-tab', { hasText: label }).first().click(); await page.waitForTimeout(1200);
  };
  const runs = (hooks, p) => hooks.filter((h) => h.p === p || new RegExp(p).test(h.p));

  // 1. The calls a stage run reads
  if (want('picker')) {
    const { ctx, page, hooks } = await open('/dashboard/lead-pipeline', { calls: [CF, CA, CG] });
    await page.evaluate((e) => v136Ask(e, 'consultation', false), L2); await page.waitForTimeout(2500);
    const list = await page.evaluate(() => { const b = document.querySelector('#v120M .v171-cs'); return b ? { k: b.dataset.k, h: b.querySelector('.h').innerText.replace(/\s+/g, ' '), rows: [...b.querySelectorAll('label')].map((l) => [l.querySelector('input').value, l.querySelector('input').checked, l.innerText.replace(/\s+/g, ' ').trim()]) } : null; });
    check('The run question lists every recorded call with the client, newest first, each ticked', list && JSON.stringify(list.rows.map((r) => [r[0], r[1]])) === JSON.stringify([['fx-f', true], ['fx-a', true], ['fx-g', true]]), JSON.stringify(list));
    check('It says how many are ticked and that unticking one leaves it out', list && /3 of 3 ticked\. Untick a call to leave it out/.test(list.h), list && list.h);
    check('Each call keeps its line, and says where it is filed on hover', list && list.rows.every((r) => /^The call on .+ \(transcript\)$/.test(r[2])) && await page.evaluate(() => [...document.querySelectorAll('#v120M .v171-cs label')].every((l) => l.title === 'Not filed yet')), JSON.stringify(list && list.rows));
    await page.uncheck('#v120M .v171-cs input[value="fx-g"]'); await page.waitForTimeout(200);
    check('Unticking updates the count', /2 of 3 ticked/.test(await page.textContent('#v120M .v171-cs .h')));
    await page.click('#v120Go'); await page.waitForTimeout(3500);
    const run = runs(hooks, 'e1-custom-run-erica').pop();
    const body = JSON.stringify(run && run.b || {});
    check('The run reads the ticked calls and leaves the unticked one out', !!run && /month-end reports/.test(body) && /every invoice by hand/.test(body) && !/PRICING-SECRET/.test(body), body.slice(0, 400));
    // the new-transcript question lists them too, with the call it is about
    await page.evaluate(() => { nwModalClose(); }); await page.waitForTimeout(300);
    await ctx.close();
  }

  // 2. The follow-up email after a call is filed under a stage
  if (want('email')) {
    const more = (t) => {
      t.call_meta.push(meta(CF, L2, 'consultation'));
      t.call_outputs.push(out('f01', CF, { summary: ['Invoices are approved by hand', 'Robin wants a pilot in Q1'],
        tasks: [{ id: 't1', text: 'Send the pilot outline', owner: 'QA Tester', due: ymd(5), done: false }, { id: 't2', text: 'Done already', done: true }],
        follow_up: { subject: 'AI subject line', body: 'AI-written body from the call.' } }));
    };
    let { ctx, page, store } = await open('/dashboard/today', { calls: [CF, CA], more });
    let T = await today(page);
    const it = T.find((x) => /^Follow-up email/.test(x.t));
    check('Today asks to draft the follow-up email once a call is filed under a stage', !!it && /^Follow-up email: your Discovery consultation call with Robin Test on /.test(it.t) && it.s === 'Draft it from your Discovery consultation email template?' && it.b === 'Draft the email', JSON.stringify(T));
    check('The bell has it too', await page.evaluate(() => NOTIFS.some((n) => /^v171:mail:fx-f$/.test(n.key))));
    check('A call not filed under a stage is not asked about', !T.some((x) => /Intro call/.test(x.t) && /Follow-up/.test(x.t)));
    await page.locator('.v137-today .v137-in-r', { hasText: 'Follow-up email' }).locator('button').click(); await page.waitForTimeout(1500);
    const m = await page.evaluate(() => ({ to: document.getElementById('v171To').value, sub: document.getElementById('v171Sub').value, body: document.getElementById('v171Body').value, k: document.querySelector('#v171M .nw-kicker').textContent, h: document.querySelector('#v171M h2').textContent, skip: !!document.querySelector('#v171M .nw-m-foot button[onclick*="skip"]') }));
    check('The window is addressed to the client, from the stage\'s template', m.to === L2 && m.sub === 'Our consultation on ' + new Date(CF.start).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) && m.h === 'Follow-up email to Robin Test' && m.k === 'Catalyst · Discovery consultation follow-up', JSON.stringify(m));
    check('It fills in the first name, company, the call\'s summary and its open next steps', /^Hi Robin,/.test(m.body) && /at Testwell Partners/.test(m.body) && /What we heard:\n- Invoices are approved by hand\n- Robin wants a pilot in Q1/.test(m.body) && /Next steps:\n- Send the pilot outline \(QA Tester, by /.test(m.body) && !/Done already/.test(m.body) && !/\{/.test(m.body), m.body);
    check('From Today it offers Not now', m.skip);
    await page.click('#v171Swap'); await page.waitForTimeout(200);
    check('Use the AI\'s draft swaps in the post-call actions\' email, and back', await page.inputValue('#v171Body') === 'AI-written body from the call.' && await page.inputValue('#v171Sub') === 'AI subject line');
    await page.click('#v171Swap'); await page.waitForTimeout(200);
    check('...and back to the template', /^Hi Robin,/.test(await page.inputValue('#v171Body')));
    await page.fill('#v171To', ''); await page.click('#v171M button:has-text("Open in Gmail")'); await page.waitForTimeout(300);
    check('No address: it says so and opens nothing', /Add who it goes to first/.test(await page.textContent('#v171Msg')) && (await page.evaluate(() => window.__opened.length)) === 0);
    await page.fill('#v171To', L2); await page.fill('#v171Sub', 'Thanks, Robin & team');
    await page.click('#v171M button:has-text("Open in Gmail")'); await page.waitForTimeout(1500);
    const u = await page.evaluate(() => window.__opened[0] || '');
    check('Open in Gmail opens a Gmail draft with the address, subject and email, encoded', u.indexOf('https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(L2) + '&su=' + encodeURIComponent('Thanks, Robin & team') + '&body=Hi%20Robin') === 0, u.slice(0, 160));
    const F = setting(store, 'catalyst_followups');
    check('It is kept for the team that this call\'s email was opened', F.done && F.done['fx-f'] && F.done['fx-f'].st === 'opened' && F.done['fx-f'].stage === 'consultation', JSON.stringify(F));
    await page.waitForTimeout(1200);
    T = await today(page);
    check('Today no longer asks about it', !T.some((x) => /^Follow-up email/.test(x.t)), JSON.stringify(T));
    // Outlook and the email app
    await page.evaluate(() => v171MailCall('fx-f')); await page.waitForTimeout(1200);
    check('Opened from a lead\'s page there is no Not now', await page.locator('#v171M .nw-m-foot button:has-text("Not now")').count() === 0);
    await page.click('#v171M button:has-text("Open in Outlook")'); await page.waitForTimeout(800);
    await page.evaluate(() => v171MailCall('fx-f')); await page.waitForTimeout(1200);
    await page.click('#v171M button:has-text("Email app")'); await page.waitForTimeout(800);
    const us = await page.evaluate(() => window.__opened.slice(1));
    check('Outlook opens its compose page, the email app a mailto: link', /^https:\/\/outlook\.office\.com\/mail\/deeplink\/compose\?to=/.test(us[0] || '') && /^mailto:qa\.lead2%40example\.com\?subject=/.test(us[1] || ''), JSON.stringify(us.map((x) => x.slice(0, 80))));
    await ctx.close();

    // Not now leaves it, and a stage whose email is switched off never asks
    ({ ctx, page, store } = await open('/dashboard/today', { calls: [CF, CA], more: (t) => { more(t); t.call_meta.push(meta(CA, L2, 'research'));
      t.ai_settings.push({ key: 'catalyst_followups', value: { tpl: { research: { on: false } } }, updated_at: ago(2) }); } }));
    T = await today(page);
    check('A stage whose follow-up email is off does not ask', T.filter((x) => /^Follow-up email/.test(x.t)).length === 1 && !T.some((x) => /Prospect research call/.test(x.t)), JSON.stringify(T));
    await page.locator('.v137-today .v137-in-r', { hasText: 'Follow-up email' }).locator('button').click(); await page.waitForTimeout(1200);
    await page.click('#v171M button:has-text("Not now")'); await page.waitForTimeout(1500);
    check('Not now keeps it as skipped for the team', setting(store, 'catalyst_followups').done['fx-f'].st === 'skipped' && (await page.evaluate(() => window.__opened.length)) === 0);
    // the lead's Calls tab has the button on a filed call
    await toTab(page, L2, /^Calls/);
    const btns = await page.evaluate(() => [...document.querySelectorAll('.v137-lc')].map((r) => [r.querySelector('b').textContent, [...r.querySelectorAll('button')].map((b) => b.textContent)]));
    check('A lead\'s Calls tab has Follow-up email on each filed call', JSON.stringify(btns).includes('"Consultation · Testwell",["Follow-up email","Open on Calls"]'), JSON.stringify(btns));
    await ctx.close();
  }

  // 3. Templates: each stage's follow-up email, and the onboarding checklist
  if (want('templates')) {
    const { ctx, page, store } = await open('/dashboard/templates', {});
    await page.waitForSelector('#v132Src .v137-st', { timeout: 15000 }); await page.waitForTimeout(800);
    const f = await page.evaluate(() => [...document.querySelectorAll('#v132Src .v137-st')].map((s) => [s.dataset.s, [...s.querySelectorAll('.v171-sf')].map((x) => x.innerText.replace(/\s+/g, ' ').trim())]));
    check('Every stage card has its follow-up email, on, with the usual subject', f.length === 6 && f.every((x) => /^Follow-up email Asks after each call · .+\(the usual email\) Edit email$/i.test(x[1][0])), JSON.stringify(f));
    check('The Onboarding card also has its checklist', /^Checklist 7 items each new client sends or the team checks/i.test((f.find((x) => x[0] === 'onboarding') || [0, []])[1][1] || ''), JSON.stringify(f.find((x) => x[0] === 'onboarding')));
    await page.click('#v132Src .v137-st[data-s="proposal"] .v171-sf button'); await page.waitForTimeout(800);
    await page.fill('#v171TSub', 'Your proposal, {first_name}');
    await page.click('#v171T .v171-ph button:has-text("Company")'); await page.waitForTimeout(100);
    await page.uncheck('#v171TOn');
    await page.click('#v171TGo'); await page.waitForTimeout(1500);
    const tp = setting(store, 'catalyst_followups').tpl || {};
    check('Saving a stage\'s email keeps the subject changed, the usual body as empty, and the switch', tp.proposal && tp.proposal.subject === 'Your proposal, {first_name}' && tp.proposal.on === false && /\{company\}/.test(tp.proposal.body), JSON.stringify(tp));
    await page.waitForTimeout(800);
    const p2 = await page.evaluate(() => document.querySelector('#v132Src .v137-st[data-s="proposal"] .v171-sf').innerText.replace(/\s+/g, ' ').trim());
    check('The card says it is off and shows the new subject', /^Follow-up email Off · Your proposal, \{first_name\} Edit email$/i.test(p2), p2);
    // the team's checklist
    await page.click('#v132Src .v137-st[data-s="onboarding"] .v171-sf:nth-of-type(2) button, #v132Src .v137-st[data-s="onboarding"] .v171-sf button:has-text("Edit checklist")'); await page.waitForTimeout(800);
    check('The checklist editor opens with the usual seven items', await page.locator('#v171OL .v171-or').count() === 7);
    await page.click('#v171O button:has-text("Add item")'); await page.waitForTimeout(200);
    await page.locator('#v171OL .v171-or').last().locator('[data-f=name]').fill('W-9 form');
    await page.locator('#v171OL .v171-or').first().locator('button[aria-label^="Remove"]').click(); await page.waitForTimeout(200);
    await page.selectOption('#v171OEv', '5');
    await page.click('#v171OGo'); await page.waitForTimeout(1500);
    const ob = setting(store, 'catalyst_onboarding');
    check('Saving the checklist keeps its items in order, the new one last, and the reminder', ob.items && ob.items.length === 7 && ob.items[0].name === 'Client intake questionnaire' && ob.items[6].name === 'W-9 form' && ob.every === 5, JSON.stringify(ob).slice(0, 300));
    await ctx.close();
  }

  // 4. A client's onboarding checklist
  if (want('onboarding')) {
    let { ctx, page, store, storage } = await open('/dashboard/lead-pipeline', { calls: [], more: (t) => { t.e1_leads.find((r) => r.email === L1).stage = 'onboarding'; } });
    await toTab(page, L1, 'Onboarding checklist');
    check('A client in Onboarding has the checklist tab, waiting to start', /Start the checklist/.test(await page.textContent('#main')) && await page.locator('#main .v171-start li').count() === 7);
    await page.click('#v171ObGo'); await page.waitForTimeout(1500);
    const O = () => setting(store, 'catalyst_onboard')[L1] || {};
    check('Starting it keeps the start day and turns the reminder on', !!O().start && O().sched && O().sched.on === true && O().sched.every === 3, JSON.stringify(O()));
    const head = () => page.evaluate(() => document.querySelector('.v171-obh').innerText.replace(/\s+/g, ' ').trim());
    check('It counts the required items collected and what is outstanding', /^0 of 7 required items collected Awaiting documents 6 outstanding client items · 1 team item to do$/.test(await head()), await head());
    await page.selectOption('.v171-it[data-id="ob1"] select', 'ver'); await page.waitForTimeout(1200);
    await page.selectOption('.v171-it[data-id="ob2"] select', 'rec'); await page.waitForTimeout(1200);
    check('Marking items Verified and Received moves the count on', /^2 of 7 required items collected Awaiting documents 4 outstanding client items · 1 awaiting verification · 1 team item to do$/.test(await head()), await head());
    check('Each change is saved for the team, with who', O().items.ob1.st === 'ver' && O().items.ob2.st === 'rec' && !!O().items.ob1.by && (O().log || []).some((l) => /Signed engagement agreement: Verified/.test(l.what)), JSON.stringify(O()).slice(0, 400));
    const team = await page.evaluate(() => [...document.querySelector('.v171-it[data-id="ob7"] select').options].map((o) => o.textContent));
    check('A team item is marked Internal and is To do or Done', JSON.stringify(team) === '["To do","Done","Not needed"]' && /Internal/.test(await page.textContent('.v171-it[data-id="ob7"]')), JSON.stringify(team));
    await page.click('.v171-seg button:has-text("Outstanding")'); await page.waitForTimeout(300);
    check('Outstanding shows only what is still to come', await page.locator('.v171-it').count() === 5);
    await page.click('.v171-seg button:has-text("All")'); await page.waitForTimeout(300);
    // a due date, and a file attached marks it received
    await page.fill('.v171-it[data-id="ob3"] input[type=date]', ymd(-2)); await page.locator('.v171-it[data-id="ob3"] input[type=date]').dispatchEvent('change'); await page.waitForTimeout(1200);
    check('A due date in the past says Overdue', /Overdue · /.test(await page.textContent('.v171-it[data-id="ob3"]')));
    await page.setInputFiles('.v171-it[data-id="ob4"] input[type=file]', { name: 'access-list.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 x') }); await page.waitForTimeout(2500);
    const f4 = O().items.ob4 || {};
    check('A file attached is stored with the client\'s files and marks the item received', f4.st === 'rec' && f4.file && f4.file.name === 'access-list.pdf' && storage.some((s) => s.method === 'POST' && /^lead-files\//.test(s.at)) && store.db.lead_files.some((r) => r.file_name === 'access-list.pdf' && /Onboarding checklist: Access to your systems/.test(r.note || '')), JSON.stringify(f4));
    check('...and shows a link to it', await page.locator('.v171-it[data-id="ob4"] a', { hasText: 'access-list.pdf' }).count() === 1);
    // the client update
    await page.click('.v171-obs button:has-text("Draft client update")'); await page.waitForTimeout(1000);
    const body = await page.inputValue('#v171Body');
    check('The client update lists what is received and what is still needed, with due dates', /^Hi Pat,/.test(body) && /Received, thank you:\n- Signed engagement agreement\n- Client intake questionnaire\n- Access to your systems/.test(body) && /Still needed:\n- Kickoff meeting booked: Pick a time for the kickoff call with your team \(by /.test(body) && !/Conflict check/.test(body), body);
    check('Its subject names the company', await page.inputValue('#v171Sub') === 'Getting QA Firm LLC set up: what we have and what we still need');
    await page.click('#v171M button:has-text("Open in Outlook")'); await page.waitForTimeout(1500);
    check('Drafting it moves the reminder on', O().sched.last && O().sched.next > O().sched.last && (O().log || []).some((l) => l.what === 'Client update drafted'), JSON.stringify(O().sched));
    // taking an item off, adding one
    await page.locator('.v171-it[data-id="ob6"] button[aria-label^="Take"]').click(); await page.waitForTimeout(1200);
    check('Taking an item off leaves it off this client only', (O().removed || []).includes('ob6') && await page.locator('.v171-it[data-id="ob6"]').count() === 0);
    await ctx.close();

    // the reminder on Today; a client before Onboarding has no tab
    ({ ctx, page, store } = await open('/dashboard/today', { calls: [], more: (t) => {
      t.ai_settings.push({ key: 'catalyst_onboard', value: { [L1]: { start: ymd(-6), items: { ob1: { st: 'ver' } }, sched: { on: true, every: 3, next: ymd(-1) } } }, updated_at: ago(2) });
    } }));
    let T = await today(page);
    check('Today asks for the client update once it is due', T.some((x) => x.t === 'Client update due: Pat QA has 5 onboarding items outstanding' && x.b === 'Draft the update'), JSON.stringify(T));
    await page.locator('.v137-today .v137-in-r', { hasText: 'Client update due' }).locator('button').click(); await page.waitForTimeout(1200);
    check('It opens the update, with Not now', /Received, thank you:\n- Signed engagement agreement/.test(await page.inputValue('#v171Body')) && await page.locator('#v171M button:has-text("Not now")').count() === 1);
    await page.click('#v171M button:has-text("Not now")'); await page.waitForTimeout(1800);
    T = await today(page);
    check('Not now moves the reminder on, and Today stops asking', !T.some((x) => /Client update due/.test(x.t)) && setting(store, 'catalyst_onboard')[L1].sched.next > ymd(0), JSON.stringify(T));
    await page.evaluate((e) => openE1Lead(e), L2); await page.waitForTimeout(3000);
    check('A client before Onboarding, with no checklist, has no checklist tab', await page.locator('#apChrome .rd-tab', { hasText: 'Onboarding checklist' }).count() === 0);
    await ctx.close();
  }

  // 5. Client reviews on a schedule
  if (want('reviews')) {
    const brief = { id: '00000000-0000-4000-8000-0000000e1711', run_id: L1, agent: 'meeting_prep', output_type: 'meeting_prep', title: 'Client review brief · QA Firm LLC', created_at: ago(24 * 80),
      content_md: '# Client review brief · QA Firm LLC\n\n## Open items\n\n- The North office overtime report is still pending.', data: { stage: 'review', stage_name: 'Client review', doc_name: 'Client review brief' } };
    let { ctx, page, store, hooks } = await open('/dashboard/lead-pipeline', { calls: [CR], more: (t) => {
      t.e1_leads.find((r) => r.email === L1).stage = 'review'; t.agent_outputs.push(brief); t.call_meta.push(meta(CR, L1, 'review'));
    } });
    await toTab(page, L1, 'Client review brief');
    check('The Client review tab has the review schedule, not set yet', /Client reviews on a schedule/.test(await page.textContent('#main')) && await page.inputValue('#v171RvE') === '');
    await page.selectOption('#v171RvE', 'quarterly'); await page.waitForTimeout(300);
    const nx = await page.inputValue('#v171RvN');
    check('Picking quarterly suggests the next review three months after the last, or after today when that has passed', nx >= ymd(0) && nx <= ymd(95), nx);
    await page.fill('#v171RvN', ymd(4));
    await page.click('.v171-rv button:has-text("Save")'); await page.waitForTimeout(1500);
    const R = setting(store, 'catalyst_reviews')[L1] || {};
    check('Saving keeps how often and the next date for the team', R.every === 'quarterly' && R.next === ymd(4), JSON.stringify(R));
    check('It says when the next review is', /Next review .+\. Today reminds you a week before/.test(await page.textContent('.v171-rv p')));
    await page.goto(BASE + '/dashboard/today'); await H.settled(page, 'app'); await page.waitForTimeout(1500);
    await page.evaluate(async () => { V171.since = '2000-01-01'; await v137Load(true); apBuildNotifs(); if (nwOn('home.today')) nwRepaint(); }); await page.waitForTimeout(500);
    const T = await today(page);
    check('Today reminds about the review a week before', T.some((x) => /^Client review: Pat QA on /.test(x.t) && x.b === 'Prepare it'), JSON.stringify(T));
    await page.locator('.v137-today .v137-in-r', { hasText: 'Client review:' }).locator('button').click(); await page.waitForTimeout(3000);
    const rd = await page.evaluate(() => [...document.querySelectorAll('#v120M .v137-reads .u')].map((u) => u.innerText.replace(/\s+/g, ' ').trim()));
    check('It opens the review brief\'s question, which reads the earlier review brief', /Run the client review brief for Pat QA/.test(await page.textContent('#v120M h2')) && rd.some((x) => /^✓ ?Earlier client reviews: the brief of .+, for what is still open$/.test(x)), JSON.stringify(rd));
    await page.click('#v120Go'); await page.waitForTimeout(3500);
    const run = runs(hooks, 'catalyst-meeting-prep').pop();
    const tr = (run && run.b && run.b.transcript) || '';
    check('The run\'s notes start with the earlier reviews, to bring up what is still open', /^EARLIER CLIENT REVIEWS/.test(tr) && /North office overtime report is still pending/.test(tr), tr.slice(0, 300));
    const R2 = setting(store, 'catalyst_reviews')[L1] || {};
    check('Once the review brief starts, the next review moves on a quarter', R2.next > ymd(80) && R2.done === ymd(4), JSON.stringify(R2));
    await ctx.close();
  }

  // 6. A transcript from another tool, from Calls
  if (want('transcript')) {
    const { ctx, page, store } = await open('/dashboard/calls', { calls: [CA] });
    await page.waitForTimeout(1000);
    const b = page.locator('button:has-text("Add a transcript from another tool")');
    check('Calls has Add a transcript from another tool', await b.count() === 1);
    await b.click(); await page.waitForTimeout(1500);
    await page.selectOption('#v154ALead', L2); await page.click('#v154A button:has-text("Continue")'); await page.waitForTimeout(5000);
    const w = await page.evaluate(() => ({ h: (document.querySelector('#v145WU h2') || {}).textContent, txt: !!(document.querySelector('#v145WU input[value=text]') || {}).checked, tools: [...document.querySelectorAll('#v171Tool option')].map((o) => o.textContent) }));
    check('The client\'s workspace opens on a call transcript, asking what recorded it', w.h === 'Add a call transcript' && w.txt && w.tools[0] === 'Otter' && w.tools.includes('Granola'), JSON.stringify(w));
    await page.selectOption('#v171Tool', 'Granola');
    await page.fill('#v145WUText', 'Robin: We would like to start the pilot in January, with two offices.');
    await page.fill('#v145WUName', 'Kickoff notes');
    await page.click('#v145WUGo'); await page.waitForTimeout(3500);
    const row = store.db.lead_files.find((r) => /Kickoff/.test(r.file_name));
    check('It is saved as the client\'s transcript, noting the tool', !!row && row.category === 'transcript' && row.lead_email === L2 && /^Recorded with Granola\./.test(row.note || ''), JSON.stringify(row));
    await ctx.close();
  }

  // 7. A phone
  if (want('phone')) {
    const { ctx, page } = await open('/dashboard/lead-pipeline', { width: 390, calls: [], more: (t) => {
      t.e1_leads.find((r) => r.email === L1).stage = 'onboarding';
      t.ai_settings.push({ key: 'catalyst_onboard', value: { [L1]: { start: ymd(-3), items: { ob1: { st: 'ver', file: { name: 'a-very-long-file-name-for-the-engagement-agreement-signed.pdf', url: 'https://example.com/x.pdf' } } }, sched: { on: true, every: 3, next: ymd(2) } } }, updated_at: ago(2) });
    } });
    await toTab(page, L1, 'Onboarding checklist');
    const wide = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, items: document.querySelectorAll('.v171-it').length }));
    check('On a phone the checklist fits the screen', wide.items === 7 && wide.sw <= 392, JSON.stringify(wide));
    await page.click('.v171-obs button:has-text("Draft client update")'); await page.waitForTimeout(800);
    const m = await page.evaluate(() => { const r = document.querySelector('#v171M').getBoundingClientRect(); return { w: r.width, sw: document.documentElement.scrollWidth }; });
    check('...and so does the email window', m.w <= 390 && m.sw <= 392, JSON.stringify(m));
    await ctx.close();
  }

  const pe = errors.filter((e) => !/favicon|logo\.png|ERR_|net::|Failed to load resource/.test(e));
  check('No page errors', pe.length === 0, pe.slice(0, 5).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
