// v154 tests for new-aiparagon-dashboard.html (#1): Today as Erica's homepage mockup (Nov 30). Four numbers, one list of
// what needs attention (overdue tasks, agent issues, then decisions), the latest updates with read and unread and a
// category filter, a quick start each person picks, the lead pipeline's latest moves (every stage move is now logged for
// the team in ai_settings catalyst_moves) and the agents' latest runs. New task adds a team task (ai_settings team_tasks),
// shown on Today and on Tasks. Run a deliverable and Add a client document start from Today. Supabase answers from an
// in-memory store (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js), n8n from a stub. Everyone is made up.
// Fails on the build before v154.
// Usage: node tests/dashboard-v154.test.js
const path = require('path');
const H = require('./lib/dashboard-harness');
const { makeStore } = require('./lib/rest-stub');
const FX = require('./lib/qa-fixtures');

const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const ONLY = process.env.ONLY || '';
const want = (k) => !ONLY || ONLY.split(',').includes(k);
const L1 = FX.L1;
const NOW = Date.now();
const iso = (h) => new Date(NOW - h * 36e5).toISOString();
const ymd = (n) => { const x = new Date(NOW + n * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const md = (n) => new Date(ymd(n) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(o) {
    o = o || {};
    const t = FX.tables();
    t.call_outputs[0].status = 'done';
    t.call_outputs[0].tasks = [{ id: 'a', text: 'Send the revised scope', owner: 'Kaeser', due: ymd(-2), done: false }, { id: 'b', text: 'Book the follow-up', due: ymd(0), done: false },
      { id: 'c', text: 'A to-do from long ago', due: ymd(-40), done: false }, { id: 'd', text: 'Draft the pilot plan', due: ymd(3), done: false }, { id: 'e', text: 'Already done', due: ymd(-1), done: true }];
    t.runs.push({ run_id: 'agent2_fail', agent: 'ad_strategist', status: 'error', started_at: iso(5), finished_at: iso(5) });
    if (!o.noMoves) t.ai_settings.push({ key: 'catalyst_moves', value: { items: [{ email: L1, name: 'Pat QA', company: 'QA Firm LLC', from: 'assessment', to: 'proposal', at: iso(0.2), by: 'QA Tester' }] } });
    if (!o.noTasks) t.ai_settings.push({ key: 'team_tasks', value: { items: [{ id: 'tt1', title: 'Confirm the pilot owner', client: 'QA Firm LLC', due: ymd(-1), done: false }] } });
    t.hubspot_contacts.forEach((c) => { c.synced_at = o.hsOld ? iso(30) : iso(2); });
    t.hubspot_contacts[0].first_seen = iso(3);
    t.guide_files.forEach((f) => { f.created_at = iso(26); f.uploaded_by = 'QA Tester'; });
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hooks = [];
    const hook = (u, m, b) => { let j = null; try { j = JSON.parse(b || ''); } catch (e) {} hooks.push({ u, b: j });
      if (/fathom-proxy$/.test(u)) { if (j && j.action === 'list') return { body: { ok: true, items: o.calls || [] } }; return { body: { ok: true, connected: true, hint: 'abcd' } }; }
      return { body: { ok: true, started: true } }; };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: false, prefs: o.prefs });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/today', { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3200);
    return { ctx, page, store, hooks };
  }
  const wait = (page, ms) => page.waitForTimeout(ms || 300);
  const txt = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const setting = (store, key) => { const r = store.db.ai_settings.find((x) => x.key === key); return r ? (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) : null; };
  const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#v154Att .v154-qr')].map((r) => ({ t: r.querySelector('b').textContent, m: r.querySelector('.v154-qm').innerText.replace(/\s+/g, ' '), b: r.querySelector('button').textContent })));

  // 1. the page: four numbers and the one list
  if (want('page')) {
    const { ctx, page } = await open();
    const hello = await txt(page, '.nw-hello');
    check('The hello line says the date the US way and how many things need attention', /Touchpoint · \w+day, \w+ \d+/i.test(hello) && /\d+ things need your attention\. Your latest updates are below\./.test(hello), hello);
    check('New task and Review approvals sit by the greeting, with the tour', /New task/.test(hello) && /Review approvals/.test(hello) && /Take the tour/.test(hello), hello);
    const tiles = await page.evaluate(() => [...document.querySelectorAll('.v154-tile')].map((t) => t.innerText.replace(/\s+/g, ' ')));
    check('Four numbers: approvals, open tasks, lead changes and unread updates', tiles.length === 4 && /Awaiting your decision/.test(tiles[0]) && /Keep work moving/.test(tiles[1]) && /Client relationships/.test(tiles[2]) && /Since your last visit/.test(tiles[3]), JSON.stringify(tiles));
    const ap = await page.evaluate(() => nwApprovalItems().filter((x) => x.kind !== 'failed').length);
    check('Approvals counts what Approvals lists, less failed requests', new RegExp('Awaiting your decision ' + ap + ' Approval').test(tiles[0]), tiles[0] + ' / ' + ap);
    check('Open tasks counts every open to-do and team task, with how many are overdue and due today', /4 Open tasks|5 Open tasks/.test(tiles[1]) && /3 overdue · 1 due today/.test(tiles[1]), tiles[1]);
    check('Lead changes counts the moves of the last 7 days', /1 Lead change/.test(tiles[2]), tiles[2]);
    const R = await rows(page);
    check('Needs your attention lists overdue tasks first, newest due first, the team\'s own included', R[0] && R[0].t === 'Confirm the pilot owner' && R[0].m.indexOf('Overdue · ' + md(-1)) === 0 && R[1].t === 'Send the revised scope' && R[1].m.indexOf('Overdue · ' + md(-2)) === 0, JSON.stringify(R.slice(0, 3)));
    check('then what is due today', R[2] && R[2].t === 'Book the follow-up' && /^Due today/.test(R[2].m), JSON.stringify(R[2]));
    check('then the agent issues', R[3] && /Ad Strategist run did not finish/.test(R[3].t) && /^Agent issue/.test(R[3].m) && /Review issue/.test(R[3].b), JSON.stringify(R[3]));
    const count = await page.evaluate(() => v154Queue());
    check('A to-do overdue for over two weeks and a done one are not listed', !count.all.some((x) => /long ago|Already done/.test(x.title)), '');
    check('It shows four, and View all shows the rest', R.length === 4 && /View all \d+ items/.test(await txt(page, '#v154Att .v154-foot')), String(R.length));
    await page.click('#v154Att .v154-foot .nw-link'); await wait(page, 1800);   // v166: View all opens the Needs your attention page
    const all = await page.evaluate(() => [...document.querySelectorAll('#v166Att .v154-qr')].map((r) => ({ t: r.querySelector('b').textContent, m: r.querySelector('.v154-qm').innerText.replace(/\s+/g, ' '), b: r.querySelector('button').textContent })));
    check('View all lists every item: tasks, issues, decisions, then tasks due this week', all.length === count.all.length && all[all.length - 1].t === 'Draft the pilot plan' && /^Due /.test(all[all.length - 1].m), all.length + ' / ' + count.all.length + ' ' + JSON.stringify(all.slice(-2)));
    check('Decisions read as Approvals does, each with its kind', all.some((x) => /^Brief/.test(x.m)) && all.some((x) => /^Lead/.test(x.m)), JSON.stringify(all.map((x) => x.m.split(' ')[0])));
    await page.evaluate(() => apGo('today')); await wait(page, 2500);
    await page.click('#v154Att .v154-tabs button:has-text("Agent issues")'); await wait(page);
    const iss = await rows(page);
    check('Agent issues: the run that did not finish, and nothing else when HubSpot synced lately', iss.length === 1 && /Ad Strategist/.test(iss[0].t), JSON.stringify(iss));
    await page.click('#v154Att .v154-tabs button:has-text("Tasks")'); await wait(page);
    check('Tasks: overdue, today and this week', JSON.stringify((await rows(page)).map((x) => x.t)) === JSON.stringify(['Confirm the pilot owner', 'Send the revised scope', 'Book the follow-up', 'Draft the pilot plan']), JSON.stringify((await rows(page)).map((x) => x.t)));
    await page.click('#v154Att .v154-qr:has-text("Send the revised scope") button'); await wait(page, 900);
    check('A post-call to-do\'s View task opens Tasks', await page.evaluate(() => apCurrentView()) === 'tasks', await page.evaluate(() => apCurrentView()));
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ hsOld: true });
    await page.click('#v154Att .v154-tabs button:has-text("Agent issues")'); await wait(page);
    const iss = await rows(page);
    check('A HubSpot sync that has not run for over 13 hours is an agent issue', iss.some((x) => x.t === 'HubSpot contact sync needs attention' && /Last ran 30 hours ago\. It runs every 6 hours\./.test(x.m)), JSON.stringify(iss));
    await page.click('#v154Att .v154-qr:has-text("HubSpot contact sync") button'); await wait(page, 900);
    check('and Review issue opens HubSpot contacts', await page.evaluate(() => apCurrentView()) === 'hubspot', '');
    await ctx.close();
  }

  // 2. the latest updates: read and unread, mark all read, the category filter
  if (want('feed')) {
    const { ctx, page, store } = await open();
    const fr = () => page.evaluate(() => [...document.querySelectorAll('#v154Feed .v154-fr')].map((r) => ({ t: r.querySelector('b').textContent, un: !!r.querySelector('.dot'), k: r.dataset.k })));
    let F = await fr();
    check('The latest updates list the pipeline move, the new HubSpot contact, the failed run and the file added', F.some((x) => x.t === 'Pat QA moved to Proposal') && F.some((x) => /^New HubSpot contact: Pat QA/.test(x.t)) && F.some((x) => /Ad Strategist run did not finish/.test(x.t)) && F.some((x) => /^Added to the files/.test(x.t)), JSON.stringify(F.map((x) => x.t)));
    check('Newest first, grouped by day', F[0].t === 'Pat QA moved to Proposal' && /TODAY/i.test(await txt(page, '#v154Feed .v154-day')), JSON.stringify(F.slice(0, 2)));
    const move = await txt(page, '#v154Feed .v154-fr');
    check('A move says from and to, who moved it, the product and the category', /QA Firm LLC · Assessment → Proposal · by QA Tester/.test(move) && /Catalyst/.test(move) && /Lead pipeline/.test(move), move);
    const un = F.filter((x) => x.un).length;
    check('Updates of the last week start unread, and the count says so', un === F.length && (await txt(page, '#v154Feed h2')).indexOf(un + ' unread') > 0, un + ' ' + await txt(page, '#v154Feed h2'));
    await page.click('#v154Feed .v154-fr:has-text("Pat QA moved to Proposal")'); await wait(page, 1500);
    check('An update opens where it happened (the lead)', await page.evaluate(() => state.e1Lead) === L1, await page.evaluate(() => state.e1Lead));
    await page.evaluate(() => apGo('today')); await wait(page, 1200);
    F = await fr();
    check('and is read after that, kept for this person', !F.find((x) => x.t === 'Pat QA moved to Proposal').un && await page.evaluate(() => Object.keys(RD.v154.read).length) === 1, JSON.stringify(F.slice(0, 2)));
    await page.click('#v154Feed .v154-seg button:has-text("Unread")'); await wait(page);
    check('Unread shows only what is unread', (await fr()).every((x) => x.un) && (await fr()).length === un - 1, String((await fr()).length));
    await page.selectOption('#v154Feed select', 'contacts'); await wait(page);
    check('The category filter shows one kind', JSON.stringify((await fr()).map((x) => x.t)) === JSON.stringify(['New HubSpot contact: Pat QA']), JSON.stringify(await fr()));
    await page.selectOption('#v154Feed select', ''); await page.click('#v154Feed .v154-seg button:has-text("All updates")'); await wait(page);
    await page.click('#v154Feed .v154-ch .nw-link:has-text("Mark all read")'); await wait(page, 400);
    F = await fr();
    check('Mark all read clears every dot and the count', F.every((x) => !x.un) && /0 unread/.test(await txt(page, '#v154Feed h2')) && /0 Unread updates/.test(await txt(page, '.v154-tile:nth-child(4)')), JSON.stringify(F.map((x) => x.un)));
    await ctx.close();
  }

  // 3. quick start: the four from the mockup, and each person's own pick
  if (want('quick')) {
    const { ctx, page } = await open();
    const q = () => page.evaluate(() => [...document.querySelectorAll('#v154Quick .v154-quick b')].map((b) => b.textContent));
    check('Quick start has Run a new lead, Run a deliverable, Make an ad campaign and Add a client document', JSON.stringify(await q()) === JSON.stringify(['Run a new lead', 'Run a deliverable', 'Make an ad campaign', 'Add a client document']), JSON.stringify(await q()));
    await page.click('#v154Quick .nw-link:has-text("Customize")'); await wait(page);
    await page.uncheck('#v154Quick input[value=campaign]'); await page.check('#v154Quick input[value=landing]'); await page.check('#v154Quick input[value=task]');
    await page.click('#v154Quick button:has-text("Save")'); await wait(page);
    check('Customize saves the person\'s pick, in the order of the list', JSON.stringify(await q()) === JSON.stringify(['Run a new lead', 'Run a deliverable', 'Add a client document', 'New task', 'Put a landing page live']), JSON.stringify(await q()));
    check('kept with their saved workspace', JSON.stringify(await page.evaluate(() => RD.v154.quick)) === JSON.stringify(['lead', 'deliverable', 'doc', 'task', 'landing']), '');
    await page.click('#v154Quick .nw-link:has-text("Customize")'); await wait(page);
    for (const k of ['campaign', 'recap', 'post']) await page.check('#v154Quick input[value=' + k + ']');
    await page.click('#v154Quick button:has-text("Save")'); await wait(page);
    check('Seven is too many: it says to pick up to six', /Pick up to 6/.test(await txt(page, '#v154QMsg')), await txt(page, '#v154QMsg'));
    await page.click('#v154Quick .nw-link:has-text("Use the usual ones")'); await wait(page);
    check('Use the usual ones puts the four back', (await q()).length === 4 && (await q())[3] === 'Add a client document', JSON.stringify(await q()));
    await ctx.close();
  }

  // 4. team tasks: New task, on Today and on Tasks, done and deleted
  if (want('task')) {
    const { ctx, page, store } = await open({ noTasks: true });
    await page.click('.nw-hello button:has-text("New task")'); await wait(page);
    check('New task asks what, for whom, when and notes', await page.locator('#v154T #v154TTitle').count() === 1 && await page.locator('#v154T #v154TDue').inputValue() === ymd(1), await page.locator('#v154T #v154TDue').inputValue());
    await page.fill('#v154TTitle', 'Hi'); await page.click('#v154TGo'); await wait(page);
    check('A title of a word or two letters is not enough', /Say what needs to happen/.test(await txt(page, '#v154TMsg')), await txt(page, '#v154TMsg'));
    await page.fill('#v154TTitle', 'Call Pat about the pilot'); await page.fill('#v154TClient', 'QA Firm LLC'); await page.fill('#v154TDue', ymd(0)); await page.fill('#v154TNotes', 'Ask about January');
    await page.click('#v154TGo'); await wait(page, 900);
    const tt = setting(store, 'team_tasks');
    check('It is saved for the team, with who made it', tt && tt.items.length === 1 && tt.items[0].title === 'Call Pat about the pilot' && tt.items[0].due === ymd(0) && tt.items[0].client === 'QA Firm LLC' && !tt.items[0].done && !!tt.items[0].by, JSON.stringify(tt));
    check('and shows on Today, due today (the product a chip of its own since v162)', (await rows(page)).some((x) => x.t === 'Call Pat about the pilot' && /^Due today QA Firm LLC( · | )Touchpoint/.test(x.m)), JSON.stringify(await rows(page)));
    await page.click('#v154Att .v154-qr:has-text("Call Pat about the pilot") button'); await wait(page);
    await page.fill('#v154TTitle', 'Call Pat about the January pilot'); await page.click('#v154TGo'); await wait(page, 900);
    check('View task opens it to change, and Save keeps the change', setting(store, 'team_tasks').items[0].title === 'Call Pat about the January pilot' && setting(store, 'team_tasks').items.length === 1 && setting(store, 'team_tasks').items[0].due === ymd(0), JSON.stringify(setting(store, 'team_tasks')));
    await page.evaluate(() => apGo('tasks')); await wait(page, 2500);
    const tk = await txt(page, '#v154Tk');
    check('Tasks lists the team\'s own tasks above the post-call to-dos', /Team tasks 1 open/.test(tk) && /Call Pat about the January pilot/.test(tk) && await page.evaluate(() => { const a = document.getElementById('v154Tk'); return !!a && a.parentElement.id === 'apTk' && a === a.parentElement.firstElementChild; }), tk);
    await page.check('#v154Tk input[type=checkbox]'); await wait(page, 900);
    check('Ticking it marks it done for the team', setting(store, 'team_tasks').items[0].done === true && /0 open/.test(await txt(page, '#v154Tk h4')) && /1 done task/.test(await txt(page, '#v154Tk')), JSON.stringify(setting(store, 'team_tasks')));
    await page.evaluate(() => apGo('today')); await wait(page, 1500);
    check('A done task leaves Today', !(await rows(page)).some((x) => /Call Pat/.test(x.t)), '');
    await page.evaluate((id) => v154TaskOpen(id), setting(store, 'team_tasks').items[0].id); await wait(page);
    await page.click('#v154T .nw-m-foot .nw-btn-ghost:has-text("Delete")'); await wait(page);
    check('Delete asks once more', /Delete it for the team\?/.test(await txt(page, '#v154T .nw-m-foot')) && setting(store, 'team_tasks').items.length === 1, '');
    await page.click('#v154T .nw-m-foot .nw-btn-ghost:has-text("Delete it")'); await wait(page, 900);
    check('then deletes it', setting(store, 'team_tasks').items.length === 0, JSON.stringify(setting(store, 'team_tasks')));
    await ctx.close();
  }

  // 4b. Tasks opened straight from its address shows the team's tasks
  if (want('task')) {
    const { ctx, page } = await open();
    await page.goto(page.url().replace(/\/dashboard\/.*$/, '/dashboard/tasks'), { waitUntil: 'load' }); await H.settled(page, 'app'); await wait(page, 3500);
    check('Opening Tasks by its address lists the team\'s tasks', /Team tasks 1 open/.test(await txt(page, '#v154Tk')) && /Confirm the pilot owner/.test(await txt(page, '#v154Tk')), await txt(page, '#v154Tk'));
    await ctx.close();
  }

  // 2b. read marks a month old are dropped
  if (want('feed')) {
    const { ctx, page } = await open({ prefs: undefined });
    const n = await page.evaluate(() => { const s = v154St(); s.read = { old: Date.now() - 40 * 864e5, fresh: Date.now() }; v154Prune(s); return Object.keys(s.read).join(); });
    check('Read marks older than the feed are dropped', n === 'fresh', n);
    await ctx.close();
  }

  // 5. a stage move is logged and shows as a pipeline change
  if (want('moves')) {
    const { ctx, page, store } = await open({ noMoves: true });
    check('With no moves yet, Pipeline changes says where they come from', /No moves yet/.test(await txt(page, '#v154Moves')), await txt(page, '#v154Moves'));
    await page.evaluate(async (e) => { await v120Reload(); const l = v120Lead(e); await v136SetStage(l, 'onboarding'); }, L1); await wait(page, 900);
    const mv = setting(store, 'catalyst_moves');
    check('Moving a lead logs where from, where to, who and when', mv && mv.items.length === 1 && mv.items[0].to === 'onboarding' && !!mv.items[0].from && mv.items[0].from !== 'onboarding' && !!mv.items[0].by && !!mv.items[0].at, JSON.stringify(mv));
    await page.evaluate(async (e) => { const l = v120Lead(e); await v136SetStage(l, 'onboarding'); }, L1); await wait(page, 600);
    check('Setting the same stage again logs nothing', (setting(store, 'catalyst_moves') || { items: [] }).items.length === 1, '');
    await page.evaluate(() => apGo('today')); await wait(page, 1500);
    const c = await txt(page, '#v154Moves');
    check('Pipeline changes shows the lead, its company, from and to, and how long ago', /Pat QA/.test(c) && /QA Firm LLC/.test(c) && /→ Onboarding/.test(c) && /just now|min ago/.test(c), c);
    await page.click('#v154Moves .v154-mv'); await wait(page, 1500);
    check('and opens the lead', await page.evaluate(() => state.e1Lead) === L1, '');
    await ctx.close();
  }

  // 6. run a deliverable and add a client document
  if (want('deliv')) {
    const { ctx, page } = await open();
    await page.click('#v154Quick button:has-text("Run a deliverable")'); await page.waitForSelector('#v154DLead', { timeout: 8000 });
    const docs = await page.evaluate(() => [...document.querySelectorAll('#v154DDoc option')].map((o) => o.textContent));
    check('Run a deliverable offers each client and each stage\'s document, and a meeting recap', await page.locator('#v154DLead option').count() >= 1 && docs.length >= 6 && /Pre-meeting prospect brief/.test(docs[0]) && /Meeting recap/.test(docs[docs.length - 1]), JSON.stringify(docs));
    await page.selectOption('#v154DLead', L1); await page.selectOption('#v154DDoc', 's:assessment');
    await page.click('#v154D button:has-text("Continue")'); await page.waitForSelector('#v120M', { timeout: 8000 }).catch(() => {});
    const q = await txt(page, '#v120M h2');
    check('Continue asks the run question for that client and document, without moving the lead', /^Run .* for /.test(q) && !/^Move/.test(q), q);
    await page.evaluate(() => nwModalClose());
    await page.click('#v154Quick button:has-text("Run a deliverable")'); await page.waitForSelector('#v154DLead', { timeout: 8000 });
    await page.selectOption('#v154DDoc', 'recap'); await page.click('#v154D button:has-text("Continue")'); await page.waitForSelector('#v148M', { timeout: 8000 }).catch(() => {});
    check('A meeting recap opens Make a deliverable', await page.locator('#v148M').count() === 1, '');
    await page.evaluate(() => nwModalClose());
    await page.click('#v154Quick button:has-text("Add a client document")'); await page.waitForSelector('#v154ALead', { timeout: 8000 });
    await page.selectOption('#v154ALead', L1); await page.click('#v154A button:has-text("Continue")');
    await page.waitForSelector('#v145WU', { timeout: 12000 }).catch(() => {});
    check('Add a client document opens the client\'s Files with the upload ready', await page.locator('#v145WU').count() === 1 && await page.evaluate(() => state.e1Lead) === L1, await page.evaluate(() => state.e1Lead));
    await ctx.close();
  }

  // 7. recent agent runs
  if (want('runs')) {
    const { ctx, page } = await open();
    const R = await page.evaluate(() => [...document.querySelectorAll('#v154Runs .v154-run')].map((r) => r.innerText.replace(/\s+/g, ' ')));
    check('Recent agent runs show the run that needs attention first, then the finished ones', /Ad Strategist .*Needs attention/.test(R[0]) && R.slice(1).some((x) => /Intel Tracker .*Wrote the organic brief.*Done/.test(x)), JSON.stringify(R));
    check('Post-call actions show with their call and task count', R.some((x) => /Post-call actions/.test(x) && /tasks/.test(x)) || (await page.evaluate(() => v154Runs().some((r) => r.name === 'Post-call actions'))), JSON.stringify(R));
    check('The foot counts completed, running and needing attention', /\d+ completed · \d+ running · 1 need attention/.test(await txt(page, '#v154Runs .v154-foot')), await txt(page, '#v154Runs .v154-foot'));
    await ctx.close();
  }

  // 8. phone and tablet: no sideways scroll
  if (want('phone')) {
    for (const w of [390, 820]) {
      const { ctx, page } = await open({ width: w });
      const s = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, over: [...document.querySelectorAll('.v154-today *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length }));
      check('Today fits at ' + w + ' wide', s.sw <= s.iw + 1 && s.over === 0, JSON.stringify(s));
      await ctx.close();
    }
  }

  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})();
