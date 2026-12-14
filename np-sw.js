/* Care portal app (v12.68). This service worker only lets the portal install as an app on
   np.aiparagonconsulting.com. It keeps nothing: every page and every request goes to the network
   exactly as before, nothing is cached, and with no connection the app shows a short offline page
   instead of the browser's error. No client information ever passes through it into storage. */
const OFFLINE = '<!doctype html><html lang="en"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  + '<title>Offline · Spectrum Care Advisory OS</title><style>'
  + 'html,body{margin:0;height:100%;background:#F5F4EF;color:#14211C;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}'
  + 'main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;box-sizing:border-box}'
  + '.m{width:56px;height:56px;border-radius:14px;background:#2F584A;position:relative}.m:after{content:"";position:absolute;inset:18px;border-radius:5px;background:#C9A24E}'
  + 'h1{font-size:22px;margin:6px 0 0}p{margin:0;max-width:340px;line-height:1.5;color:#4A5A53}'
  + 'button{margin-top:6px;height:46px;padding:0 22px;border:0;border-radius:12px;background:#2F584A;color:#fff;font:600 16px system-ui,sans-serif}'
  + '</style></head><body><main><div class="m" aria-hidden="true"></div><h1>You’re offline</h1>'
  + '<p>The portal needs an internet connection. Check your Wi-Fi or mobile data, then try again.</p>'
  + '<button onclick="location.reload()">Try again</button></main></body></html>';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.mode !== 'navigate' || r.method !== 'GET') return;      // everything else is the browser's own business
  e.respondWith(fetch(r).catch(() => new Response(OFFLINE, {
    status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })));
});
