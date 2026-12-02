// v163 tests for new-aiparagon-dashboard.html (#1): the icon rail at medium widths, from Erica's homepage mockup.
// Three bands: under 861px the drawer (as before), from 861 to 1199px the rail on its own, from 1200px the full sidebar
// (the collapse button still turns it into the rail, kept per browser). The rail: the brand tile, Touchpoint's four
// pages as icons, a thin line, the four products, Settings at the foot, then the person; the gold bar on the page you
// are on (or its product); counts on the icons' corners (none for zero, Approvals' in gold) that the icons' names and
// tooltips say too; a tooltip on every icon; a flyout per product and for Settings (a disclosure with links; Esc, a
// click outside or picking a page closes it and focus goes back to the icon); the person's flyout (name, email, Your
// account, Sign out); the arrows in visual order; the expand button opening the full sidebar over the page in the rail
// band; no sideways scroll. Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data
// (lib/qa-fixtures.js). Everyone is made up. Fails on the build before v163.
// Usage: node tests/dashboard-v163.test.js   (ONLY=bands,rail,counts,tips,fly,keys,me,expand,wide,phone runs some sections)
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
const NOW = Date.now(), iso = (h) => new Date(NOW - h * 36e5).toISOString();
const ymd = (n) => new Date(NOW + n * 864e5).toISOString().slice(0, 10);
const GOLD = 'rgb(207, 176, 117)', ON = 'rgb(241, 223, 185)', RING = 'rgb(224, 199, 152)';

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    t.call_outputs[0].tasks = [{ id: 'a', text: 'Send the revised scope', due: ymd(-2), done: false }, { id: 'b', text: 'Book the follow-up', due: ymd(0), done: false }];
    t.call_outputs[0].status = 'done'; t.call_outputs[0].call_start = iso(26);
    t.ai_settings.push({ key: 'team_tasks', value: { items: [{ id: 'tt1', title: 'Confirm the pilot owner', client: 'QA Firm LLC', due: ymd(1), done: false }] } });
    t.hubspot_contacts.push({ email: 'nora.new@example.com', first_name: 'Nora', last_name: 'New', company: 'Newco', first_seen: iso(5), synced_at: iso(1) });
    const store = makeStore(t);
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: () => ({ body: { ok: true } }), bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1024, height: 860 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(o.wait || 3500);
    return { ctx, page };
  }
  const state = (page) => page.evaluate(() => {
    const side = document.getElementById('nwSide'), r = side.getBoundingClientRect(), app = document.getElementById('view-app'), main = app.querySelector(':scope > .main');
    const nb = document.getElementById('apNavBtn');
    return { w: Math.round(r.width), left: Math.round(r.left), vis: getComputedStyle(side).visibility, rail: document.querySelectorAll('#nwNav .v163-ri').length, full: document.querySelectorAll('#nwNav .nw-prod-btn').length,
      col: app.classList.contains('nw-collapsed'), over: app.classList.contains('v163-over'), menuBtn: !!(nb && nb.offsetWidth), mainLeft: main ? Math.round(main.getBoundingClientRect().left) : null,
      sideways: document.documentElement.scrollWidth > innerWidth + 1, view: apCurrentView() };
  });
  // a pixel of the page as drawn (to see the gold bar is not cut off)
  async function pixel(page, x, y) {
    const buf = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
    return page.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = 1; c.height = 1; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }, buf.toString('base64'));
  }
  const near = (p, rgb) => p && Math.abs(p[0] - rgb[0]) <= 6 && Math.abs(p[1] - rgb[1]) <= 6 && Math.abs(p[2] - rgb[2]) <= 6;
  const tip = (page) => page.evaluate(() => { const t = document.getElementById('v163Tip'); if (!t || t.hidden) return null; const r = t.getBoundingClientRect(); return { text: t.innerText.replace(/\s+/g, ' ').trim(), left: Math.round(r.left), top: Math.round(r.top), side: Math.round(document.getElementById('nwSide').getBoundingClientRect().right) }; });
  const fly = (page, id) => page.evaluate((id) => { const f = document.getElementById(id || 'v163Fly'); if (!f) return null; const r = f.getBoundingClientRect(), c = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { head: [...f.querySelectorAll('.v163-fly-h b, .v163-fly-h small')].map((e) => e.textContent), links: [...f.querySelectorAll('a.v163-fl')].map((a) => a.textContent.replace(/\d+ waiting$/, '').trim() + '|' + a.getAttribute('href') + (a.getAttribute('aria-current') === 'page' ? '|current' : '')),
      buttons: [...f.querySelectorAll('button.v163-fl')].map((b) => b.textContent.trim()), left: Math.round(r.left), w: Math.round(r.width), side: Math.round(document.getElementById('nwSide').getBoundingClientRect().right), onTop: !!(c && f.contains(c)), shown: r.width > 0 && getComputedStyle(f).display !== 'none' }; }, id);
  const focused = (page) => page.evaluate(() => { const a = document.activeElement; if (!a) return ''; if (a.id === 'nwCollapseBtn') return 'expand'; if (a.matches('#sbFoot .sb-user')) return 'me'; return a.dataset.prod || a.dataset.view || a.dataset.go || a.tagName; });
  const expanded = (page, k) => page.evaluate((k) => { const b = document.querySelector('#nwNav [data-prod="' + k + '"]'); return b ? b.getAttribute('aria-expanded') : null; }, k);

  // 1. the three bands, and nothing scrolls sideways
  if (want('bands')) {
    const { ctx, page } = await open('calls', { width: 1440 });
    const seen = {};
    for (const w of [860, 861, 1024, 1150, 1199, 1200, 390]) {
      await page.setViewportSize({ width: w, height: 860 }); await page.waitForTimeout(450);
      seen[w] = await state(page);
    }
    const drawer = (s) => s.vis === 'hidden' && s.menuBtn && !s.col && s.rail === 0;
    const rail = (s) => s.vis === 'visible' && s.w >= 64 && s.w <= 72 && s.left === 0 && s.col && s.rail === 9 && s.full === 0 && !s.menuBtn && s.mainLeft === s.w;
    const full = (s) => s.vis === 'visible' && s.w === 268 && !s.col && s.rail === 0 && s.full === 4 && s.mainLeft === 268;
    check('860 wide: the drawer, as before (the menu button, the sidebar out of view)', drawer(seen[860]), JSON.stringify(seen[860]));
    check('861 wide: the icon rail, on its own', rail(seen[861]), JSON.stringify(seen[861]));
    check('1024 and 1150 wide: the rail', rail(seen[1024]) && rail(seen[1150]), JSON.stringify([seen[1024], seen[1150]]));
    check('1199 wide: still the rail', rail(seen[1199]), JSON.stringify(seen[1199]));
    check('1200 wide: the full sidebar', full(seen[1200]), JSON.stringify(seen[1200]));
    check('390 wide: the drawer', drawer(seen[390]), JSON.stringify(seen[390]));
    const over = [];
    for (const v of ['today', 'approvals', 'tasks', 'calls', 'e1pipeline', 'e3intel', 'e3ads', 'updates', 'kb']) {
      await page.evaluate((x) => apGo(x), v); await page.waitForTimeout(900);
      for (const w of [900, 1024, 1100, 1199, 1200]) {
        await page.setViewportSize({ width: w, height: 860 }); await page.waitForTimeout(250);
        const s = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
        if (s.sw > s.iw + 1) over.push(v + '@' + w + ':' + s.sw);
      }
    }
    check('nothing scrolls sideways at 900, 1024, 1100, 1199 and 1200 (nine pages)', !over.length, over.join(' '));
    await ctx.close();
  }

  // 2. the rail: its icons and their order, the gold bar, the focus ring
  if (want('rail')) {
    const { ctx, page } = await open('calls');
    const r = await page.evaluate(() => {
      const side = document.getElementById('nwSide').getBoundingClientRect(), mark = document.querySelector('#nwSide .nw-mark').getBoundingClientRect(), exp = document.getElementById('nwCollapseBtn').getBoundingClientRect();
      const ics = [...document.querySelectorAll('#nwNav .v163-ri')], div = document.querySelector('#nwNav .v163-div'), av = document.querySelector('#sbFoot .avvy'), sb = document.querySelector('#nwNav .v163-ri[data-prod="set"]');
      const box = (e) => e.getBoundingClientRect();
      return { order: ics.map((b) => b.dataset.view || b.dataset.prod), centred: ics.every((b) => Math.abs(box(b).left + box(b).width / 2 - (side.left + side.width / 2)) <= 1.5),
        svgs: ics.every((b) => b.querySelector('svg')), words: ics.map((b) => b.innerText.replace(/\d+\+?/g, '').trim()).join(''), brandText: !!(document.querySelector('.v161-brand') || {}).offsetWidth,
        name: !!document.getElementById('sbUser').offsetWidth, markTop: Math.round(mark.top), markShown: mark.width > 0, expTop: Math.round(exp.top), firstTop: Math.round(box(ics[0]).top),
        divY: div ? Math.round(box(div).top) : null, updY: Math.round(box(ics[3]).bottom), catY: Math.round(box(ics[4]).top), divW: div ? Math.round(box(div).width) : null,
        setBottom: Math.round(box(sb).bottom), avTop: Math.round(box(av).top), avShown: box(av).width > 0, navTitles: ics.filter((b) => b.hasAttribute('title')).length };
    });
    check('the rail: Today, Approvals, Tasks, Updates, then Catalyst, Canvas, Pipeline, Atlas, then Settings', r.order.join() === 'today,approvals,tasks,updates,cat,canvas,pipe,atlas,set', r.order.join());
    check('icons only, centred: no labels, no lines under them, no brand words, no name', r.svgs && r.centred && r.words === '' && !r.brandText && !r.name, JSON.stringify(r));
    check('the brand tile at the top, the expand button under it, then the icons', r.markShown && r.markTop < r.expTop && r.expTop < r.firstTop, JSON.stringify([r.markTop, r.expTop, r.firstTop]));
    check('a thin line where Your workspaces was (between Updates and Catalyst)', r.divY != null && r.divY >= r.updY && r.divY <= r.catY && r.divW <= 40, JSON.stringify(r));
    check('Settings at the foot, then the person\'s avatar', r.avShown && r.avTop > r.setBottom && r.avTop - r.setBottom < 40, JSON.stringify([r.setBottom, r.avTop]));
    check('no native title on the icons (the tooltip is the rail\'s own)', r.navTitles === 0, r.navTitles);
    // the page you are on: Calls, so Catalyst's icon has the gold bar and the light gold colour
    const g = await page.evaluate(() => { const b = document.querySelector('#nwNav [data-prod="cat"]'), a = getComputedStyle(b, '::before'), r = b.getBoundingClientRect();
      return { cur: b.classList.contains('is-cur'), aria: b.getAttribute('aria-current'), color: getComputedStyle(b).color, ic: getComputedStyle(b.querySelector('svg')).color, bar: a.backgroundColor, bw: a.width, x: Math.round(r.left + parseFloat(a.left)), y: Math.round(r.top + r.height / 2), others: document.querySelectorAll('#nwNav .v163-ri.is-cur, #nwNav .v163-ri[aria-current="page"]').length }; });
    const px = await pixel(page, 1, g.y);
    check('on Calls, Catalyst\'s icon is light gold with the gold bar at the rail\'s left edge, and only it', g.cur && g.aria === 'true' && g.color === ON && g.ic === RING && g.bar === GOLD && g.bw === '3px' && g.x === 0 && g.others === 1, JSON.stringify(g));
    check('and the gold bar shows (it is not cut off)', near(px, [207, 176, 117]), JSON.stringify(px));
    await page.evaluate(() => apGo('approvals')); await page.waitForTimeout(1200);
    const g2 = await page.evaluate(() => { const b = document.querySelector('#nwNav .v163-ri[aria-current="page"]'), r = b.getBoundingClientRect(); return { v: b.dataset.view, y: Math.round(r.top + r.height / 2), color: getComputedStyle(b).color }; });
    const px2 = await pixel(page, 1, g2.y);
    check('on Approvals, its own icon has the gold bar', g2.v === 'approvals' && g2.color === ON && near(px2, [207, 176, 117]), JSON.stringify([g2, px2]));
    // a focus ring that shows on navy, and is not cut off
    await page.focus('#nwNav [data-view="today"]'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
    const f = await page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e), r = e.getBoundingClientRect(), n = document.getElementById('nwNav').getBoundingClientRect();
      return { v: e.dataset.view, st: s.outlineStyle, w: s.outlineWidth, c: s.outlineColor, fits: r.left - 4 >= n.left && r.right + 4 <= n.right }; });
    check('the focus ring shows on navy (light gold, 2px) and fits in the rail', f.v === 'approvals' && f.st === 'solid' && f.w === '2px' && f.c === RING && f.fits, JSON.stringify(f));
    await ctx.close();
  }

  // 3. the counts: on the corners, none for zero, Approvals' in gold, said in the names
  if (want('counts')) {
    const { ctx, page } = await open('calls');
    await page.addScriptTag({ content: `window.__cr=(el)=>{const rgb=(c)=>String(c).match(/\\d+(\\.\\d+)?/g).map(Number);const lum=(c)=>{const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);};const s=getComputedStyle(el),x=lum(rgb(s.color)),y=lum(rgb(s.backgroundColor));return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};` });
    const c = await page.evaluate(() => {
      const ic = (sel) => document.querySelector('#nwNav ' + sel), n = (b) => { const e = b.querySelector('.v163-n'); return e ? { n: e.textContent, hot: e.classList.contains('v163-hot'), bg: getComputedStyle(e).backgroundColor, cr: Math.round(__cr(e) * 100) / 100, r: e.getBoundingClientRect(), ir: b.querySelector('svg').getBoundingClientRect() } : null; };
      const one = (k) => { const b = ic('[data-view="' + k + '"]'); return { name: b.getAttribute('aria-label'), tip: b.getAttribute('data-tip'), n: n(b) }; };
      const cat = ic('[data-prod="cat"]'), canvas = ic('[data-prod="canvas"]');
      let catN = 0; v115P('cat').items.forEach((k) => { catN += nwBadgeN(k) || 0; });
      return { ap: one('approvals'), tk: one('tasks'), up: one('updates'), today: one('today'), wantAp: nwApprovalItems().length, wantTk: v154TaskCounts().open, wantUp: v154Unread().length,
        cat: { name: cat.getAttribute('aria-label'), n: n(cat) }, catN, canvas: { name: canvas.getAttribute('aria-label'), n: n(canvas) }, zeros: [...document.querySelectorAll('#nwNav .v163-n')].filter((e) => /^0$/.test(e.textContent)).length };
    });
    check('Approvals: the count on its corner in gold, and its name says it ("Approvals, N waiting")', c.wantAp > 0 && c.ap.n && c.ap.n.n === String(c.wantAp) && c.ap.n.hot && c.ap.n.bg === GOLD && c.ap.name === 'Approvals, ' + c.wantAp + ' waiting' && c.ap.tip === c.ap.name, JSON.stringify(c.ap));
    check('the bubble sits on the icon\'s top-right corner', c.ap.n && c.ap.n.r.left > c.ap.n.ir.left + 4 && c.ap.n.r.top < c.ap.n.ir.top + 4 && c.ap.n.r.bottom < c.ap.n.ir.bottom, JSON.stringify(c.ap.n && [c.ap.n.r, c.ap.n.ir]));
    check('Tasks: the open count ("Tasks, N open")', c.wantTk >= 3 && c.tk.n && c.tk.n.n === String(c.wantTk) && !c.tk.n.hot && c.tk.name === 'Tasks, ' + c.wantTk + ' open', JSON.stringify(c.tk));
    check('Updates: the unread count ("Updates, N unread")', c.wantUp > 0 && c.up.n && c.up.n.n === String(c.wantUp) && c.up.name === 'Updates, ' + c.wantUp + ' unread', JSON.stringify(c.up));
    check('Today has no count and is named Today', !c.today.n && c.today.name === 'Today', JSON.stringify(c.today));
    check('a product says what waits in it (Catalyst), one with nothing has no bubble (Canvas)', c.catN > 0 && c.cat.n && c.cat.n.n === String(c.catN) && c.cat.name === 'Catalyst, ' + c.catN + ' waiting' && !c.canvas.n && c.canvas.name === 'Canvas' && c.zeros === 0, JSON.stringify(c));
    check('the bubbles\' text is 4.5:1 or more', [c.ap.n, c.tk.n, c.up.n, c.cat.n].every((x) => x && x.cr >= 4.5), JSON.stringify([c.ap.n.cr, c.tk.n.cr, c.up.n.cr, c.cat.n.cr]));
    await page.evaluate(() => { v154AllRead(); nwNavPaint(); }); await page.waitForTimeout(200);
    const z = await page.evaluate(() => { const b = document.querySelector('#nwNav [data-view="updates"]'); return { n: !!b.querySelector('.v163-n'), name: b.getAttribute('aria-label') }; });
    check('with nothing unread, Updates has no bubble (no zero) and its name drops the count', !z.n && z.name === 'Updates', JSON.stringify(z));
    await ctx.close();
  }

  // 4. a tooltip on every icon: its name, a product's line, the count
  if (want('tips')) {
    const { ctx, page } = await open('calls');
    await page.hover('#nwNav [data-prod="cat"]'); await page.waitForTimeout(150);
    const t1 = await tip(page);
    const catName = await page.getAttribute('#nwNav [data-prod="cat"]', 'aria-label');
    check('hovering Catalyst: its name and count, then its line, to the right of the rail', t1 && t1.text === catName + ' Clients, contacts & calls' && t1.left >= t1.side, JSON.stringify(t1));
    await page.hover('#nwNav [data-view="approvals"]'); await page.waitForTimeout(150);
    const t2 = await tip(page), apName = await page.getAttribute('#nwNav [data-view="approvals"]', 'aria-label');
    check('hovering Approvals: "Approvals, N waiting"', t2 && t2.text === apName && /^Approvals, \d+ waiting$/.test(t2.text), JSON.stringify(t2));
    await page.mouse.move(700, 500); await page.waitForTimeout(150);
    check('moving away hides it', (await tip(page)) === null);
    const all = [];
    for (const sel of ['#nwCollapseBtn', '#nwNav [data-view="today"]', '#nwNav [data-view="tasks"]', '#nwNav [data-view="updates"]', '#nwNav [data-prod="canvas"]', '#nwNav [data-prod="pipe"]', '#nwNav [data-prod="atlas"]', '#nwNav [data-prod="set"]', '#sbFoot .sb-user']) {
      await page.hover(sel); await page.waitForTimeout(120);
      const t = await tip(page); all.push(sel.replace(/.*"(\w+)".*/, '$1') + ':' + (t ? t.text : 'NONE'));
    }
    check('every icon has one (the expand button, each page and product, Settings, the person)', all.every((x) => !/NONE$/.test(x)) && /^#nwCollapseBtn:Expand sidebar$/.test(all[0]) && /Pipeline.*Content & campaigns/.test(all[5]) && /QA Tester, your account$/.test(all[8]), all.join(' | '));
    await page.mouse.move(700, 500);
    await page.focus('#nwCollapseBtn'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
    const t3 = await tip(page);
    check('it shows from the keyboard too (Today)', t3 && t3.text === 'Today', JSON.stringify(t3));
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    check('Esc hides it', (await tip(page)) === null);
    await ctx.close();
  }

  // 5. a product's flyout: a disclosure with its pages as links
  if (want('fly')) {
    const { ctx, page } = await open('calls');
    await page.click('#nwNav [data-prod="cat"]'); await page.waitForTimeout(250);
    const f = await fly(page), aria = await page.evaluate(() => { const b = document.querySelector('#nwNav [data-prod="cat"]'); return [b.tagName, b.getAttribute('aria-expanded'), b.getAttribute('aria-controls')]; });
    check('Catalyst opens a flyout: a button with aria-expanded and aria-controls', aria.join() === 'BUTTON,true,v163Fly' && f && f.shown, JSON.stringify(aria));
    check('to the right of the rail, on top of the page', f.left >= f.side && f.left - f.side <= 12 && f.onTop, JSON.stringify(f));
    check('its name and line, then its pages as links, Calls marked as the page you are on', f.head.join('|') === 'Catalyst|Clients, contacts & calls' &&
      f.links.join() === 'Overview|/dashboard/engine-1,Lead pipeline|/dashboard/lead-pipeline,HubSpot contacts|/dashboard/hubspot,Calls|/dashboard/calls|current,Client files|/dashboard/client-files'/* v166 */, JSON.stringify(f.links));
    check('no tooltip while its flyout is open', (await tip(page)) === null);
    await page.hover('#nwNav [data-prod="atlas"]'); await page.waitForTimeout(150);
    check('nor on another icon, over the open flyout', (await tip(page)) === null && !!(await fly(page)));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check('Esc closes it and focus goes back to Catalyst', (await fly(page)) === null && (await expanded(page, 'cat')) === 'false' && (await focused(page)) === 'cat');
    await page.click('#nwNav [data-prod="cat"]'); await page.waitForTimeout(200);
    await page.mouse.click(760, 140); await page.waitForTimeout(250);
    check('a click outside closes it and focus goes back to Catalyst', (await fly(page)) === null && (await expanded(page, 'cat')) === 'false' && (await focused(page)) === 'cat', await focused(page));
    await page.click('#nwNav [data-prod="cat"]'); await page.waitForTimeout(200);
    await page.click('#nwNav [data-prod="pipe"]'); await page.waitForTimeout(250);
    const one = await page.evaluate(() => [...document.querySelectorAll('#nwNav [aria-expanded="true"]')].map((b) => b.dataset.prod).join() + '|' + document.querySelectorAll('.v163-fly').length);
    check('one at a time: Pipeline\'s opens, Catalyst\'s closes', one === 'pipe|1', one);
    await page.click('#v163Fly a[data-go="e3intel"]'); await page.waitForTimeout(1400);
    const p = await page.evaluate(() => ({ v: apCurrentView(), path: location.pathname, open: document.querySelectorAll('.v163-fly').length, cur: document.querySelector('#nwNav [data-prod="pipe"]').classList.contains('is-cur'), catCur: document.querySelector('#nwNav [data-prod="cat"]').classList.contains('is-cur') }));
    check('picking a page opens it, closes the flyout, and moves the gold bar to Pipeline', p.v === 'e3intel' && p.path === '/dashboard/intel-tracker' && !p.open && p.cur && !p.catCur, JSON.stringify(p));
    check('and focus goes back to Pipeline\'s icon', (await focused(page)) === 'pipe', await focused(page));
    await page.click('#nwNav [data-prod="atlas"]'); await page.waitForTimeout(200);
    await page.click('#nwNav [data-prod="atlas"]'); await page.waitForTimeout(200);
    check('clicking the icon again closes it', (await fly(page)) === null && (await expanded(page, 'atlas')) === 'false');
    await page.click('#nwNav [data-prod="set"]'); await page.waitForTimeout(250);
    const s = await fly(page);
    check('Settings opens the same kind of flyout: Integrations, AI settings, Audit log', s && s.head.join() === 'Settings' && s.links.join() === 'Integrations|/dashboard/integrations,AI settings|/dashboard/ai-settings,Audit log|/dashboard/audit-log', JSON.stringify(s));
    await page.click('#v163Fly a[data-go="integrations"]'); await page.waitForTimeout(1200);
    check('picking Integrations opens it and Settings has the gold bar', await page.evaluate(() => apCurrentView() === 'integrations' && document.querySelector('#nwNav [data-prod="set"]').classList.contains('is-cur')));
    // a link is a real link: a new tab works (Ctrl or Cmd with a click is left to the browser)
    await page.click('#nwNav [data-prod="cat"]'); await page.waitForTimeout(200);
    const nt = await page.evaluate(() => { const a = document.querySelector('#v163Fly a[data-go="e1pipeline"]'); const e = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }); const ok = a.dispatchEvent(e); return { ok, v: apCurrentView() }; });
    check('Ctrl and a click is left to the browser (a new tab), the page stays', nt.ok === true && nt.v === 'integrations', JSON.stringify(nt));
    await ctx.close();
  }

  // 6. the keyboard: the arrows in visual order, a flyout opened and closed
  if (want('keys')) {
    const { ctx, page } = await open('today');
    await page.focus('#nwNav [data-view="today"]');
    const seq = ['today'];
    for (let i = 0; i < 9; i++) { await page.keyboard.press('ArrowDown'); seq.push(await focused(page)); }
    check('ArrowDown goes down the rail: Touchpoint, the products, Settings, the person', seq.join() === 'today,approvals,tasks,updates,cat,canvas,pipe,atlas,set,me', seq.join());
    const ys = await page.evaluate(() => [document.getElementById('nwCollapseBtn')].concat([...document.querySelectorAll('#nwNav .v163-ri')], [document.querySelector('#sbFoot .sb-user')]).map((e) => Math.round(e.getBoundingClientRect().top)));
    check('which is the order on screen, top to bottom', ys.every((y, i) => !i || y > ys[i - 1]), ys.join());
    await page.keyboard.press('Home'); const home = await focused(page);
    await page.keyboard.press('End'); const end = await focused(page);
    await page.keyboard.press('ArrowUp'); const up = await focused(page);
    check('Home, End and ArrowUp (the expand button first, the person last)', home === 'expand' && end === 'me' && up === 'set', [home, end, up].join());
    await page.focus('#nwNav [data-prod="pipe"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    check('Enter on Pipeline opens it and focus stays on the button', (await expanded(page, 'pipe')) === 'true' && (await focused(page)) === 'pipe');
    await page.keyboard.press('Tab'); const t1 = await focused(page);
    await page.keyboard.press('ArrowDown'); const t2 = await focused(page);
    check('Tab goes into its links, the arrows move between them', t1 === 'e3overview' && t2 === 'e3intel', [t1, t2].join());
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check('Esc closes it, focus back on Pipeline', (await expanded(page, 'pipe')) === 'false' && (await focused(page)) === 'pipe');
    await page.focus('#nwNav [data-prod="cat"]'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
    const r1 = await focused(page);
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200);
    check('ArrowRight opens Catalyst at its first page, ArrowLeft closes it back to the icon', r1 === 'e1overview' && (await focused(page)) === 'cat' && (await expanded(page, 'cat')) === 'false', r1);
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');   // v166: Catalyst has five pages
    check('Tab past its last link goes on to the next icon (Canvas) and closes the flyout', (await focused(page)) === 'canvas' && (await fly(page)) === null && (await expanded(page, 'cat')) === 'false', await focused(page));
    const tt = await tip(page);
    check('and Canvas\'s tooltip shows', !!tt && /^Canvas/.test(tt.text), JSON.stringify(tt));
    await page.focus('#nwNav [data-prod="atlas"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    await page.keyboard.press('Tab'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(1400);
    check('Enter on a link opens that page (Files) and focus goes back to Atlas', await page.evaluate(() => apCurrentView()) === 'files' && (await focused(page)) === 'atlas', await page.evaluate(() => apCurrentView()));
    await ctx.close();
  }

  // 7. the person: name, email, Your account and Sign out
  if (want('me')) {
    const { ctx, page } = await open('calls');
    await page.click('#sbFoot .sb-user'); await page.waitForTimeout(250);
    const m = await fly(page, 'v163Me'), u = await page.evaluate(() => { const b = document.querySelector('#sbFoot .sb-user'); return { exp: b.getAttribute('aria-expanded'), ctl: b.getAttribute('aria-controls'), name: b.getAttribute('aria-label'), pm: document.getElementById('profileMenu').classList.contains('open'), v: apCurrentView() }; });
    check('the avatar opens a flyout: the person\'s name and email, Your account, Sign out', m && m.shown && m.head.join('|') === 'QA Tester|qa@aiparagonconsulting.com' && m.links.join() === 'Your account|/dashboard/account' && m.buttons.join() === 'Sign out', JSON.stringify(m));
    check('beside the rail, on top; the avatar is a disclosure named for the person; the old menu stays shut', m.left >= m.side && m.onTop && u.exp === 'true' && u.ctl === 'v163Me' && u.name === 'QA Tester, your account' && !u.pm && u.v === 'calls', JSON.stringify(u));
    const txt = await page.evaluate(() => { const a = document.querySelector('#v163Me a.v163-fl .v163-flt'); const s = getComputedStyle(a); return [s.fontSize, s.color]; });
    check('its items read like the others (14px, light on navy)', txt[0] === '14px' && txt[1] === 'rgb(175, 193, 205)', JSON.stringify(txt));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check('Esc closes it and focus goes back to the avatar', (await fly(page, 'v163Me')) === null && (await focused(page)) === 'me');
    await page.click('#sbFoot .sb-user'); await page.waitForTimeout(200);
    await page.click('#v163Me a[data-go="profile"]'); await page.waitForTimeout(1200);
    check('Your account opens the account page and closes the flyout', await page.evaluate(() => apCurrentView() === 'profile' && !document.getElementById('v163Me')));
    await page.evaluate(() => { window.__out = 0; apSignOut = function () { window.__out++; }; });
    await page.click('#sbFoot .sb-user'); await page.waitForTimeout(200);
    await page.click('#v163Me button.v163-fl'); await page.waitForTimeout(200);
    check('Sign out signs out', await page.evaluate(() => window.__out === 1 && !document.getElementById('v163Me')));
    await page.setViewportSize({ width: 1280, height: 860 }); await page.waitForTimeout(400);
    await page.click('#sbFoot .sb-user', { position: { x: 120, y: 20 } }); await page.waitForTimeout(250);
    const full = await page.evaluate(() => ({ pm: document.getElementById('profileMenu').classList.contains('open'), me: !!document.getElementById('v163Me'), name: document.querySelector('#sbFoot .sb-user').getAttribute('aria-label') }));
    check('in the full sidebar the user card opens its menu as before', full.pm && !full.me && full.name === null, JSON.stringify(full));
    await ctx.close();
  }

  // 8. the expand button in the rail band: the full sidebar over the page
  if (want('expand')) {
    const { ctx, page } = await open('calls');
    const before = await state(page), pref0 = await page.evaluate(() => localStorage.getItem('ap.nw.collapsed'));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(400);
    const s = await state(page), b = await page.evaluate(() => { const x = document.getElementById('nwCollapseBtn'), sc = document.getElementById('v163Scrim'); return { label: x.getAttribute('aria-label'), exp: x.getAttribute('aria-expanded'), scrim: !!sc && getComputedStyle(sc).position === 'fixed', top: document.elementFromPoint(500, 400) === sc, cur: !!document.querySelector('#nwNav .nw-item[aria-current="page"][data-view="calls"]') }; });
    check('the expand button opens the full sidebar over the page (268px, the products with their lines)', s.w === 268 && s.full === 4 && s.rail === 0 && s.over && !s.col && b.cur, JSON.stringify(s));
    check('the page keeps its place under a dimmed layer', s.mainLeft === before.mainLeft && before.mainLeft === before.w && b.scrim && b.top, JSON.stringify([before.mainLeft, s.mainLeft, b]));
    check('the button says Collapse sidebar, expanded', b.label === 'Collapse sidebar' && b.exp === 'true', JSON.stringify(b));
    await page.keyboard.press('Escape'); await page.waitForTimeout(350);
    const e = await state(page);
    check('Esc closes it, back to the rail, focus on the expand button', !e.over && e.col && e.rail === 9 && e.w <= 72 && (await focused(page)) === 'expand' && !(await page.$('#v163Scrim')), JSON.stringify(e));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(350);
    await page.mouse.click(800, 500); await page.waitForTimeout(350);
    check('a click outside closes it', !(await state(page)).over && !(await page.$('#v163Scrim')));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(350);
    await page.click('#nwNav .nw-prod-btn[data-prod="pipe"]'); await page.waitForTimeout(250);
    await page.click('#nwNav .nw-item[data-view="e3ads"]'); await page.waitForTimeout(1400);
    const p = await state(page);
    check('picking a page in it opens the page and closes it', p.view === 'e3ads' && !p.over && p.col && p.rail === 9 && !(await page.$('#v163Scrim')), JSON.stringify(p));
    check('the rail\'s band never saves a choice (ap.nw.collapsed is untouched)', (await page.evaluate(() => localStorage.getItem('ap.nw.collapsed'))) === pref0, pref0);
    await ctx.close();
  }

  // 9. from 1200px: the collapse button turns the full sidebar into the rail, kept per browser
  if (want('wide')) {
    const { ctx, page } = await open('calls', { width: 1280 });
    const a = await state(page), lbl = await page.getAttribute('#nwCollapseBtn', 'aria-label');
    check('1280 wide: the full sidebar, with Collapse sidebar', a.w === 268 && a.full === 4 && !a.col && lbl === 'Collapse sidebar', JSON.stringify([a, lbl]));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(450);
    const b = await state(page), saved = await page.evaluate(() => localStorage.getItem('ap.nw.collapsed'));
    check('collapse: the same rail, kept in this browser', b.col && b.rail === 9 && b.w <= 72 && b.mainLeft === b.w && saved === '1' && !b.sideways, JSON.stringify([b, saved]));
    await page.click('#nwNav [data-prod="cat"]'); await page.waitForTimeout(250);
    const f = await fly(page);
    check('its flyouts work there too', f && f.shown && f.links.length === 5 && f.left >= f.side, JSON.stringify(f));
    await page.keyboard.press('Escape');
    await page.reload({ waitUntil: 'load' }); await H.settled(page, 'app'); await page.waitForTimeout(2500);
    const c = await state(page);
    check('after a reload it is still the rail', c.col && c.rail === 9, JSON.stringify(c));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(450);
    const d = await state(page), saved2 = await page.evaluate(() => localStorage.getItem('ap.nw.collapsed'));
    check('expand: the full sidebar again, and that is kept too', !d.col && d.full === 4 && d.w === 268 && !saved2, JSON.stringify([d, saved2]));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(300);
    await page.setViewportSize({ width: 1024, height: 860 }); await page.waitForTimeout(400);
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(400);
    const e = await state(page);
    check('collapsed from 1200px, then narrower: the expand button still opens the full sidebar over the page', e.over && e.w === 268 && e.full === 4, JSON.stringify(e));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await page.setViewportSize({ width: 1280, height: 860 }); await page.waitForTimeout(400);
    check('and back at 1280 it is the rail it was left as', (await state(page)).col);
    await ctx.close();
  }

  // 10. a phone: the drawer, unchanged
  if (want('phone')) {
    const { ctx, page } = await open('approvals', { width: 390 });
    const a = await state(page);
    await page.click('#apNavBtn'); await page.waitForTimeout(500);
    const d = await page.evaluate(() => { const s = document.getElementById('nwSide'), r = s.getBoundingClientRect(), n = getComputedStyle(document.getElementById('nwNav'));
      return { vis: getComputedStyle(s).visibility, left: Math.round(r.left), w: Math.round(r.width), full: document.querySelectorAll('#nwNav .nw-prod-btn').length, rail: document.querySelectorAll('#nwNav .v163-ri').length, ml: n.marginLeft, pl: n.paddingLeft, sideways: document.documentElement.scrollWidth > innerWidth + 1 }; });
    check('a phone: the drawer from the menu button, the full sidebar in it, as before', a.vis === 'hidden' && !a.col && d.vis === 'visible' && d.left === 0 && d.w === 290 && d.full === 4 && d.rail === 0 && !d.sideways, JSON.stringify([a, d]));
    // the page you are on (Approvals) has its gold bar at the drawer's left edge, and it is drawn (the menu reaches the edges)
    const g = await page.evaluate(() => { const b = document.querySelector('#nwNav .nw-item[aria-current="page"]'), a = getComputedStyle(b, '::before'), r = b.getBoundingClientRect();
      return { v: b.dataset.view, bar: a.backgroundColor, bw: a.width, x: Math.round(r.left + parseFloat(a.left)), y: Math.round(r.top + r.height / 2), ml: getComputedStyle(document.getElementById('nwNav')).marginLeft }; });
    const gp = await pixel(page, 1, g.y);
    check('the drawer\'s gold bar is drawn at its left edge (it was cut off before)', g.v === 'approvals' && g.bar === GOLD && g.bw === '3px' && g.x === 0 && g.ml === '-12px' && near(gp, [207, 176, 117]), JSON.stringify([g, gp]));
    await page.click('#nwProd-touch .nw-item[data-view="tasks"]'); await page.waitForTimeout(1200);
    check('a row opens its page and closes the drawer', await page.evaluate(() => apCurrentView() === 'tasks' && !document.body.classList.contains('ap-nav')));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
