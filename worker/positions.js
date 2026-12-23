const dvValidPoint=p=>p&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=85&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180;
function dvFix(v,now){
 if(!dvValidPoint(v)||!Number.isFinite(v.accuracy)||v.accuracy<0||v.accuracy>50000||
   !Number.isSafeInteger(v.measured)||v.measured<now-120000||v.measured>now+30000)return null;
 return [Number(v.lat.toFixed(5)),Number(v.lng.toFixed(5)),Math.ceil(v.accuracy),Math.min(v.measured,now)];
}
function dvSharingEnd(duration,now){
 if(duration==='30m'||duration==='2h')return now+(duration==='30m'?30:120)*60000;
 if(duration!=='day')return 0;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(now)).map(p=>[p.type,p.value]));
 const delta=(17-Number(parts.hour))*3600-60*Number(parts.minute)-Number(parts.second);
 return delta>0?now+delta*1000-now%1000:0;
}
async function dvPositions(req,env,action,v){
 const db=env.DB,device=await dvDevice(req,db),now=Date.now();
 const err=(s,status=400)=>dvJson({error:s},status);
 if(action==='list'){
  await db.prepare('DELETE FROM dv_positions WHERE expires<=?').bind(now).run();
  // Filter at read time as well as when cleaning up. Never expose a device ID or another device's lease.
  const {results}=await db.prepare(`SELECT p.person,p.mode,p.note,p.lat,p.lng,p.accuracy,p.measured,p.expires,
    CASE WHEN p.device=? THEN p.lease END AS mine
    FROM dv_positions p JOIN dv_devices d ON p.device=d.id
    WHERE p.expires>? AND d.expires>? ORDER BY p.person,p.mode`).bind(device?.id||'',now,now).all();
  const meet=await db.prepare("SELECT payload,stamp FROM dv_entries WHERE id='spot' AND kind='spot'").first();
  const item=meet?{...JSON.parse(meet.payload),stamp:meet.stamp}:null;
  return dvJson({now,positions:results,meeting:item});
 }
 if(!device)return err('Wähle zuerst unter der Glocke deinen Namen und richte das Gerät ein.',403);
 if(action==='stop'){
  await db.prepare('DELETE FROM dv_positions WHERE device=?').bind(device.id).run();
  return dvJson({ok:true});
 }
 if(v.person!==device.person)return err('Der Name auf dem Gerät hat sich geändert. Bitte öffne die App neu.',409);
 const fix=dvFix(v.point,now);
 if(!fix)return err('Keine aktuelle Position. Bitte Standort und Uhrzeit prüfen und erneut versuchen.');
 if(action==='update'&&typeof v.lease==='string'&&dvUUID.test(v.lease)){
  // A late update cannot restart a stopped or expired share, nor extend it.
  const row=await db.prepare(`UPDATE dv_positions SET lat=?,lng=?,accuracy=?,measured=? WHERE device=? AND mode='live'
    AND lease=? AND expires>? AND measured<=? RETURNING expires`).bind(...fix,device.id,v.lease,now,fix[3]).first();
  return row?dvJson({ok:true,expires:row.expires,now}):err('Diese Freigabe ist nicht mehr aktiv.',409);
 }
 if(action==='start'){
  const expires=dvSharingEnd(v.duration,now),lease=crypto.randomUUID();
  if(!expires)return err('Der Skitag endet um 17 Uhr in Davos. Bitte wähle eine andere Dauer.');
  const row=await db.prepare(`INSERT INTO dv_positions(person,mode,device,lease,lat,lng,accuracy,measured,expires)
   VALUES(?,'live',?,?,?,?,?,?,?) ON CONFLICT(person,mode) DO UPDATE SET device=excluded.device,lease=excluded.lease,
   lat=excluded.lat,lng=excluded.lng,accuracy=excluded.accuracy,measured=excluded.measured,expires=excluded.expires
   WHERE dv_positions.device=excluded.device OR dv_positions.expires<=? RETURNING expires`)
   .bind(device.person,device.id,lease,...fix,expires,now).first();
  return row?dvJson({ok:true,lease,expires,now}):err('Ein anderes Gerät teilt für diesen Namen. Beende die Freigabe zuerst auf diesem Gerät.',409);
 }
 if(action==='here'){
  const comment=dvText(v.comment,100);
  if(typeof v.comment!=='string'||v.comment.trim().length>100)return err('Bitte kürze deinen Treffvorschlag auf 100 Zeichen.');
  const busy=await db.prepare("SELECT 1 FROM dv_positions WHERE person=? AND mode='pin' AND expires>? AND device<>?").bind(device.person,now,device.id).first();
  if(busy)return err('Ein anderes Gerät teilt für diesen Namen bereits einen Punkt.',409);
  const count=await db.prepare("SELECT count(*) AS n FROM dv_entries WHERE kind IN ('expense','plan','note')").first();
  if(count.n>=650)return err('Die Pinnwand ist voll. Bitte zuerst alte Einträge entfernen.',409);
  const payload={person:device.person,text:'Hier bin ich!'+(comment?' '+comment:''),here:true};
  return dvGroupNote(req,env,{push:true,requestId:v.requestId,self:v.self},payload,fix);
 }
 return err('Unbekannte Kartenfunktion.');
}
async function dvAttachPin(db,device,id,fix){
 const now=Date.now();
 const ok=await db.prepare(`INSERT INTO dv_positions(person,mode,device,lease,note,lat,lng,accuracy,measured,expires)
 VALUES(?,'pin',?,?,?,?,?,?,?,?) ON CONFLICT(person,mode) DO UPDATE SET device=excluded.device,lease=excluded.lease,
 note=excluded.note,lat=excluded.lat,lng=excluded.lng,accuracy=excluded.accuracy,measured=excluded.measured,expires=excluded.expires
 WHERE dv_positions.device=excluded.device OR dv_positions.expires<=? RETURNING note`)
 .bind(device.person,device.id,crypto.randomUUID(),id,...fix,now+1800000,now).first();
 if(!ok)throw Error('Gerät hat gewechselt');
}
