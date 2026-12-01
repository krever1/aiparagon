// v161 tests for new-aiparagon-dashboard.html (#1): the dark sidebar from Erica's homepage mockup, and Updates as a page
// of its own. Touchpoint's pages at the top (Today; Approvals with its count in gold; Tasks with the open count; Updates
// with the unread count), then Your workspaces (Catalyst, Canvas, Pipeline, Atlas with their lines), the product you are
// in open to its pages, Settings at the foot above the person; text on navy at 4.5:1 or more and a focus ring that shows;
// the narrow rail and the phone drawer. Updates: the full list Today shows (by day, newest first), All and Unread, the
// category, a search, Mark all read, each update opening where it happened, read and unread shared with Today, and
// Today's View all updates opening it. Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic data
// (lib/qa-fixtures.js), Fathom from a stand-in. Everyone is made up. Fails on the build before v161.
// Usage: node tests/dashboard-v161.test.js   (ONLY=side,counts,contrast,updates,... runs some sections)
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
const ME = 'qa@aiparagonconsulting.com';
const NOW = Date.now(), iso = (h) => new Date(NOW - h * 36e5).toISOString();
const ymd = (n) => new Date(NOW + n * 864e5).toISOString().slice(0, 10);
const call = (id, title, h, mins) => ({ id, title, start: iso(h), end: new Date(NOW - h * 36e5 + (mins || 30) * 60e3).toISOString(), share_url: 'https://fathom.video/share/' + id + 'abcdefgh',
  recorded_by: { name: 'QA Tester', email: ME }, invitees: [{ name: 'Pat QA', email: FX.L1, external: true }, { name: 'QA Tester', email: ME, external: false }] });
