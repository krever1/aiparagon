// v162 tests for new-aiparagon-dashboard.html (#1): more colour, less grey (Erica, Nov 29). The mockup's palette, by
// meaning and the same on every page: statuses (green done, amber waiting, red failed or overdue, blue new or under
// review), the products (Touchpoint gold, Catalyst blue, Canvas purple, Pipeline green, Atlas amber), the kinds (v155's),
// the meeting stages in their own colours, a lead's fit; a plain label (a count, a platform) stays grey; every coloured
// chip at 4.5:1 or more. Today, Updates, Approvals, Tasks, Calls, the Lead pipeline and the Intel Tracker. Supabase answers
// from an in-memory store (lib/rest-stub.js) with synthetic data (lib/qa-fixtures.js), Fathom from a stand-in. Everyone is
// made up. Fails on the build before v162.
// Usage: node tests/dashboard-v162.test.js   (ONLY=palette,helper,today,approvals,... runs some sections)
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
const call = (id, title, h, mins, guests) => ({ id, title, start: iso(h), end: new Date(NOW - h * 36e5 + (mins || 30) * 60e3).toISOString(), share_url: 'https://fathom.video/share/' + id + 'abcdefgh',
  recorded_by: { name: 'QA Tester', email: ME }, invitees: guests || [{ name: 'Pat QA', email: FX.L1, external: true }, { name: 'QA Tester', email: ME, external: false }] });
