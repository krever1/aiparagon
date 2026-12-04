// v12.58 tests for E-&-G-Home-Inc.html (#2, the care portal). Kaeser, Dec 4, with Erica's design
// (Calendar_Colors_and_Text_v1_0_3.html):
// 1. houses leave Customize your home page (attention icons stay) and are a Houses tab of Calendar settings;
// 2. Calendar settings › Colors and text is the full panel: color by (4 cards), Soft / Medium / Bold, text color with a
//    4.5:1 fallback and its note, a live 3-day preview, Reset settings with Undo;
// 3. Colors and text on the Calendar page opens quick controls above the calendar (color by, style, a legend); Esc hides;
// 4. both are each person's own (USER_SET[me].callook), starting from the team's choice; the Calendar page follows them.
// Usage: node tests/portal-v1258.test.js [baseline.html]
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
    const { ctx, page } = await H.newPage(env, { viewport: viewport || { width: 1440, height: 1100 }, bucket: errors });
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof state !== 'undefined' && el('app').classList.contains('on'), null, { timeout: 15000 });
    if (role) { await page.evaluate((r) => signIn(r), role); await page.waitForFunction((r) => state.role === r, role); }
    await page.waitForTimeout(300);
    return { ctx, page };
  }
  const run = async (page, fn, arg, ms) => { await page.evaluate(fn, arg); await page.waitForTimeout(ms == null ? 250 : ms); };
  const title = (page) => page.evaluate(() => el('modal').classList.contains('on') ? el('mdTitle').textContent.replace('‹ Back', '').trim() : '');
  const back = (page) => page.evaluate(() => !!document.querySelector('#mdTitle .md-back'));
  const tabs = (page) => page.evaluate(() => [...document.querySelectorAll('#modal .v1246-seg button')].map((b) => b.textContent.trim()).join('|'));
  const has = (page) => page.evaluate(() => typeof calLookSet === 'function' && typeof calQuickBar === 'function');

  // ---------------- 1. houses: out of the home page, into Calendar settings ----------------
  {
    const { ctx, page } = await demo();
    const ok = await has(page);
    check('the build has the v12.58 colors and text', ok);
    await run(page, () => { go('home'); hmCustomize(); }, null, 350);
    let c = await page.evaluate(() => ({ houses: !!el('hmHouses'), attn: !!el('hmAttn'), add: [...document.querySelectorAll('#modal button')].some((b) => /Add house/.test(b.textContent)),
      link: !!document.querySelector('#modal .hm-cust-note .v1246-lnk'), note: [...document.querySelectorAll('#modal .hm-cust-note')].map((n) => n.textContent).join(' ') }));
    check('Customize your home page: no Houses section and no Add house; Attention icons stay', !c.houses && !c.add && c.attn, JSON.stringify(c));
    check('its note says houses are in the Calendar page’s settings, with Edit houses', /Houses, appointment types and calendar colors are in the Calendar page/.test(c.note) && c.link, c.note);
    if (ok) {
      await page.click('#modal .hm-cust-note .v1246-lnk'); await page.waitForTimeout(300);
      check('Edit houses opens Calendar settings on Houses, with ‹ Back to Customize your home page',
        (await title(page)) === 'Calendar settings' && /Houses/.test(await page.evaluate(() => document.querySelector('#modal .v1246-seg button.active').textContent)) && (await back(page)));
      await page.click('#mdTitle .md-back'); await page.waitForTimeout(300);
      check('‹ Back returns to Customize your home page', (await title(page)) === 'Customize your home page', await title(page));
    }
    // the tabs, for a director
    await run(page, () => { closeAll(); go('calendar'); calendarSettings(); }, null, 300);
    check('a director’s Calendar settings: Calendars, Appointment types, Clients, Houses, Colors and text', (await tabs(page)) === 'Calendars|Appointment types|Clients|Houses|Colors and text', await tabs(page));
    if (ok) {
      await page.click('#modal .v1246-seg button:has-text("Houses")'); await page.waitForTimeout(250);
      const n = await page.evaluate(() => ({ rows: document.querySelectorAll('#modal .v1258-houses .gp-row').length, homes: HOMES.length }));
      check('the Houses tab lists every house', n.rows === n.homes && n.homes > 0, JSON.stringify(n));
      await page.locator('#modal .v1258-houses .gp-row').first().click(); await page.waitForTimeout(300);
      check('a house opens Edit house, with ‹ Back', (await title(page)) === 'Edit house' && (await back(page)), await title(page));
      await page.fill('#gpName', 'Aspen House'); await page.click('#mdFoot button:has-text("Save")'); await page.waitForTimeout(300);
      const s = await page.evaluate(() => ({ t: el('mdTitle').textContent, on: (document.querySelector('#modal .v1246-seg button.active') || {}).textContent, h: HOMES.includes('Aspen House') }));
      check('saving a house goes back to Calendar settings › Houses, the house renamed', /Calendar settings/.test(s.t) && /Houses/.test(s.on) && s.h, JSON.stringify(s));
      await page.click('#modal button:has-text("Add house")'); await page.waitForTimeout(300);
      await page.fill('#gpName', 'Spruce House'); await page.click('#mdFoot button:has-text("Add house")'); await page.waitForTimeout(300);
      check('Add house adds one and comes back to the list', await page.evaluate(() => HOMES.includes('Spruce House') && /Calendar settings/.test(el('mdTitle').textContent)
        && [...document.querySelectorAll('#modal .v1258-houses .gp-row')].some((r) => /Spruce House/.test(r.textContent))));
      await run(page, () => { closeAll(); manageHouses(); }, null, 300);
      check('Manage houses (Lists) opens Calendar settings › Houses too', await page.evaluate(() => /Calendar settings/.test(el('mdTitle').textContent) && /Houses/.test(document.querySelector('#modal .v1246-seg button.active').textContent)));
      await run(page, () => { closeAll(); settingsHub('display', 'home', 'attn'); }, null, 300);
      check('the attention icons window is titled Attention icons, with no houses in it', (await title(page)) === 'Attention icons' && !(await page.evaluate(() => /Maple House/.test(el('modal').innerText))));
    }
    await ctx.close();
  }

  // ---------------- 2. the panel: each person's own, starting from the team's ----------------
  {
    const { ctx, page } = await demo();
    if (await has(page)) {
      await run(page, () => { go('calendar'); settingsHub('cal', 'calendar', 'look'); }, null, 350);
      let p = await page.evaluate(() => ({ cards: [...document.querySelectorAll('#modal .v1258-so strong')].map((x) => x.textContent).join('|'),
        tones: [...document.querySelectorAll('#modal [data-tone]')].map((x) => x.lastChild.textContent.trim()).join('|'), texts: [...document.querySelectorAll('#modal [data-text]')].map((x) => x.lastChild.textContent.trim()).join('|'),
        checked: (document.querySelector('#modal input[name=v1258by]:checked') || {}).value, cards6: document.querySelectorAll('#modal .v1258-ap').length,
        shift: /Staff on shift/.test((document.querySelector('#modal .v1258-sb') || {}).textContent || ''), foot: el('mdFoot').innerText, wide: el('modal').classList.contains('v1245-wide'),
        cap: (document.querySelector('#modal .v1258-cap') || {}).textContent, mine: calLookMine(), fn: /Staff shifts keep their house colors/.test(el('modal').innerText) }));
      check('Color appointments by: Appointment type, Client, House, Calendar, the team’s ticked', p.cards === 'Appointment type|Client|House|Calendar' && p.checked === 'type', JSON.stringify(p));
      check('Appointment style Soft, Medium, Bold; Text color Automatic, Prefer dark, Prefer light', p.tones === 'Soft|Medium|Bold' && p.texts === 'Automatic|Prefer dark|Prefer light', JSON.stringify(p));
      check('a live preview: three days, six appointments, the staff shift and its footnote', p.cards6 === 6 && p.shift && p.fn && /colored by appointment type/.test(p.cap), JSON.stringify(p));
      check('the footer: Reset settings, “Using the team’s colors”, Done; the window is wide', /Reset settings/.test(p.foot) && /Using the team’s colors/.test(p.foot) && /Done/.test(p.foot) && p.wide && p.mine === null, JSON.stringify(p));
      const teamBefore = await page.evaluate(() => JSON.stringify(CAL_TEAM));
      await page.click('#modal label.v1258-so:has-text("Client")'); await page.waitForTimeout(300);
      p = await page.evaluate(() => ({ by: CAL_COLOR_BY, mine: calLookMine(), cap: document.querySelector('#modal .v1258-cap').textContent, foot: el('mdFoot').innerText,
        foc: document.activeElement && document.activeElement.name, team: JSON.stringify(CAL_TEAM) }));
      check('picking Client colors by client, saved as this person’s own, the team’s left alone', p.by === 'client' && p.mine && p.mine.by === 'client' && p.team === teamBefore && /colored by client/.test(p.cap) && /Saved for you/.test(p.foot), JSON.stringify(p));
      check('the cursor stays on the picked card', p.foc === 'v1258by', String(p.foc));
      await page.click('#modal [data-tone="bold"]'); await page.waitForTimeout(250);
      check('Bold paints the full color', await page.evaluate(() => CAL_SOFT === 0 && calLookMine().tone === 'bold' && document.querySelector('#modal [data-tone=bold]').getAttribute('aria-pressed') === 'true'));
      // every combination reads at 4.5:1 or more on the preview, and the note says when a preference was set aside
      const bad = await page.evaluate(() => {
        const L = (c) => { const m = c.match(/\d+/g).map(Number).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
        const out = [];
        for (const by of ['type', 'client', 'house', 'calendar']) for (const tone of ['soft', 'medium', 'bold']) for (const text of ['auto', 'dark', 'light']) {
          calLookSet({ by, tone, text }); settingsHub('cal', 'calendar', 'look');
          document.querySelectorAll('#modal .v1258-ap').forEach((a) => { const cs = getComputedStyle(a), x = L(cs.backgroundColor), y = L(cs.color), r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); if (r < 4.5) out.push(by + '/' + tone + '/' + text + ' ' + r.toFixed(2)); });
        }
        return out;
      });
      check('every color, style and text choice reads at 4.5:1 or more in the preview', !bad.length, bad.slice(0, 5).join(', '));
      p = await page.evaluate(() => { calLookSet({ by: 'type', tone: 'soft', text: 'light' }); settingsHub('cal', 'calendar', 'look');
        const n = document.querySelector('#modal .v1258-cn'); return { hidden: n.hidden, ink: getComputedStyle(document.querySelector('#modal .v1258-ap')).color }; });
      check('Prefer light on Soft: labels stay dark and the note says some labels use automatic text', !p.hidden && p.ink !== 'rgb(255, 255, 255)', JSON.stringify(p));
      p = await page.evaluate(() => { calLookSet({ text: 'auto' }); settingsHub('cal', 'calendar', 'look'); return document.querySelector('#modal .v1258-cn').hidden; });
      check('Automatic hides the note', p === true);
      // Reset with Undo
      await page.evaluate(() => calLookSet({ by: 'house', tone: 'bold', text: 'dark' }));
      await run(page, () => settingsHub('cal', 'calendar', 'look'));
      await page.click('#mdFoot .v1258-reset'); await page.waitForTimeout(300);
      p = await page.evaluate(() => ({ mine: calLookMine(), by: CAL_COLOR_BY, team: CAL_TEAM.by, toast: el('toastTxt').textContent, undo: !!el('toastUndo'), foot: el('mdFoot').innerText }));
      check('Reset settings goes back to the team’s choice and says so, with Undo', p.mine === null && p.by === p.team && /Settings reset/.test(p.toast) && p.undo && /Using the team’s colors/.test(p.foot), JSON.stringify(p));
      await page.click('#toastUndo'); await page.waitForTimeout(300);
      p = await page.evaluate(() => ({ mine: calLookMine(), by: CAL_COLOR_BY, soft: CAL_SOFT, text: CAL_TEXT, checked: document.querySelector('#modal input[name=v1258by]:checked').value }));
      check('Undo puts the person’s own choice back, on the panel too', p.mine && p.by === 'house' && p.soft === 0 && p.text === 'dark' && p.checked === 'house', JSON.stringify(p));
      // staff and families have the tab too
      await run(page, () => { closeAll(); signIn('staff'); }, null, 300);
      await run(page, () => { go('calendar'); calendarSettings(); }, null, 300);
      check('staff: Calendar settings has Calendars and Colors and text', (await tabs(page)) === 'Calendars|Colors and text', await tabs(page));
      await page.click('#modal .v1246-seg button:has-text("Colors and text")'); await page.waitForTimeout(300);
      p = await page.evaluate(() => ({ cards: document.querySelectorAll('#modal .v1258-so').length, mine: calLookMine(), by: CAL_COLOR_BY, team: CAL_TEAM.by }));
      check('staff get the panel, with their own choices (not the director’s)', p.cards === 4 && p.mine === null && p.by === p.team, JSON.stringify(p));
      await run(page, () => { closeAll(); signIn('family'); go('calendar'); calendarSettings(); }, null, 300);
      check('family: Colors and text is there too', /Colors and text/.test(await tabs(page)), await tabs(page));
    }
    await ctx.close();
  }

  // ---------------- 3. the Calendar page follows the choice; the quick controls ----------------
  {
    const { ctx, page } = await demo();
    if (await has(page)) {
      await run(page, () => { go('calendar'); cxSetView('calendar', 'week'); calLookSet({ by: 'client', tone: 'medium', text: 'auto' }); render(); }, null, 350);
      let w = await page.evaluate(() => { const b = [...document.querySelectorAll('.cx-wev.v1258-pt')];
        const a = APPTS.find((x) => b.some((n) => n.getAttribute('onclick') === `openAppt('${x.id}')`));
        const n = a && b.find((x) => x.getAttribute('onclick') === `openAppt('${a.id}')`);
        return { painted: b.length, accent: n && n.style.getPropertyValue('--pa'), want: a && clientColor(a.cid), bg: n && getComputedStyle(n).backgroundColor }; });
      check('Week: appointments painted in the chosen style, the stripe in the client’s color', w.painted > 0 && w.accent === w.want && w.bg !== 'rgb(247, 245, 239)', JSON.stringify(w));
      await run(page, () => { cxSetView('calendar', 'cal'); calLookSet({ by: 'type' }); render(); }, null, 300);
      w = await page.evaluate(() => { const ic = document.querySelector('.cx-cl.v1258-pt .cx-cic'); return { lines: document.querySelectorAll('.cx-cl.v1258-pt').length, ic: !!ic }; });
      check('Month: each appointment line painted too', w.lines > 0 && w.ic, JSON.stringify(w));
      // quick controls
      let q = await page.evaluate(() => { const b = el('v1258QB'); return { b: !!b, txt: b && b.textContent.trim(), exp: b && b.getAttribute('aria-expanded'), bar: !!el('v1258Q') }; });
      check('the Calendar page has a Colors and text button next to the gear, closed', q.b && q.txt === 'Colors and text' && q.exp === 'false' && !q.bar, JSON.stringify(q));
      await page.click('#v1258QB'); await page.waitForTimeout(300);
      q = await page.evaluate(() => ({ bar: !!el('v1258Q') && !!el('v1258Q').offsetHeight, exp: el('v1258QB').getAttribute('aria-expanded'), foc: document.activeElement && document.activeElement.id,
        sel: el('v1258QBy').value, tones: [...document.querySelectorAll('#v1258Q [data-tone]')].map((b) => b.textContent + ':' + b.getAttribute('aria-pressed')).join('|'),
        above: el('v1258Q').getBoundingClientRect().bottom <= document.querySelector('.cx-body').getBoundingClientRect().top,
        leg: [...document.querySelectorAll('#v1258Q .v1258-li')].map((x) => x.textContent) }));
      check('it opens the quick controls above the calendar, the cursor on Color appointments by', q.bar && q.exp === 'true' && q.foc === 'v1258QBy' && q.sel === 'type' && q.above, JSON.stringify(q));
      check('Style shows Soft, Medium (picked), Bold, and a legend of this month’s types', q.tones === 'Soft:false|Medium:true|Bold:false' && q.leg.length > 0, JSON.stringify(q));
      await page.selectOption('#v1258QBy', 'house'); await page.waitForTimeout(300);
      q = await page.evaluate(() => ({ by: CAL_COLOR_BY, mine: calLookMine(), bar: !!el('v1258Q'), foc: document.activeElement && document.activeElement.id, leg: [...document.querySelectorAll('#v1258Q .v1258-li')].map((x) => x.textContent) }));
      check('changing it there saves at once, keeps the bar open and the cursor on it; the legend names houses', q.by === 'house' && q.mine.by === 'house' && q.bar && q.foc === 'v1258QBy' && q.leg.some((x) => /House/.test(x)), JSON.stringify(q));
      await page.click('#v1258Q [data-tone="soft"]'); await page.waitForTimeout(250);
      check('a style there saves too', await page.evaluate(() => calLookMine().tone === 'soft' && CAL_SOFT === 85));
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      q = await page.evaluate(() => ({ bar: !!el('v1258Q'), foc: document.activeElement && document.activeElement.id }));
      check('Esc hides the quick controls and puts the cursor back on the button', !q.bar && q.foc === 'v1258QB', JSON.stringify(q));
      await page.click('#v1258QB'); await page.waitForTimeout(250);
      await page.click('#v1258Q .v1258-more'); await page.waitForTimeout(300);
      check('Text color and preview opens Calendar settings › Colors and text', (await title(page)) === 'Calendar settings' && await page.evaluate(() => !!el('v1258P')));
      await page.keyboard.press('Escape'); await page.waitForTimeout(250);
      check('Esc with the window open closes the window, not the bar', await page.evaluate(() => !el('modal').classList.contains('on') && !!el('v1258Q')));
      await page.click('#v1258Q .v1258-hide'); await page.waitForTimeout(250);
      check('✕ Hide hides the bar', await page.evaluate(() => !el('v1258Q')));
      // QA, Dec 4: the day plan's colored category label (small text) reads at 4.5:1 for every color-by, on every day with items
      const low = await page.evaluate(() => {
        const L = (c) => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
        const r = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), out = []; let n = 0;
        cxSetView('calendar', 'calendar');
        for (const by of ['type', 'client', 'house', 'calendar']) { calLookSet({ by, tone: 'medium', text: 'auto' });
          for (const d of [...new Set(APPTS.map((a) => a.date))].slice(0, 30)) { cxSt('calendar').day = d; render();
            document.querySelectorAll('#view .cx-catl').forEach((e) => { n++; const x = Math.min(r(L(getComputedStyle(e).color), 1), r(L(getComputedStyle(e).color), L('rgb(244,242,236)'))); if (x < 4.5) out.push(by + ' ' + e.textContent.trim() + ' ' + x.toFixed(2)); }); } }
        return { n, out };
      });
      check('the day plan’s category labels read at 4.5:1 for every color-by', low.n > 10 && !low.out.length, low.n + ' labels; ' + low.out.slice(0, 4).join(', '));
    }
    await ctx.close();
  }

  // ---------------- 4. signed in: saved for the person, kept after a reload, the team's row untouched ----------------
  {
    const DIR = 'jordan@example.org';
    const S = { email: DIR, password: 'qa-pass-1234', role: 'director', program: [
      { key: 'users', value: { map: { [DIR]: { name: 'Jordan Lee', role: 'director', title: 'Executive Director' } } } },
      { key: 'pilot', value: { signatures: { ['u:' + DIR]: { by: 'Jordan Lee', at: 'Oct 1, 2026', role: 'Director' } } } },
      { key: 'calcolorby', value: { v: 'calendar' } }, { key: 'callook', value: { soft: 42, text: 'auto' } },
      { key: 'usersettings', value: { map: { 'pat@example.org': { callook: { by: 'client', tone: 'bold', text: 'light' } } } } },
      { key: 'hidesample', value: { v: true } }] };
    const { ctx, page } = await H.newPage(env, { session: S, viewport: { width: 1440, height: 1000 }, bucket: errors });
    const ready = async () => { await page.waitForFunction(() => typeof realSession === 'function' && realSession() && el('app').classList.contains('on') && HYDRATED, null, { timeout: 20000 }); await page.waitForTimeout(500); };
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
    await page.fill('#liEmail', DIR); await page.fill('#liPw', S.password); await page.click('#liGo'); await ready();
    if (await has(page)) {
      let p = await page.evaluate(() => ({ by: CAL_COLOR_BY, tone: calToneOf(CAL_SOFT), text: CAL_TEXT, mine: calLookMine() }));
      check('signed in with nothing of their own: the team’s choice (calendar; the old slider at 42 reads as Medium), not a teammate’s', p.by === 'calendar' && p.tone === 'medium' && p.text === 'auto' && p.mine === null, JSON.stringify(p));
      await page.evaluate(() => { go('calendar'); settingsHub('cal', 'calendar', 'look'); }); await page.waitForTimeout(300);
      await page.click('#modal label.v1258-so:has-text("House")'); await page.waitForTimeout(300);
      await page.click('#modal [data-tone="bold"]'); await page.waitForTimeout(300);
      await page.click('#modal [data-text="light"]'); await page.waitForTimeout(800);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 }); await ready();
      p = await page.evaluate(() => ({ by: CAL_COLOR_BY, tone: calToneOf(CAL_SOFT), text: CAL_TEXT }));
      check('after a reload the person’s own choice is kept (house, Bold, Prefer light)', p.by === 'house' && p.tone === 'bold' && p.text === 'light', JSON.stringify(p));
      const prog = (k) => (S.program.find((r) => r.key === k) || {}).value;
      const us = prog('usersettings').map;
      check('saved in their own settings; a teammate’s are kept as they were', us[DIR] && us[DIR].callook && us[DIR].callook.by === 'house' && us['pat@example.org'].callook.by === 'client', JSON.stringify(us));
      check('the team’s rows are not touched', prog('calcolorby').v === 'calendar' && prog('callook').soft === 42 && !S.writes.some((w) => w.key === 'calcolorby' || w.key === 'callook'));
    }
    await ctx.close();
  }

  // ---------------- 5. a phone ----------------
  {
    const { ctx, page } = await demo(null, { width: 390, height: 844 });
    if (await has(page)) {
      await run(page, () => { go('calendar'); settingsHub('cal', 'calendar', 'look'); }, null, 350);
      let o = await page.evaluate(() => { const b = el('mdBody'); return { over: b.scrollWidth - b.clientWidth, doc: document.documentElement.scrollWidth - innerWidth,
        cols: getComputedStyle(document.querySelector('#modal .v1258-cols')).gridTemplateColumns.split(' ').length }; });
      check('phone: the panel stacks (settings over the preview), nothing runs off the side', o.over <= 1 && o.doc <= 1 && o.cols === 1, JSON.stringify(o));
      await run(page, () => { closeAll(); calQuick(true); }, null, 350);
      o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - innerWidth, bar: !!el('v1258Q'), w: el('v1258Q').scrollWidth - el('v1258Q').clientWidth }));
      check('phone: the quick controls fit', o.bar && o.doc <= 1 && o.w <= 1, JSON.stringify(o));
    }
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); }
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
