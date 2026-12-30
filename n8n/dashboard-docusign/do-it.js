// Dashboard · DocuSign: the team's DocuSign account (Integrations · DocuSign Connect keeps the login). Sends a document,
// follows envelopes, cancels, and hands the signed copy to the dashboard to file. The browser never holds a DocuSign token.
// DocuSign's sign-in host: account-d for the developer sandbox, account.docusign.com for production (as in DocuSign Connect).
// v178: a document can be signed here, on the dashboard (signers with a clientUserId get no email; the sign action hands
// back DocuSign's signing page for the next of them), and the return page may be a kaesers-projects preview's.
// v181: DocuSign's rules for going live (one status read per envelope per 15 minutes, none once it is finished, notices
// instead of polling): each envelope's notices (Dashboard · DocuSign Notices) keep its row; this step reads an envelope
// only from 20 minutes after it was sent and once every 20 minutes; the dashboard says when DocuSign's own window came
// back with Send (sync with sent, sign with after send) or a signature (sign with after complete), and who signs next
// comes from the row. The readable source is in krever1/aiparagon, n8n/dashboard-docusign/do-it.js.
const DS_AUTH = 'https://account-d.docusign.com';
const DONE = 'https://aiparagon.vercel.app/oauth-done.html';
const DONE_RX = /^https:\/\/aiparagon(-[a-z0-9-]+-kaesers-projects)?\.vercel\.app\/oauth-done\.html$/;
const MAX_B64 = 14000000, MAX_SIGNERS = 10, CLAIM_MS = 300000;
const EXT = ['pdf', 'doc', 'docx', 'rtf', 'txt', 'html', 'htm', 'xls', 'xlsx', 'csv', 'png', 'jpg', 'jpeg'];
const STATUS = { created: 'draft', sent: 'sent', delivered: 'delivered', completed: 'completed', declined: 'declined', voided: 'voided' };
const OPEN = ['draft', 'sent', 'delivered'];
const READ_MS = 1200000, TERMINAL = ['completed', 'declined', 'voided'];   // v181
const NOTICE = 'https://n8n.aiparagonconsulting.com/webhook/docusign-notice';
const b = $('Webhook').first().json.body || {};
const done = DONE_RX.test(String(b.return_to || '')) ? String(b.return_to) : DONE;
const email = String(($('Check Dashboard User').first().json || {}).email || '').toLowerCase();
const out = (reply, tokens, rows) => [{ json: { reply, tokens: tokens || null, rows: rows || [] } }];
const no = (code, message) => out({ ok: false, code, message });
const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
// v181: SHA-256 of an ASCII string, as hex (the Code sandbox has no crypto; the same as Calendly Connect's)
const sha256hex = ascii => {
  const rr = (v, n) => (v >>> n) | (v << (32 - n)), maxWord = Math.pow(2, 32), words = [], k = [], isComposite = {};
  let hash = [], pc = 0; const bitLen = ascii.length * 8;
  for (let c = 2; pc < 64; c++) { if (!isComposite[c]) { for (let i = 0; i < 313; i += c) isComposite[i] = c; hash[pc] = (Math.pow(c, 0.5) * maxWord) | 0; k[pc++] = (Math.pow(c, 1 / 3) * maxWord) | 0; } }
  ascii += '\x80'; while (ascii.length % 64 - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) words[i >> 2] |= ascii.charCodeAt(i) << ((3 - i) % 4) * 8;
  words[words.length] = (bitLen / maxWord) | 0; words[words.length] = bitLen;
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16), old = hash; hash = hash.slice(0, 8);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
      const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i]
        + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
      const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(t1 + t2) | 0].concat(hash); hash[4] = (hash[4] + t1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
  }
  let hx = ''; for (let i = 0; i < 8; i++) for (let j = 3; j >= 0; j--) hx += ((hash[i] >> (j * 8)) & 255).toString(16).padStart(2, '0');
  return hx;
};
if (!email.endsWith('@aiparagonconsulting.com')) return no('unauthorized', 'Sign in with an AI Paragon account.');
const action = String(b.action || '');
if (!['send', 'list', 'sync', 'void', 'signed', 'filed', 'sign'].includes(action)) return no('bad_request', 'Unknown action.');
const app = $('Read App').all().map(i => i.json || {}).filter(r => r.key === 'docusign_oauth_app' && r.secret && r.info)
  .sort((x, y) => String(y.createdAt || '').localeCompare(String(x.createdAt || '')))[0] || null;
