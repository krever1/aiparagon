# Dashboard · DocuSign: the Code steps' source

The two n8n workflows behind Send for signature on both dashboards (this repo's internal dashboard and
krever1/aiparagon-dashboard). n8n keeps its own copy of each step. These files are the readable source, so a change is
made here, tested, and then put into n8n in full. Never change it in the editor only.

| File | n8n workflow | Step |
|---|---|---|
| `do-it.js` | Dashboard · DocuSign (1jHgd8x7Pt02CPJf) | Do It |
| `apply-notice.js` | Dashboard · DocuSign Notices (32oJTLrYkUdwRUU0) | Apply Notice |

Tests: `tests/dashboard-v181-n8n.test.js` runs both steps the way n8n runs them (one async function, `$()` for the
earlier steps, `this.helpers.httpRequest`) against a stand-in DocuSign. `tests/dashboard-v181.test.js` runs the
dashboard page against them. Nothing reaches DocuSign or n8n.

In Dashboard · DocuSign, every step after Envelope Rows must pass every item on. No Rows? and Save Envelope run once per item; only Reply runs once. If a step there runs once, only the first changed envelope is saved, and the others get read again on the next call (Dec 30). The tests don't cover the wiring, so after a change to the nodes, do a pinned run with several changed rows.

This folder is not on the live site (`.vercelignore`).