const CALLS = [call('fathom-qa-1', 'Proposal walkthrough', 26, 27), call('c-int', 'Team sync', 5, 35, [{ name: 'QA Tester', email: ME, external: false }])];

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/today');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    t.call_outputs[0].tasks = [{ id: 'a', text: 'Send the revised scope', owner: 'Kaeser', due: ymd(-2), done: false }, { id: 'b', text: 'Book the follow-up', due: ymd(0), done: false }, { id: 'c', text: 'Share the pilot plan', due: ymd(3), done: false }];
    t.call_outputs[0].status = 'done'; t.call_outputs[0].call_start = iso(26);
    t.runs.push({ id: 'r-run', run_id: 'intel_running', agent: 'intel_tracker', status: 'running', started_at: iso(0.2) });
    t.ai_settings.push({ key: 'catalyst_moves', value: { items: [{ email: FX.L1, name: 'Pat QA', company: 'QA Firm LLC', from: 'assessment', to: 'proposal', at: iso(2), by: 'QA Tester' }] } });
    t.ai_settings.push({ key: 'team_tasks', value: { items: [{ id: 'tt1', title: 'Confirm the pilot owner', client: 'QA Firm LLC', due: ymd(-1), done: false }] } });
    t.ai_settings.push({ key: 'review_seen', value: { 'reply:00000000-0000-4000-8000-00000000d001': { by: 'erica', at: iso(1) } } });
    t.engagement_drafts.push(Object.assign({}, t.engagement_drafts[0], { id: '00000000-0000-4000-8000-00000000d0f1', competitor_name: 'Fresh Voice', status: 'pending', created_at: iso(1) }));
    const store = makeStore(t);
    const hook = (u, m, b) => { let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      if (/fathom-proxy$/.test(u)) { if (j && j.action === 'list') return { body: { ok: true, items: CALLS } }; return { body: { ok: true, connected: true, hint: 'abcd' } }; }
      return { body: { ok: true } }; };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(o.wait || 3800);
    await page.addScriptTag({ content: CONTRAST });
    return { ctx, page, store };
  }
  const CONTRAST = `(function(){
    const rgb=(c)=>{const m=String(c).match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(',').map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};};
    const lum=(c)=>{const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);};
    const over=(t,u)=>({r:t.r*t.a+u.r*(1-t.a),g:t.g*t.a+u.g*(1-t.a),b:t.b*t.a+u.b*(1-t.a),a:1});
    window.__bgOf=(el)=>{const L=[];for(let e=el;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c&&c.a>0)L.push(c);if(c&&c.a>=1)break;}let b={r:255,g:255,b:255,a:1};for(let i=L.length-1;i>=0;i--)b=over(L[i],b);return b;};
    window.__cr=(el)=>{const f=rgb(getComputedStyle(el).color),b=__bgOf(el);const x=lum(over(f,b)),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
    window.__toneOff=(root)=>{const d=document.createElement('span');document.body.appendChild(d);const want={};const out=[];
      [...(root||document).querySelectorAll('[data-tone]')].filter((e)=>e.dataset.tone&&e.dataset.tone!=='stage'&&e.offsetWidth).forEach((e)=>{const t=e.dataset.tone;
        if(!want[t]){d.style.color='var(--c-'+t+')';d.style.backgroundColor='var(--c-'+t+'-bg)';want[t]=[getComputedStyle(d).color,getComputedStyle(d).backgroundColor];}
        const cs=getComputedStyle(e);if(cs.color!==want[t][0]||cs.backgroundColor!==want[t][1])out.push(e.textContent.trim()+' '+t+' '+cs.color+' '+cs.backgroundColor);});d.remove();return out;};
    window.__chips=(root)=>[...(root||document).querySelectorAll('[data-tone]')].filter((e)=>e.dataset.tone&&e.offsetWidth).map((e)=>({t:e.textContent.trim(),c:e.dataset.tone,cr:Math.round(__cr(e)*100)/100}));
  })();`;
  const chipsIn = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetWidth || e.getClientRects().length).map((e) => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), c: e.dataset.tone == null ? null : e.dataset.tone, cls: e.className, bg: getComputedStyle(e).backgroundColor, cr: Math.round(__cr(e) * 100) / 100 })), sel);
  const allLegible = (list) => list.filter((x) => x.c && x.cr < 4.5);

  // 1. the palette: the mockup's colours, every text colour at 4.5:1 on its light background
  if (want('palette')) {
    const { ctx, page } = await open('today');
    const p = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement), v = (n) => cs.getPropertyValue(n).trim().toLowerCase();
      const tones = ['green', 'amber', 'red', 'blue', 'purple', 'gold', 'navy'];
      const d = document.createElement('span'); document.body.appendChild(d);
      const out = tones.map((t) => { d.className = 'c-' + t; d.textContent = 'x'; return { t, cr: Math.round(__cr(d) * 100) / 100, fg: v('--c-' + t), bg: v('--c-' + t + '-bg') }; });
      d.remove();
      return { out, good: v('--nw-good'), warn: v('--nw-warn'), bad: v('--nw-bad'), info: v('--nw-info') };
    });
    check('the status colours are the mockup\'s (green, amber, red, blue)', p.good === '#38725e' && p.warn === '#866329' && p.bad === '#9b5344' && p.info === '#4e6b82', JSON.stringify(p));
    check('the backgrounds are the mockup\'s', JSON.stringify(p.out.map((x) => x.bg)) === JSON.stringify(['#edf5ef', '#fdf5e6', '#fcf0eb', '#edf3f8', '#f3eff7', '#f7f0df', '#e7ecf0']), JSON.stringify(p.out));
    check('every tone\'s text is 4.5:1 or more on its background', p.out.every((x) => x.cr >= 4.5), JSON.stringify(p.out.map((x) => x.t + ' ' + x.cr)));
    await ctx.close();
  }

  // 2. one helper reads what a chip says
  if (want('helper')) {
    const { ctx, page } = await open('today');
    const r = await page.evaluate(() => {
      const T = (s, cls) => { const e = document.createElement('span'); if (cls) e.className = cls; const x = v162Tone(s, e); return x ? (x.tone || (x.stage ? 'stage' : '')) : null; };
      return { approved: T('Approved'), ready: T('Ready'), live: T('Live'), sent: T('Sent'), needs: T('Needs review'), draft: T('Draft'), running: T('Running'), queued: T('Queued'), failed: T('Failed'), overdue: T('Overdue · Nov 30'),
        sentBack: T('Sent back'), attention: T('Needs attention'), stopped: T('Stopped'), isnew: T('New'), under: T('Under review'), due: T('Due Dec 4'), today: T('Due today'),
        touch: T('Touchpoint'), cat: T('Catalyst'), canvas: T('Canvas'), pipe: T('Pipeline'), atlas: T('Atlas'), from: T('From Intel Tracker'), stage: T('Proposal'), count: T('8 posts'), platform: T('LinkedIn'),
        kindDraft: T('Draft', 'v154-chip t-good'), high: T('High', 'pill pending'), medium: T('Medium', 'pill pending'), highPlain: T('High') };
    });
    const want2 = { approved: 'green', ready: 'green', live: 'green', sent: 'green', needs: 'amber', draft: 'amber', running: 'amber', queued: 'amber', failed: 'red', overdue: 'red', sentBack: 'red', attention: 'red', stopped: 'red',
      isnew: 'blue', under: 'blue', due: 'blue', today: 'amber', touch: 'gold', cat: 'blue', canvas: 'purple', pipe: 'green', atlas: 'amber', from: 'green', stage: 'stage', count: null, platform: null, kindDraft: null, high: 'green', medium: 'amber', highPlain: null };
    const off = Object.keys(want2).filter((k) => r[k] !== want2[k]);
    check('statuses, products, stages and fit read the same everywhere; counts and platforms stay plain; a kind keeps its own colour', !off.length, JSON.stringify(off.map((k) => k + ':' + r[k])));
    await ctx.close();
  }

  // 3. Today and Updates
  if (want('today')) {
    const { ctx, page } = await open('today');
    const feed = await chipsIn(page, '#v154Feed .v154-qm .v154-chip');
    const prod = feed.filter((x) => /^(Catalyst|Pipeline|Atlas|Canvas|Touchpoint)$/.test(x.t));
    check('Latest updates: each product chip in its product\'s colour', prod.length >= 2 && prod.every((x) => x.c === ({ Catalyst: 'blue', Pipeline: 'green', Atlas: 'amber', Canvas: 'purple', Touchpoint: 'gold' })[x.t]), JSON.stringify(prod));
    const cat = feed.filter((x) => /^(Call transcripts|Lead pipeline|Agent runs|Client documents)$/.test(x.t));
    check('a category stays a plain label', cat.length >= 1 && cat.every((x) => !x.c), JSON.stringify(cat));
    const st = feed.filter((x) => /^(To review|Running|Needs attention)$/.test(x.t));
    check('Running and To review are amber, Needs attention red', st.length >= 1 && st.every((x) => x.c === ({ 'To review': 'amber', Running: 'amber', 'Needs attention': 'red' })[x.t]), JSON.stringify(st));
    await page.evaluate(() => { V154.all = true; v154Paint(); }); await page.waitForTimeout(400);
    const att = await page.evaluate(() => [...document.querySelectorAll('#v154Att .v154-qr')].map((r) => ({ t: r.querySelector('b').textContent, ic: r.querySelector('.v154-qi').className, chips: [...r.querySelectorAll('.v154-chip')].map((c) => c.textContent + '|' + (c.dataset.tone || '')) })));
    const task = att.find((x) => /Confirm the pilot owner/.test(x.t));
    check('Needs your attention: the product is a chip in its colour (Touchpoint gold)', task && task.chips.includes('Touchpoint|gold') && task.chips.some((c) => /^Overdue/.test(c) && /\|red$/.test(c)), JSON.stringify(task));
    const reply = att.find((x) => /Fresh Voice/.test(x.t));
    check('a reply\'s icon is purple, its kind and status in their colours', reply && /t-purple/.test(reply.ic) && reply.chips.includes('Pipeline|green'), JSON.stringify(reply));
    const mv = await page.evaluate(() => [...document.querySelectorAll('#v154Moves .v154-mv .v154-chip')].map((c) => ({ t: c.textContent, c: c.dataset.tone, ink: getComputedStyle(c).color })));
    check('Pipeline changes: the stages in their own colours (Assessment, then Proposal)', mv.length === 2 && mv.every((x) => x.c === 'stage') && mv[0].ink !== mv[1].ink, JSON.stringify(mv));
    const low = allLegible(await page.evaluate(() => __chips(document.getElementById('main'))));
    check('every coloured chip on Today is 4.5:1 or more', !low.length, JSON.stringify(low.slice(0, 5)));
    const offToday = await page.evaluate(() => __toneOff(document.getElementById('main')));
    check('every chip on Today shows its tone (no page style over it)', !offToday.length, JSON.stringify(offToday.slice(0, 4)));
    await page.evaluate(() => apGo('updates')); await page.waitForTimeout(2500);
    const up = await chipsIn(page, '#v161List .v154-qm .v154-chip');
    const up2 = up.filter((x) => /^(Catalyst|Pipeline|Atlas)$/.test(x.t));
    check('Updates: the same product colours', up2.length >= 2 && up2.every((x) => x.c === ({ Catalyst: 'blue', Pipeline: 'green', Atlas: 'amber' })[x.t]), JSON.stringify(up2));
    await ctx.close();
  }

  // 4. Approvals: kinds, sources, stages and statuses
  if (want('approvals')) {
    const { ctx, page } = await open('approvals');
    const rows = await page.evaluate(() => [...document.querySelectorAll('#main .nw-row')].map((r) => ({ t: r.querySelector('.nw-row-title').textContent, ic: r.querySelector('.nw-row-ic').className,
      tags: [...r.querySelectorAll('.nw-row-meta .nw-tag')].map((x) => x.textContent + '|' + (x.dataset.tone || '')), pill: ((r.querySelector('.v155-st') || {}).textContent || '') + '|' + (r.querySelector('.v155-st') ? getComputedStyle(r.querySelector('.v155-st')).backgroundColor : '') })));
    const ob = rows.find((x) => /^Organic brief/.test(x.t));
    check('a brief: blue icon, From Intel Tracker in Pipeline green, a count stays plain', ob && /v162-ic-blue/.test(ob.ic) && ob.tags.includes('From Intel Tracker|green') && ob.tags.some((x) => /posts\|$/.test(x)), JSON.stringify(ob));
    const rp = rows.filter((x) => /^Reply to/.test(x.t));
    check('a reply: purple icon, LinkedIn stays plain', rp.length && rp.every((x) => /v162-ic-purple/.test(x.ic) && x.tags.includes('LinkedIn|')), JSON.stringify(rp));
    const ld = rows.filter((x) => /QA Firm|Testwell|Sample/.test(x.t));
    check('a lead: amber icon, its stage in the stage\'s colour', ld.length && ld.every((x) => /v162-ic-amber/.test(x.ic) && x.tags.some((t) => /\|stage$/.test(t))), JSON.stringify(ld));
    const ur = rows.find((x) => /^Reply to Northwind/.test(x.t)) || {};
    check('Under review is blue, like New', /^Under review\|rgb\(237, 243, 248\)$/.test(ur.pill || '') || !ur.t, JSON.stringify(ur));
    const low = allLegible(await page.evaluate(() => __chips(document.getElementById('main'))));
    check('every coloured chip on Approvals is 4.5:1 or more', !low.length, JSON.stringify(low.slice(0, 5)));
    const offAp = await page.evaluate(() => __toneOff(document.getElementById('main')));
    check('every chip on Approvals shows its tone (no page style over it)', !offAp.length, JSON.stringify(offAp.slice(0, 4)));
    await ctx.close();
  }

  // 5. Tasks and Calls: due dates, the type buttons
  if (want('tasks')) {
    const { ctx, page } = await open('tasks');
    const t = await page.evaluate(() => [...document.querySelectorAll('#apTk .ap-cx-tasks li')].map((li) => ({ t: (li.querySelector('span') || li).textContent.trim().slice(0, 40), chips: [...li.querySelectorAll('.v154-chip')].map((c) => c.textContent + '|' + (c.dataset.tone || '')), small: (li.querySelector('small') || {}).textContent || '' })));
    const od = t.find((x) => /revised scope/.test(x.t)), td = t.find((x) => /follow-up/.test(x.t)), lt = t.find((x) => /pilot plan/.test(x.t));
    check('an overdue to-do says Overdue in red', od && od.chips.some((c) => /^Overdue · .+\|red$/.test(c)) && /Kaeser/.test(od.small), JSON.stringify(od));
    check('one due today says Due today in amber; a later one keeps its date', td && td.chips.includes('Due today|amber') && lt && !lt.chips.length && /due /.test(lt.small), JSON.stringify([td, lt]));
    const team = await page.evaluate(() => [...document.querySelectorAll('#v154Tk .row:not(.done) .v154-chip')].map((c) => c.textContent + '|' + (c.dataset.tone || '')));
    check('a team task overdue says so in red', team.some((c) => /^Overdue · .+\|red$/.test(c)), JSON.stringify(team));
    const btn = await page.evaluate(() => [...document.querySelectorAll('.v121-cats .nw-chip')].map((b) => ({ k: b.dataset.cat, cc: b.style.getPropertyValue('--cc'), dot: getComputedStyle(b, '::before').backgroundColor })));
    check('the type buttons carry a dot in each type\'s colour (All has none)', btn.length >= 3 && btn.filter((b) => b.k !== 'all').every((b) => b.cc && b.dot !== 'rgba(0, 0, 0, 0)') && !btn.find((b) => b.k === 'all').cc, JSON.stringify(btn));
    await ctx.close();
    const c = await open('calls');
    const cb = await c.page.evaluate(() => [...document.querySelectorAll('.v121-cats .nw-chip.v162-cc')].length);
    check('Calls has the same coloured type buttons', cb >= 3, String(cb));
    const pt = await c.page.evaluate(() => { const e = document.querySelector('#apChrome .rd-purpose .tag'); return e ? e.textContent + '|' + (e.dataset.tone || '') : ''; });
    check('a page\'s purpose tag that names a product is in its colour, one that does not stays as it was (Fathom)', pt === 'Fathom|', pt);
    await c.ctx.close();
  }

  // 6. the Lead pipeline and the Intel Tracker
  if (want('pages')) {
    const { ctx, page } = await open('lead-pipeline');
    const fit = await chipsIn(page, '#main .pill');
    check('a lead\'s fit: High green, Medium amber', fit.find((x) => /^High$/i.test(x.t) && x.c === 'green') && fit.find((x) => /^Medium$/i.test(x.t) && x.c === 'amber'), JSON.stringify(fit));
    const pt = await page.evaluate(() => { const e = document.querySelector('#apChrome .rd-purpose .tag'); return e ? e.textContent + '|' + (e.dataset.tone || '') : ''; });
    check('Catalyst\'s purpose tag is Catalyst blue', /^Catalyst\|blue$/i.test(pt), pt);
    const ptc = await page.evaluate(() => { const e = document.querySelector('#apChrome .rd-purpose .tag'); return e ? getComputedStyle(e).backgroundColor + ' ' + getComputedStyle(e).color : ''; });
    check('…and it shows blue (over the page\'s own gold)', ptc === 'rgb(237, 243, 248) rgb(78, 107, 130)', ptc);
    await ctx.close();
    const i = await open('intel-tracker');
    const tags = await chipsIn(i.page, '#main .nw-tag');
    check('Intel Tracker: In the brief is green, Not used stays plain', tags.some((x) => x.t === 'In the brief' && x.c === 'green') && tags.some((x) => x.t === 'Not used' && !x.c), JSON.stringify(tags.slice(0, 6)));
    const low = allLegible(await i.page.evaluate(() => __chips(document.getElementById('main'))));
    check('every coloured chip on the Intel Tracker is 4.5:1 or more', !low.length, JSON.stringify(low.slice(0, 5)));
    const offIntel = await i.page.evaluate(() => __toneOff(document.getElementById('main')));
    check('every chip on the Intel Tracker shows its tone (no page style over it)', !offIntel.length, JSON.stringify(offIntel.slice(0, 4)));
    await i.ctx.close();
  }

  // 7. search results say which product each is in
  if (want('search')) {
    const { ctx, page } = await open('today');
    await page.click('.rd-topbar .rd-search input'); await page.keyboard.type('Pat'); await page.waitForTimeout(500);
    const r = await page.evaluate(() => [...document.querySelectorAll('#apSrchPop button')].map((b) => ({ t: (b.querySelector('b') || {}).textContent, p: ((b.querySelector('.v162-sp') || {}).textContent || '') + '|' + ((b.querySelector('.v162-sp') || { dataset: {} }).dataset.tone || '') })));
    const pat = r.find((x) => x.t === 'Pat QA');
    check('a lead in the search results says Catalyst, in Catalyst blue', pat && pat.p === 'Catalyst|blue', JSON.stringify(r.slice(0, 4)));
    await page.fill('.rd-topbar .rd-search input', ''); await page.keyboard.type('intel'); await page.waitForTimeout(500);
    const r2 = await page.evaluate(() => [...document.querySelectorAll('#apSrchPop button')].map((b) => ({ t: (b.querySelector('b') || {}).textContent, p: ((b.querySelector('.v162-sp') || {}).textContent || '') + '|' + ((b.querySelector('.v162-sp') || { dataset: {} }).dataset.tone || '') })));
    const it = r2.find((x) => x.t === 'Intel Tracker');
    check('a page says its product (Intel Tracker: Pipeline green)', it && it.p === 'Pipeline|green', JSON.stringify(r2.slice(0, 4)));
    await ctx.close();
  }

  // 8. a phone
  if (want('phone')) {
    const { ctx, page } = await open('today', { width: 390 });
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    check('Today fits a phone with the chips added', w[0] <= w[1] + 1, JSON.stringify(w));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILURES:'); failures.forEach((f) => console.log('- ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
