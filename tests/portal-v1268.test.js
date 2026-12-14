// v12.68 of the care portal (E-&-G-Home-Inc.html), against the stand-in for the whole Supabase project (lib/portal-backend.js).
// 1. The standard special incident types (Title 17, the ones every regional center, Alta included, asks vendors to report):
//    a new team starts with them, once (a type it deletes stays deleted), a team with types of its own keeps them and is offered the
//    missing ones, nothing is added when the team's settings could not be read, and the demo view keeps its samples.
// 2. The portal as an app: on np.aiparagonconsulting.com only (a test flag stands in for the address) the page adds its manifest
//    and a service worker that keeps nothing and shows an offline page; Account settings has Get the app; Home on a phone offers it
//    until Not now; the browser's own install prompt is used when there is one. Anywhere else none of it is added.
// Usage: node tests/portal-v1268.test.js [baseline.html]
const fs = require('fs');
const path = require('path');
const H = require('./lib/portal-harness');
const { makeBackend } = require('./lib/portal-backend');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + detail + ']'));
}
const ROOT = path.resolve(__dirname, '..');
const STD = ['Missing person', 'Suspected abuse', 'Suspected neglect', 'Serious injury or accident', 'Medication error', 'Unplanned hospitalization', 'Death', 'Victim of a crime'];
const T1 = { org: 'Cedar Lane Homes', name: 'Iris Bell', title: 'Executive Director', email: 'iris@cedarlane.test', pw: 'Cedar-pass-12' };
const pngSize = (f) => { const b = fs.readFileSync(f); return b.slice(1, 4).toString() === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };

