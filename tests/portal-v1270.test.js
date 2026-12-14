// v12.70: password rules and new teams waiting for AI Paragon's approval, on the care portal (E-&-G-Home-Inc.html),
// against the stand-in for the whole Supabase project (lib/portal-backend.js) with the approval check on
// (makeBackend({approval: true}), as migration np_team_approval has it). The stand-in also plays the np-team function:
// the one email to AI Paragon, and the Approve / Decline link.
// Covered: the password checklist and its refusals on sign-up, joining from an invite, a reset link and Change password,
// and Supabase's own refusal (a leaked password); a new team set up, then held on the waiting card (no sidebar, no
// records, nothing sent through the relay); one email to AI Paragon once the pilot agreement is signed, and only one;
// Check again; the review card from the email's link (details, Approve, Decline with a second step, a wrong or broken
// link, a team already decided); the team opening by itself once approved, and the turned-down card; teams that
// already exist, and staff joining an approved team, never held; a password from before the rules still signs in.
// No real account, team or email is touched.
// Usage: node tests/portal-v1270.test.js [baseline.html]
const H = require('./lib/portal-harness');
const { makeBackend } = require('./lib/portal-backend');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const DIR = { email: 'hana@harbor.test', pw: 'Harbor-Pass-1', org: 'Harbor Care', name: 'Hana Lead', title: 'Executive Director' };
const DIR2 = { email: 'kai@cove.test', pw: 'Cove-Pass-12!', org: 'Cove Care', name: 'Kai Moss', title: 'Program Director' };

