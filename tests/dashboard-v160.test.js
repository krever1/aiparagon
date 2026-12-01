// v160 tests for new-aiparagon-dashboard.html (#1): each person's own time zone (Erica, Nov 29). It is kept per person in
// ap_profiles.time_zone (an IANA name; empty means Automatic, this computer's zone) and set on Your account. Every date and
// time shown follows it, and so does every day boundary (today, yesterday, due today, the greeting, Calls' calendar); a
// date with no time stays the day it says; the top bar names the zone; a zone the browser does not know reads as
// Automatic; and a database without the column yet falls back to Automatic quietly. This computer is in India (the
// browser context's time zone), the clock is fixed at 05:00 UTC on Monday, Nov 23 (Monday 10:30 AM in India, Sunday
// 9:00 PM in Los Angeles). Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data
// (lib/qa-fixtures.js), Fathom from a stand-in. Everyone is made up. Fails on the build before v160.
// Usage: node tests/dashboard-v160.test.js   (ONLY=zone,auto,field,... runs some sections)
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
const NOW = '2026-11-23T05:00:00Z';
const ME = 'qa@aiparagonconsulting.com';
const sp = (s) => String(s || '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
const call = (id, title, start, mins) => ({ id, title, start, end: new Date(Date.parse(start) + (mins || 30) * 60e3).toISOString(), share_url: 'https://fathom.video/share/' + id + 'abcdefgh',
  recorded_by: { name: 'QA Tester', email: ME }, invitees: [{ name: 'Pat QA', email: FX.L1, external: true }, { name: 'QA Tester', email: ME, external: false }] });
const CALLS = [call('tz-eve', 'Evening call with Pat', '2026-11-23T04:30:00Z', 30)];   // Sunday 8:30 PM in Los Angeles, Monday 10:00 AM in India

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    t.ap_profiles[0].time_zone = o.tz === undefined ? 'America/Los_Angeles' : o.tz;
    t.ap_profiles.push({ id: '00000000-0000-4000-8000-0000000000aa', display_name: 'Other Person', email: 'other@aiparagonconsulting.com', time_zone: 'Europe/London' });
    t.ai_settings.push({ key: 'team_tasks', value: { items: [{ id: 'tt-sun', title: 'Due on Sunday', due: '2026-11-22', done: false }, { id: 'tt-mon', title: 'Due on Monday', due: '2026-11-23', done: false }] } });
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hook = (u, m, b) => { let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      if (/fathom-proxy$/.test(u)) { if (j && j.action === 'list') return { body: { ok: true, items: CALLS } }; return { body: { ok: true, connected: true, hint: 'abcd' } }; }
      return { body: { ok: true } }; };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, tz: o.computer || 'Asia/Kolkata' });
    await page.clock.setFixedTime(new Date(NOW));
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3000);
    return { ctx, page, store };
  }
  const helpers = (page) => page.evaluate((now) => ({
    tz: V160.tz, when: nwWhen(now), day: nwDay(now), today: v154Today(), label: v154DayLabel('2026-11-23T04:00:00Z'), yest: v154DayLabel('2026-11-22T06:00:00Z'),
    md: v154Md('2026-11-23'), cx: apCxDay('2026-11-23T12:00:00'), long: v155Long(now), t: v155T(now),
    sun: v154TaskRow({ kind: 'team', id: 'a', title: 'a', due: '2026-11-22' }).meta, mon: v154TaskRow({ kind: 'team', id: 'b', title: 'b', due: '2026-11-23' }).meta,
  }), NOW);

  // 1. her own zone: every date, time and day boundary follows it
  if (want('zone')) {
    const { ctx, page } = await open('today');
    const h = await helpers(page);
    check('the zone is read from her profile row', h.tz === 'America/Los_Angeles', String(h.tz));
    check('a date and time reads in her zone (Sun, Nov 22, 9:00 PM), not this computer\'s', sp(h.when) === 'Sun, Nov 22, 9:00 PM', h.when);
    check('a short date is the day in her zone', h.day === 'Nov 22' && sp(h.long) === 'Sunday, November 22' && sp(h.t) === '9:00 PM', JSON.stringify([h.day, h.long, h.t]));
    check('today is Sunday the 22nd in her zone', h.today === '2026-11-22', h.today);
    check('Today and Yesterday follow her days', h.label === 'Today' && h.yest === 'Yesterday', h.label + ' / ' + h.yest);
    check('a task due Sunday is due today, one due Monday is not yet', /Due today/.test(h.sun) && /Due Nov 23/.test(h.mon) && !/Due today/.test(h.mon), JSON.stringify([h.sun, h.mon]));
    check('a date with no time stays the day it says', h.md === 'Nov 23' && sp(h.cx) === 'Nov 23, 2026', h.md + ' / ' + h.cx);
    const hello = await page.evaluate(() => ({ eb: (document.querySelector('#main .nw-hello .nw-ph-eyebrow') || {}).textContent || '', h1: (document.querySelector('#main .nw-hello h1') || {}).textContent || '' }));
    check('Today greets her for her evening, with her date', /^Good evening/.test(hello.h1) && /Sunday, November 22/.test(hello.eb), JSON.stringify(hello));
    const live = await page.$eval('#apLive', (e) => [e.innerText.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim(), e.title]);
    check('the top bar names the zone (updated 9:00 PM PST)', /^Live · updated 9:00 PM PST$/.test(live[0]), live[0]);
    check('its hover says which zone and where to change it', /Times are in Pacific Time \(America\/Los_Angeles\)\. Change it in Your account\./.test(live[1]), live[1]);
    // a date with no time stays put in a zone a whole day ahead too
    const far = await page.evaluate(() => { v160Set('Pacific/Kiritimati'); const r = [v154Md('2026-11-23'), apCxDay('2026-11-23T12:00:00'), v154Plus('2026-11-23', 1)]; v160Set('Pacific/Pago_Pago'); r.push(v154Md('2026-11-23')); v160Set('America/Los_Angeles'); return r; });
    check('due dates do not move in zones far ahead or behind', far[0] === 'Nov 23' && sp(far[1]) === 'Nov 23, 2026' && far[2] === '2026-11-24' && far[3] === 'Nov 23', JSON.stringify(far));
    await ctx.close();
  }

  // 2. Calls' calendar: a call on her Sunday evening is on the 22nd
  if (want('calendar')) {
    const { ctx, page } = await open('calls');
    await page.locator('#apChrome .rd-tab[data-tab="cal"]').click(); await page.waitForTimeout(600);
    const g = await page.evaluate(() => ({ month: (document.querySelector('.v144-ch h3') || {}).textContent, has: [...document.querySelectorAll('.v144-cd.has')].map((b) => b.dataset.d),
      today: (document.querySelector('.v144-cd.is-today') || {}).dataset, first: (document.querySelector('.v144-cd:not(.is-pad)') || {}).dataset, pad: document.querySelectorAll('.v144-cd.is-pad').length,
      cell: ((document.querySelector('.v144-cd.has .v144-cc') || {}).textContent || '').replace(/[  ]/g, ' ') }));
    check('the month is November 2026, its first a Sunday after six blank days', g.month === 'November 2026' && g.first && g.first.d === '2026-11-01' && g.pad === 6, JSON.stringify(g));
    check('her Sunday-evening call is on the 22nd, at 8:30 PM', g.has.join() === '2026-11-22' && /^8:30 PM Evening call/.test(g.cell), JSON.stringify(g));
    check('today is marked on the 22nd', g.today && g.today.d === '2026-11-22', JSON.stringify(g.today));
    await ctx.close();
    const a = await open('calls', { tz: null });
    await a.page.locator('#apChrome .rd-tab[data-tab="cal"]').click(); await a.page.waitForTimeout(600);
    const g2 = await a.page.evaluate(() => [...document.querySelectorAll('.v144-cd.has')].map((b) => b.dataset.d).join());
    check('on Automatic, the same call is on this computer\'s Monday the 23rd', g2 === '2026-11-23', g2);
    await a.ctx.close();
  }

  // 3. Automatic: this computer's zone, as before
  if (want('auto')) {
    const { ctx, page } = await open('today', { tz: null });
    const h = await helpers(page);
    check('no zone saved: Automatic, this computer\'s zone', h.tz === null && sp(h.when) === 'Mon, Nov 23, 10:30 AM' && h.today === '2026-11-23', JSON.stringify([h.tz, h.when, h.today]));
    const live = await page.$eval('#apLive', (e) => [e.innerText.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim(), e.title]);
    check('the top bar still names the zone, and says it is this computer\'s', /^Live · updated 10:30 AM GMT\+5:30$/.test(live[0]) && /this computer’s zone\. Change it in Your account\./.test(live[1]), JSON.stringify(live));
    const hello = await page.textContent('#main .nw-hello h1');
    check('a morning greeting in India', /^Good morning/.test(hello), hello);
    await ctx.close();
  }

  // 4. Your account: the Time zone field, saved for her own row only
  if (want('field')) {
    const { ctx, page, store } = await open('account');
    const f = await page.evaluate(() => {
      const s = document.getElementById('v160Sel'); if (!s) return null;
      const groups = [...s.querySelectorAll('optgroup')].map((g) => g.label);
      return { first: s.options[0].textContent, firstV: s.options[0].value, val: s.value, groups, us: [...s.querySelectorAll('optgroup[label="United States"] option')].map((o) => o.textContent),
        all: s.querySelectorAll('optgroup[label="All time zones"] option').length, tokyo: !!s.querySelector('option[value="Asia/Tokyo"]'), now: (document.getElementById('v160Now') || {}).textContent, nofill: s.dataset.nofill };
    });
    check('Your account has a Time zone field, set to her zone', f && f.val === 'America/Los_Angeles', JSON.stringify(f));
    check('Automatic comes first and names this computer\'s zone', f && f.firstV === '' && f.first === 'Automatic (this computer: India Standard Time)', f && f.first);
    check('then the US zones, in order', f && JSON.stringify(f.us) === JSON.stringify(['Pacific Time (Los Angeles)', 'Mountain Time (Denver)', 'Arizona (Phoenix)', 'Central Time (Chicago)', 'Eastern Time (New York)', 'Alaska Time (Anchorage)', 'Hawaii Time (Honolulu)']), f && JSON.stringify(f.us));
    check('then every zone the browser knows', f && f.groups.join() === 'United States,All time zones' && f.all > 300 && f.tokyo, f && JSON.stringify([f.groups, f.all]));
    check('it says what time it is there now', f && /^Times show in Pacific Time \(PST\)\. It is 9:00\s?PM there now\.$/.test(sp(f.now)), f && f.now);
    await page.fill('#v160Q', 'tok'); await page.waitForTimeout(150);
    const q = await page.evaluate(() => [...document.querySelectorAll('#v160Sel option')].map((o) => o.value));
    check('search narrows the list (Automatic and the saved zone stay)', q.includes('Asia/Tokyo') && !q.includes('America/New_York') && q[0] === '' && q.includes('America/Los_Angeles'), JSON.stringify(q.slice(0, 6)));
    await page.fill('#v160Q', 'york'); await page.waitForTimeout(150);
    await page.selectOption('#v160Sel', 'America/New_York');
    await page.click('#v160Go'); await page.waitForTimeout(800);
    const w = store.writes.filter((x) => x.table === 'ap_profiles' && x.method === 'PATCH' && x.body && 'time_zone' in x.body);
    check('Save writes her own row only', w.length === 1 && w[0].body.time_zone === 'America/New_York' && JSON.stringify(w[0].filters) === JSON.stringify([['id', 'eq.' + H.USER.id]]), JSON.stringify(w));
    check('the other person\'s zone is left alone', store.db.ap_profiles.find((r) => r.email === 'other@aiparagonconsulting.com').time_zone === 'Europe/London');
    const msg = await page.textContent('#v160Msg');
    check('it says Times now show in Eastern Time (EST).', msg === 'Times now show in Eastern Time (EST).', msg);
    const after = await page.evaluate((now) => [nwWhen(now), document.getElementById('apLive').innerText.replace(/[  ]/g, ' ')], NOW);
    check('the dates follow at once, and the top bar too', sp(after[0]) === 'Mon, Nov 23, 12:00 AM' && /EST$/.test(after[1].trim()), JSON.stringify(after));
    // another load (another computer's cache aside): the saved zone comes from her row
    await page.evaluate(() => localStorage.removeItem('ap.tz.v1'));
    await page.goto(BASE + '/dashboard/today', { waitUntil: 'load' }); await H.settled(page, 'app'); await page.waitForTimeout(2500);
    const back = await page.evaluate((now) => [V160.tz, nwWhen(now)], NOW);
    check('signed in again, she is on Eastern time from her profile', back[0] === 'America/New_York' && sp(back[1]) === 'Mon, Nov 23, 12:00 AM', JSON.stringify(back));
    // back to Automatic
    await page.goto(BASE + '/dashboard/account', { waitUntil: 'load' }); await H.settled(page, 'app'); await page.waitForTimeout(2500);
    await page.selectOption('#v160Sel', ''); await page.click('#v160Go'); await page.waitForTimeout(800);
    const m2 = await page.textContent('#v160Msg');
    check('Automatic saves an empty zone and says it is this computer\'s', store.db.ap_profiles[0].time_zone === null && m2 === 'Times now show in India Standard Time (GMT+5:30), this computer’s zone.', JSON.stringify([store.db.ap_profiles[0].time_zone, m2]));
    await ctx.close();
  }

  // 5. a zone this browser does not know reads as Automatic, and the field says so
  if (want('bad')) {
    const { ctx, page } = await open('account', { tz: 'Mars/Olympus_Mons' });
    const b = await page.evaluate((now) => ({ tz: V160.tz, bad: V160.bad, when: nwWhen(now), warn: (document.getElementById('v160Bad') || {}).textContent || '', val: (document.getElementById('v160Sel') || {}).value }), NOW);
    check('an unknown zone is treated as Automatic', b.tz === null && b.bad === 'Mars/Olympus_Mons' && sp(b.when) === 'Mon, Nov 23, 10:30 AM', JSON.stringify(b));
    check('the field says so, and sits on Automatic', /“Mars\/Olympus_Mons”, is not one this browser knows/.test(b.warn) && b.val === '', JSON.stringify(b));
    await ctx.close();
  }

  // 6. the database has no time_zone column yet: Automatic, quietly
  if (want('missing')) {
    const before = errors.length;
    const { ctx, page, store } = await open('account', { tz: null, more: (t) => { t.__nocol = { ap_profiles: ['time_zone'] }; } });
    const m = await page.evaluate((now) => ({ tz: V160.tz, bad: V160.bad, when: nwWhen(now), field: !!document.getElementById('v160Sel'), toast: (document.querySelector('.nw-toast') || {}).textContent || '' }), NOW);
    check('no column: Automatic, the page works', m.tz === null && !m.bad && sp(m.when) === 'Mon, Nov 23, 10:30 AM' && m.field, JSON.stringify(m));
    check('and nothing is said about it on the way in', !/time zone/i.test(m.toast) && errors.length === before, JSON.stringify([m.toast, errors.slice(before)]));
    await page.selectOption('#v160Sel', 'America/Chicago'); await page.click('#v160Go'); await page.waitForTimeout(800);
    const msg = await page.textContent('#v160Msg');
    check('saving says the database is missing the column, and times stay', /missing its time zone column/.test(msg) && (await page.evaluate(() => V160.tz)) === null, msg);
    void store;
    await ctx.close();
  }

  // 7. a phone: the field fits
  if (want('phone')) {
    const { ctx, page } = await open('account', { width: 390 });
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, Math.round(document.getElementById('v160Sel').getBoundingClientRect().right)]);
    check('Your account fits a phone with the Time zone field', w[0] <= w[1] + 1 && w[2] <= w[1], JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
