// Navigations and private files are never cached by the app.
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.mode !== 'navigate' || request.method !== 'GET' || new URL(request.url).pathname !== '/davos/') return;
  event.respondWith(fetch(request).catch(() => new Response('<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Davos</title><body style="font:18px/1.6 system-ui;margin:12%;color:#102e54"><h1>Davos</h1><p>Keine Verbindung. Für die Reiseinfos brauchst du Internet.</p><a href="/davos/">Erneut verbinden</a></body></html>',{ status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'} })));
});
