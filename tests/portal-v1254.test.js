// v12.54 tests for E-&-G-Home-Inc.html (#2, the care portal). Kaeser's Dec 1 notes:
// 1. Add calendar, Add category and Edit categories are icon buttons everywhere: a soft grey circle with a + or a
//    pencil, the name on hover and for screen readers;
// 2. a ✕ beside each calendar the team added, in Settings › Calendar integrations › Portal calendars (it asks first);
// 3. the notifications pane: Needs your attention is its own section, first, with a count; a notice says the
//    appointment's own date (not a "Today" that goes stale) and when it was sent; a director sees each notice once.
// Usage: node tests/portal-v1254.test.js [baseline.html]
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
  // what an icon button looks like: round, about 32px, grey, no visible words, a name for screen readers and on hover
  const look = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((b) => b.offsetWidth).map((b) => {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
    const shown = [...b.childNodes].filter((n) => n.nodeType === 3 ? n.textContent.trim() : !(n.classList && n.classList.contains('v1254-sr'))).map((n) => n.textContent.trim()).join('').trim();
    return { name: (b.querySelector('.v1254-sr') || {}).textContent || '', title: b.title, w: Math.round(r.width), h: Math.round(r.height), round: cs.borderRadius === '50%' || parseFloat(cs.borderRadius) >= 16, bg: cs.backgroundColor, svg: !!b.querySelector('svg'), shown };
  }), sel);
  const isIcon = (b, name) => b && b.name === name && b.title === name && b.svg && !b.shown && b.round && b.w >= 30 && b.w <= 36 && b.h === b.w && b.bg === 'rgb(238, 240, 239)';

  // ---------------- 1. icon buttons ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => go('calendar')); await page.waitForTimeout(400);
    let B = await look(page, '#view .v1254-ib');
    const by = (n) => B.find((b) => b.name === n);
    check('Calendar page: Add calendar is a grey + circle', isIcon(by('Add calendar'), 'Add calendar'), JSON.stringify(by('Add calendar')));
    check('Calendar page: Add category is a grey + circle', isIcon(by('Add category'), 'Add category'), JSON.stringify(by('Add category')));
    check('Calendar page: Edit categories is a grey pencil circle', isIcon(by('Edit categories'), 'Edit categories'), JSON.stringify(by('Edit categories')));
    check('no "＋ Add calendar", "＋ Category" or "✎ Edit categories" words left on the page', await page.evaluate(() => !/＋ Add calendar|＋ Category|✎ Edit categories/.test(el('view').innerText)));
    await page.click('#view .cx-card .v1245-add'); await page.waitForTimeout(150);
    check('the + still opens the Add calendar menu', await page.evaluate(() => !!el('cxMenu')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    await page.click('#view .v1254-ib[title="Add category"]'); await page.waitForTimeout(250);
    check('the + opens New appointment type', /New appointment type/.test(await page.evaluate(() => el('modal').classList.contains('on') ? el('modal').innerText : '')));
    await page.evaluate(() => closeAll());
    await page.click('#view .v1254-ib[title="Edit categories"]'); await page.waitForTimeout(250);
    check('the pencil opens the categories', await page.evaluate(() => el('modal').classList.contains('on')));
    await page.evaluate(() => closeAll());

    await page.evaluate(() => go('home')); await page.waitForTimeout(400);
    B = await look(page, '#view .hm-sched .v1254-ib');
    check('Home schedule: Add calendar is the same + circle', isIcon(B.find((b) => b.name === 'Add calendar'), 'Add calendar'), JSON.stringify(B));

    await page.evaluate(() => settingsHub('cal', 'calendar')); await page.waitForTimeout(300);
    B = await look(page, '#modal .v1254-ib');
    check('Settings › Calendars: Add calendar is the same + circle', isIcon(B.find((b) => b.name === 'Add calendar'), 'Add calendar'), JSON.stringify(B));
    await page.evaluate(() => closeAll());

    await page.evaluate(() => go('tasks')); await page.waitForTimeout(400);
    B = await look(page, '#view .tabs .v1254-ib');
    check('Tasks: Edit categories is the pencil circle', isIcon(B.find((b) => b.name === 'Edit categories'), 'Edit categories'), JSON.stringify(B));
    await page.click('#view .tabs .v1254-ib'); await page.waitForTimeout(250);
    check('...and opens the task categories', await page.evaluate(() => el('modal').classList.contains('on')));
    await page.evaluate(() => closeAll());

    const dir = await page.evaluate(() => { go('directory'); return !!el('view'); }); await page.waitForTimeout(400);
    B = await look(page, '#view .v1254-ib.dir-cat-add');
    check('Directory: Add category is the + circle', dir && isIcon(B[0], 'Add category'), JSON.stringify(B));
    await ctx.close();
  }
  // a phone: the circles stay round and tappable
  {
    const { ctx, page } = await demo(null, { width: 390, height: 844 });
    await page.evaluate(() => go('calendar')); await page.waitForTimeout(400);
    const B = await look(page, '#view .v1254-ib');
    check('390px: every icon button is a round 30px+ circle', B.length >= 3 && B.every((b) => b.round && b.w >= 30 && b.h === b.w), JSON.stringify(B));
    check('390px: no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await ctx.close();
  }

  // ---------------- 2. deleting a team calendar from the list ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => {
      CONTRACTORS.push({ id: 'zz1', name: 'Misc Calendar', color: '#C0399A' });
      APPTS.push({ id: 'zzA', cid: visibleClients()[0].id, title: 'Zz check', type: 'Appointment', date: T, time: '15:00', dur: 30, cal: 'ct:zz1', ride: 'n/a' });
      settingsHub('cal', 'calendar');
    });
    await page.waitForTimeout(300);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#modal .gp-row')].map((r) => ({ t: r.querySelector('.gp-row-t').textContent, del: !!(r.parentElement.classList.contains('v1254-calrow') && r.parentElement.querySelector('.v1254-del')) })));
    const misc = rows.find((r) => /Misc Calendar/.test(r.t));
    check('Portal calendars: Misc Calendar has a ✕', !!misc && misc.del, JSON.stringify(rows));
    check('...the team calendar and your own have none', rows.filter((r) => !/Misc Calendar/.test(r.t)).every((r) => !r.del), JSON.stringify(rows));
    await page.click('#modal .v1254-del'); await page.waitForTimeout(250);
    const ask = await page.evaluate(() => ({ t: el('mdTitle').textContent, b: el('mdBody').innerText }));
    check('the ✕ asks first, and says where its appointments go', /Delete Misc Calendar\?/.test(ask.t) && /1 appointment moves to the/.test(ask.b), JSON.stringify(ask));
    await page.click('#modal button:has-text("Cancel")'); await page.waitForTimeout(150);
    check('Cancel keeps it', await page.evaluate(() => CONTRACTORS.some((c) => c.id === 'zz1')));
    await page.evaluate(() => settingsHub('cal', 'calendar')); await page.waitForTimeout(250);
    await page.click('#modal .v1254-del'); await page.waitForTimeout(250);
    await page.click('#modal .btn.danger'); await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({ gone: !CONTRACTORS.some((c) => c.id === 'zz1'), cal: (APPTS.find((a) => a.id === 'zzA') || {}).cal, settings: el('modal').classList.contains('on') && /Calendar settings/.test(el('mdTitle').textContent), rows: [...document.querySelectorAll('#modal .gp-row-t')].map((x) => x.textContent) }));
    check('Delete removes it, its appointment goes to the team calendar, and Calendar settings stays open without it', after.gone && after.cal === 'company' && after.settings && !after.rows.some((t) => /Misc/.test(t)), JSON.stringify(after));
    await ctx.close();
  }

  // ---------------- 3. the notifications pane ----------------
  {
    const { ctx, page } = await demo();
    check('a notice names the appointment\'s own date', await page.evaluate(() => apptWhenText({ date: '2026-12-02', time: '10:00' })) === 'Wed, Dec 2 at 10:00 AM');
    const r = await page.evaluate(() => {
      if (!attentionItems().length) { const a = attentionItems; window.attentionItems = () => [{ k: 'warn', ic: '!', t: 'No ride arranged — Appointment', s: '4023180 · today at 1:00 PM', go: () => go('calendar') }]; }
      SYS_NOTIFS.unshift({ t: 'New appointment', s: '4023180 · Appointment · Wed, Dec 2 at 10:00 AM', at: 'Dec 1, 10:37 AM', k: 'appt', sid: '@director' });
      SYS_NOTIFS.unshift({ t: 'New appointment', s: '4023180 · Appointment · Wed, Dec 2 at 10:00 AM', at: 'Dec 1, 10:37 AM', k: 'appt', sid: 's1' });
      openAlerts();
      const secs = [...document.querySelectorAll('#drawer section.card')];
      const first = secs[0];
      const rows = [...document.querySelectorAll('#drawer .attn')].filter((x) => /New appointment/.test(x.textContent) && /Dec 2 at 10:00 AM/.test(x.textContent));
      return {
        first: first && first.querySelector('h2').textContent, count: first && (first.querySelector('.pill') || {}).textContent, n: attentionItems().length,
        items: first ? first.querySelectorAll('.attn').length : 0, heads: secs.map((s) => s.querySelector('h2').textContent),
        copies: rows.length, sent: rows[0] ? (rows[0].querySelector('.v1254-sent') || {}).textContent : '', line: rows[0] ? rows[0].querySelector('.at span').textContent : '',
        loose: [...document.querySelectorAll('#drawer .drawer-b > .card:not(section), #drawer > div > .card:not(section)')].length
      };
    });
    check('Needs your attention is the first section, with its count', r.first === 'Needs your attention' && String(r.count) === String(r.n) && r.items === r.n, JSON.stringify(r));
    check('...above Upcoming appointments and System notifications', r.heads.indexOf('Needs your attention') === 0 && r.heads.includes('System notifications'), JSON.stringify(r.heads));
    check('a director sees a notice sent to the directors and to a staff member once', r.copies === 1, JSON.stringify(r));
    check('the notice says when it was sent on its own line, apart from when the appointment is', r.sent === 'Sent Dec 1, 10:37 AM' && !/10:37/.test(r.line), JSON.stringify(r));
    await page.evaluate(() => closeAll());
    // the real path: a new appointment's notice carries its date, not "Today"
    const made = await page.evaluate(() => {
      NOTIF_RULES.appt = { who: ['director'], email: false, sms: false, portal: true };
      const before = SYS_NOTIFS.length;
      notifyRule('appt', 'New appointment', `x · Test · ${apptWhenText({ date: T, time: '13:00' })}`);
      return { added: SYS_NOTIFS.length - before, s: SYS_NOTIFS[0].s };
    });
    check('a new appointment\'s notice reads the date, not Today', made.added === 1 && !/Today|Tomorrow/.test(made.s) && /at 1:00 PM/.test(made.s), JSON.stringify(made));
    await ctx.close();
  }
  // staff see only their own notices, still once each
  {
    const { ctx, page } = await demo('staff');
    const r = await page.evaluate(() => { SYS_NOTIFS.unshift({ t: 'Zz notice', s: 'a', at: 'Dec 1, 9:00 AM', k: 'x', sid: '@director' }); return sysShown().some((n) => n.t === 'Zz notice'); });
    check('staff: a notice for the directors does not show', !r);
    const noTab = await page.evaluate(() => { go('calendar'); return !document.querySelector('#view .v1254-ib[title="Add category"]'); });
    check('staff: no Add category or Edit categories on the Calendar page', noTab);
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
