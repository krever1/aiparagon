// v181: the dashboards' n8n DocuSign steps keep to DocuSign's API rules for going live (one status read per envelope
// per 15 minutes, none once it is finished, notices instead of polling). Runs the two Code steps' sources
// (n8n/dashboard-docusign/do-it.js, Dashboard · DocuSign's Do It; apply-notice.js, Dashboard · DocuSign Notices' Apply
// Notice) the way n8n runs them (one async function, $() for earlier steps, this.helpers.httpRequest), against a stand-in
// for DocuSign. Nothing here reaches the internet. It fails on the step before (n8n/dashboard-docusign/do-it.js at
// origin/main has none, so pass a path: node tests/dashboard-v181-n8n.test.js [old-do-it.js]).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || !detail ? '' : '   [' + String(detail).slice(0, 300) + ']'));
}

const DIR = path.join(__dirname, '..', 'n8n', 'dashboard-docusign');
const arg = process.argv[2] && /\.js$/.test(process.argv[2]) ? process.argv[2] : '';
const DO_IT = fs.readFileSync(arg || path.join(DIR, 'do-it.js'), 'utf8');
const APPLY = fs.existsSync(path.join(DIR, 'apply-notice.js')) ? fs.readFileSync(path.join(DIR, 'apply-notice.js'), 'utf8') : 'return [];';
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const step = (code) => new AsyncFunction('$', 'Buffer', code);

// the clock and the stand-in DocuSign
let clock = Date.parse('2027-01-10T18:00:00Z');
const realNow = Date.now; Date.now = () => clock;
const BASE = 'https://demo.docusign.net', ACCT = 'acct-9';
const DS = { envelopes: {}, created: [], reads: [], views: [], viewFail: false, n: 0 };
async function httpRequest(o) {
  const u = String(o.url || ''), m = String(o.method || 'GET').toUpperCase();
  const body = o.body && typeof o.body === 'string' && /json/.test(String((o.headers || {})['Content-Type'] || '')) ? JSON.parse(o.body) : o.body;
  const res = (statusCode, b) => ({ statusCode, body: b });
  if (/\/oauth\/token$/.test(u)) return res(200, { access_token: 'at-2', refresh_token: 'rt-2', expires_in: 28800 });
  const api = BASE + '/restapi/v2.1/accounts/' + ACCT;
  if (!u.startsWith(api)) return res(599, { message: 'unexpected ' + u });
  const p = u.slice(api.length).split('?')[0];
  if (m === 'POST' && p === '/envelopes') { const id = 'env-' + (++DS.n); DS.created.push(body); DS.envelopes[id] = { status: 'created', body, at: clock, signed: {} }; return res(201, { envelopeId: id }); }
  let mm = /^\/envelopes\/([^/]+)\/views\/sender$/.exec(p); if (mm) return res(201, { url: 'https://appdemo.docusign.com/send/' + mm[1] });
  mm = /^\/envelopes\/([^/]+)\/views\/recipient$/.exec(p);
  if (mm) { DS.views.push(Object.assign({ id: mm[1] }, body)); return DS.viewFail ? res(400, { errorCode: 'RECIPIENT_NOT_IN_SEQUENCE' }) : res(201, { url: 'https://demo.docusign.net/Signing/?ti=' + mm[1] + '-' + body.recipientId }); }
  mm = /^\/envelopes\/([^/]+)\/documents\/combined$/.exec(p); if (mm) return res(200, Buffer.from('%PDF signed ' + mm[1]));
  mm = /^\/envelopes\/([^/]+)(\/recipients)?$/.exec(p);
  if (mm && m === 'GET') {
    DS.reads.push({ id: mm[1], at: clock, what: mm[2] ? 'recipients' : 'envelope' });
    const x = DS.envelopes[mm[1]]; if (!x) return res(404, {});
    const signers = x.body.recipients.signers.map((s) => Object.assign({}, s, { status: x.status === 'completed' || x.signed[s.recipientId] ? 'completed' : 'sent' }));
    return res(200, mm[2] ? { signers } : { status: x.status, completedDateTime: x.status === 'completed' ? '2027-01-10T19:00:00Z' : undefined, recipients: { signers } });
  }
  if (mm && m === 'PUT') { DS.envelopes[mm[1]].status = 'voided'; return res(200, {}); }
  return res(599, { message: 'unexpected ' + m + ' ' + u });
}

