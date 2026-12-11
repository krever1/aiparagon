// v12.66 tests for E-&-G-Home-Inc.html (#2, the care portal): choosing calendars (Erica, Dec 10). Ezra keeps his
// personal appointments on his main Google calendar and wants only a calendar such as "ENG Home" in the portal, and some
// people keep theirs in Apple's iCloud. Choose your Google calendars turns a main calendar off, keeps or drops the
// calendars added by ID and picks where portal appointments go; Apple, Outlook and other calendar links are kept by the
// np-ical server function and shown read only; one Add calendar menu has it all. Signed in to a stub team; np-gcal,
// np-ical and Google are answered by the suite. See tests/README.md.
// Usage: node tests/portal-v1266.test.js [baseline.html]
const H = require('./lib/portal-harness');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const NOW = new Date(Date.UTC(2026, 11, 10, 9, 0, 0));                 // Thu Dec 10 2026, 9:00 UTC
const at = (d, h) => new Date(Date.UTC(2026, 11, d, h, 0)).toISOString();
const A1 = { id: 'a1111111111111111', email: 'ezra@gmail.test', tok: 'tokA' };
const OWN = 'eng-home@group.calendar.google.com';
const LINK = 'webcal://p01-caldav.icloud.com/published/2/MTIzNDU2Nzg5MDEyMzQ1Njc4OTAxMjM0NTY3ODkw';
const IC1 = 'i0123456789ab', IC2 = 'iba9876543210';