const conn = $('Read Connection').all().map(i => i.json || {}).filter(r => r.provider === 'docusign' && r.owner === 'team' && r.refresh_token)
  .sort((x, y) => Number(y.updated_ms || 0) - Number(x.updated_ms || 0))[0] || null;
if (!app) return no('not_set_up', 'DocuSign isn\u2019t set up for the dashboard yet.');
if (!conn) return no('not_connected', 'Connect the team\u2019s DocuSign account first (Integrations).');
let meta = {}; try { meta = JSON.parse(String(conn.meta || '{}')) || {}; } catch (e) { meta = {}; }
const base = String(meta.base_uri || '');
if (!/^https:\/\/[a-z0-9.-]+\.docusign\.(net|com)$/i.test(base)) return no('reconnect', 'DocuSign needs connecting again (Integrations).');
const H = this.helpers;
const call = async (o) => {
  try {
    const r = await H.httpRequest(Object.assign({ returnFullResponse: true, ignoreHttpStatusErrors: true, timeout: 30000 }, o));
    let body = r.body;
    if (!o.encoding && typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { } }
    return { status: Number(r.statusCode || 0), body };
  } catch (e) { return { status: 0, body: null }; }
};
// a good access token: renewed when under 2 minutes are left
let at = String(conn.access_token || ''), tokens = null;
const now = Date.now();
if (!at || Number(conn.expires_at || 0) - now < 120000) {
  const t = await call({ method: 'POST', url: DS_AUTH + '/oauth/token', headers: { Authorization: 'Basic ' + Buffer.from(app.info + ':' + app.secret).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(conn.refresh_token) });
  const tb = (t.body && typeof t.body === 'object') ? t.body : {};
  if (t.status === 400 || t.status === 401) return no('reconnect', 'DocuSign needs connecting again (Integrations).');
  if (t.status !== 200 || !tb.access_token) return no('docusign', 'DocuSign couldn\u2019t be reached. Try again in a moment.');
  at = String(tb.access_token);
  tokens = { access_token: at, refresh_token: String(tb.refresh_token || conn.refresh_token), expires_at: now + (Number(tb.expires_in) || 3600) * 1000 };
}
const API = base + '/restapi/v2.1/accounts/' + encodeURIComponent(String(conn.account_gid || ''));
const ds = (method, path, body, raw) => call({ method, url: API + path, headers: Object.assign({ Authorization: 'Bearer ' + at, Accept: raw ? 'application/pdf' : 'application/json' }, body ? { 'Content-Type': 'application/json' } : {}),
  body: body ? JSON.stringify(body) : undefined, encoding: raw ? 'arraybuffer' : undefined });
const all = $('Read Envelopes').all().map(i => i.json || {}).filter(r => r.envelope_id);
const rowOf = id => all.find(r => r.envelope_id === String(id || '')) || null;
const pub = r => ({ envelope_id: r.envelope_id, doc_name: r.doc_name, source: r.source, file_id: r.file_id, lead_email: r.lead_email, lead_name: r.lead_name,
  signers: (() => { try { return JSON.parse(r.signers || '[]'); } catch (e) { return []; } })(), status: r.status, sent_by: r.sent_by, sent_ms: Number(r.sent_ms || 0),
  completed_ms: Number(r.completed_ms || 0), filed_ms: Number(r.filed_ms || 0) });
// v181: the row's own notes (when DocuSign was last read, whose signing page was opened), its signers, and DocuSign's
const metaOf = r => { try { const m = JSON.parse(String(r.meta || '{}')); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } };
const signersOf = r => { try { const a = JSON.parse(String(r.signers || '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const doneSg = s => /^(completed|signed|declined)$/i.test(String((s && s.status) || ''));
const dsSigners = list => (Array.isArray(list) ? list : []).map(s => Object.assign({ name: clip(s.name, 100), email: clip(s.email, 200), order: Number(s.routingOrder) || 1, status: clip(s.status, 20) },
  s.recipientId ? { rid: String(s.recipientId) } : {}, s.clientUserId ? { here: true, cu: clip(s.clientUserId, 100) } : {}));
// a signer who signed or declined stays so, whatever order DocuSign's answers come in; the row keeps its own fields and any signer an answer leaves out
const sameSg = (a, x) => (a.rid && x.rid ? a.rid === x.rid : String(a.email || '').toLowerCase() === String(x.email || '').toLowerCase());
const mergeSg = (old, fresh) => {
  const out2 = old.map(o => { const f = fresh.find(x => sameSg(o, x)); if (!f || (doneSg(o) && !doneSg(f))) return o;
    return Object.assign({}, o, { status: f.status || o.status }, f.rid && !o.rid ? { rid: f.rid } : {}, f.cu && !o.cu ? { here: true, cu: f.cu } : {}); });
  for (const f of fresh) if (!old.some(o => sameSg(o, f))) out2.push(f);
  return out2;
};
// DocuSign's rule: never in an envelope's first 20 minutes (its notices and the dashboard say where it stands), then once every 20 minutes, never once finished
const mayRead = r => !TERMINAL.includes(r.status) && Date.now() - Math.max(Number(metaOf(r).got || 0), Number(r.sent_ms || 0)) >= READ_MS;
// who may say what DocuSign's own window showed: the sender, or one signing here
const mayTell = r => String(r.sent_by || '').toLowerCase() === email || signersOf(r).some(s => s.here && String(s.email || '').toLowerCase() === email);
const sync = async (r) => {
  if (!mayRead(r)) return r;
  const g = await ds('GET', '/envelopes/' + encodeURIComponent(r.envelope_id) + '?include=recipients');
  const meta = JSON.stringify(Object.assign(metaOf(r), { got: Date.now() }));
  if (g.status !== 200 || !g.body || typeof g.body !== 'object') return Object.assign({}, r, { meta });
  const st = STATUS[String(g.body.status || '').toLowerCase()] || r.status;
  const sg = dsSigners(g.body.recipients && g.body.recipients.signers);
  const n = Object.assign({}, r, { status: st, updated_ms: Date.now(), meta });
  if (sg.length) n.signers = JSON.stringify(mergeSg(signersOf(r), sg));
  if (st === 'completed' && !Number(r.completed_ms || 0)) n.completed_ms = Date.parse(g.body.completedDateTime || '') || Date.now();
  return n;
};
const sentNow = r => Object.assign({}, r, { status: 'sent', updated_ms: Date.now(), meta: JSON.stringify(Object.assign(metaOf(r), { sent_seen: Date.now() })) });
const team = { by: email };
if (action === 'send') {
  const name = clip(b.name, 160) || 'Document';
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(name) || [])[1];
  const e = String(ext || b.ext || '').toLowerCase();
  if (!EXT.includes(e)) return no('bad_request', 'DocuSign can take PDF, Word, Excel, text, web page or picture files.');
  const b64 = String(b.b64 || '');
  if (!b64 || b64.length > MAX_B64 || !/^[A-Za-z0-9+/]+=*$/.test(b64)) return no('bad_request', b64.length > MAX_B64 ? 'That file is larger than 10 MB.' : 'The file didn\u2019t come through. Try again.');
  const list = (Array.isArray(b.signers) ? b.signers : []).slice(0, MAX_SIGNERS + 1);
  if (!list.length) return no('bad_request', 'Add who signs.');
  if (list.length > MAX_SIGNERS) return no('bad_request', 'Up to ' + MAX_SIGNERS + ' people can sign one document.');
  const order = b.order === true, here = b.here === true, signers = [];
  for (let i = 0; i < list.length; i++) {
    const nm = clip(list[i] && list[i].name, 100), em = clip(list[i] && list[i].email, 200);
    if (!nm || !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i.test(em)) return no('bad_request', 'Each signer needs a name and an email address.');
    // signing here: a clientUserId makes the signer DocuSign's "embedded" kind, who gets no email; the dashboard opens their signing page
    signers.push(Object.assign({ name: nm, email: em, recipientId: String(i + 1), routingOrder: String(order || here ? i + 1 : 1) }, here ? { clientUserId: 'ap' + (i + 1) } : {}));
  }
  // v181: DocuSign's notices for this envelope, with its status and signers in them, to Dashboard · DocuSign Notices; the secret in the address is the envelope's own (only its hash is kept)
  const secret = String(($('Make Random').first().json || {}).data || '').toLowerCase();
  if (!/^[0-9a-f]{48}$/.test(secret)) return no('docusign', 'DocuSign couldn\u2019t be reached. Try again in a moment.');
  const c = await ds('POST', '/envelopes', { emailSubject: clip(b.subject, 100) || ('Please sign: ' + name).slice(0, 100), emailBlurb: clip(b.message, 2000),
    documents: [{ documentBase64: b64, name, fileExtension: e === 'htm' ? 'html' : e, documentId: '1' }], recipients: { signers }, status: 'created',
    eventNotification: { url: NOTICE + '?hook=' + secret, loggingEnabled: 'true', requireAcknowledgment: 'true', deliveryMode: 'SIM',
      events: ['envelope-sent', 'envelope-delivered', 'envelope-completed', 'envelope-declined', 'envelope-voided', 'recipient-completed', 'recipient-declined'],
      eventData: { version: 'restv2.1', format: 'json', includeData: ['recipients'] } } });
  if (c.status !== 201 && c.status !== 200 || !c.body || !c.body.envelopeId) return no('docusign', 'DocuSign didn\u2019t take the document' + (c.body && c.body.message ? ': ' + clip(c.body.message, 160) : '.'));
  const id = String(c.body.envelopeId), t = Date.now();
  const row = { envelope_id: id, doc_name: name, source: b.source === 'proposal' ? 'proposal' : 'file', file_id: clip(b.file_id, 80), lead_email: clip(b.lead_email, 200).toLowerCase(), lead_name: clip(b.lead_name, 120),
    signers: JSON.stringify(signers.map(s => Object.assign({ name: s.name, email: s.email, order: Number(s.routingOrder), status: 'created', rid: s.recipientId }, here ? { here: true, cu: s.clientUserId } : {}))), status: 'draft', sent_by: email, sent_ms: t, updated_ms: t, completed_ms: 0, filing_ms: 0, filed_ms: 0,
    hook_hash: sha256hex(secret), meta: '{}' };
  // signing here: the window stays open after Send (keep=1), so the dashboard can take it straight to the signing page
  const v = await ds('POST', '/envelopes/' + encodeURIComponent(id) + '/views/sender', { returnUrl: done + '?provider=docusign&sent=1' + (here ? '&keep=1' : '') });
  const url = v.status === 201 || v.status === 200 ? String((v.body || {}).url || '') : '';
  return out({ ok: true, envelope_id: id, here, sender_url: url, warn: url ? '' : 'It\u2019s in the team\u2019s DocuSign drafts: open DocuSign to place the fields and send it.' }, tokens, [row]);
}
if (action === 'list' || action === 'sync') {
  const pick = action === 'sync' ? all.filter(r => r.envelope_id === String(b.envelope_id || '')) : all.slice().sort((x, y) => Number(y.sent_ms || 0) - Number(x.sent_ms || 0)).slice(0, 100);
  const changed = [];
  // v181: DocuSign's own window came back with Send (the sender's word): out for signature, no read needed
  if (action === 'sync' && b.sent === true) pick.forEach((r, i) => { if (r.status === 'draft' && mayTell(r)) { const n = sentNow(r); changed.push(n); pick[i] = n; } });
  const stale = pick.filter(r => OPEN.includes(r.status) && mayRead(r)).slice(0, 10);
  for (const r of stale) { const n = await sync(r); if (n !== r) { changed.push(n); pick[pick.indexOf(r)] = n; } }
  return out({ ok: true, rows: pick.map(pub) }, tokens, changed);
}
const r = rowOf(b.envelope_id);
if (!r) return no('not_found', 'That envelope isn\u2019t one of the team\u2019s.');
if (action === 'sign') {
  // DocuSign's signing page for the next signer who signs here (the one with the lowest routing order not done yet).
  // v181: no status read beyond DocuSign's rule; the dashboard says when its window came back with Send or a signature
  const after = (b.after === 'send' || b.after === 'complete') && mayTell(r) ? b.after : '';
  let n = after === 'send' && r.status === 'draft' ? sentNow(r) : r;
  n = await sync(n);
  let changed = n !== r ? [n] : [];
  if (n.status === 'completed') return out({ ok: false, code: 'signed', message: 'Everyone has signed this one already.' }, tokens, changed);
  if (!['sent', 'delivered'].includes(n.status)) return out({ ok: false, code: n.status === 'draft' ? 'not_sent' : 'closed', message: n.status === 'draft' ? 'It hasn\u2019t been sent yet: press Send in DocuSign\u2019s window first.' : 'This one can\u2019t be signed any more (' + n.status + ').' }, tokens, changed);
  const sg = signersOf(n).slice().sort((x, y) => (Number(x.order) || 1) - (Number(y.order) || 1));
  const op = metaOf(n).opened;
  if (after === 'complete' && op && Date.now() - Number(op.at || 0) < 1800000) {   // the one whose page was opened just signed (DocuSign's return said so; its notice confirms it)
    const just = sg.find(s => (op.rid && String(s.rid || s.order) === String(op.rid)) || String(s.email || '').toLowerCase() === String(op.email || ''));
    if (just && !doneSg(just)) { just.status = 'completed'; n = Object.assign({}, n, { signers: JSON.stringify(sg), updated_ms: Date.now() }); changed = [n]; }
  }
  const waiting = sg.filter(s => s.here && !doneSg(s));
  if (!waiting.length) return out({ ok: false, code: sg.some(s => s.here) ? 'signed' : 'by_email', message: sg.some(s => s.clientUserId) ? 'Everyone signing here has signed.' : 'This one went to the signers by email, so it is signed from DocuSign\u2019s email.' }, tokens, changed);
  const s = waiting[0], left = waiting.length - 1, rid = String(s.rid || s.order || 1), cu = String(s.cu || 'ap' + rid);   // rows from before v181: clientUserId ap<n>, recipient n
  const v = await ds('POST', '/envelopes/' + encodeURIComponent(r.envelope_id) + '/views/recipient', { returnUrl: done + '?provider=docusign&signed=1' + (left ? '&keep=1' : ''),
    authenticationMethod: 'none', email: String(s.email || ''), userName: String(s.name || ''), clientUserId: cu, recipientId: rid });
  const url = v.status === 201 || v.status === 200 ? String((v.body || {}).url || '') : '';
  if (!url && after) return out({ ok: false, code: 'wait', message: 'DocuSign is still catching up. Use Sign now in a minute.' }, tokens, changed);   // v181: its notice may not have come yet
  if (!url) return out({ ok: false, code: 'docusign', message: 'DocuSign didn\u2019t open the signing page' + (v.body && v.body.message ? ': ' + clip(v.body.message, 160) : '.') }, tokens, changed);
  const kept = Object.assign({}, n, { meta: JSON.stringify(Object.assign(metaOf(n), { opened: { rid, email: String(s.email || '').toLowerCase(), at: Date.now() } })) });
  return out({ ok: true, url, signer: clip(s.name, 100), left }, tokens, [kept]);
}
if (action === 'void') {
  if (r.status === 'draft') return out({ ok: true }, tokens, [Object.assign({}, r, { status: 'voided', updated_ms: Date.now() })]);
  if (!['sent', 'delivered'].includes(r.status)) return no('bad_request', 'Only an envelope that is out for signature can be canceled.');
  const v = await ds('PUT', '/envelopes/' + encodeURIComponent(r.envelope_id), { status: 'voided', voidedReason: clip(b.reason, 200) || 'Canceled in the AI Paragon dashboard' });
  if (v.status !== 200) return no('docusign', 'DocuSign didn\u2019t cancel it. Try again.');
  return out({ ok: true }, tokens, [Object.assign({}, r, { status: 'voided', updated_ms: Date.now() })]);
}
if (action === 'signed') {
  const t = Date.now();
  if (r.status !== 'completed' || Number(r.filed_ms || 0) || (Number(r.filing_ms || 0) && t - Number(r.filing_ms) < CLAIM_MS)) return out({ ok: true, claimed: false }, tokens);
  const d = await ds('GET', '/envelopes/' + encodeURIComponent(r.envelope_id) + '/documents/combined?certificate=true', null, true);
  if (d.status !== 200 || !d.body) return no('docusign', 'The signed copy couldn\u2019t be read from DocuSign. Try again.');
  const b64 = Buffer.from(d.body).toString('base64');
  return out({ ok: true, claimed: true, b64, name: r.doc_name, lead_email: r.lead_email }, tokens, [Object.assign({}, r, { filing_ms: t })]);
}
// filed
return out({ ok: true }, tokens, [Object.assign({}, r, { filed_ms: Date.now() })]);
