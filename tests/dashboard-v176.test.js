// v176 tests for new-aiparagon-dashboard.html (#1): Slack huddles on Calls. n8n's Meetings · Slack Huddles saves each
// huddle Slack AI took notes for as post-call actions (call_outputs, call id slack:<file id>, the notes in deliverable
// with url and attendees). Calls lists them with the Fathom calls: the notes, the action items and Open the notes in
// Slack; nothing on a huddle asks Fathom. Supabase answers from an in-memory store (lib/rest-stub.js) with synthetic
// data (lib/qa-fixtures.js), Fathom from a stand-in. Everyone is made up. Fails on the build before v176.
// Usage: node tests/dashboard-v176.test.js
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
const L1 = FX.L1, ME = 'qa@aiparagonconsulting.com';
const NOTES = 'https://aiparagonconsulting.slack.com/docs/T0QA/FQA1';
const call = (id, title, start, mins, guests) => ({ id, title, start, end: new Date(Date.parse(start) + (mins || 30) * 60e3).toISOString(), share_url: 'https://fathom.video/share/' + id + 'abcdefgh',
  recorded_by: { name: 'QA Tester', email: ME }, summary: 'Fathom summary of ' + title, invitees: guests || [{ name: 'Pat QA', email: L1, external: true }, { name: 'QA Tester', email: ME, external: false }] });
const CALLS = [call('c-new', 'Proposal walkthrough', '2026-11-20T17:00:00Z', 27), call('c-old', 'Intro call', '2026-11-10T18:00:00Z', 20)];
const HUDDLE = {
  id: '00000000-0000-4000-8000-0000000f0176', call_id: 'slack:FQA1', call_title: 'Slack huddle with Erica and Kaeser', call_start: '2026-11-15T15:00:00Z', meeting_type: 'internal',
  status: 'done', source: 'slack_huddle', created_by: ME, created_at: '2026-11-15T15:40:00Z', summary: ['Voice agent testing', 'Website updates'],
  tasks: [{ id: 't1', text: 'Test the voice agent and share the transcript with Kaeser.', owner: 'Erica', due: '', why: '', done: false },
    { id: 't2', text: 'Fix what the test finds.', owner: 'Kaeser', due: '', why: '', done: false }],
  deliverable: JSON.stringify({ title: 'Huddle notes: 11/15/26 with Erica and Kaeser', markdown: '## Summary\n- Voice agent testing\n    - Erica will test it this week\n## Action items\n- [ ] Erica test the voice agent', url: NOTES, attendees: ['Erica', 'Kaeser'], kind: 'slack_huddle' }),
  follow_up: {},
};