(async () => {
  const env = await H.start(process.argv[2]);
  const B = makeBackend();
  const errors = [];
  const newCtx = env.browser.newContext.bind(env.browser);
  async function open(opts) {
    opts = opts || {};
    const extra = {}; ['isMobile', 'hasTouch', 'userAgent'].forEach((k) => { if (k in opts) extra[k] = opts[k]; });   // a phone: the harness only passes the viewport
    env.browser.newContext = (o) => newCtx(Object.assign({}, o, extra));
    let made; try { made = await H.newPage(env, Object.assign({ rest: B.rest, bucket: errors, viewport: { width: 1280, height: 860 } }, opts)); } finally { env.browser.newContext = newCtx; }
    const { ctx, page } = made;
    await B.route(ctx);
    page.on('dialog', (d) => d.accept());
    return { ctx, page };
  }
  const booted = (page) => page.waitForFunction(() => !document.documentElement.classList.contains('np-boot'), null, { timeout: 15000 });
  const inApp = (page) => page.waitForFunction(() => el('app').classList.contains('on') && typeof state !== 'undefined' && state.role, null, { timeout: 20000 });
  const settle = (page, ms) => page.waitForTimeout(ms || 500);
  const reload = async (page) => { await page.reload({ waitUntil: 'load' }); await booted(page); await inApp(page); await settle(page, 1300); };
  async function signPilot(page, who) {
    if (!(await page.locator('#pgAccept').count())) return false;
    if (await page.locator('#pgAgency').isVisible()) await page.fill('#pgAgency', who.org || '');
    await page.fill('#pgName', who.name); await page.fill('#pgTitle', who.title || 'Staff');
    await page.check('#pgAccept'); await page.locator('#modal button:has-text("Continue")').click();
    await page.waitForFunction(() => !window._gateLock && !el('modal').classList.contains('on'), null, { timeout: 10000 }).catch(() => {});
    return true;
  }
  async function newTeam(T) {
    const P = await open(), page = P.page;
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(page);
    await page.click('text=Get your team started');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'regOrg');
    await page.fill('#regOrg', T.org); await page.fill('#regName', T.name); await page.fill('#regRole', T.title);
    await page.fill('#liEmail', T.email); await page.fill('#liPw', T.pw);
    await page.click('#liGo');
    await page.waitForFunction(() => el('onbRoot') && el('onbRoot').classList.contains('on'), null, { timeout: 20000 });
    for (let i = 0; i < 8; i++) {
      if (!(await page.evaluate(() => el('onbRoot').classList.contains('on')))) break;
      await page.locator('#onbRoot .opt >> visible=true').first().click().catch(() => {});
      await page.locator('#onbRoot #next').click(); await settle(page, 400);
    }
    await inApp(page); await settle(page, 1300);
    await signPilot(page, T);
    return Object.assign(P, { org: B.myOrg(T.email) });
  }
  async function passwordIn(page, email, pw, who) {
    await page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(page);
    await page.fill('#liEmail', email); await page.fill('#liPw', pw); await page.click('#liGo');
    await inApp(page); await settle(page, 1300); await signPilot(page, who);
  }
  const formTypes = async (page) => {
    await page.evaluate(() => { closeAll(); openIncidentForm(); }); await settle(page, 300);
    const t = await page.evaluate(() => [...el('icType').options].filter((o) => o.value !== '__add__').map((o) => o.textContent));
    await page.evaluate(() => closeAll());
    return t;
  };
  const audits = (org, re) => B.rows('np_demo_audit_log').filter((r) => r.org_id === org && re.test(String(r.act || ''))).length;

  // ---------------- 1. a new team starts with the standard incident types ----------------
  const A = await newTeam(T1);
  {
    const page = A.page;
    const types = await formTypes(page);
    check('a new team’s incident report offers the eight standard special incident types', JSON.stringify(types) === JSON.stringify(STD), JSON.stringify(types));
    const row = B.prog(A.org, 'protocols') || {};
    check('they are saved for the team, marked as given once (std)', row.std === 1 && STD.every((k) => row.map && row.map[k] && row.map[k].std === 1), JSON.stringify(Object.keys(row.map || {})));
    const rec = (row.map || {});
    check('each reports within 24 hours, with steps and no one to call (the team adds its own contacts)', STD.every((k) => rec[k].hours === 24 && rec[k].first.length >= 3 && rec[k].call.length === 0));
    check('the steps say to tell the regional center within 24 hours and send the written report within 48',
      STD.every((k) => rec[k].first.some((t) => /regional center/.test(t) && /24 hours/.test(t)) && rec[k].first.some((t) => /48 hours/.test(t))));
    check('a death uses the death report (ACRC 552d), the others the SIR (ACRC 552x)',
      rec['Death'].first.some((t) => /552d/.test(t)) && STD.filter((k) => k !== 'Death').every((k) => rec[k].first.some((t) => /552x/.test(t))));
    check('abuse and neglect say to report as a mandated reporter too', ['Suspected abuse', 'Suspected neglect'].every((k) => rec[k].first.some((t) => /mandated reporter/.test(t))));
    check('none of the sample protocols (and their made-up contacts) came with them', !['Fall', 'Behavioral', 'Injury'].some((k) => types.includes(k)));
    check('the change log says so once', audits(A.org, /Added the standard incident types/) === 1, String(audits(A.org, /Added the standard incident types/)));
    await page.evaluate(() => { closeAll(); openIncidentForm(); }); await settle(page, 300);
    await page.selectOption('#icType', 'Medication error'); await settle(page, 300);
    const pr = await page.evaluate(() => el('icProto').innerText);
    check('picking one shows its steps on the report', /Poison Control/.test(pr) && /regional center/.test(pr), pr.slice(0, 200));
    await page.evaluate(() => closeAll());
    await page.evaluate(() => { closeAll(); protoHub(); }); await settle(page, 300);
    check('Incident protocols lists them, with nothing more to add', (await page.locator('#modal .lrow').count()) === 8 && !(await page.locator('#protoStdBtn').count()));
    await page.evaluate(() => closeAll());

    await reload(page);
    const again = await formTypes(page);
    check('after a reload: the same eight, nothing added twice', JSON.stringify(again) === JSON.stringify(STD) && audits(A.org, /Added the standard incident types/) === 1, JSON.stringify(again));
    await page.evaluate(() => { closeAll(); delProtocol('Victim of a crime'); }); await settle(page, 300);
    await page.locator('#modal button:has-text("Delete protocol")').click(); await settle(page, 600);
    await reload(page);
    const after = await formTypes(page);
    check('a standard type the team deletes stays deleted after a reload', after.length === 7 && !after.includes('Victim of a crime'), JSON.stringify(after));
    await page.evaluate(() => { closeAll(); protoHub(); }); await settle(page, 300);
    check('and Incident protocols offers it back (one missing)', /Standard SIR types \(1\)/.test(await page.locator('#protoStdBtn').innerText().catch(() => '')));
    await page.locator('#protoStdBtn').click(); await settle(page, 500);
    check('one click puts it back', (await formTypes(page)).includes('Victim of a crime') && !!((B.prog(A.org, 'protocols') || {}).map || {})['Victim of a crime']);
  }

  // ---------------- 2. a team with types of its own keeps them ----------------
  {
    const org = 'org_own_types';
    B.addUser('omar@birch.test', 'Birch-pass-12', org, 'director');
    const now = new Date().toISOString();
    B.program.push({ org_id: org, key: 'org', value: { name: 'Birch Street Care' }, updated_by: 'qa', updated_at: now });
    B.program.push({ org_id: org, key: 'hidesample', value: { v: true }, updated_by: 'qa', updated_at: now });
    B.program.push({ org_id: org, key: 'protocols', value: { map: { Elopement: { hours: 24, first: ['Search the grounds'], call: [], own: 1 } } }, updated_by: 'qa', updated_at: now });
    const P = await open(), page = P.page;
    await passwordIn(page, 'omar@birch.test', 'Birch-pass-12', { org: 'Birch Street Care', name: 'Omar Reyes', title: 'Director' });
    const types = await formTypes(page);
    check('a team with its own incident types gets nothing added on its own', JSON.stringify(types) === JSON.stringify(['Elopement']) && !(B.prog(org, 'protocols') || {}).std, JSON.stringify(types));
    await page.evaluate(() => { closeAll(); protoHub(); }); await settle(page, 300);
    check('Incident protocols offers the eight standard ones', /Standard SIR types \(8\)/.test(await page.locator('#protoStdBtn').innerText().catch(() => '')));
    await page.locator('#protoStdBtn').click(); await settle(page, 500);
    const all = await formTypes(page);
    check('adding them keeps the team’s own type and adds the eight', all[0] === 'Elopement' && STD.every((k) => all.includes(k)) && all.length === 9 && (B.prog(org, 'protocols') || {}).std === 1, JSON.stringify(all));
    await P.ctx.close();
  }

  // ---------------- 3. nothing is added when the team's settings could not be read ----------------
  {
    const org = 'org_read_fails';
    B.addUser('kim@aspen.test', 'Aspen-pass-12', org, 'director');
    const P = await open(), page = P.page;
    await P.ctx.route(/\/rest\/v1\/np_demo_program\?select=\*(&|$)/, (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"down"}' }));
    await passwordIn(page, 'kim@aspen.test', 'Aspen-pass-12', { org: 'Aspen Homes', name: 'Kim Lee', title: 'Director' });
    const types = await formTypes(page);
    check('when the team’s settings did not load, no types are added and nothing is saved over them', !STD.some((k) => types.includes(k)) && !B.prog(org, 'protocols'), JSON.stringify(types));
    await P.ctx.close();
  }

  // ---------------- 4. the demo view keeps its samples ----------------
  {
    const P = await open(), page = P.page;
    await page.goto(env.BASE + '/portal.html?demo=1', { waitUntil: 'load' }); await settle(page, 2000);
    const types = await formTypes(page);
    check('the demo view still shows its sample types, not the standard ones', types.includes('Fall') && !STD.filter((k) => k !== 'Medication error').some((k) => types.includes(k)), JSON.stringify(types));
    check('and it offers no app (not the app’s address)', await page.evaluate(() => !document.querySelector('link[rel="manifest"]') && npAppMode() === ''));
    await P.ctx.close();
  }

  // ---------------- 5. not on the app's address: nothing app-like ----------------
  {
    const page = A.page;
    await page.evaluate(() => { closeAll(); openSettings(); }); await settle(page, 400);
    const r = await page.evaluate(async () => ({ man: !!document.querySelector('link[rel="manifest"]'), card: !!el('npAppCard'), bar: !!el('npAppBar'),
      sw: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0, theme: (document.querySelector('meta[name="theme-color"]') || {}).content }));
    check('anywhere but the app’s address: no manifest, no service worker, no Get the app', !r.man && !r.card && !r.bar && r.sw === 0, JSON.stringify(r));
    check('the tab and home-screen icon stay the AI Paragon logo there (v12.68.1)', await page.evaluate(() => document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href') === 'https://www.aiparagonconsulting.com/logo.png' && document.querySelector('link[rel="icon"]').getAttribute('href') === 'https://www.aiparagonconsulting.com/logo.png'));
    check('the page still says how it looks once installed (theme color, full screen on iPhone)', r.theme === '#2F584A' && await page.evaluate(() => !!document.querySelector('meta[name="apple-mobile-web-app-capable"][content="yes"]')));
    await A.ctx.close();
  }

  // ---------------- 6. on the app's address ----------------
  const serveApp = async (ctx) => {
    await ctx.addInitScript(() => { window.__npAppTest = true; });
    await ctx.route(/\/np-app\/[\w.-]+$|\/np-sw\.js$/, (r) => {
      const p = new URL(r.request().url()).pathname, f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      const type = p.endsWith('.png') ? 'image/png' : p.endsWith('.js') ? 'application/javascript' : 'application/json';
      return r.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
    });
  };
  {
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'np-app/manifest.json'), 'utf8'));
    check('the manifest names the app, opens the portal full screen and has its colors',
      man.name === 'Spectrum Care Advisory OS' && man.short_name && man.start_url === '/' && man.scope === '/' && man.display === 'standalone' && man.theme_color && man.background_color, JSON.stringify(man).slice(0, 200));
    const icons = man.icons.map((i) => ({ i, sz: pngSize(path.join(ROOT, i.src)) }));
    check('its icons are PNGs of the sizes it says: 192 and 512, and a 512 maskable one', icons.length === 3 && icons.every(({ i, sz }) => sz && i.sizes === sz[0] + 'x' + sz[1] && sz[0] === sz[1])
      && icons.some(({ i }) => i.purpose === 'maskable') && icons.some(({ sz }) => sz[0] === 192) && icons.some(({ sz }) => sz[0] === 512), JSON.stringify(icons.map((x) => [x.i.src, x.sz])));
    const sw = fs.readFileSync(path.join(ROOT, 'np-sw.js'), 'utf8');
    check('the service worker caches nothing (no Cache API) and answers only page loads', !/caches\.|indexedDB|localStorage/.test(sw) && /mode !== 'navigate'/.test(sw));
  }
  const D = await newTeam({ org: 'Dune Road Care', name: 'Lena Ortiz', title: 'Director', email: 'lena@dune.test', pw: 'Dune-pass-123' });
  {
    const page = D.page;
    await serveApp(D.ctx);
    await reload(page);
    const r = await page.evaluate(async () => {
      const l = document.querySelector('link[rel="manifest"]');
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((z) => setTimeout(() => z(null), 6000))]);
      return { man: l && l.getAttribute('href'), scope: reg && new URL(reg.scope).pathname, mode: npAppMode(), touch: document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href') };
    });
    check('on the app’s address the page adds its manifest and the service worker for the whole site', r.man === '/np-app/manifest.json' && r.scope === '/', JSON.stringify(r));
    const t180 = pngSize(path.join(ROOT, 'np-app/icon-180.png'));
    check('and the iPhone home-screen icon is the gold tile too, 180 by 180 (v12.68.1)', r.touch === '/np-app/icon-180.png' && t180 && t180[0] === 180 && t180[1] === 180, JSON.stringify([r.touch, t180]));
    await page.evaluate(() => { closeAll(); openSettings(); }); await settle(page, 400);
    const card = await page.evaluate(() => el('npAppCard') ? el('npAppCard').innerText : '');
    check('Account settings has Get the app (no install prompt from this browser: How to install)', /Get the app/.test(card) && /How to install/.test(card), card);
    await page.locator('#npAppGo').click(); await settle(page, 300);
    const how = await page.evaluate(() => el('npAppGuide') ? el('npAppGuide').innerText : '');
    check('How to install gives a computer\u2019s steps (v12.69: the guide)', /Install the app/.test(how) && /address bar/.test(how) && /Install Spectrum Care/.test(how), how.slice(0, 200));
    await page.evaluate(() => npAppGuideClose());
    check('on a computer, Home does not push it (the card is enough)', await page.evaluate(() => { closeAll(); go('home'); return !el('npAppBar'); }));
    // the browser's own prompt
    await page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await page.evaluate(() => { closeAll(); openSettings(); }); await settle(page, 400);
    check('when the browser can install it, the card says Install the app', /Install the app/.test(await page.evaluate(() => el('npAppGo') ? el('npAppGo').innerText : '')));
    await page.locator('#npAppGo').click(); await settle(page, 400);
    const after = await page.evaluate(() => ({ p: window.__prompted || 0, card: el('npAppCard') ? el('npAppCard').innerText : '' }));
    check('Install the app opens the browser’s own install, and once accepted the card says it is installed', after.p === 1 && /installed on this device/.test(after.card), JSON.stringify(after));
    // offline
    await page.evaluate(() => closeAll());
    await D.ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' }).catch(() => {}); await settle(page, 600);
    const off = await page.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
    check('with no connection the app shows its own offline page, with Try again', /You’re offline/.test(off) && /Try again/.test(off), off.slice(0, 160));
    await D.ctx.setOffline(false);
    await reload(page);
    check('back online, the portal opens again', await page.evaluate(() => el('app').classList.contains('on')));
  }
  await D.ctx.close();

  // ---------------- 7. an iPhone ----------------
  {
    const P = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
    const page = P.page;
    await serveApp(P.ctx);
    await passwordIn(page, 'lena@dune.test', 'Dune-pass-123', { org: 'Dune Road Care', name: 'Lena Ortiz', title: 'Director' });
    await page.evaluate(() => { closeAll(); go('home'); }); await settle(page, 500);
    const bar = await page.evaluate(() => { const b = el('npAppBar'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.innerText, w: r.width, vw: innerWidth, sx: document.documentElement.scrollWidth }; });
    check('on an iPhone, Home offers Get the app, fitting the screen', !!bar && /Get the app/.test(bar.t) && /Add to Home Screen/.test(bar.t) && bar.w <= bar.vw && bar.sx <= bar.vw, JSON.stringify(bar));
    await page.locator('#npAppBar button:has-text("Add to Home Screen")').click(); await settle(page, 300);
    const how = await page.evaluate(() => el('npAppGuide') ? el('npAppGuide').innerText : '');
    check('it opens the iPhone steps: Share, then Add to Home Screen', /Share/.test(how) && /Add to Home Screen/.test(how), how.slice(0, 200));
    await page.evaluate(() => npAppGuideClose());
    await page.locator('#npAppBar button:has-text("Not now")').click(); await settle(page, 300);
    check('Not now hides it', await page.evaluate(() => !el('npAppBar')));
    await reload(page); await page.evaluate(() => { closeAll(); go('home'); }); await settle(page, 400);
    check('and it stays hidden on this device', await page.evaluate(() => !el('npAppBar')));
    await page.evaluate(() => { closeAll(); openSettings(); }); await settle(page, 400);
    check('Get the app is still in Account settings', /Add to Home Screen/.test(await page.evaluate(() => el('npAppCard') ? el('npAppCard').innerText : '')));
    await P.ctx.close();
  }

  // ---------------- 8. opened as the app ----------------
  {
    const P = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await P.ctx.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /display-mode:\s*standalone/.test(q) ? mm('(min-width: 0px)') : mm(q); });
    const page = P.page;
    await serveApp(P.ctx);
    await passwordIn(page, 'lena@dune.test', 'Dune-pass-123', { org: 'Dune Road Care', name: 'Lena Ortiz', title: 'Director' });
    await page.evaluate(() => { closeAll(); go('home'); }); await settle(page, 400);
    const r = await page.evaluate(() => { closeAll(); openSettings(); return { bar: !!el('npAppBar'), card: el('npAppCard') ? el('npAppCard').innerText : '' }; });
    check('opened from its icon, Home offers nothing and Account says you are using the app', !r.bar && /You are using the app/.test(r.card), JSON.stringify(r));
    await P.ctx.close();
  }

  // ---------------- 9. v12.69: the guide for each device, from the sign-in page ----------------
  const UA = {
    ios18: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    ios26: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
    ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
    crios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
    fb: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0]',
    android: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
  };
  const guideFor = async (ua, touch) => {
    const P = await open(Object.assign({ viewport: { width: 390, height: 844 } }, ua ? { userAgent: ua } : {}, touch ? { isMobile: true, hasTouch: true } : {}));
    await serveApp(P.ctx);
    if (ua === UA.ipad) await P.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }));   // a real iPad reports 5
    await P.page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(P.page); await settle(P.page, 400);
    const link = await P.page.evaluate(() => { const a = el('liApp'); return !!a && !a.hidden && a.offsetParent !== null; });
    if (link) await P.page.click('#liApp'); await settle(P.page, 300);
    const g = await P.page.evaluate(() => { const w = el('npAppGuide'); if (!w) return null; const a = w.querySelector('.npg-arrow'), sh = w.querySelector('.npg-sheet').getBoundingClientRect();
      return { kind: w.dataset.kind, text: w.innerText, arrow: a ? a.className.replace('npg-arrow ', '') : '', icons: w.querySelectorAll('.npg-ic svg').length, sheetTop: Math.round(sh.top), sheetBottom: Math.round(sh.bottom), vh: innerHeight, sx: document.documentElement.scrollWidth, vw: innerWidth, focus: document.activeElement && document.activeElement.id }; });
    return { P, link, g };
  };
  {
    const { P, link, g } = await guideFor(UA.ios26, true);
    check('the sign-in page has Get the app on the app’s address, and it opens the guide', link && !!g, JSON.stringify(g));
    check('Safari 26 on an iPhone: the ••• button, then Share, then Add to Home Screen (View More), Open as Web App',
      g && g.kind === 'ios-26' && /next to the address bar/.test(g.text) && /View More/.test(g.text) && /Open as Web App/.test(g.text) && g.icons >= 4, g && g.text.slice(0, 260));
    check('with the arrow at the bottom right, the sheet at the top out of its way, fitting the screen', g && g.arrow === 'npg-at-bottom-right' && g.sheetTop < 60 && g.sheetBottom < g.vh - 70 && g.sx <= g.vw, JSON.stringify(g && { a: g.arrow, t: g.sheetTop, b: g.sheetBottom, vh: g.vh }));
    check('Done has the focus, and Esc closes it', g && g.focus === 'npgDone' && await P.page.keyboard.press('Escape').then(() => P.page.evaluate(() => !el('npAppGuide'))));
    await P.ctx.close();
  }
  {
    const { P, g } = await guideFor(UA.ios18, true);
    check('older Safari on an iPhone: Share in the bar at the bottom, the arrow at the bottom middle', g && g.kind === 'ios' && /bar at the bottom/.test(g.text) && g.arrow === 'npg-at-bottom', JSON.stringify(g && { k: g.kind, a: g.arrow }));
    await P.page.click('#npAppGuide', { position: { x: 195, y: 820 } }).catch(() => {}); await settle(P.page, 200);
    check('a tap outside the sheet closes it', await P.page.evaluate(() => !el('npAppGuide')));
    await P.ctx.close();
  }
  {
    const { P, g } = await guideFor(UA.ipad, true);
    check('an iPad: Share at the top right, the arrow pointing up there, the sheet at the bottom', g && g.kind === 'ipad' && /top right/.test(g.text) && g.arrow === 'npg-at-top-right' && g.sheetBottom > g.vh - 60, JSON.stringify(g && { k: g.kind, a: g.arrow, b: g.sheetBottom, vh: g.vh }));
    await P.ctx.close();
  }
  {
    const { P, g } = await guideFor(UA.crios, true);
    check('Chrome on an iPhone: Share at the right of the address bar', g && g.kind === 'ios-chrome' && /right of the address bar/.test(g.text) && g.arrow === 'npg-at-top-right', JSON.stringify(g && { k: g.kind, a: g.arrow }));
    await P.ctx.close();
  }
  {
    const { P, g } = await guideFor(UA.fb, true);
    check('inside another app (Facebook): open it in Safari first, with Copy link, no arrow', g && g.kind === 'inapp' && /Safari first/.test(g.text) && /Copy link/.test(g.text) && g.arrow === '', JSON.stringify(g && { k: g.kind, a: g.arrow }));
    await P.ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await P.page.locator('#npAppGuide button:has-text("Copy link")').click(); await settle(P.page, 300);
    check('Copy link copies the portal’s address', (await P.page.evaluate(() => navigator.clipboard.readText().catch(() => ''))) === env.BASE + '/', '');
    await P.ctx.close();
  }
  {
    const { P, g } = await guideFor(UA.android, true);
    check('Android with no install prompt yet: the ⋮ menu at the top right, then Install app', g && g.kind === 'android' && /Install app/.test(g.text) && g.arrow === 'npg-at-top-right', JSON.stringify(g && { k: g.kind, a: g.arrow }));
    await P.page.evaluate(() => npAppGuideClose());
    await P.page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); });
    await P.page.click('#liApp'); await settle(P.page, 300);
    check('once the browser offers it, Get the app is one tap: the browser’s own Install', await P.page.evaluate(() => window.__prompted === 1 && !el('npAppGuide')));
    await P.ctx.close();
  }
  {
    const { P, g } = await guideFor(UA.samsung, true);
    check('Samsung Internet: the menu at the bottom right, Add page to, Home screen', g && g.kind === 'samsung' && /Add page to/.test(g.text) && g.arrow === 'npg-at-bottom-right', JSON.stringify(g && { k: g.kind, a: g.arrow }));
    await P.ctx.close();
  }
  {
    const P = await open();
    await P.page.goto(env.BASE + '/portal.html', { waitUntil: 'load' }); await booted(P.page); await settle(P.page, 300);
    check('off the app’s address the sign-in page has no Get the app', await P.page.evaluate(() => { const a = el('liApp'); return !!a && a.hidden; }));
    await P.ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) console.log('Failures:\n - ' + failures.join('\n - '));
  await env.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
