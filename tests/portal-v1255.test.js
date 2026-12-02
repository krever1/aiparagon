// v12.55 tests for E-&-G-Home-Inc.html (#2, the care portal). Erica's notes of Dec 1 (via Kaeser):
// 1. Customize layout is a gear at the top right of each page header; the floating button at the bottom is gone, and
//    so is the Settings window each page's gear used to open (Editing tool, Display settings, Calendar integrations);
// 2. houses and attention icons are in Customize your home page;
// 3. the Calendar page's gear is Calendar settings: Calendars, Appointment types, Clients and Colors and text;
// 4. menu names are Dashboard page names, in the account settings (binders are renamed on their pages while editing);
// 5. the account settings show Notification settings once (and Set up sign-in once).
// Usage: node tests/portal-v1255.test.js [baseline.html]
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
  const modalTitle = (page) => page.evaluate(() => el('modal').classList.contains('on') ? el('mdTitle').textContent.replace('‹ Back', '').trim() : '');
  const modalText = (page) => page.evaluate(() => el('modal').classList.contains('on') ? el('modal').innerText : '');
  // the header's gear: where it sits, what it says, and whatever else on the page still says Settings
  const gearInfo = (page) => page.evaluate(() => {
    const hd = document.querySelector('#view .page-hd,#view .page-h'), g = el('layGear');
    const gears = [...document.querySelectorAll('#view .gear')].filter((b) => b.offsetWidth);
    let right = null, top = null;
    if (g && hd) { const a = g.getBoundingClientRect(), h = hd.getBoundingClientRect();
      const others = [...hd.querySelectorAll('button')].filter((b) => b !== g && b.offsetWidth);
      right = others.every((b) => b.getBoundingClientRect().right <= a.left + 1 || b.getBoundingClientRect().top >= a.bottom - 1); top = Math.round(a.top - h.top); }
    return { gear: !!g && !!g.offsetWidth, label: g ? g.getAttribute('aria-label') + '|' + g.title : '', svg: !!(g && g.querySelector('svg')), gears: gears.length,
      settings: gears.filter((b) => /Settings/.test(b.title)).map((b) => b.title), fab: !!el('layFab') || !!el('layFab2'), right, top };
  });

  // ---------------- 1. the gear on every page that can be customized ----------------
  {
    const { ctx, page } = await demo();
    const pages = ['tasks', 'clients', 'team', 'trainhub', 'safety', 'acct', 'templates', 'forms'];
    for (const v of pages) {
      await page.evaluate((v) => { closeAll(); state.layoutEdit = false; go(v); window.scrollTo(0, 0); }, v); await page.waitForTimeout(250);
      const g = await gearInfo(page);
      check(`${v}: one gear in the header, named Customize layout, at the right end; no Settings gear, no floating button`,
        g.gear && g.label === 'Customize layout|Customize layout' && g.svg && g.gears === 1 && !g.settings.length && !g.fab && g.right, JSON.stringify(g));
    }
    // a client page and a staff page
    await page.evaluate(() => { closeAll(); openClient(visibleClients()[0].id); }); await page.waitForTimeout(300);
    let g = await gearInfo(page);
    check('a client page: the gear, Customize layout, no Settings gear', g.gear && g.gears === 1 && !g.settings.length && !g.fab, JSON.stringify(g));
    await page.evaluate(() => { closeAll(); state.client = null; go('team'); }); await page.waitForTimeout(200);
    await page.evaluate(() => { openStaffPage(visibleStaff()[0].id); }); await page.waitForTimeout(300);
    g = await gearInfo(page);
    check('a staff page: the gear, Customize layout, no Settings gear', g.gear && g.gears === 1 && !g.settings.length && !g.fab, JSON.stringify(g));

    // clicking it edits the page: Done editing and Reset layout in the header, the gear steps aside; Done puts it back
    await page.evaluate(() => { closeAll(); state.client = null; go('tasks'); }); await page.waitForTimeout(250);
    await page.click('#layGear'); await page.waitForTimeout(300);
    const ed = await page.evaluate(() => ({ ed: state.layoutEdit, modal: el('modal').classList.contains('on'), gear: !!el('layGear'), fab: !!el('layFab'),
      b: [...document.querySelectorAll('#view .page-hd button,#view .page-h button')].map((x) => x.textContent.trim()).filter((t) => /Done editing|Reset layout/.test(t)) }));
    check('the gear starts editing the page (no window opens)', ed.ed && !ed.modal, JSON.stringify(ed));
    check('while editing: Done editing and Reset layout in the header, no gear, no floating button', ed.b.includes('✓ Done editing') && ed.b.includes('↺ Reset layout') && !ed.gear && !ed.fab, JSON.stringify(ed));
    await page.locator('#view button:has-text("Done editing")').first().click(); await page.waitForTimeout(300);
    check('Done editing ends it and the gear is back', await page.evaluate(() => !state.layoutEdit && !!el('layGear')));

    // the Documents page: binders are still renamed in place while editing
    await page.evaluate(() => { go('templates'); pageEdit(true); }); await page.waitForTimeout(300);
    check('Documents, while editing: binder names can be typed over in place', await page.evaluate(() => !!document.querySelector('#view .rn-live[data-rnk="binder:Agency"]')));
    await page.evaluate(() => pageEdit(false));

    // Home keeps its own gear; Calendar's gear is Calendar settings
    await page.evaluate(() => { closeAll(); go('home'); }); await page.waitForTimeout(300);
    g = await gearInfo(page);
    check('Home: no second gear (Customize your home page keeps its own)', !g.gear && !g.fab && await page.evaluate(() => !!document.querySelector('#view .hm-btn.icon[aria-label="Customize your home page"]')), JSON.stringify(g));
    await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(300);
    const cg = await page.evaluate(() => { const b = [...document.querySelectorAll('#view .page-hd .gear')]; const acts = document.querySelector('#view .page-hd .page-acts'); const last = acts && acts.lastElementChild;
      return { n: b.length, t: b[0] && b[0].getAttribute('aria-label'), last: last === b[0] }; });
    check('Calendar: one gear, Calendar settings, the last thing in the header', cg.n === 1 && cg.t === 'Calendar settings' && cg.last, JSON.stringify(cg));
    await ctx.close();
  }
  // staff have the gear too (their layouts are their own)
  {
    const { ctx, page } = await demo('staff');
    for (const v of ['tasks', 'clients', 'safety', 'acct']) {
      await page.evaluate((v) => { closeAll(); go(v); }, v); await page.waitForTimeout(250);
      const g = await gearInfo(page);
      check(`staff, ${v}: the Customize layout gear, nothing floating`, g.gear && g.gears === 1 && !g.fab, JSON.stringify(g));
    }
    await page.click('#layGear'); await page.waitForTimeout(250);
    check('staff: the gear starts editing', await page.evaluate(() => state.layoutEdit));
    await page.evaluate(() => pageEdit(false));
    await ctx.close();
  }
  // on a phone the gear fits in the header and nothing scrolls sideways
  {
    const { ctx, page } = await demo(null, { width: 390, height: 844 });
    for (const v of ['tasks', 'forms', 'templates', 'calendar']) {
      await page.evaluate((v) => { closeAll(); go(v); window.scrollTo(0, 0); }, v); await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const g = el('layGear') || document.querySelector('#view .page-hd .gear'); const b = g && g.getBoundingClientRect();
        return { g: !!(g && g.offsetWidth), inside: !!b && b.right <= innerWidth && b.left >= 0, wide: document.documentElement.scrollWidth - innerWidth }; });
      check(`phone, ${v}: the gear shows inside the screen, no sideways scroll`, r.g && r.inside && r.wide <= 1, JSON.stringify(r));
    }
    await ctx.close();
  }

  // ---------------- 2. the old Settings window is gone ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { go('tasks'); settingsHub('edit', 'tasks'); }); await page.waitForTimeout(250);
    check("settingsHub('edit') starts editing the page instead of opening a window", await page.evaluate(() => state.layoutEdit && !el('modal').classList.contains('on')));
    await page.evaluate(() => pageEdit(false));
    // the old way in on Home opens Customize your home page as itself: no stray Back, and Back from a house keeps the draft
    await page.evaluate(() => { closeAll(); go('home'); }); await page.waitForTimeout(200);
    await page.evaluate(() => settingsHub('edit', 'home')); await page.waitForTimeout(250);
    check("settingsHub('edit') on Home opens Customize your home page, with no Back", (await modalTitle(page)) === 'Customize your home page' && await page.evaluate(() => !document.querySelector('#mdTitle .md-back')), await modalTitle(page));
    await page.evaluate(() => hmCustSet('look', HM.edit.look === 'b' ? 'a' : 'b')); const lk = await page.evaluate(() => HM.edit.look);
    await page.locator('#modal #hmHouses + .v1255-gp .gp-row').first().click(); await page.waitForTimeout(250);
    await page.click('#mdTitle .md-back'); await page.waitForTimeout(250);
    check('...and Back from a house comes back to it with the draft kept', /Customize your home page/.test(await modalTitle(page)) && await page.evaluate((l) => HM.edit && HM.edit.look === l, lk));
    await page.evaluate(() => { HM.edit = null; closeAll(); render(); });
    await page.evaluate(() => settingsHub('display', 'home')); await page.waitForTimeout(250);
    check('the houses window (Manage houses) has no tabs along the top', (await modalTitle(page)) === 'Houses and attention icons' && await page.evaluate(() => !document.querySelector('#modal .set-tabs')), await modalTitle(page));
    check('no Editing tool, Display settings or Calendar integrations tabs anywhere', !/Editing tool|Display settings|Calendar integrations/.test(await modalText(page)));
    await page.evaluate(() => closeAll());
    await ctx.close();
  }

  // ---------------- 3. houses and attention icons in Customize your home page ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('home'); }); await page.waitForTimeout(300);
    await page.click('#view .hm-btn.icon[aria-label="Customize your home page"]'); await page.waitForTimeout(300);
    const c = await page.evaluate(() => ({ t: el('mdTitle').textContent, houses: document.querySelectorAll('#modal #hmHouses + .v1255-gp .gp-row').length, nh: HOMES.length,
      attn: document.querySelectorAll('#modal #hmAttn + .v1255-gp .gp-row').length, na: ATTN_KINDS.length, add: !![...document.querySelectorAll('#modal button')].find((b) => /Add house/.test(b.textContent)),
      under: /under Settings/.test(el('modal').innerText), note: /Calendar page’s settings/.test(el('modal').innerText) }));
    check('Customize your home page lists every house and an Add house button', /Customize your home page/.test(c.t) && c.houses === c.nh && c.nh > 0 && c.add, JSON.stringify(c));
    check('and every attention icon', c.attn === c.na && c.na > 0, JSON.stringify(c));
    check('no "are under Settings" line; it says appointment types are in the Calendar page’s settings', !c.under && c.note, JSON.stringify(c));
    // a change to the draft survives a trip to a house and Back
    await page.evaluate(() => hmCustSet('look', HM.edit.look === 'b' ? 'a' : 'b')); await page.waitForTimeout(150);
    const look = await page.evaluate(() => HM.edit.look);
    await page.locator('#modal #hmHouses + .v1255-gp .gp-row').first().click(); await page.waitForTimeout(250);
    check('a house opens Edit house, with ‹ Back', (await modalTitle(page)) === 'Edit house' && await page.evaluate(() => !!document.querySelector('#mdTitle .md-back')), await modalTitle(page));
    await page.click('#mdTitle .md-back'); await page.waitForTimeout(250);
    check('Back returns to Customize your home page with the unsaved change kept', /Customize your home page/.test(await modalTitle(page)) && await page.evaluate((l) => HM.edit && HM.edit.look === l, look), await modalTitle(page));
    // saving a house also comes back
    await page.locator('#modal #hmHouses + .v1255-gp .gp-row').first().click(); await page.waitForTimeout(250);
    await page.evaluate(() => gpSet('color', '#15998F')); await page.waitForTimeout(100);
    await page.locator('#mdFoot button:has-text("Save")').click(); await page.waitForTimeout(300);
    check('saving a house comes back to Customize your home page, the color saved', /Customize your home page/.test(await modalTitle(page)) && await page.evaluate(() => homeColor(HOMES[0]).toLowerCase() === '#15998f'), await modalTitle(page));
    // an attention icon the same way
    await page.locator('#modal #hmAttn + .v1255-gp .gp-row').first().click(); await page.waitForTimeout(250);
    check('an attention icon opens Edit attention icon', (await modalTitle(page)) === 'Edit attention icon', await modalTitle(page));
    await page.locator('#mdFoot button:has-text("Save")').click(); await page.waitForTimeout(300);
    check('and saving it comes back too', /Customize your home page/.test(await modalTitle(page)), await modalTitle(page));
    // Add house from there
    await page.locator('#modal button:has-text("Add house")').click(); await page.waitForTimeout(250);
    await page.fill('#gpName', 'Aspen House'); await page.locator('#mdFoot button:has-text("Add house")').click(); await page.waitForTimeout(300);
    check('Add house from there adds it and comes back, listing it', /Customize your home page/.test(await modalTitle(page)) && /Aspen House/.test(await modalText(page)) && await page.evaluate(() => HOMES.includes('Aspen House')));
    // removing it asks, then comes back to the window
    await page.locator('#modal #hmHouses + .v1255-gp .gp-row', { hasText: 'Aspen House' }).click(); await page.waitForTimeout(250);
    await page.locator('#mdFoot button:has-text("Remove")').click(); await page.waitForTimeout(250);
    await page.locator('#mdFoot button:has-text("Remove house")').click(); await page.waitForTimeout(300);
    check('removing a house asks first, then comes back to Customize your home page without it', /Customize your home page/.test(await modalTitle(page)) && !/Aspen House/.test(await modalText(page)) && await page.evaluate(() => !HOMES.includes('Aspen House')), await modalTitle(page));
    await page.evaluate(() => { HM.edit = null; closeAll(); render(); });
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('staff');
    await page.evaluate(() => { closeAll(); go('home'); hmCustomize(); }); await page.waitForTimeout(300);
    check('staff: their Customize your home page has no houses or attention icons', await page.evaluate(() => !el('hmHouses') && !el('hmAttn')));
    await page.evaluate(() => { HM.edit = null; closeAll(); });
    await ctx.close();
  }

  // ---------------- 4. Calendar settings ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(300);
    await page.click('#view .page-hd .gear[aria-label="Calendar settings"]'); await page.waitForTimeout(300);
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#modal .v1246-seg button')].map((b) => b.textContent.trim()));
    check('the Calendar gear opens Calendar settings: Calendars, Appointment types, Clients, Colors and text', (await modalTitle(page)) === 'Calendar settings' && tabs.join('|') === 'Calendars|Appointment types|Clients|Colors and text', (await modalTitle(page)) + ' ' + tabs.join('|'));
    check('no tabs along the top, and Google Calendar is on Calendars', await page.evaluate(() => !document.querySelector('#modal .set-tabs') && /Google Calendar/.test(el('modal').innerText)));
    await page.evaluate(() => { window._v1255 = []; const w = (n) => { const f = window[n]; window[n] = function () { window._v1255.push(n); return f.apply(this, arguments); }; }; w('calColorBySave'); w('calLookSave'); });
    await page.click('#modal .v1246-seg button:has-text("Colors and text")'); await page.waitForTimeout(250);
    let L = await page.evaluate(() => ({ on: [...document.querySelectorAll('#modal .checkrow .cb.on')].map((x) => x.closest('.checkrow').querySelector('b').textContent), by: CAL_COLOR_BY, t: el('mdTitle').textContent }));
    check('Colors and text is a tab of Calendar settings, the color choice ticked (exactly one)', /Calendar settings/.test(L.t) && L.on.length === 1, JSON.stringify(L));
    await page.locator('#modal .checkrow:has-text("Client")').first().click(); await page.waitForTimeout(250);
    L = await page.evaluate(() => ({ by: CAL_COLOR_BY, on: [...document.querySelectorAll('#modal .checkrow .cb.on')].map((x) => x.closest('.checkrow').querySelector('b').textContent), saves: window._v1255.slice(), t: el('mdTitle').textContent }));
    check('picking Client colors by client, saves it, and stays on the tab', L.by === 'client' && L.on.join() === 'Client' && L.saves.includes('calColorBySave') && /Calendar settings/.test(L.t), JSON.stringify(L));
    await page.locator('#modal button:has-text("Always dark")').click(); await page.waitForTimeout(250);
    L = await page.evaluate(() => ({ t: CAL_TEXT, saves: window._v1255.slice(), pressed: document.querySelector('#modal button[aria-pressed="true"].btn.navy') && document.querySelector('#modal button[aria-pressed="true"].btn.navy').textContent }));
    check('Always dark is saved at once', L.t === 'dark' && L.saves.includes('calLookSave') && L.pressed === 'Always dark', JSON.stringify(L));
    const before = await page.evaluate(() => window._v1255.filter((x) => x === 'calLookSave').length);
    await page.evaluate(() => { const r = el('clkSoft'); r.value = '20'; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }); await page.waitForTimeout(200);
    check('the softness slider saves when let go', await page.evaluate((b) => CAL_SOFT === 20 && window._v1255.filter((x) => x === 'calLookSave').length === b + 1, before));
    // Clients' "Turn that on" lands on the same tab
    await page.evaluate(() => { CAL_COLOR_BY = 'type'; settingsHub('cal', 'calendar', 'clients'); }); await page.waitForTimeout(200);
    await page.locator('#modal .v1246-lnk:has-text("Turn that on")').click(); await page.waitForTimeout(200);
    check("Clients' Turn that on opens Colors and text in Calendar settings", await page.evaluate(() => /Calendar settings/.test(el('mdTitle').textContent) && /What decides an appointment/.test(el('modal').innerText)));
    await page.evaluate(() => closeAll());
    await ctx.close();
  }
  {
    const { ctx, page } = await demo('staff');
    await page.evaluate(() => { closeAll(); go('calendar'); }); await page.waitForTimeout(300);
    await page.click('#view .page-hd .gear[aria-label="Calendar settings"]'); await page.waitForTimeout(300);
    check('staff: the Calendar gear opens Calendar settings with their calendars only (no sub-tabs)', (await modalTitle(page)) === 'Calendar settings' && await page.evaluate(() => !document.querySelector('#modal .v1246-seg') && !/Portal calendars/i.test(el('modal').innerText)));
    await page.evaluate(() => closeAll());
    await ctx.close();
  }

  // ---------------- 5. account settings and Dashboard page names ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); openSettings(); }); await page.waitForTimeout(400);
    const A = await page.evaluate(() => { const t = el('drawer').innerText; const h = [...document.querySelectorAll('#drawer .card-h h2')].map((x) => x.textContent);
      return { notif: (t.match(/Notification settings/g) || []).length, signin: (t.match(/Set up sign-in|Sign-in credentials/g) || []).length, h }; });
    check('account settings: Notification settings shows once', A.notif === 1, JSON.stringify(A));
    check('account settings: Set up sign-in shows once', A.signin === 1, JSON.stringify(A));
    check('account settings: a Dashboard page names card; no Colors or Names card', A.h.includes('Dashboard page names') && !A.h.includes('Colors') && !A.h.includes('Names'), A.h.join('|'));
    check('account settings: one Notifications card with the reminder summary', A.h.filter((x) => /Notification/.test(x)).join() === 'Notifications' && await page.evaluate(() => /summary/.test([...document.querySelectorAll('#drawer .card')].find((c) => /Notifications/.test(c.querySelector('h2').textContent)).innerText)));
    await page.locator('#drawer button:has-text("Rename pages")').click(); await page.waitForTimeout(300);
    const N = await page.evaluate(() => ({ t: el('mdTitle').textContent, bnd: document.querySelectorAll('#modal input[data-bnd]').length, fam: /Family menu/i.test(el('modal').innerText),
      docs: [...document.querySelectorAll('#modal .field label')].map((l) => l.textContent.trim()).filter((x) => /Documents/.test(x)).length,
      binders: /Binders/.test(el('modal').innerText) }));
    check('Rename pages opens Dashboard page names, menus only (no binder boxes)', /Dashboard page names/.test(N.t) && !N.bnd, JSON.stringify(N));
    check('the family menu pages sit under their own Family menu heading', N.fam && N.docs === 2, JSON.stringify(N));
    const bn = await page.evaluate(() => JSON.stringify(FOLDER_NAMES));
    await page.fill('#modal input[data-lbl="tasks"]', 'To-dos'); await page.locator('#mdFoot button:has-text("Save names")').click(); await page.waitForTimeout(300);
    check('a page name saved shows in the menu, and binder names are untouched', await page.evaluate((bn) => [...document.querySelectorAll('#nav .nav-item')].some((b) => /To-dos/.test(b.textContent)) && JSON.stringify(FOLDER_NAMES) === bn, bn));
    check('the change log says Renamed dashboard pages', await page.evaluate(() => AUDIT.some((a) => a.act === 'Renamed dashboard pages')));
    await ctx.close();
  }

  // ---------------- 6. Tasks: task colors beside the categories pencil ----------------
  {
    const { ctx, page } = await demo();
    await page.evaluate(() => { closeAll(); go('tasks'); }); await page.waitForTimeout(300);
    const b = await page.evaluate(() => { const x = document.querySelector('#view .v1254-ib.v1255-pal'); return x && { t: x.title, n: x.querySelector('.v1254-sr').textContent, w: x.offsetWidth }; });
    check('Tasks: a Task colors icon button beside Edit categories', b && b.t === 'Task colors' && b.n === 'Task colors' && b.w >= 30, JSON.stringify(b));
    await page.click('#view .v1255-pal'); await page.waitForTimeout(250);
    check('it opens Task settings (due dates, categories, priorities, stages)', (await modalTitle(page)) === 'Task settings');
    await page.evaluate(() => closeAll());
    await ctx.close();
  }

  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await env.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + failures.join('\n - ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