// n8n's side: the earlier steps' outputs, and Save Envelope's upsert by envelope_id
const table = [];
const save = (rows) => { for (const r of rows || []) { const i = table.findIndex((x) => x.envelope_id === r.envelope_id); if (i > -1) table[i] = Object.assign({}, table[i], r); else table.push(Object.assign({}, r)); } };
let rnd = 0;
async function doIt(body, who) {
  const secret = crypto.createHash('sha256').update('r' + (++rnd)).digest('hex').slice(0, 48);
  const nodes = {
    Webhook: [{ json: { body } }],
    'Check Dashboard User': [{ json: { email: who || 'kaeser@aiparagonconsulting.com' } }],
    'Read App': [{ json: { key: 'docusign_oauth_app', info: 'ik-1', secret: 'sk-1', createdAt: '2026-12-25' } }],
    'Read Connection': [{ json: { provider: 'docusign', owner: 'team', refresh_token: 'rt-1', access_token: 'at-1', expires_at: clock + 3600000, account_gid: ACCT, meta: JSON.stringify({ base_uri: BASE }) } }],
    'Read Envelopes': table.map((r) => ({ json: Object.assign({}, r) })),
    'Make Random': [{ json: { data: secret } }],
  };
  const $ = (n) => ({ first: () => (nodes[n] || [{ json: {} }])[0], all: () => nodes[n] || [] });
  const out = await step(DO_IT).call({ helpers: { httpRequest } }, $, Buffer);
  const j = out[0].json; save(j.rows); return { reply: j.reply, rows: j.rows, secret };
}
async function notice(hook, payload) {
  const h = crypto.createHash('sha256').update(String(hook || '')).digest('hex');
  const nodes = { Notice: [{ json: { query: { hook }, body: payload } }], 'Hash Secret': [{ json: { data: h } }],
    'Read Envelope': table.filter((r) => r.hook_hash === h).map((r) => ({ json: Object.assign({}, r) })) };
  const $ = (n) => ({ first: () => (nodes[n] || [{ json: {} }])[0], all: () => nodes[n] || [] });
  const out = await step(APPLY).call({ helpers: { httpRequest } }, $, Buffer);
  save((out || []).map((x) => x.json)); return out || [];
}
const rowOf = (id) => table.find((r) => r.envelope_id === id);
const sgOf = (id) => JSON.parse(rowOf(id).signers || '[]');
const reads = (id) => DS.reads.filter((x) => !id || x.id === id).length;
const sum = (id, status, list) => ({ envelopeId: id, envelopeSummary: { status, recipients: { signers: list.map(([rid, st, email, cu]) => Object.assign({ recipientId: String(rid), status: st, email, name: 'S' + rid, routingOrder: String(rid) }, cu ? { clientUserId: cu } : {})) } } });