(async () => {
  const env = await H.start(process.argv[2]);
  const B = makeBackend({ approval: true });
  const errors = [];
  const RESET = {};
  const hooks = { pwned: '' };
  const rest = async (r) => {
    if (r.path.startsWith('/auth/v1/verify')) {                      // a reset link's token, traded once for a session
      let b = {}; try { b = JSON.parse(r.body || '{}'); } catch (e) {}
      const t = RESET[b.token_hash];
      if (t && !t.used) { t.used = true; const u = B.users.find((x) => x.email === t.email); return B.rest({ method: 'POST', path: '/auth/v1/token?grant_type=password', body: JSON.stringify({ email: u.email, password: u.password }), headers: {} }); }
      return { status: 400, body: { msg: 'Token has expired or is invalid' } };
    }
    if (hooks.pwned && (r.path.startsWith('/auth/v1/signup') || (r.path.startsWith('/auth/v1/user') && r.method === 'PUT'))) {
      let b = {}; try { b = JSON.parse(r.body || '{}'); } catch (e) {}
      if (b.password === hooks.pwned) return { status: 422, body: { code: 'weak_password', msg: 'Password is known to be weak and easy to guess, please choose a different one.', weak_password: { reasons: ['pwned'] } } };
    }
    return B.rest(r);
  };
  async function open(viewport) {
    const { ctx, page } = await H.newPage(env, { rest, bucket: errors, viewport: viewport || { width: 1440, height: 900 } });
    await B.route(ctx);
    page.on('dialog', (d) => d.accept());
    return { ctx, page };
  }
  const PORTAL = env.BASE + '/portal.html';
  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const inApp = (page) => page.waitForFunction(() => el('app').classList.contains('on') && typeof state !== 'undefined' && state.role, null, { timeout: 20000 });
  const settle = (page, ms) => page.waitForTimeout(ms || 500);
  const until = async (fn, ms) => { const end = Date.now() + (ms || 6000); while (Date.now() < end) { try { if (fn()) return true; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); } return false; };
  const err = (page) => page.evaluate(() => { const e = el('liErr'); return e && getComputedStyle(e).display !== 'none' ? e.innerText : ''; });
  const toastOf = (page) => page.evaluate(() => (el('toastTxt') || el('toast') || {}).textContent || '');
  const rules = (page, id) => page.evaluate((id) => { const l = el(id + 'Rules'); if (!l || l.offsetParent === null) return null;
    return [...l.querySelectorAll('li')].map((li) => li.getAttribute('data-r') + (li.classList.contains('ok') ? '+' : '-')).join(' '); }, id);
  const gate = (page) => page.evaluate(() => { const g = el('teamGate'); return { on: !!g && g.offsetParent !== null, gated: document.documentElement.classList.contains('np-gated'),
    h: g ? (g.querySelector('h1') || {}).innerText || '' : '', text: g ? g.innerText : '',
    side: (() => { const s = document.querySelector('.app.on>.sidebar'); return !!s && getComputedStyle(s).display !== 'none'; })(),
    top: (() => { const t = document.querySelector('.topbar'); return !!t && getComputedStyle(t).display !== 'none'; })() }; });
  async function signPilot(page, who) {
    if (!(await page.locator('#pgAccept').count())) return false;
    if (await page.locator('#pgAgency').isVisible()) await page.fill('#pgAgency', who.org || '');
    await page.fill('#pgName', who.name); await page.fill('#pgTitle', who.title || 'Staff');
    await page.check('#pgAccept'); await page.locator('#modal button:has-text("Continue")').click();
    await page.waitForFunction(() => !window._gateLock && !el('modal').classList.contains('on'), null, { timeout: 10000 }).catch(() => {});
    return true;
  }
  async function signUpForm(page, who) {
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    await page.click('text=Get your team started');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'regOrg');
    await page.fill('#regOrg', who.org); await page.fill('#regName', who.name); await page.fill('#regRole', who.title);
    await page.fill('#liEmail', who.email);
  }
  async function setupAndAgreement(page, who) {
    await page.waitForFunction(() => el('onbRoot') && el('onbRoot').classList.contains('on'), null, { timeout: 20000 });
    for (let i = 0; i < 8; i++) {
      if (!(await page.evaluate(() => el('onbRoot').classList.contains('on')))) break;
      await page.locator('#onbRoot .opt >> visible=true').first().click().catch(() => {});
      await page.locator('#onbRoot #next').click(); await settle(page, 400);
    }
    await inApp(page); await settle(page, 1500);
    if (!(await page.locator('#pgAccept').count())) { await page.locator('#teamGate button:has-text("Sign the pilot agreement")').click().catch(() => {}); await settle(page, 400); }
    return signPilot(page, who);
  }

  // ---------------- 1. sign-up: the password rules ----------------
  const D = await open();
  let org = '';
  {
    const page = D.page;
    await signUpForm(page, DIR);
    check('Set up a new team shows the password checklist, nothing ticked yet', (await rules(page, 'liPw')) === 'len- up- low- num- sym-', await rules(page, 'liPw'));
    check('the password box says Create a password and asks for a new password', await page.evaluate(() => el('liPw').placeholder === 'Create a password'));
    await page.fill('#liPw', 'abc');
    check('typing ticks what the password already has (a lowercase letter)', (await rules(page, 'liPw')) === 'len- up- low+ num- sym-', await rules(page, 'liPw'));
    await page.fill('#liPw', 'Harbor-Pass-1');
    check('a password with all five ticks every line', (await rules(page, 'liPw')) === 'len+ up+ low+ num+ sym+', await rules(page, 'liPw'));
    const sr = await page.evaluate(() => [...el('liPwRules').querySelectorAll('.np-sr')].map((s) => s.textContent).join('|'));
    check('screen readers hear done or still needed on each line', sr === ' (done)| (done)| (done)| (done)| (done)', sr);
    const tries = [['harbor-pass-1', /needs an uppercase letter/], ['HARBOR-PASS-1', /needs a lowercase letter/], ['Harbor-Pass', /needs a number/], ['HarborPass1', /needs a special character/], ['Hb-1x', /needs at least 8 characters/], ['harbor', /at least 8 characters, an uppercase letter, a number and a special character/]];
    for (const [pw, re] of tries) {
      await page.fill('#liPw', pw); await page.click('#liGo'); await settle(page, 300);
      check('sign-up refuses "' + pw + '" and says what is missing', re.test(await err(page)), await err(page));
    }
    check('no login is made for a refused password', !B.users.some((u) => u.email === DIR.email));
    hooks.pwned = 'Password-123!';
    await page.fill('#liPw', 'Password-123!'); await page.click('#liGo'); await settle(page, 700);
    check('a password Supabase finds in a data leak is refused in plain words', /turned up in a data leak/.test(await err(page)), await err(page));
    hooks.pwned = '';
    await page.fill('#liPw', DIR.pw); await page.click('#liGo');
    check('a password with all five signs up, and setup starts', await setupAndAgreement(page, DIR));
    org = B.myOrg(DIR.email);
    check('the new team waits for approval in the database', !!org && B.approvals[org].state === 'pending', JSON.stringify(B.approvals[org]));
  }

  // ---------------- 2. the waiting card ----------------
  {
    const page = D.page;
    await page.waitForFunction(() => el('teamGate'), null, { timeout: 10000 }).catch(() => {});
    let g = await gate(page);
    check('after the pilot agreement the team sees the waiting card in place of the dashboard', g.on && g.gated && /Your team is waiting for approval/.test(g.h), JSON.stringify(g).slice(0, 300));
    check('the card names the team and the email AI Paragon will write to', /Harbor Care/.test(g.text) && g.text.includes(DIR.email) && /opens your dashboard by itself/.test(g.text), g.text);
    check('no sidebar and no top bar while it waits', !g.side && !g.top, JSON.stringify(g));
    check('it offers Check again and Sign out, and a way to ask', /Check again/.test(g.text) && /Sign out/.test(g.text) && /support@aiparagonconsulting\.com/.test(g.text));
    await until(() => B.teamMails.length >= 1);
    const m = B.teamMails[0] || {};
    check('AI Paragon gets one email about the team, once the agreement is signed', B.teamMails.length === 1 && m.kind === 'review' && m.org === org && m.to === 'support@aiparagonconsulting.com', JSON.stringify(B.teamMails).slice(0, 300));
    check('the email carries the team, its sign-in, the legal name and who signed', m.info && m.info.team === DIR.org && m.info.login === DIR.email && m.info.legal === DIR.org && m.info.signer === DIR.name && m.info.title === DIR.title, JSON.stringify(m.info));
    check('a team waiting cannot keep records (a client is refused by the database)', await page.evaluate(async () => {
      const r = await fetch(BACKEND.url + '/rest/v1/np_demo_clients', { method: 'POST', headers: { apikey: BACKEND.anon, Authorization: 'Bearer ' + sbTok(), 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'qa-c1', uci: '7350214', name: 'QA' }) });
      return r.status === 403; }) && !B.rows('np_demo_clients').length);
    check('and nothing it does goes out through the relay', !B.relay.some((r) => r.org === org), JSON.stringify(B.relay.filter((r) => r.org === org)).slice(0, 200));
    await page.click('#teamGateCheck'); await settle(page, 700);
    check('Check again says it is not approved yet, and the card stays', /Not approved yet/.test(await toastOf(page)) && (await gate(page)).on, await toastOf(page));
    await page.reload({ waitUntil: 'load' }); await booted(page); await settle(page, 2000);
    g = await gate(page);
    check('after a reload it still waits, with no second email', g.on && B.teamMails.length === 1, JSON.stringify([g.on, B.teamMails.length]));
    check('its settings were kept while it waited (team name and email)', (B.prog(org, 'org') || {}).name === DIR.org && (B.prog(org, 'email') || {}).v === DIR.email);
  }
  // a phone
  {
    const P = await open({ width: 390, height: 844 });
    await P.page.goto(PORTAL, { waitUntil: 'load' }); await booted(P.page);
    await P.page.fill('#liEmail', DIR.email); await P.page.fill('#liPw', DIR.pw); await P.page.click('#liGo'); await settle(P.page, 2500);
    const g = await gate(P.page);
    const wide = await P.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('on a phone the card fits the screen, with no menu', g.on && !g.top && wide <= 0, JSON.stringify([g.on, g.top, wide]));
    await P.ctx.close();
  }

  // ---------------- 3. the review link ----------------
  const key = B.teamKey(org);
  {
    const R = await open();
    const page = R.page;
    await page.goto(PORTAL + '?team-review=' + org + '&k=' + 'b'.repeat(64) + '&a=approve', { waitUntil: 'load' }); await booted(page); await settle(page, 800);
    check('a link with the wrong key says it is not valid, and shows nothing', /isn.t valid any more/.test(await page.evaluate(() => el('loginSub').textContent)) && !(await page.locator('#trevOk').count()));
    await page.goto(PORTAL + '?team-review=' + org + '&k=nope&a=approve', { waitUntil: 'load' }); await booted(page); await settle(page, 600);
    check('a broken link is just the sign-in page', !/waiting for approval/.test(await page.evaluate(() => el('loginTitle').textContent)) && await page.isVisible('#liEmail'));
    await page.goto(PORTAL + '?team-review=' + org + '&k=' + key + '&a=approve', { waitUntil: 'load' }); await booted(page); await settle(page, 800);
    const card = await page.evaluate(() => ({ title: el('loginTitle').textContent, sub: el('loginSub').textContent, text: (el('teamRevBox') || {}).innerText || '', form: getComputedStyle(el('credBox')).display, g: !!(el('liGoogle') && el('liGoogle').offsetParent) }));
    check('the email’s link opens the review card, not the sign-in form', /New team waiting for approval/.test(card.title) && card.form === 'none' && !card.g, JSON.stringify(card).slice(0, 300));
    check('the card shows the team, the legal name, who signed, the email and the dates', /Harbor Care/.test(card.text) && /Hana Lead, Executive Director/.test(card.text) && card.text.includes(DIR.email) && /Set up/.test(card.text) && /Agreement signed/.test(card.text), card.text);
    check('nothing is approved just by opening the link', B.approvals[org].state === 'pending');
    await page.click('#trevOk'); await settle(page, 800);
    const after = await page.evaluate(() => ({ sub: el('loginSub').textContent, note: ((el('teamRevBox') || {}).querySelector('.np-trev-note') || {}).innerText || '', btn: !!el('trevOk') }));
    check('Approve team approves it, says so, and the buttons go', B.approvals[org].state === 'approved' && /This team is approved/.test(after.sub) && /Approved\. Harbor Care can use the portal now/.test(after.note) && !after.btn, JSON.stringify(after));
    const am = B.teamMails.find((x) => x.kind === 'approved');
    check('the director gets an email that the team is open', !!am && am.to === DIR.email && /We emailed/.test(after.note), JSON.stringify(am));
    await page.goto(PORTAL + '?team-review=' + org + '&k=' + key + '&a=decline', { waitUntil: 'load' }); await booted(page); await settle(page, 800);
    check('the same link again shows it approved, with no buttons to change it', /This team is approved/.test(await page.evaluate(() => el('loginSub').textContent)) && !(await page.locator('#teamRevBox button').count()));
    await R.ctx.close();
  }

  // ---------------- 4. the team opens by itself ----------------
  {
    const page = D.page;
    await page.click('#teamGateCheck');
    await page.waitForFunction(() => !el('teamGate') && el('app').classList.contains('on') && state.role, null, { timeout: 15000 }).catch(() => {});
    await settle(page, 1500);
    const s = await page.evaluate(() => ({ gated: document.documentElement.classList.contains('np-gated'), role: state.role, view: state.view, team: agencyName(), side: getComputedStyle(document.querySelector('.app.on>.sidebar')).display !== 'none' }));
    check('once approved, Check again opens the dashboard as its director', !s.gated && s.role === 'director' && /Harbor Care/.test(s.team) && s.side, JSON.stringify(s));
    check('and records now save (a client)', await page.evaluate(async () => {
      const r = await fetch(BACKEND.url + '/rest/v1/np_demo_clients', { method: 'POST', headers: { apikey: BACKEND.anon, Authorization: 'Bearer ' + sbTok(), 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'qa-c2', uci: '7350214', name: 'QA' }) });
      return r.status === 201; }));
  }

  // ---------------- 5. a team turned down ----------------
  {
    const C = await open();
    const page = C.page;
    await signUpForm(page, DIR2); await page.fill('#liPw', DIR2.pw); await page.click('#liGo');
    await setupAndAgreement(page, DIR2);
    const org2 = B.myOrg(DIR2.email);
    await until(() => B.teamMails.some((x) => x.kind === 'review' && x.org === org2));
    check('a second new team waits too, with its own email to AI Paragon', (await gate(page)).on && B.teamMails.filter((x) => x.kind === 'review').length === 2);
    const R = await open();
    await R.page.goto(PORTAL + '?team-review=' + org2 + '&k=' + B.teamKey(org2) + '&a=decline', { waitUntil: 'load' }); await booted(R.page); await settle(R.page, 800);
    const ask = await R.page.evaluate(() => (el('teamRevBox') || {}).innerText || '');
    check('the Decline link asks once more before it declines', /Decline Cove Care\?/.test(ask) && /Yes, decline/.test(ask) && B.approvals[org2].state === 'pending', ask);
    await R.page.click('#teamRevBox button:has-text("Back")'); await settle(R.page, 200);
    check('Back goes to the card with Approve team', await R.page.isVisible('#trevOk'));
    await R.page.click('#teamRevBox button:has-text("Decline")'); await settle(R.page, 200);
    await R.page.click('#teamRevBox button:has-text("Yes, decline")'); await settle(R.page, 800);
    const note = await R.page.evaluate(() => ((el('teamRevBox') || {}).querySelector('.np-trev-note') || {}).innerText || '');
    check('Yes, decline turns it down, and no email goes to the team', B.approvals[org2].state === 'declined' && /Declined/.test(note) && !B.teamMails.some((x) => x.kind === 'approved' && x.org === org2), note);
    await R.ctx.close();
    await page.click('#teamGateCheck'); await settle(page, 800);
    const g = await gate(page);
    check('the team’s card says it wasn’t approved, with Sign out', g.on && /This team wasn.t approved/.test(g.h) && /Sign out/.test(g.text) && !/Check again/.test(g.text), JSON.stringify(g).slice(0, 300));
    await C.ctx.close();
  }

  // ---------------- 6. existing teams, an old password, and staff joining ----------------
  const oldOrg = 'org_old_team_1';
  B.addUser('olive@oak.test', 'oak-pass-1', oldOrg, 'director');
  B.program.push({ org_id: oldOrg, key: 'org', value: { name: 'Oak House' }, updated_by: 'qa', updated_at: new Date().toISOString() });
  B.program.push({ org_id: oldOrg, key: 'pilot', value: { agreed: true }, updated_by: 'qa', updated_at: new Date().toISOString() });
  {
    const O = await open();
    const page = O.page;
    await page.goto(PORTAL, { waitUntil: 'load' }); await booted(page);
    check('the sign-in page shows no password checklist', (await rules(page, 'liPw')) === null);
    await page.fill('#liEmail', 'olive@oak.test'); await page.fill('#liPw', 'oak-pass-1'); await page.click('#liGo');
    await inApp(page); await settle(page, 1500);
    if (await page.locator('#pgAccept').count()) await signPilot(page, { org: 'Oak House', name: 'Olive Oak', title: 'Director' });
    const s = await page.evaluate(() => ({ gated: document.documentElement.classList.contains('np-gated'), gate: !!el('teamGate'), team: agencyName() }));
    check('a team that was there before is approved, and a password from before the rules still signs in', !s.gated && !s.gate && /Oak House/.test(s.team), JSON.stringify(s));
    // Change password follows the rules
    await page.evaluate(() => { closeAll(); openCredentials(); }); await settle(page, 300);
    check('Change password shows the checklist', (await rules(page, 'crPw')) === 'len- up- low- num- sym-', await rules(page, 'crPw'));
    await page.fill('#crPw', 'oak-pass-22'); await page.fill('#crPw2', 'oak-pass-22'); await page.click('#crGo'); await settle(page, 400);
    check('Change password refuses one without an uppercase letter', /needs an uppercase letter/.test(await toastOf(page)) && B.users.find((u) => u.email === 'olive@oak.test').password === 'oak-pass-1', await toastOf(page));
    hooks.pwned = 'Oak-Pass-22!';
    await page.fill('#crPw', 'Oak-Pass-22!'); await page.fill('#crPw2', 'Oak-Pass-22!'); await page.click('#crGo'); await settle(page, 600);
    check('and one Supabase finds in a data leak, in plain words', /data leak/.test(await toastOf(page)), await toastOf(page));
    hooks.pwned = '';
    await page.fill('#crPw', 'Oak-Pass-23!'); await page.fill('#crPw2', 'Oak-Pass-23!'); await page.click('#crGo'); await settle(page, 700);
    check('a password with all five is saved', /Password changed/.test(await toastOf(page)) && B.users.find((u) => u.email === 'olive@oak.test').password === 'Oak-Pass-23!', await toastOf(page));
    await O.ctx.close();
  }
  // staff invited to an approved team
  {
    const tok = 'qa-join-' + Date.now().toString(36);
    B.rows('np_demo_staff').push({ id: 's-qa1', org_id: oldOrg, name: 'Theo Grant', email: 'theo@oak.test', home: 'Oak House', role: 'DSP' });
    B.rows('np_demo_invites').push({ id: 9001, org_id: oldOrg, token: tok, email: 'theo@oak.test', name: 'Theo Grant', sid: 's-qa1', access: 'staff', role_title: 'DSP', created_at: new Date().toISOString() });
    const S = await open();
    const page = S.page;
    await page.goto(PORTAL + '?join=' + tok, { waitUntil: 'load' }); await booted(page);
    await page.waitForFunction(() => /Join/.test((el('loginTitle') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    check('the invite page shows the checklist too', /^len- /.test((await rules(page, 'liPw')) || ''), await rules(page, 'liPw'));
    await page.fill('#liPw', 'theo-pass-1'); if (await page.locator('#liPw2').count()) await page.fill('#liPw2', 'theo-pass-1');
    await page.click('#liGo'); await settle(page, 700);
    check('joining refuses a password without the rules, and makes no login', /needs an uppercase letter/.test(await err(page)) && !B.users.some((u) => u.email === 'theo@oak.test'), await err(page));
    await page.fill('#liPw', 'Theo-Pass-1'); if (await page.locator('#liPw2').count()) await page.fill('#liPw2', 'Theo-Pass-1');
    await page.click('#liGo');
    await page.waitForFunction(() => typeof state !== 'undefined' && state.role === 'staff', null, { timeout: 20000 }).catch(() => {});
    await settle(page, 1500);
    if (await page.locator('#pgAccept').count()) await signPilot(page, { name: 'Theo Grant', title: 'DSP' });
    const su = B.users.find((u) => u.email === 'theo@oak.test');
    const mem = B.members.filter((m) => su && m.user_id === su.id);
    const s = await page.evaluate(() => ({ role: state.role, gated: document.documentElement.classList.contains('np-gated'), team: agencyName() }));
    check('staff joining an approved team go straight in, never held', mem.length === 1 && mem[0].org_id === oldOrg && s.role === 'staff' && !s.gated && /Oak House/.test(s.team), JSON.stringify([mem, s]));
    check('and no email goes to AI Paragon for them', !B.teamMails.some((x) => x.org === oldOrg));
    await S.ctx.close();
  }
  // a reset link
  {
    const X = await open();
    const page = X.page;
    RESET['qa-reset-1'] = { email: 'olive@oak.test' };
    await page.goto(PORTAL + '?reset=qa-reset-1', { waitUntil: 'load' }); await booted(page); await settle(page, 300);
    check('the reset link shows the checklist under New password', /Choose a new password/.test(await page.evaluate(() => el('loginTitle').textContent)) && (await rules(page, 'rsPw')) === 'len- up- low- num- sym-' && await page.evaluate(() => el('rsPw').autocomplete === 'new-password'));
    await page.fill('#rsPw', 'oak-new-22'); await page.fill('#rsPw2', 'oak-new-22'); await page.click('#rsGo'); await settle(page, 300);
    check('reset refuses a password without the rules', /needs an uppercase letter/.test(await page.evaluate(() => el('rsErr').innerText)), await page.evaluate(() => el('rsErr').innerText));
    await page.fill('#rsPw', 'Oak-New-22!'); await page.fill('#rsPw2', 'Oak-New-22!'); await page.click('#rsGo'); await settle(page, 800);
    check('a password with all five is saved', (await page.evaluate(() => el('loginTitle').textContent)) === 'Password changed' && B.users.find((u) => u.email === 'olive@oak.test').password === 'Oak-New-22!');
    check('and the checklist goes with the reset form', (await rules(page, 'rsPw')) === null);
    await X.ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await D.ctx.close();
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n' + failures.map((f) => '  - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