(async () => {
  const server = H.makeServer(ROOT, null, '/dashboard/calls');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await H.chromium.launch();
  const errors = [];

  async function open(where, o) {
    o = o || {};
    const t = FX.tables();
    t.call_outputs.push(JSON.parse(JSON.stringify(HUDDLE)));
    if (o.failed) t.call_outputs.push(Object.assign({}, HUDDLE, { id: '00000000-0000-4000-8000-0000000f0177', call_id: 'slack:FQA2', call_title: 'Unread huddle', status: 'error' }));
    const store = makeStore(t);
    const asked = [];
    const hook = (u, m, b) => {
      let j = null; try { j = JSON.parse(b || ''); } catch (e) {}
      if (/fathom-proxy$/.test(u)) {
        asked.push(j || {});
        if (j && j.action === 'list') return { body: { ok: true, items: CALLS } };
        if (j && j.action === 'transcript') return { body: { ok: true, transcript: [{ speaker: 'Pat QA', text: 'Fathom words', t: '00:01' }] } };
        return { body: { ok: true, connected: true, hint: 'abcd' } };
      }
      return { body: { ok: true, started: true } };
    };
    const { ctx, page } = await H.newPage(browser, BASE, { seed: true, rest: store, hooks: hook, bucket: errors, fixed: false });
    page.on('dialog', (d) => d.accept());
    await page.setViewportSize({ width: o.width || 1440, height: 900 });
    await page.goto(BASE + '/dashboard/' + where, { waitUntil: 'load' });
    await H.settled(page, 'app');
    await page.waitForTimeout(3200);
    return { ctx, page, store, asked };
  }
  const listIds = (page) => page.$$eval('.ap-calls .list .ap-call-row', (r) => r.map((x) => x.dataset.id));
  const pick = async (page, id) => { await page.click('.ap-calls .list .ap-call-row[data-id="' + id + '"]'); await page.waitForTimeout(700); };
  const seg = (page) => page.$$eval('.ap-calls .detail .ap-call-seg button', (b) => b.map((x) => x.textContent.trim()));

  // 1. Calls: the huddle in the list, its notes, its Slack link, no Fathom parts
  if (want('calls')) {
    const { ctx, page, store, asked } = await open('calls', { failed: true });
    const ids = await listIds(page);
    check('the huddle is listed with the Fathom calls, by date', JSON.stringify(ids) === JSON.stringify(['c-new', 'slack:FQA1', 'c-old']), JSON.stringify(ids));
    check('a huddle whose notes could not be read is not listed', !ids.includes('slack:FQA2'));
    check('its row has its title', /Slack huddle with Erica and Kaeser/.test(await page.textContent('.ap-calls .list .ap-call-row[data-id="slack:FQA1"]')));
    await pick(page, 'slack:FQA1');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/v176-huddle.png' });
    const d = '.ap-calls .detail';
    check('the detail is the huddle', (await page.getAttribute(d, 'data-id')) === 'slack:FQA1');
    check('its line says Slack huddle', /Slack huddle$/.test((await page.textContent(d + ' .ap-call-d .meta')).trim()), await page.textContent(d + ' .ap-call-d .meta'));
    check('no Fathom player', (await page.locator(d + ' .ap-call-player').count()) === 0);
    check('a note says the notes come from Slack AI', /the recording and transcript stay in Slack/.test(await page.textContent(d + ' .v176-note')));
    const acts = await page.$$eval(d + ' .ap-call-acts a, ' + d + ' .ap-call-acts button', (b) => b.map((x) => [x.textContent.trim(), x.getAttribute('href') || '']));
    check('Open the notes in Slack comes first, nothing for Fathom', acts[0] && acts[0][0] === 'Open the notes in Slack ↗' && acts[0][1] === NOTES && !acts.some((x) => /Fathom|transcript|content source/i.test(x[0])), JSON.stringify(acts));
    check('Open client folder stays', acts.some((x) => x[0] === 'Open client folder'), JSON.stringify(acts));
    const tabs = await seg(page);
    check('the tabs: Huddle notes, Post-call, People', JSON.stringify(tabs) === JSON.stringify(['Huddle notes', 'Post-call ✓', 'People (2)']), JSON.stringify(tabs));
    check('the notes show', /Erica will test it this week/.test(await page.textContent(d + ' .ap-call-body')));
    check('no HubSpot sync on a huddle', !(await page.$$eval(d + ' .ap-cx-meta button', (b) => b.some((x) => /HubSpot/.test(x.textContent)))));
    await page.click(d + ' .ap-call-seg [data-s="people"]'); await page.waitForTimeout(300);
    const ppl = await page.textContent(d + ' .ap-call-body');
    check('People lists who was on it', /Erica/.test(ppl) && /Kaeser/.test(ppl), ppl);
    await page.click(d + ' .ap-call-seg [data-s="post"]'); await page.waitForTimeout(500);
    const post = await page.textContent(d + ' .ap-call-body');
    check('Post-call: from Slack AI’s huddle notes', /From Slack AI’s huddle notes, read/.test(post), post.slice(0, 300));
    check('Post-call: the action items', /Test the voice agent and share the transcript with Kaeser\./.test(post) && /2 of 2 open/.test(post), post.slice(0, 500));
    check('Post-call: no Write again and no Auto for new calls', !/Write again|Auto for new calls/.test(post));
    check('the notes are not repeated as a deliverable', !/Huddle notes: 11\/15\/26/.test(post));
    await page.check(d + ' .ap-cx-tasks input[type=checkbox] >> nth=0'); await page.waitForTimeout(900);
    const row = store.db.call_outputs.find((x) => x.call_id === 'slack:FQA1');
    const tk = row && (typeof row.tasks === 'string' ? JSON.parse(row.tasks) : row.tasks);
    check('a tick saves on the huddle’s row', tk && tk[0] && tk[0].done === true, JSON.stringify(tk));
    check('nothing asked Fathom about the huddle', !asked.some((j) => JSON.stringify(j).includes('slack:')), JSON.stringify(asked));
    // a picker that reads a transcript gets the notes
    const tx = await page.evaluate(async () => (await apFtTranscript('slack:FQA1')).map((l) => l.text));
    check('a transcript picker gets the huddle’s notes', tx.includes('Erica will test it this week'), JSON.stringify(tx));
    check('and still did not ask Fathom', !asked.some((j) => JSON.stringify(j).includes('slack:')));
    // a Fathom call is as before
    await pick(page, 'c-new');
    const t2 = await seg(page);
    check('a Fathom call keeps its tabs', t2.includes('Summary') && t2.includes('Transcript') && t2.some((x) => /^Fathom actions/.test(x)), JSON.stringify(t2));
    check('a Fathom call keeps Use as content source', /Use as content source/.test(await page.textContent(d + ' .ap-call-acts')));
    check('and its player', (await page.locator(d + ' .ap-call-player').count()) === 1);
    await ctx.close();
  }

  // 2. A link to the huddle's transcript tab opens its notes
  if (want('seg')) {
    const { ctx, page } = await open('calls');
    await page.evaluate(() => { AP_FT.seg = 'transcript'; });
    await pick(page, 'slack:FQA1');
    const tabs = await seg(page);
    const on = await page.$$eval('.ap-calls .detail .ap-call-seg button.on', (b) => b.map((x) => x.textContent.trim()));
    check('the transcript tab falls back to the notes', JSON.stringify(on) === '["Huddle notes"]' && !tabs.includes('Transcript'), JSON.stringify([on, tabs]));
    await ctx.close();
  }

  // 3. Tasks: the huddle's card opens it on Calls
  if (want('tasks')) {
    const { ctx, page } = await open('calls');
    await page.evaluate(() => apCxOpenCall('slack:FQA1')); await page.waitForTimeout(3000);
    check('Open call from Tasks opens the huddle on its post-call actions', (await page.getAttribute('.ap-calls .detail', 'data-id')) === 'slack:FQA1' &&
      /From Slack AI’s huddle notes/.test(await page.textContent('.ap-calls .detail .ap-call-body')));
    await ctx.close();
  }

  // 4. A phone
  if (want('phone')) {
    const { ctx, page } = await open('calls', { width: 390 });
    await pick(page, 'slack:FQA1');
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('no sideways scroll on a phone', wide <= 1, String(wide));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