(async () => {
  // 0. the step's SHA-256 is SHA-256
  { const m = /const sha256hex = ([\s\S]*?\n};)\n/.exec(DO_IT); let ok = false;
    try { const f = eval('(' + m[1].slice(0, -1) + ')'); ok = ['', 'abc', 'a'.repeat(48), 'f'.repeat(100)].every((s) => f(s) === crypto.createHash('sha256').update(s).digest('hex')); } catch (e) { ok = false; }
    check('0 the step\u2019s own SHA-256 matches Node\u2019s on short and long input', ok); }

  // 1. send by email: notices with the status and signers in them, only the secret's hash kept
  let x = await doIt({ action: 'send', name: 'Policy.pdf', b64: Buffer.from('%PDF policy').toString('base64'), signers: [{ name: 'Sam Lee', email: 'sam@example.com' }, { name: 'Pat Guest', email: 'pat@example.com' }], order: true });
  const E1 = x.reply.envelope_id, c1 = DS.created[0] || {}, en = c1.eventNotification || {};
  check('1a send asks DocuSign for notices with status and recipients (restv2.1 JSON, includeData recipients), for each step and each signer', x.reply.ok && en.eventData && en.eventData.format === 'json' && (en.eventData.includeData || []).includes('recipients') && ['envelope-sent', 'envelope-delivered', 'envelope-completed', 'envelope-declined', 'envelope-voided', 'recipient-completed', 'recipient-declined'].every((e) => (en.events || []).includes(e)), JSON.stringify(en));
  check('1b …to Dashboard \u00b7 DocuSign Notices with the envelope\u2019s own secret; the row keeps only its hash', en.url === 'https://n8n.aiparagonconsulting.com/webhook/docusign-notice?hook=' + x.secret && rowOf(E1).hook_hash === crypto.createHash('sha256').update(x.secret).digest('hex') && !JSON.stringify(rowOf(E1)).includes(x.secret), en.url);
  check('1c the row keeps each signer\u2019s recipient id', sgOf(E1).map((s) => s.rid).join() === '1,2', rowOf(E1).signers);
  DS.envelopes[E1].status = 'sent';
  for (let i = 0; i < 6; i++) { clock += 61000; await doIt({ action: 'list' }); await doIt({ action: 'sync', envelope_id: E1 }); }
  check('1d six minutes of list and sync after sending: DocuSign is never asked (it was, every minute and every sync)', reads(E1) === 0 && rowOf(E1).status === 'draft', String(reads(E1)));

  // 2. DocuSign's window came back with Send
  await doIt({ action: 'sync', envelope_id: E1, sent: true }, 'erica@aiparagonconsulting.com');
  check('2a sync with sent from a teammate who neither sent it nor signs it: still a draft', rowOf(E1).status === 'draft');
  x = await doIt({ action: 'sync', envelope_id: E1, sent: true });
  check('2b …from the sender: out for signature at once, with no read', rowOf(E1).status === 'sent' && x.reply.rows[0].status === 'sent' && reads(E1) === 0, JSON.stringify(x.reply.rows));

  // 3. notices
  await notice(x.secret = String(((DS.created[0] || {}).eventNotification || {}).url || '').split('hook=')[1] || '', { event: 'recipient-completed', data: sum(E1, 'sent', [[1, 'completed', 'sam@example.com'], [2, 'sent', 'pat@example.com']]) });
  check('3a a signer\u2019s notice: that signer signed, the other still waits, nothing read', sgOf(E1)[0].status === 'completed' && sgOf(E1)[1].status === 'sent' && rowOf(E1).status === 'sent' && reads(E1) === 0, rowOf(E1).signers);
  await notice(x.secret, { event: 'envelope-delivered', data: sum(E1, 'delivered', [[1, 'delivered', 'sam@example.com'], [2, 'delivered', 'pat@example.com']]) });
  check('3b an older notice that comes late: the envelope moves on, the one who signed stays signed', rowOf(E1).status === 'delivered' && sgOf(E1)[0].status === 'completed' && sgOf(E1)[1].status === 'delivered', JSON.stringify(rowOf(E1)));
  await notice(x.secret, { event: 'envelope-sent', data: sum(E1, 'sent', [[1, 'sent', 'sam@example.com']]) });
  check('3c a notice behind where it stands never moves it back, and a signer it leaves out stays on the row', rowOf(E1).status === 'delivered' && sgOf(E1).length === 2 && sgOf(E1)[0].status === 'completed', rowOf(E1).signers);
  await notice(x.secret, { event: 'envelope-completed', data: { envelopeId: 'env-99', envelopeSummary: { status: 'completed' } } });
  check('3d another envelope\u2019s notice on this one\u2019s address changes nothing', rowOf(E1).status === 'delivered');
  check('3e a notice with a wrong secret finds nothing', (await notice('0'.repeat(48), { event: 'envelope-completed', data: sum(E1, 'completed', []) })).length === 0 && rowOf(E1).status === 'delivered');
  check('3f a notice with no secret at all finds nothing', (await notice('', { event: 'envelope-completed' })).length === 0 && rowOf(E1).status === 'delivered');
  DS.envelopes[E1].status = 'completed';
  await notice(x.secret, { event: 'envelope-completed', data: { envelopeId: E1, envelopeSummary: { status: 'completed', completedDateTime: '2027-01-10T19:30:00Z' } } });
  check('3g the completed notice with no signer list: signed, every signer done, the time kept', rowOf(E1).status === 'completed' && sgOf(E1).every((s) => s.status === 'completed') && rowOf(E1).completed_ms === Date.parse('2027-01-10T19:30:00Z'), JSON.stringify(rowOf(E1)));
  await notice(x.secret, { event: 'envelope-delivered', data: sum(E1, 'delivered', [[1, 'delivered', 'sam@example.com'], [2, 'delivered', 'pat@example.com']]) });
  clock += 25 * 60000; await doIt({ action: 'list' }); await doIt({ action: 'sync', envelope_id: E1 });
  check('3h a finished envelope stays finished: a late notice, list and sync change nothing, and DocuSign is never asked about it', rowOf(E1).status === 'completed' && sgOf(E1).every((s) => s.status === 'completed') && reads(E1) === 0);
  x = await doIt({ action: 'signed', envelope_id: E1 });
  check('3i the signed copy is still handed over for filing (a download, not a status read)', x.reply.claimed === true && Buffer.from(x.reply.b64, 'base64').toString().startsWith('%PDF signed'), JSON.stringify(x.reply).slice(0, 100));

  // 4. signing here, with no status read at all
  x = await doIt({ action: 'send', name: 'Fire plan.pdf', here: true, b64: Buffer.from('%PDF fire').toString('base64'), signers: [{ name: 'Sam Lee', email: 'sam@example.com' }, { name: 'Pat Guest', email: 'pat@example.com' }] });
  const E2 = x.reply.envelope_id;
  check('4a send here: the row keeps each signer\u2019s recipient id and clientUserId', sgOf(E2).map((s) => s.rid + ':' + s.cu).join() === '1:ap1,2:ap2', rowOf(E2).signers);
  let sg = await doIt({ action: 'sign', envelope_id: E2 });
  check('4b sign before Send was pressed: not sent (nothing to read yet)', sg.reply.ok === false && sg.reply.code === 'not_sent' && reads(E2) === 0, JSON.stringify(sg.reply));
  DS.envelopes[E2].status = 'sent';
  sg = await doIt({ action: 'sign', envelope_id: E2, after: 'send' });
  const v1 = DS.views.slice(-1)[0] || {};
  check('4c sign after send: out for signature and the first signer\u2019s signing page, with no read', sg.reply.ok && sg.reply.signer === 'Sam Lee' && v1.recipientId === '1' && v1.clientUserId === 'ap1' && rowOf(E2).status === 'sent' && reads(E2) === 0, JSON.stringify([sg.reply, v1]));
  check('4d …and the row remembers whose page was opened', (JSON.parse(rowOf(E2).meta || '{}').opened || {}).rid === '1', rowOf(E2).meta);
  clock += 90000;
  sg = await doIt({ action: 'sign', envelope_id: E2, after: 'complete' });
  const v2 = DS.views.slice(-1)[0] || {};
  check('4e sign after complete: that signer is done and the next one\u2019s page opens, still with no read', sg.reply.ok && sg.reply.signer === 'Pat Guest' && v2.recipientId === '2' && v2.clientUserId === 'ap2' && sgOf(E2)[0].status === 'completed' && reads(E2) === 0, JSON.stringify([sg.reply, sgOf(E2)]));
  sg = await doIt({ action: 'sign', envelope_id: E2 });
  check('4f Sign now (no after) with signer 2 still to sign: their page again, nobody marked', sg.reply.ok && sg.reply.signer === 'Pat Guest' && sgOf(E2)[1].status !== 'completed');
  sg = await doIt({ action: 'sign', envelope_id: E2, after: 'complete' }, 'erica@aiparagonconsulting.com');
  check('4g after complete from a teammate who neither sent it nor signs it: nobody marked', sgOf(E2)[1].status !== 'completed', rowOf(E2).signers);

  // 5. a row from before v181 (no recipient ids, no clientUserIds kept)
  table.push({ envelope_id: 'env-old', doc_name: 'Old.pdf', signers: JSON.stringify([{ name: 'Lee Park', email: 'lee@example.com', order: 1, status: 'sent', here: true }]), status: 'sent', sent_by: 'kaeser@aiparagonconsulting.com', sent_ms: clock - 3600000, updated_ms: clock - 3600000 });
  DS.envelopes['env-old'] = { status: 'sent', at: clock - 3600000, signed: {}, body: { recipients: { signers: [{ recipientId: '1', name: 'Lee Park', email: 'lee@example.com', routingOrder: '1', clientUserId: 'ap1' }] } } };
  sg = await doIt({ action: 'sign', envelope_id: 'env-old' });
  const v3 = DS.views.slice(-1)[0] || {};
  check('5a a row from before v181: its signing page by DocuSign\u2019s numbering (recipient 1, ap1), after one read (an hour old)', sg.reply.ok && v3.recipientId === '1' && v3.clientUserId === 'ap1' && reads('env-old') === 1, JSON.stringify([sg.reply, v3]));
  check('5b …and that read kept the clientUserId on the row from then on', sgOf('env-old')[0].cu === 'ap1', rowOf('env-old').signers);

  // 6. DocuSign won't open the page yet
  x = await doIt({ action: 'send', name: 'Wait.pdf', here: true, b64: Buffer.from('%PDF w').toString('base64'), signers: [{ name: 'Sam Lee', email: 'sam@example.com' }] });
  const E3 = x.reply.envelope_id; DS.envelopes[E3].status = 'sent'; DS.viewFail = true;
  sg = await doIt({ action: 'sign', envelope_id: E3, after: 'send' });
  check('6a a signing page DocuSign won\u2019t open right after Send: wait (the dashboard asks again)', sg.reply.ok === false && sg.reply.code === 'wait', JSON.stringify(sg.reply));
  sg = await doIt({ action: 'sign', envelope_id: E3 });
  check('6b …from Sign now (no after): DocuSign\u2019s own problem', sg.reply.code === 'docusign', JSON.stringify(sg.reply));
  DS.viewFail = false;

  // 7. reads, when the rule allows: once per 20 minutes
  x = await doIt({ action: 'send', name: 'Slow.pdf', b64: Buffer.from('%PDF s').toString('base64'), signers: [{ name: 'Sam Lee', email: 'sam@example.com' }] });
  const E4 = x.reply.envelope_id; DS.envelopes[E4].status = 'sent';
  clock += 21 * 60000; await doIt({ action: 'sync', envelope_id: E4 });
  check('7a 21 minutes after sending, no notice came: one read, and it is sent', reads(E4) === 1 && rowOf(E4).status === 'sent');
  for (let i = 0; i < 10; i++) { clock += 61000; await doIt({ action: 'list' }); await doIt({ action: 'sync', envelope_id: E4 }); }
  check('7b ten more minutes of list and sync: no more reads of it', reads(E4) === 1, String(reads(E4)));
  clock += 10 * 60000; DS.envelopes[E4].status = 'completed'; await doIt({ action: 'list' });
  check('7c 20 minutes on: one more read, which finds it signed', reads(E4) === 2 && rowOf(E4).status === 'completed');
  for (let i = 0; i < 5; i++) { clock += 25 * 60000; await doIt({ action: 'list' }); }
  check('7d two hours more of the list: a signed envelope is never read again', reads(E4) === 2);

  // 8. what didn't change
  x = await doIt({ action: 'send', name: 'Void me.pdf', b64: Buffer.from('%PDF v').toString('base64'), signers: [{ name: 'Sam Lee', email: 'sam@example.com' }] });
  const E5 = x.reply.envelope_id; DS.envelopes[E5].status = 'sent'; await doIt({ action: 'sync', envelope_id: E5, sent: true });
  x = await doIt({ action: 'void', envelope_id: E5 });
  check('8a cancel still works', x.reply.ok && rowOf(E5).status === 'voided' && DS.envelopes[E5].status === 'voided');
  x = await doIt({ action: 'list', auth: 'x' }, 'someone@example.com');
  check('8b anyone without an AI Paragon account is turned away', x.reply.ok === false && x.reply.code === 'unauthorized');
  x = await doIt({ action: 'list' });
  check('8c the list hands out no hash or notes', x.reply.rows.every((r) => !('hook_hash' in r) && !('meta' in r)), JSON.stringify(x.reply.rows[0]));

  // the rule over the whole run
  { const byEnv = {}; for (const r of DS.reads.filter((q) => q.id !== 'env-old')) (byEnv[r.id] = byEnv[r.id] || []).push(r.at);
    const bad = Object.entries(byEnv).filter(([id, ts]) => ts.some((t, i) => (i && t - ts[i - 1] < 15 * 60000) || t - DS.envelopes[id].at < 20 * 60000));
    check('9 DocuSign\u2019s rule held for every envelope (' + DS.reads.length + ' reads in all: none in the first 20 minutes, none within 15 of the last)', !bad.length && !DS.reads.some((r) => r.what === 'recipients'), JSON.stringify(bad)); }

  Date.now = realNow;
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
})().catch((e) => { Date.now = realNow; console.error(e); process.exit(1); });
