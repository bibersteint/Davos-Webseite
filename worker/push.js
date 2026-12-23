// Shared trip login remains mandatory. A separate, HttpOnly device cookie pins
// the chosen name, independently of the currently selected pack list.
const dvChatNames=['Christian','Evelin','Roger','Tom'];
const dvDeviceAge=30*86400;
const dvPushError=(msg,code=400)=>dvJson({error:msg},code);
const dvPushKey=env=>env.DAVOS_VAPID_PRIVATE&&env.DAVOS_VAPID_PUBLIC||'';
async function dvFingerprint(req){
 const t=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)dv_device=([^;]+)/)?.[1];
 return dvUUID.test(t)?dvDigest('davos-device/'+t):'';
}
function dvDeviceResult(token=''){
 return dvResponse('{"ok":true}','application/json; charset=utf-8',200,{
  'Set-Cookie':'dv_device='+token+'; Max-Age='+(token?dvDeviceAge:0)+'; Path=/davos/; Secure; HttpOnly; SameSite=Lax'
 });
}
async function dvDevice(req,db){
 const fp=await dvFingerprint(req);
 return fp?db.prepare('SELECT id,person,label,preview,subscription IS NOT NULL AS active FROM dv_devices WHERE fingerprint=? AND expires>?').bind(fp,Date.now()).first():null;
}
async function dvForget(req,db){
 const fp=await dvFingerprint(req);
 if(fp)await db.prepare('DELETE FROM dv_devices WHERE fingerprint=?').bind(fp).run();
}
async function dvRules(db){
 const list=(await db.prepare('SELECT person,sending,receiving FROM dv_push_rules').all()).results;
 const on=(p,k)=>list.find(r=>r.person===p)?.[k]!==0;
 return {enabled:on(-1,'sending'),people:dvChatNames.map((_,i)=>({send:on(i,'sending'),receive:on(i,'receiving')}))};
}
async function dvChatData(req,env){
 const db=env.DB;
 const [device,rules,reads]=await Promise.all([dvDevice(req,db),dvRules(db),
  db.prepare('SELECT entry,person FROM dv_note_reads ORDER BY entry,person').all()]);
 const other=await db.prepare(`SELECT count(*) AS n FROM dv_devices d LEFT JOIN dv_push_rules r ON d.person=r.person
  WHERE d.id<>? AND d.expires>? AND d.subscription IS NOT NULL AND COALESCE(r.receiving,1)=1`).bind(device?.id||'',Date.now()).first();
 const sharing=device?await db.prepare('SELECT MAX(expires) AS until FROM dv_positions WHERE device=? AND expires>?').bind(device.id,Date.now()).first():null;
 const seen={};
 for(const {entry,person} of reads.results)(seen[entry]??=[]).push(person);
 return {others:other.n,publicKey:dvPushKey(env),enabled:rules.enabled,device:device?{
  sharing:sharing?.until||0,person:device.person,label:device.label,preview:!!device.preview,active:!!device.active,...rules.people[device.person]
 }:null,seen};
}
async function dvChatAdmin(env){
 const [rules,devices]=await Promise.all([dvRules(env.DB),env.DB.prepare('SELECT id,person,label,created,expires,subscription IS NOT NULL AS active FROM dv_devices WHERE expires>? ORDER BY person,created DESC').bind(Date.now()).all()]);
 return {...rules,configured:!!dvPushKey(env),devices:devices.results};
}
function dvPushEndpoint(s){
 if(typeof s!=='string'||s.length>2048)return false;
 try{
  const u=new URL(s);
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.href!==s||u.pathname==='/')return false;
  // Only browser-operated push services, with no redirects.
  return (u.hostname==='fcm.googleapis.com'&&/^\/(?:fcm|wp)\//.test(u.pathname))||
   u.hostname==='web.push.apple.com'||u.hostname==='updates.push.services.mozilla.com'||
   /^[a-z0-9.-]+\.notify\.windows\.com$/.test(u.hostname);
 }catch{return false}
}
async function dvSubscription(s){
 if(!dvPushEndpoint(s?.endpoint)||!s.keys)return null;
 const {p256dh,auth}=s.keys;
 if(typeof p256dh!=='string'||typeof auth!=='string'||!/^[\w-]{87}$/.test(p256dh)||!/^[\w-]{22}$/.test(auth))return null;
 try{
  const bytes=dvBytes(p256dh.replace(/-/g,'+').replace(/_/g,'/'));
  await crypto.subtle.importKey('raw',bytes,{name:'ECDH',namedCurve:'P-256'},false,[]);
  return {endpoint:s.endpoint,keys:{p256dh,auth}};
 }catch{return null}
}
async function dvDispatch(env,row,note=null){
 // Group notes and device tests retain their existing payload policies.
 const data=note?{id:note.id,...(row.preview?{from:dvChatNames[note.person],body:Array.from(note.text).slice(0,170).join('')}:{})}:{test:true};
 return dvSendPayload(env,row,data,note?1800:120);
}
async function dvSendPayload(env,row,data,ttl){
 try{
  const sub=JSON.parse(row.subscription);
  if(!dvPushEndpoint(sub.endpoint))return false;
  const payload=await dvWebPush.buildPushPayload({data,options:{ttl,urgency:'high'}},sub,{
   subject:'mailto:info@biberstein-it.com',publicKey:env.DAVOS_VAPID_PUBLIC,privateKey:env.DAVOS_VAPID_PRIVATE
  });
  // The runtime computes the byte length from the binary body.
  delete payload.headers['content-length'];
  const r=await fetch(sub.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(8500)});
  if(r.body)await r.body.cancel().catch(()=>{});
  if(r.status===404||r.status===410)await env.DB.prepare('UPDATE dv_devices SET subscription=NULL,endpoint=NULL,preview=0 WHERE id=? AND endpoint=?').bind(row.id,row.endpoint).run();
  return r.ok;
 }catch{return false}
}
async function dvThrottle(db,kind,limit,ms){
 const now=Date.now();
 const row=await db.prepare(`INSERT INTO dv_attempts(id,attempts,expires) VALUES(?,1,?)
 ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN expires<=? THEN 1 ELSE attempts+1 END,
 expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING attempts`).bind('dv-push/'+kind,now+ms,now,now).first();
 return row.attempts<=limit;
}
async function dvOneTest(env,id){
 const db=env.DB;
 if(typeof id!=='string'||!dvUUID.test(id))return dvPushError('Gerät nicht gefunden.',404);
 const row=await db.prepare('SELECT * FROM dv_devices WHERE id=? AND expires>? AND subscription IS NOT NULL').bind(id,Date.now()).first();
 if(!row)return dvPushError('Auf diesem Gerät ist Push nicht aktiv.',409);
 const rules=await dvRules(db);
 if(!dvPushKey(env)||!rules.enabled||!rules.people[row.person].receive)return dvPushError('Empfang ist pausiert.',403);
 if(!await dvThrottle(db,'test/'+id,4,60000))return dvPushError('Warte kurz vor dem nächsten Test.',429);
 return await dvDispatch(env,row)?dvJson({ok:true}):dvPushError('Der Push-Dienst hat den Test nicht bestätigt. Bitte Push auf dem Gerät prüfen.',502);
}
async function dvManageChat(env,v){
 const db=env.DB;
 if(v?.action==='test')return dvOneTest(env,v.id);
 if(v?.action==='remove'&&dvUUID.test(v.id)){
  await db.prepare('DELETE FROM dv_devices WHERE id=?').bind(v.id).run();
 }else if(v?.action==='rule'&&(dvPeople(v.person)||v.person===-1)&&typeof v.enabled==='boolean'&&
   (v.key==='send'||(v.key==='receive'&&v.person!==-1))){
   const col=v.key==='send'?'sending':'receiving';
   await db.prepare('INSERT INTO dv_push_rules(person,'+col+') VALUES(?,?) ON CONFLICT(person) DO UPDATE SET '+col+'=excluded.'+col).bind(v.person,Number(v.enabled)).run();
 }else return dvPushError('Ungültige Auswahl.');
 return dvJson(await dvChatAdmin(env));
}
async function dvChatAction(req,env,v){
 const db=env.DB,device=await dvDevice(req,db);
 if(v?.action==='leave'){await dvForget(req,db);return dvDeviceResult()}
 if(v?.action==='join'){
  if(device)return device.person===v.person?dvJson({ok:true}):dvConflict();
  if(!dvPeople(v.person))return dvPushError('Wähle deinen Namen.');
  const ua=req.headers.get('User-Agent')||'';
  const label=/iPhone/i.test(ua)?'iPhone':/iPad/i.test(ua)?'iPad':/Android/i.test(ua)?'Android':/Windows/i.test(ua)?'Windows':/Macintosh/i.test(ua)?'Mac':'Browser';
  const token=crypto.randomUUID(),now=Date.now();
  await db.prepare('DELETE FROM dv_devices WHERE expires<=?').bind(now).run();
  const ok=await db.prepare('INSERT INTO dv_devices(id,fingerprint,person,label,created,expires) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM dv_devices)<16 RETURNING id')
   .bind(crypto.randomUUID(),await dvDigest('davos-device/'+token),v.person,label,now,now+dvDeviceAge*1000).first();
  return ok?dvDeviceResult(token):dvPushError('Die Geräteliste ist voll. Bitte Tom, alte Geräte zu entfernen.',409);
 }
 if(!device)return dvPushError('Wähle zuerst unter der Glocke deinen Namen.',403);
 if(v?.action==='test')return dvOneTest(env,device.id);
 if(v?.action==='read'&&Array.isArray(v.ids)&&v.ids.length>0&&v.ids.length<=60&&v.ids.every(s=>typeof s==='string'&&dvUUID.test(s))){
  await db.prepare(`INSERT OR IGNORE INTO dv_note_reads(entry,person,stamp)
   SELECT id,?,? FROM dv_entries WHERE kind='note' AND id IN (SELECT value FROM json_each(?)) AND json_extract(payload,'$.person')<>?`)
   .bind(device.person,Date.now(),JSON.stringify(v.ids),device.person).run();
 }else if(v?.action==='disable'){
  await db.prepare('UPDATE dv_devices SET subscription=NULL,endpoint=NULL,preview=0 WHERE id=?').bind(device.id).run();
 }else if(v?.action==='preview'&&device.active&&typeof v.preview==='boolean'){
  await db.prepare('UPDATE dv_devices SET preview=? WHERE id=?').bind(+v.preview,device.id).run();
 }else if(v?.action==='subscribe'&&typeof v.preview==='boolean'){
  const rules=await dvRules(db);
  if(!dvPushKey(env)||!rules.enabled||!rules.people[device.person].receive)return dvPushError('Push ist pausiert.',403);
  const sub=await dvSubscription(v.subscription);
  if(!sub)return dvPushError('Dieser Push-Dienst wird nicht unterstützt. Versuche es mit Chrome oder Safari.');
  const ep=await dvDigest(sub.endpoint);
  // A reinstalled PWA may still have an old endpoint. Bind it only once.
  await db.batch([
   db.prepare('UPDATE dv_devices SET subscription=NULL,endpoint=NULL,preview=0 WHERE endpoint=? AND id<>?').bind(ep,device.id),
   db.prepare('UPDATE dv_devices SET subscription=?,endpoint=?,preview=? WHERE id=?').bind(JSON.stringify(sub),ep,+v.preview,device.id)
  ]);
 }else return dvPushError('Bitte prüfe deine Eingabe.');
 return dvJson({ok:true});
}
async function dvGroupNote(req,env,v,payload,fix=null){
 const db=env.DB,device=await dvDevice(req,db);
 if(device&&device.person!==payload.person)return dvPushError('Der Name auf diesem Gerät hat sich geändert. Bitte aktualisieren.',409);
 if(!v.push)return dvSave(db,'note',payload);
 if(v.push!==true||!device||typeof v.requestId!=='string'||!dvUUID.test(v.requestId))return dvPushError('Bitte richte zuerst dein Gerät über die Glocke ein.',403);
 const rules=await dvRules(db);
 if(!dvPushKey(env)||!rules.enabled||!rules.people[device.person].send)return dvPushError('Push ist pausiert. Du kannst auf der Pinnwand schreiben.',403);
 if(!await dvThrottle(db,'group/'+device.person,6,60000))return dvPushError('Kurze Pause. Bitte versuche es in einer Minute wieder.',429);
 const id=v.requestId;
 const result=await db.prepare("INSERT OR IGNORE INTO dv_entries(id,kind,payload,stamp) VALUES(?,'note',?,?) RETURNING id")
   .bind(id,JSON.stringify({...payload,push:true}),Date.now()).first();
 if(!result)return dvJson({ok:true,id,repeat:true});
 if(fix){
  try{await dvAttachPin(db,device,id,fix)}
  catch{
   await db.prepare("DELETE FROM dv_entries WHERE id=? AND kind='note'").bind(id).run();
   return dvPushError('Punkt konnte nicht geteilt werden. Bitte aktualisiere die Karte.',409);
  }
 }
 // One failure never rolls back an already published note or retries a broadcast.
 try{
  const {results}=await db.prepare(`SELECT d.id,d.person,d.preview,d.subscription,d.endpoint FROM dv_devices d
   LEFT JOIN dv_push_rules r ON d.person=r.person
   WHERE d.expires>? AND d.id<>? AND d.subscription IS NOT NULL AND COALESCE(r.receiving,1)=1`).bind(Date.now(),v.self===true?'':device.id).all();
  const delivered=await Promise.all(results.map(r=>dvDispatch(env,r,{...payload,id})));
  return dvJson({ok:true,id,targets:results.length,accepted:delivered.filter(Boolean).length});
 }catch{return dvJson({ok:true,id,uncertain:true})}
}