const CALLS = [call('up-1', 'Proposal walkthrough', 3, 27), call('up-2', 'Team sync', 30, 20)];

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
    t.ai_settings.push({ key: 'catalyst_moves', value: { items: [{ email: FX.L1, name: 'Pat QA', company: 'QA Firm LLC', from: 'assessment', to: 'proposal', at: iso(2), by: 'QA Tester' }, { email: FX.L2, name: 'Robin Test', company: 'Testwell Partners', from: 'research', to: 'consultation', at: iso(28), by: 'QA Tester' }] } });
    t.ai_settings.push({ key: 'team_tasks', value: { items: [{ id: 'tt1', title: 'Confirm the pilot owner', client: 'QA Firm LLC', due: ymd(1), done: false }] } });
    t.hubspot_contacts.push({ email: 'nora.new@example.com', first_name: 'Nora', last_name: 'New', company: 'Newco', first_seen: iso(5), synced_at: iso(1) });
    if (o.more) o.more(t);
    const store = makeStore(t);
    const hook = (u, m, b) => { let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      if (/fathom-proxy$/.test(u)) { if (j && j.action === 'list') return { body: { ok: true, items: CALLS } }; return { body: { ok: true, connected: true, hint: 'abcd' } }; }
      return { body: { ok: true } }; };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, prefs: o.prefs });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(o.wait || 3500);
    return { ctx, page, store };
  }
  // contrast in the page: a colour on navy, through any see-through layers
  const CONTRAST = `(function(){
    const rgb=(c)=>{const m=String(c).match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(',').map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};};
    const lum=(c)=>{const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);};
    const over=(t,u)=>({r:t.r*t.a+u.r*(1-t.a),g:t.g*t.a+u.g*(1-t.a),b:t.b*t.a+u.b*(1-t.a),a:1});
    window.__bgOf=(el)=>{const L=[];for(let e=el;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c&&c.a>0)L.push(c);if(c&&c.a>=1)break;}let b={r:255,g:255,b:255,a:1};for(let i=L.length-1;i>=0;i--)b=over(L[i],b);return b;};
    window.__cr=(el)=>{const f=rgb(getComputedStyle(el).color),b=__bgOf(el);const x=lum(over(f,b)),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
  })();`;

  // 1. the look and the order
  if (want('side')) {
    const { ctx, page } = await open('calls');
    const s = await page.evaluate(() => {
      const side = document.getElementById('nwSide'), nav = document.getElementById('nwNav');
      const kids = [...nav.children].map((c) => c.id || c.className.split(' ').filter((x) => /^v161|nw-prod$|nw-nav-label/.test(x)).join(' '));
      return { bg: getComputedStyle(side).backgroundColor, brand: (side.querySelector('.nw-brand-name') || {}).innerText, sub: (side.querySelector('.v161-brand-sub') || {}).innerText,
        top: [...nav.querySelectorAll('#nwProd-touch > .nw-item')].map((b) => b.dataset.view), label: (nav.querySelector('.v161-ws') || {}).innerText,
        prods: [...nav.querySelectorAll('.nw-prod-btn')].map((b) => b.dataset.prod + '|' + b.querySelector('b span').textContent + '|' + b.querySelector('small').textContent),
        open: [...nav.querySelectorAll('.nw-prod-btn[aria-expanded="true"]')].map((b) => b.dataset.prod), subs: [...nav.querySelectorAll('#nwProd-cat .nw-item')].map((b) => b.dataset.view),
        kids, setLast: nav.lastElementChild && nav.lastElementChild.classList.contains('v161-set') && !!nav.lastElementChild.querySelector('.nw-parent[title="Settings"]'),
        setBottom: Math.round(nav.lastElementChild.getBoundingClientRect().bottom), footTop: Math.round(document.getElementById('sbFoot').getBoundingClientRect().top),
        cur: [...nav.querySelectorAll('.nw-item[aria-current="page"]')].map((b) => b.dataset.view), touchBtn: !!nav.querySelector('.nw-prod-btn[data-prod="touch"]') };
    });
    check('the sidebar is deep navy', s.bg === 'rgb(23, 44, 60)', s.bg);
    check('the brand reads AI PARAGON over YOUR CONNECTED WORKSPACE', s.brand === 'AI PARAGON' && s.sub === 'YOUR CONNECTED WORKSPACE', JSON.stringify([s.brand, s.sub]));
    const fit = await page.evaluate(() => { const e = document.querySelector('.v161-brand-sub'); return [e.scrollWidth, e.clientWidth]; });
    check('the brand\'s line fits beside the collapse button (not cut short)', fit[0] <= fit[1], JSON.stringify(fit));
    check('Touchpoint\'s pages sit at the top: Today, Approvals, Tasks, Updates', s.top.join() === 'today,approvals,tasks,updates' && !s.touchBtn, JSON.stringify(s.top));
    check('then YOUR WORKSPACES', s.label === 'YOUR WORKSPACES', s.label);
    check('Catalyst, Canvas, Pipeline and Atlas with their lines', JSON.stringify(s.prods) === JSON.stringify(['cat|Catalyst|Clients, contacts & calls', 'canvas|Canvas|Client deliverables', 'pipe|Pipeline|Content & campaigns', 'atlas|Atlas|Knowledge & files']), JSON.stringify(s.prods));
    check('the product you are in is open to its pages, only that one', s.open.join() === 'cat' && s.subs.join() === 'e1overview,e1pipeline,hubspot,calls,clientfiles'/* v166: Client files */ && s.cur.join() === 'calls', JSON.stringify([s.open, s.subs, s.cur]));
    check('Settings is last, at the foot above the person', s.setLast && s.footTop - s.setBottom < 40 && s.footTop >= s.setBottom, JSON.stringify([s.setBottom, s.footTop, s.kids]));
    const bar = await page.evaluate(() => { const b = document.querySelector('#nwNav .nw-item[aria-current="page"]'); const a = getComputedStyle(b, '::before'); return { c: getComputedStyle(b).color, bar: a.backgroundColor, w: a.width, left: Math.round(b.getBoundingClientRect().left + parseFloat(a.left)), side: Math.round(document.getElementById('nwSide').getBoundingClientRect().left) }; });
    check('the page you are on is light gold, with the gold bar at the sidebar\'s left edge', bar.c === 'rgb(241, 223, 185)' && bar.bar === 'rgb(207, 176, 117)' && bar.w === '3px' && Math.abs(bar.left - bar.side) <= 1, JSON.stringify(bar));
    await page.click('#nwNav .nw-prod-btn[data-prod="pipe"]'); await page.waitForTimeout(200);
    const o2 = await page.evaluate(() => [...document.querySelectorAll('#nwNav .nw-prod-btn[aria-expanded="true"]')].map((b) => b.dataset.prod).join());
    check('opening Pipeline closes Catalyst (one at a time, as before)', o2 === 'pipe', o2);
    await page.keyboard.press('g'); await page.keyboard.press('u'); await page.waitForTimeout(800);
    check('G then U opens Updates', await page.evaluate(() => apCurrentView()) === 'updates' && /\/dashboard\/updates$/.test(page.url()), page.url());
    await ctx.close();
  }

  // 2. the counts, on a page other than Today
  if (want('counts')) {
    const { ctx, page } = await open('calls');
    const c = await page.evaluate(() => {
      const b = (k) => { const e = document.querySelector('#nwProd-touch .nw-item[data-view="' + k + '"] .nw-badge'); return e ? { n: parseInt(e.textContent, 10), cls: e.className } : null; };
      return { ap: b('approvals'), tk: b('tasks'), up: b('updates'), today: b('today'), wantAp: nwApprovalItems().length, wantTk: v154TaskCounts().open, wantUp: v154Unread().length };
    });
    check('Approvals has its count in the gold badge', c.ap && c.ap.n === c.wantAp && c.wantAp > 0 && /v161-hot/.test(c.ap.cls), JSON.stringify(c));
    check('Tasks has the open count', c.tk && c.tk.n === c.wantTk && c.wantTk >= 3, JSON.stringify(c));
    check('Updates has the unread count', c.up && c.up.n === c.wantUp && c.wantUp > 0, JSON.stringify(c));
    check('Today has none', c.today === null, JSON.stringify(c.today));
    await ctx.close();
  }

  // 3. readable on navy, and a focus ring that shows
  if (want('contrast')) {
    const { ctx, page } = await open('approvals');
    await page.addScriptTag({ content: CONTRAST });
    const r = await page.evaluate(() => {
      const q = (s) => document.querySelector(s), out = {};
      const pick = { item: '#nwProd-touch .nw-item[data-view="tasks"] .nw-text', current: '#nwProd-touch .nw-item[aria-current="page"] .nw-text', label: '#nwNav .v161-ws', prod: '#nwNav .nw-prod-btn[data-prod="pipe"] b span',
        line: '#nwNav .nw-prod-btn[data-prod="pipe"] small', hot: '#nwProd-touch .nw-badge.v161-hot', muted: '#nwProd-touch .nw-badge.is-muted', brand: '.v161-brand-sub', name: '#sbUser', email: '#sbFirm', settings: '#nwNav .nw-parent[title="Settings"] .nw-text' };
      Object.keys(pick).forEach((k) => { const e = q(pick[k]); out[k] = e ? Math.round(__cr(e) * 100) / 100 : null; });
      return out;
    });
    const low = Object.keys(r).filter((k) => !(r[k] >= 4.5));
    check('every line of text on navy is 4.5:1 or more (the small lines too)', !low.length, JSON.stringify(r));
    await page.focus('#nwProd-touch .nw-item[data-view="tasks"]'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
    const f = await page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return { v: e.dataset.view, st: s.outlineStyle, w: s.outlineWidth, c: s.outlineColor }; });
    check('the focus ring shows on navy (light gold, 2px)', f.v === 'tasks' && f.st === 'solid' && f.w === '2px' && f.c === 'rgb(224, 199, 152)', JSON.stringify(f));
    await ctx.close();
  }

  // 4. Updates: the full list, filters, search, reading
  if (want('updates')) {
    const { ctx, page } = await open('updates');
    const u = await page.evaluate(() => ({ h1: (document.querySelector('#main h1') || {}).textContent, crumb: (document.getElementById('nwCrumb') || {}).innerText, title: document.title,
      cur: [...document.querySelectorAll('#nwNav .nw-item[aria-current="page"]')].map((b) => b.dataset.view), rows: document.querySelectorAll('#v161List .v154-fr').length,
      days: [...document.querySelectorAll('#v161List .v154-day')].map((d) => d.textContent), feed: v154Feed().length,
      at: [...document.querySelectorAll('#v161List .v154-fr')].map((b) => b.dataset.k) }));
    check('/dashboard/updates is the Updates page (Touchpoint · Updates)', u.h1 === 'Updates' && /Touchpoint/.test(u.crumb) && /Updates/.test(u.crumb) && /^Updates · /.test(u.title) && u.cur.join() === 'updates', JSON.stringify(u));
    check('it lists every update Today has, by day, newest first', u.rows === u.feed && u.rows >= 5 && u.days[0] === 'Today', JSON.stringify([u.rows, u.feed, u.days]));
    const un0 = await page.evaluate(() => v154Unread().length);
    await page.click('#v161Seg button:has-text("Unread")'); await page.waitForTimeout(200);
    const un = await page.evaluate(() => document.querySelectorAll('#v161List .v154-fr').length);
    check('Unread shows only the unread ones', un === un0 && un > 0, un + ' vs ' + un0);
    await page.click('#v161Seg button:has-text("All updates")');
    await page.selectOption('#v161Cat', 'contacts'); await page.waitForTimeout(200);
    const ct = await page.evaluate(() => [...document.querySelectorAll('#v161List .v154-fr b')].map((b) => b.textContent));
    check('the category narrows it (HubSpot contacts)', ct.length >= 1 && ct.every((t) => /HubSpot contact/.test(t)), JSON.stringify(ct));
    await page.selectOption('#v161Cat', '');
    await page.fill('#v161Q', 'proposal walkthrough'); await page.waitForTimeout(200);
    const sq = await page.evaluate(() => ({ t: [...document.querySelectorAll('#v161List .v154-fr b')].map((b) => b.textContent), foot: document.querySelector('#v161List .v154-foot').textContent, focus: document.activeElement && document.activeElement.id }));
    check('search finds an update by its words, and keeps the cursor in the box', sq.t.length === 1 && /Proposal walkthrough/.test(sq.t[0]) && /^1 of \d+ updates/.test(sq.foot) && sq.focus === 'v161Q', JSON.stringify(sq));
    await page.fill('#v161Q', 'zzz nothing'); await page.waitForTimeout(150);
    check('a search with no match says so', /No updates match/.test(await page.textContent('#v161List')));
    await page.fill('#v161Q', '');
    // reading one: the same state Today uses, and it opens where it happened
    const k = await page.evaluate(() => { const b = [...document.querySelectorAll('#v161List .v154-fr:not(.is-read)')].find((x) => /HubSpot contact/.test(x.textContent)); return b ? b.dataset.k : null; });
    await page.click('#v161List .v154-fr[data-k="' + k + '"]'); await page.waitForTimeout(1200);
    const after = await page.evaluate((key) => ({ read: !!(RD.v154 && RD.v154.read && RD.v154.read[key]), cur: apCurrentView(), n: v154Unread().length }), k);
    check('opening an update reads it (RD.v154) and goes where it happened (HubSpot contacts)', k && after.read && after.cur === 'hubspot' && after.n === un0 - 1, JSON.stringify([k, after]));
    await page.evaluate(() => apGo('today')); await page.waitForTimeout(1800);
    const td = await page.evaluate((key) => { const b = document.querySelector('#v154Feed .v154-fr[data-k="' + key + '"]'); return { read: b ? b.classList.contains('is-read') : null, link: !!document.querySelector('#v154Feed .v161-all') }; }, k);
    check('Today shows it read too', td.read === true, JSON.stringify(td));
    check('Today has View all updates', td.link);
    await page.click('#v154Feed .v161-all'); await page.waitForTimeout(1200);
    check('View all updates opens the Updates page', await page.evaluate(() => apCurrentView()) === 'updates' && /\/dashboard\/updates$/.test(page.url()), page.url());
    await page.click('#v161All'); await page.waitForTimeout(500);
    const all = await page.evaluate(() => ({ n: v154Unread().length, base: Date.now() - Date.parse(RD.v154.base), badge: !!document.querySelector('#nwProd-touch .nw-item[data-view="updates"] .nw-badge'), btn: document.getElementById('v161All').hidden, sub: document.getElementById('v161Sub').textContent }));
    check('Mark all read: nothing unread, the sidebar count goes, the page says so', all.n === 0 && all.base < 60e3 && !all.badge && all.btn && /all caught up/.test(all.sub), JSON.stringify(all));
    await ctx.close();
  }

  // 5. narrow screens: the icon rail and the phone drawer
  if (want('narrow')) {
    const { ctx, page } = await open('approvals', { width: 1280 });   // v163: below 1200 the rail is there on its own; from 1200 the collapse button makes it
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({ w: Math.round(document.getElementById('nwSide').getBoundingClientRect().width), txt: [...document.querySelectorAll('#nwProd-touch .nw-text')].some((t) => t.offsetWidth > 0),
      brand: !!(document.querySelector('.v161-brand') || {}).offsetWidth, icons: document.querySelectorAll('#nwNav .v163-ri[data-view] svg').length, bg: getComputedStyle(document.getElementById('nwSide')).backgroundColor }));
    check('the narrow sidebar is an icon rail on navy', r.w <= 80 && !r.txt && !r.brand && r.icons === 4 && r.bg === 'rgb(23, 44, 60)', JSON.stringify(r));
    await page.click('#nwCollapseBtn'); await page.waitForTimeout(300);
    await ctx.close();
    const p = await open('approvals', { width: 390 });
    const before = await p.page.evaluate(() => getComputedStyle(document.getElementById('nwSide')).visibility);
    await p.page.click('#apNavBtn'); await p.page.waitForTimeout(500);
    const d = await p.page.evaluate(() => { const s = document.getElementById('nwSide'), r = s.getBoundingClientRect(); return { vis: getComputedStyle(s).visibility, left: Math.round(r.left), w: Math.round(r.width), bg: getComputedStyle(s).backgroundColor, over: document.documentElement.scrollWidth > innerWidth + 1 }; });
    check('a phone: the drawer opens from the menu button, dark', before === 'hidden' && d.vis === 'visible' && d.left === 0 && d.bg === 'rgb(23, 44, 60)' && !d.over, JSON.stringify([before, d]));
    await p.page.click('#nwProd-touch .nw-item[data-view="updates"]'); await p.page.waitForTimeout(1200);
    const d2 = await p.page.evaluate(() => ({ cur: apCurrentView(), nav: document.body.classList.contains('ap-nav'), over: document.documentElement.scrollWidth > innerWidth + 1 }));
    check('a row opens its page and closes the drawer; Updates fits a phone', d2.cur === 'updates' && !d2.nav && !d2.over, JSON.stringify(d2));
    await p.ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
