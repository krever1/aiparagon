// Dashboard · DocuSign Notices (v181): DocuSign's notice that one of the dashboards' envelopes changed. The secret in the
// notice's address is the envelope's own: Hash Secret hashes it and Read Envelope finds the row with that hash (only the
// hash is kept, by Dashboard · DocuSign's send). The notice carries the status and the signers (includeData recipients),
// so the row follows it with no read of DocuSign, in whatever order notices come: never back to an earlier status, a
// signer who signed or declined stays so, and the row keeps its own fields and any signer a notice leaves out.
// The readable source is in krever1/aiparagon, n8n/dashboard-docusign/apply-notice.js.
const STATUS = { created: 'draft', sent: 'sent', delivered: 'delivered', completed: 'completed', declined: 'declined', voided: 'voided' };
const EVENT = { 'envelope-sent': 'sent', 'envelope-delivered': 'delivered', 'envelope-completed': 'completed', 'envelope-declined': 'declined', 'envelope-voided': 'voided' };
const RANK = { draft: 0, sent: 1, delivered: 2, completed: 3, declined: 3, voided: 3 };
const TERMINAL = ['completed', 'declined', 'voided'];
const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const hash = String(($('Hash Secret').first().json || {}).data || '').toLowerCase();
const row = /^[0-9a-f]{64}$/.test(hash) ? ($('Read Envelope').all().map(i => i.json || {}).find(r => r.envelope_id && String(r.hook_hash || '') === hash) || null) : null;
if (!row) return [];
const raw = ($('Notice').first().json || {}).body;
let p = raw && typeof raw === 'object' ? raw : null;
if (!p) { try { p = JSON.parse(String(raw || '')); } catch (e) { p = {}; } }
const d = (p && p.data) || {}, sum = d.envelopeSummary || {};
if (d.envelopeId && String(d.envelopeId) !== String(row.envelope_id)) return [];   // another envelope's notice on this one's address
const signersOf = r => { try { const a = JSON.parse(String(r.signers || '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const doneSg = s => /^(completed|signed|declined)$/i.test(String((s && s.status) || ''));
const fresh = ((sum.recipients && sum.recipients.signers) || []).map(s => Object.assign({ name: clip(s.name, 100), email: clip(s.email, 200), order: Number(s.routingOrder) || 1, status: clip(s.status, 20) },
  s.recipientId ? { rid: String(s.recipientId) } : {}, s.clientUserId ? { here: true, cu: clip(s.clientUserId, 100) } : {}));
const sameSg = (a, x) => (a.rid && x.rid ? a.rid === x.rid : String(a.email || '').toLowerCase() === String(x.email || '').toLowerCase());
const st = STATUS[String(sum.status || '').toLowerCase()] || EVENT[String(p.event || '')] || '';
if (!st && !fresh.length) return [];
const n = Object.assign({}, row, { updated_ms: Date.now() });
if (st && !TERMINAL.includes(row.status) && (RANK[st] || 0) >= (RANK[row.status] || 0)) n.status = st;
const old = signersOf(row);
if (fresh.length) {
  const merged = old.map(o => { const f = fresh.find(x => sameSg(o, x)); if (!f || (doneSg(o) && !doneSg(f))) return o;
    return Object.assign({}, o, { status: f.status || o.status }, f.rid && !o.rid ? { rid: f.rid } : {}, f.cu && !o.cu ? { here: true, cu: f.cu } : {}); });
  for (const f of fresh) if (!old.some(o => sameSg(o, f))) merged.push(f);
  n.signers = JSON.stringify(merged);
} else if (n.status === 'completed' && row.status !== 'completed') n.signers = JSON.stringify(old.map(x => (doneSg(x) ? x : Object.assign({}, x, { status: 'completed' }))));   // completed: everyone signed
if (n.status === 'completed' && !Number(row.completed_ms || 0)) n.completed_ms = Date.parse(sum.completedDateTime || '') || Date.now();
return [{ json: n }];
