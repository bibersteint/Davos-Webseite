// Navigations and private files are never cached by the app.
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.mode !== 'navigate' || request.method !== 'GET' || new URL(request.url).pathname !== '/davos/') return;
  event.respondWith(fetch(request).catch(() => new Response('<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Davos</title><body style="font:18px/1.6 system-ui;margin:12%;color:#102e54"><h1>Davos</h1><p>Keine Verbindung. Für die Reiseinfos brauchst du Internet.</p><a href="/davos/">Erneut verbinden</a></body></html>',{ status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'} })));
});

// The payload is encrypted for this subscription. Never cache private pages.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let p={};
 try{p=event.data?.json()||{}}catch{}
 const id=/^[0-9a-f-]{36}$/.test(p.id)?p.id:'';
 const chat=p.kind==='private-status' && /^[0-9a-f-]{36}$/.test(p.chat)?p.chat:'';
 const title=p.test?'Davos 2026 · Test':(id&&p.from?'Davos 2026 · '+p.from:'Davos 2026');
 const body=p.test?'Push ist auf diesem Gerät eingerichtet.':(id&&p.body||'Neue Nachricht auf eurer Pinnwand.');
 event.waitUntil(Promise.all([
  self.registration.showNotification(title,{body,icon:'/davos/icon-192.png',tag:chat?'davos-private-status':id?'davos-'+id:'davos-test',renotify:!!chat,data:chat?{chat}:{id}}),
  chat?Promise.resolve():self.clients.matchAll({type:'window'}).then(list=>{for(const w of list)w.postMessage({type:'dv-update'})})
 ]));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const chat=event.notification.data?.chat;
 if(/^[0-9a-f-]{36}$/.test(chat)){
   event.waitUntil(self.clients.openWindow('https://chatgpt.com/c/'+chat));
   return;
 }
 const raw=event.notification.data?.id;
 const id=/^[0-9a-f-]{36}$/.test(raw)?raw:'';
 const target='/davos/'+(id?'?nachricht='+id:'')+'#wand';
 event.waitUntil((async()=>{
  const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const page=list.find(w=>w.url.startsWith(self.location.origin+'/davos/')&&w.frameType==='top-level');
  if(page){
   try{
    await page.focus();
    if(new URL(page.url).pathname==='/davos/'&&page.url.indexOf('#')>=0){
     page.postMessage({type:'dv-open',id});return;
    }
    if(await page.navigate(target))return;
   }catch{}
  }
  await self.clients.openWindow(target);
 })());
});