(async () => {
  const env = await H.start(process.argv[2]);
  const errors = [];
  const dir = 'ezra@maple.test';
  const S = { email: dir, password: 'qa-pass-1234', role: 'director',
    program: [{ key: 'users', value: { map: { [dir]: { name: 'Ezra Director', role: 'director', title: 'Executive Director' } } } },
      { key: 'hidesample', value: { v: true } },
      { key: 'pilot', value: { signatures: { ['u:' + dir]: { by: 'Ezra Director', at: 'Oct 1, 2026', role: 'Director' } } } }] };

  // np-gcal (one Google account) and np-ical (the person's links, kept here as the server would)
  const NG = { connected: true, n: 0 };
  const IC = { cals: [], evs: [], errs: {}, calls: [], next: [IC1, IC2], addReply: null };
  const rest = async ({ method, path, body }) => {
    if (path.startsWith('/auth/v1/token?grant_type=refresh_token')) return { status: 200, body: { access_token: 'qa-access-token', refresh_token: 'qa-refresh-token', expires_in: 3600, token_type: 'bearer', user: { id: 'qa-user', email: dir } } };
    if (path.startsWith('/auth/v1/user')) return { status: 200, body: { id: 'qa-user', email: dir } };
    if (path.startsWith('/functions/v1/np-gcal')) {
      if (method !== 'POST') return { status: 204, body: '' };
      const b = JSON.parse(body || '{}');
      if (b.action === 'token' && NG.connected) { const m = { id: A1.id, email: A1.email, access_token: A1.tok + '-' + (++NG.n), expires_in: 3600 };
        return { status: 200, body: { ready: true, multi: true, max: 5, connected: true, accounts: [m], account: m.id, email: m.email, access_token: m.access_token, expires_in: 3600 } }; }
      return { status: 200, body: { ready: true, connected: false } };
    }
    if (path.startsWith('/functions/v1/np-ical')) {
      if (method !== 'POST') return { status: 204, body: '' };
      const b = JSON.parse(body || '{}'); IC.calls.push(b);
      const list = () => IC.cals.map((c) => ({ id: c.id, name: c.name, host: c.host, added_at: '2026-12-10T09:00:00Z' }));
      if (b.action === 'list') return { status: 200, body: { ok: true, cals: list() } };
      if (b.action === 'add') {
        if (IC.addReply) return IC.addReply;
        const ex = IC.cals.find((c) => c.url === b.url);
        if (ex) return { status: 200, body: { ok: true, id: ex.id, existing: true, name: ex.name, kind: 'apple', cals: list() } };
        const id = IC.next.shift(); IC.cals.push({ id, name: b.name || 'Home', host: 'p01-caldav.icloud.com', url: b.url });
        return { status: 200, body: { ok: true, id, existing: false, name: b.name || 'Home', kind: 'apple', cals: list() } };
      }
      if (b.action === 'remove') { IC.cals = IC.cals.filter((c) => c.id !== b.id); return { status: 200, body: { ok: true, removed: true, cals: list() } }; }
      if (b.action === 'events') return { status: 200, body: { ok: true,
        cals: IC.cals.map((c) => IC.errs[c.id] ? { id: c.id, ok: false, error: IC.errs[c.id] } : { id: c.id, ok: true, name: c.name }),
        events: IC.evs.filter((e) => IC.cals.some((c) => c.id === e.cal && !IC.errs[c.id])) } };
      return { status: 400, body: { error: 'Unknown action.' } };
    }
    return null;
  };
  // Google: Ezra's main calendar (personal), and ENG Home; writes are recorded
  const G = { asked: [], writes: [], has: {} };
  const ev = (id, title, d, h) => ({ id, status: 'confirmed', summary: title, start: { dateTime: at(d, h) }, end: { dateTime: at(d, h + 1) }, htmlLink: 'https://www.google.com/calendar/event?eid=' + id });
  const google = async (route) => {
    const req = route.request(), u = new URL(req.url()), method = req.method();
    const send = (status, b) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    const m = u.pathname.match(/\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/);
    if (!m) return send(404, {});
    const cal = decodeURIComponent(m[1]), eid = m[2] ? decodeURIComponent(m[2]) : '';
    if (method === 'GET' && !eid) {
      G.asked.push(cal);
      if (cal === 'primary') return send(200, { summary: '', items: [ev('p1', 'Dentist (personal)', 11, 17), ev('p2', 'Lunch with Sam', 12, 19)] });
      if (cal === OWN) return send(200, { summary: 'ENG Home', items: [ev('o1', 'House meeting', 11, 18)] });
      return send(404, { error: { message: 'Not Found' } });
    }
    if (method === 'POST' && !eid) { const id = 'new' + (G.writes.length + 1); G.writes.push({ method, cal, id }); G.has[id] = cal; return send(200, { id }); }
    if (eid) { G.writes.push({ method, cal, eid }); return G.has[eid] === cal ? send(method === 'DELETE' ? 204 : 200, method === 'DELETE' ? {} : { id: eid }) : send(404, { error: { message: 'Not Found' } }); }
    return send(400, {});
  };

  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const signedIn = async (viewport) => {
    const { ctx, page } = await H.newPage(env, { session: S, bucket: errors, rest, viewport: viewport || { width: 1440, height: 1000 } });
    await page.clock.setFixedTime(NOW);
    await page.route('https://www.googleapis.com/calendar/**', google);
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(page);
    await page.fill('#liEmail', S.email); await page.fill('#liPw', S.password); await page.click('#liGo');
    await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on'), null, { timeout: 20000 });
    if (NG.connected) await page.waitForFunction(() => GCAL.connected && !GCAL.loading, null, { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => ICAL.who !== '', null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { window.__toasts = []; const o = window.toast; window.toast = function (m) { window.__toasts.push(String(m)); return o.apply(this, arguments); }; closeAll(); go('calendar'); });
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  const toasts = (page) => page.evaluate(() => window.__toasts.slice());
  const lastToast = async (page) => (await toasts(page)).slice(-1)[0] || '';
  const menu = async (page) => { await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('#view .v1243-cc .v1245-add').click()); await page.waitForTimeout(150);
    return page.evaluate(() => [...document.querySelectorAll('#cxMenu .cx-mi b')].map((x) => x.textContent.trim())); };
  const pick = async (page, label) => { await page.click(`#cxMenu .cx-mi:has-text("${label}")`); await page.waitForTimeout(300); };
  const titles = (page) => page.evaluate(() => extEvents().map((e) => e.title).sort());
  const chips = (page) => page.evaluate(() => [...document.querySelectorAll('#view .v1243-c span')].map((x) => x.textContent.trim()));

  const { ctx, page } = await signedIn();

  // ---------------- 1. one Add calendar menu ----------------
  check('1a the version is v12.66 or later', await page.evaluate(() => /^v12\.(6[6-9]|[7-9]\d)(\.\d+)? beta$/.test(APP_VERSION)));
  const m1 = await menu(page);
  check('1b the menu has every way to add a calendar, in one place',
    JSON.stringify(m1) === JSON.stringify(['Choose your Google calendars', 'Link another Google account', 'Add an Apple or Outlook calendar', 'Create a portal calendar']), JSON.stringify(m1));   // v12.67: with the calendar list on, Choose has every Google calendar (no Add a Google calendar)
  await page.evaluate(() => cxMenuClose());
  check('1c at sign-in the page asked np-ical for this person’s links, nothing else', IC.calls.length >= 1 && IC.calls[0].action === 'list' && Object.keys(IC.calls[0]).join() === 'action', JSON.stringify(IC.calls[0]));

  // ---------------- 2. Choose your Google calendars: ENG Home only, appointments there ----------------
  await page.evaluate((own) => { const k = userKey(); USER_SET[k] = Object.assign({}, USER_SET[k] || {}, { gcals: [{ id: own, name: 'ENG Home', color: '#0B8043', acct: 'a1111111111111111' }] }); }, OWN);
  await page.evaluate(async () => { await gcalFetch(true); });
  const t2 = await titles(page);
  check('2a before: the main calendar’s personal events show, with ENG Home', t2.includes('Dentist (personal)') && t2.includes('House meeting'), JSON.stringify(t2));
  await menu(page); await pick(page, 'Choose your Google calendars');
  const w2 = await page.evaluate(() => ({ title: el('mdTitle').textContent, main: [...document.querySelectorAll('#modal [data-gch-main]')].map((c) => c.checked),
    cal: [...document.querySelectorAll('#modal [data-gch-cal]')].map((c) => c.getAttribute('data-gch-cal') + ':' + c.checked),
    opts: [...document.querySelectorAll('#gchTo option')].map((o) => o.textContent), to: el('gchTo').value }));
  check('2b the window lists the main calendar and ENG Home, both ticked', /Choose your Google calendars/.test(w2.title) && w2.main.join() === 'true' && w2.cal.join() === OWN + ':true', JSON.stringify(w2));
  check('2c appointments go to the main calendar until changed', w2.to === 'main:' + A1.id && w2.opts.join('|') === 'Main calendar (ezra@gmail.test)|ENG Home', JSON.stringify(w2));
  await page.uncheck('#modal [data-gch-main]');
  const warn1 = await page.evaluate(() => !el('gchWarn').hidden && el('gchWarn').textContent);
  check('2d main unticked while appointments still go there: it says so', /still go to that main calendar/.test(warn1 || ''), String(warn1));
  await page.uncheck('#modal [data-gch-cal]');
  const warn2 = await page.evaluate(() => el('gchWarn').textContent);
  check('2e everything unticked: nothing from Google will show', /Nothing from Google will show/.test(warn2), warn2);
  await page.check('#modal [data-gch-cal]');
  await page.selectOption('#gchTo', 'cal:' + OWN);
  check('2f ENG Home picked for appointments: no warning', await page.evaluate(() => el('gchWarn').hidden));
  G.asked = [];
  await page.click('#gchSave'); await page.waitForTimeout(500);
  const set2 = await page.evaluate(() => { const u = USER_SET[userKey()] || {}; return { off: u.gcalNoMain, to: u.gcalTo }; });
  check('2g saved for the person: main calendar off, appointments to ENG Home', JSON.stringify(set2.off) === JSON.stringify([A1.id]) && set2.to === OWN, JSON.stringify(set2));
  const t2b = await titles(page);
  check('2h after: only ENG Home’s events show, none of the personal ones', t2b.join('|') === 'House meeting', JSON.stringify(t2b));
  const c2 = await chips(page);
  check('2i the chips: ENG Home, no main Google calendar', c2.includes('ENG Home') && !c2.includes('Google Calendar'), JSON.stringify(c2));
  check('2j the main calendar is not read when nothing of the portal’s is there', !G.asked.includes('primary') && G.asked.includes(OWN), JSON.stringify(G.asked));
  const to2 = await lastToast(page);
  check('2k the toast says what shows and where appointments go', /Saved\. 1 Google calendar shows here\. Portal appointments you send to Google go to ENG Home\./.test(to2), to2);

  // ---------------- 3. portal appointments go to ENG Home, and follow it ----------------
  const note3 = await page.evaluate(() => { openApptForm(null, '2026-12-14', '10:00'); return (el('apGcal') && el('apGcal').closest('label').textContent) || ''; });
  check('3a the booking form says the appointment goes to ENG Home', /Added to ENG Home in your Google Calendar/.test(note3), note3.slice(0, 200));
  await page.evaluate(() => closeAll());
  G.writes = [];
  await page.evaluate(() => { window.__a3 = { id: 'qa-a3', cid: null, date: '2026-12-14', time: '10:00', dur: 30, title: 'Team meeting', loc: '', type: 'Meeting', cancelled: 0 }; APPTS.push(window.__a3); gcalPush(window.__a3); });
  await page.waitForTimeout(500);
  check('3b gcalPush writes to ENG Home, not the main calendar', G.writes.length === 1 && G.writes[0].method === 'POST' && G.writes[0].cal === OWN, JSON.stringify(G.writes));
  check('3c ...and the toast names it', /Added to ENG Home in your Google Calendar too\./.test(await lastToast(page)), await lastToast(page));
  check('3d the appointment keeps the Google id', await page.evaluate(() => window.__a3.gid === 'new1'));
  // appointments go back to the main calendar: a change still finds the copy in ENG Home
  await page.evaluate(() => userSetSave({ gcalTo: '' }));
  G.writes = [];
  const ok3 = await page.evaluate(async () => { window.__a3.time = '11:00'; return gcalUpdate(window.__a3); });
  check('3e moved after appointments go elsewhere: the change still reaches ENG Home', ok3 === true && G.writes.map((w) => w.cal).join() === 'primary,' + OWN, JSON.stringify(G.writes));
  G.writes = [];
  const ok3b = await page.evaluate(async () => gcalDelete(window.__a3));
  check('3f ...and so does a delete', ok3b === true && G.writes.slice(-1)[0].method === 'DELETE' && G.writes.slice(-1)[0].cal === OWN, JSON.stringify(G.writes));
  await page.evaluate(() => { APPTS.splice(APPTS.indexOf(window.__a3), 1); userSetSave({ gcalTo: 'eng-home@group.calendar.google.com' }); });
  // with appointments in Google, a main calendar turned off is read to follow them, and still shows nothing
  await page.evaluate(() => { window.__a3b = { id: 'qa-a3b', cid: null, date: '2026-12-15', time: '10:00', dur: 30, title: 'Visit', loc: '', type: 'Meeting', cancelled: 0, gid: 'p9' }; APPTS.push(window.__a3b); });
  G.asked = [];
  await page.evaluate(async () => { await gcalFetch(true); });
  check('3g main off but the portal has appointments in Google: it is read to follow them', G.asked.includes('primary'), JSON.stringify(G.asked));
  check('3h ...and none of its events show', !(await titles(page)).includes('Dentist (personal)'), JSON.stringify(await titles(page)));
  await page.evaluate(() => { APPTS.splice(APPTS.indexOf(window.__a3b), 1); });

  // ---------------- 4. the choice is in Calendar settings too ----------------
  await page.evaluate(() => { closeAll(); settingsHub('cal'); }); await page.waitForTimeout(300);
  const s4 = await page.evaluate(() => document.querySelector('#modal [data-gcals]').innerText);
  check('4a settings: the main calendar says it is hidden here', /Hidden here/.test(s4), s4.slice(0, 300));
  check('4b settings: ENG Home says appointments go there', /ENG Home[\s\S]*Portal appointments you send to Google go here/.test(s4), s4.slice(0, 300));
  await page.click('#modal [data-gcals] button:has-text("Choose which calendars show")'); await page.waitForTimeout(300);
  check('4c Choose which calendars show opens the window, with Back to settings', await page.evaluate(() => /Choose your Google calendars/.test(el('mdTitle').textContent) && !!document.querySelector('#mdTitle .md-back')));
  // Add another Google calendar from the window, then Back: the ticks made are kept
  await page.uncheck('#modal [data-gch-cal]');
  await page.click('#modal button:has-text("Add another Google calendar")'); await page.waitForTimeout(300);
  check('4d Add another Google calendar opens the ID form', await page.evaluate(() => /Add a Google calendar/.test(el('mdTitle').textContent)));
  await page.click('#mdTitle .md-back'); await page.waitForTimeout(300);
  check('4e Back: the window keeps what was unticked', await page.evaluate(() => /Choose your Google calendars/.test(el('mdTitle').textContent) && !document.querySelector('#modal [data-gch-cal]').checked));
  await page.click('#modal button:has-text("Cancel")'); await page.waitForTimeout(200);
  check('4f Cancel changes nothing', await page.evaluate(() => (USER_SET[userKey()].gcals || []).length === 1 && USER_SET[userKey()].gcalTo === 'eng-home@group.calendar.google.com'));
  // the main calendar back on
  await page.evaluate(() => { closeAll(); gcalChoose(); }); await page.waitForTimeout(200);
  await page.check('#modal [data-gch-main]'); await page.click('#gchSave'); await page.waitForTimeout(500);
  const t4 = await titles(page);
  check('4g main ticked again: its events are back', t4.includes('Dentist (personal)') && t4.includes('House meeting'), JSON.stringify(t4));

  // ---------------- 5. an Apple calendar by its link ----------------
  IC.evs = [
    { cal: IC1, uid: 'u1', rid: '', title: 'Pottery class', loc: 'Studio 3', allday: false, start: at(10, 20), end: at(10, 22) },
    { cal: IC1, uid: 'u2', rid: '', title: 'Ezra off', loc: '', allday: true, start: '2026-12-14', end: '2026-12-15' },
    { cal: IC1, uid: 'u3', rid: '20261217T180000Z', title: 'Choir', loc: '', allday: false, start: at(17, 18), end: at(17, 19) }];
  await menu(page); await pick(page, 'Add an Apple or Outlook calendar');
  check('5a the link form opens, with the steps for Apple', await page.evaluate(() => /Add an Apple or Outlook calendar/.test(el('mdTitle').textContent) && /Public Calendar/.test(el('modal').innerText) && /Outlook/.test(el('modal').innerText)));
  const before5 = IC.calls.length;
  await page.fill('#icUrl', 'not a link'); await page.click('#icGo'); await page.waitForTimeout(150);
  check('5b something that is not a link is refused here, nothing sent', /starts with webcal/.test(await page.evaluate(() => el('icMsg').textContent)) && IC.calls.length === before5);
  IC.addReply = { status: 400, body: { ok: false, error: 'That link isn\'t a calendar.' } };
  await page.fill('#icUrl', 'https://www.icloud.com/not-a-calendar'); await page.click('#icGo'); await page.waitForTimeout(300);
  check('5c the server’s reason shows in the form', await page.evaluate(() => el('icMsg').textContent === 'That link isn’t a calendar.' || /isn.t a calendar/.test(el('icMsg').textContent)), await page.evaluate(() => el('icMsg').textContent));
  IC.addReply = null;
  await page.fill('#icUrl', LINK); await page.fill('#icName', 'Ezra iCloud'); await page.click('#icGo'); await page.waitForTimeout(700);
  const add5 = IC.calls.filter((c) => c.action === 'add').slice(-1)[0] || {};
  check('5d the link and the name go to np-ical', add5.url === LINK && add5.name === 'Ezra iCloud', JSON.stringify(add5));
  check('5e the toast says it was added', /^Ezra iCloud added\. Its events show on your calendar and home page, only to you\./.test(await lastToast(page)), await lastToast(page));
  const t5 = await titles(page);
  check('5f its events come in: timed, all day and a repeat', t5.includes('Pottery class') && t5.includes('Ezra off') && t5.includes('Choir'), JSON.stringify(t5));
  check('5g the link itself is not kept in the page’s settings or this browser', await page.evaluate((l) => !JSON.stringify(USER_SET).includes(l.slice(20)) && !Object.keys(localStorage).some((k) => String(localStorage.getItem(k)).includes(l.slice(20))), LINK));
  await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(300);
  const c5 = await chips(page);
  check('5h a chip for it on the Calendar page', c5.includes('Ezra iCloud'), JSON.stringify(c5));
  check('5i its chip says it is an Apple calendar on hover', await page.evaluate(() => /Apple calendar/.test(document.querySelector('#view .v1243-c[data-cal^="ical:"]').title)));
  check('5j the kind is called Your calendars (Home, Accountability)', await page.evaluate(() => cxKind('google').many === 'Your calendars' && HM_KIND.google[0] === 'Your calendars'));
  const g5 = await page.evaluate(() => { const e = ICAL.events.find((x) => x.title === 'Pottery class'); return { date: e.date, allday: e.allday, items: cxDayItems('calendar', e.date).filter((i) => i.title === 'Pottery class').map((i) => i.go) }; });
  check('5k the event is on its day, and opens here', g5.items.length === 1 && /^icalOpen\('ic_/.test(g5.items[0]), JSON.stringify(g5));
  await page.evaluate(() => openAppt(ICAL.events.find((x) => x.title === 'Pottery class').id)); await page.waitForTimeout(300);
  const d5 = await page.evaluate(() => el('drawer').classList.contains('on') ? el('drawer').innerText : '');
  check('5l its details: from Ezra iCloud, read only, change it in Apple Calendar', /From your Ezra iCloud/.test(d5) && /Read only/.test(d5) && /Apple Calendar/.test(d5) && /Studio 3/.test(d5), d5.slice(0, 300));
  await page.evaluate(() => closeAll());
  // Home today
  await page.evaluate(() => { closeAll(); go('home'); }); await page.waitForTimeout(400);
  check('5m it is on Home’s schedule today', await page.evaluate(() => /Pottery class/.test(document.querySelector('#view').innerText)));
  await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(200);
  // views
  const v5 = await page.evaluate(() => [...document.querySelectorAll('#view .v1244-v')].map((b) => b.textContent.trim()));
  check('5n the View bar has Linked', v5.includes('Linked'), JSON.stringify(v5));
  await page.evaluate(() => calSetView('ical')); await page.waitForTimeout(200);
  const c5b = await chips(page);
  check('5o Linked shows only the linked calendar', c5b.join('|') === 'Ezra iCloud', JSON.stringify(c5b));
  await page.evaluate(() => calSetView('all'));
  // hiding its chip hides its events, reminders and Ask follow it
  await page.evaluate(() => calToggle('ical:i0123456789ab')); await page.waitForTimeout(200);
  check('5p its chip hides its events', await page.evaluate(() => !cxAppts('calendar').some((a) => a.title === 'Pottery class')));
  await page.evaluate(() => calToggle('ical:i0123456789ab'));
  // portal calendars to file appointments under never list it
  check('5q it is never a calendar to file an appointment under', await page.evaluate(() => !calSelect('x', 'company').includes('ical:')));

  // ---------------- 6. settings: listed, a calendar that can't be read says why, removed ----------------
  IC.errs[IC1] = 'That calendar link didn\'t open. Check it is the whole link and the calendar is still shared.';
  await page.evaluate(async () => { await icalFetch(true); });
  await page.evaluate(() => { closeAll(); settingsHub('cal'); }); await page.waitForTimeout(300);
  const s6 = await page.evaluate(() => { const c = document.querySelector('#modal [data-icals]'); return c ? c.innerText : ''; });
  check('6a settings list Your linked calendars', /Your linked calendars/i.test(s6) && /Ezra iCloud/.test(s6), s6.slice(0, 200));
  check('6b one that can’t be read says why', /didn.t open/.test(s6), s6.slice(0, 300));
  delete IC.errs[IC1];
  await page.click('#modal [data-icals] button[aria-label="Remove Ezra iCloud from the portal"]'); await page.waitForTimeout(500);
  check('6c removing it asks np-ical to delete the link', IC.calls.some((c) => c.action === 'remove' && c.id === IC1));
  check('6d its events and chip are gone', !(await titles(page)).includes('Pottery class') && await page.evaluate(() => !calDefsAll().some((c) => c.key === 'ical:i0123456789ab')));
  check('6e settings no longer list it', await page.evaluate(() => !document.querySelector('#modal [data-icals]')));
  check('6f the legend says Google Calendar again', await page.evaluate(() => HM_KIND.google[0] === 'Google Calendar'));

  // ---------------- 7. sign out forgets the linked calendars; family get none of it ----------------
  IC.evs.push({ cal: IC2, uid: 'u9', rid: '', title: 'Book club', loc: '', allday: false, start: at(12, 20), end: at(12, 21) });
  await page.evaluate(async () => { closeAll(); icalForm(); }); await page.waitForTimeout(200);
  await page.fill('#icUrl', LINK + 'b'); await page.click('#icGo'); await page.waitForTimeout(600);
  check('7a a second link adds', (await titles(page)).includes('Book club'));
  check('7b family get no calendar menu and no links', await page.evaluate(() => { const r = state.role; state.role = 'family'; const o = calAddOpts('cx').length, on = icalOn(); state.role = r; return o === 0 && on === false; }));
  await page.evaluate(() => icalClear());
  check('7c cleared: nothing of the links stays', await page.evaluate(() => ICAL.events.length === 0 && ICAL.cals.length === 0 && extEvents().every((e) => !e.ical)));
  await ctx.close();

  // ---------------- 8. a phone; and links with no Google connected ----------------
  {
    NG.connected = false; IC.cals = [{ id: IC1, name: 'Home', host: 'p01-caldav.icloud.com', url: LINK }];
    const { ctx: c8, page: p8 } = await signedIn({ width: 390, height: 844 });
    await p8.waitForFunction(() => ICAL.events.length > 0, null, { timeout: 8000 }).catch(() => {});
    const m8 = await menu(p8);
    check('8a no Google: Connect Google Calendar and Add an Apple or Outlook calendar', m8.includes('Connect Google Calendar') && m8.includes('Add an Apple or Outlook calendar') && !m8.includes('Choose your Google calendars'), JSON.stringify(m8));
    await p8.evaluate(() => cxMenuClose());
    check('8b its events show with no Google connected', (await titles(p8)).includes('Pottery class'));
    await p8.evaluate(() => { closeAll(); icalForm(); }); await p8.waitForTimeout(300);
    const w8 = await p8.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, box: el('modal').querySelector('.md-box, .modal, [role="dialog"]') ? el('modal').querySelector('.md-box, .modal, [role="dialog"]').getBoundingClientRect().width : 0 }));
    check('8c the link form fits a phone', w8.sw <= w8.cw + 1, JSON.stringify(w8));
    await c8.close();
  }

  check('9 no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
