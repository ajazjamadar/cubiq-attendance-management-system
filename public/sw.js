// Keep attendance, session and site data online-only.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CUBIQ OPS</title>' +
    '<main style="font:1rem system-ui;max-width:30rem;margin:15vh auto;padding:1.5rem;color:#1c1d20">' +
    '<h1>You’re offline</h1><p>Connect to the internet to use CUBIQ OPS.</p><a href="">Try again</a></main></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
