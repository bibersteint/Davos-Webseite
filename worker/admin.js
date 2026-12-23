// The group cookie is never a credential for this route. Use the separate,
// signed private session, which the browser sends only under /privat.
const dvAdminPath='/privat/davos/';
const dvKinds=['photo','note','expense','plan','spot'];
const dvAccessError=()=>dvJson({error:'Nur die Administration darf diesen Eintrag entfernen oder ersetzen.'},403);
const dvConflict=()=>dvJson({error:'Die Daten haben sich geändert. Bitte aktualisiere die Ansicht.'},409);
async function dvPolicy(db){
  const row=await db.prepare('SELECT revision,permissions FROM dv_rights WHERE id=1').first();
  const saved=row ? JSON.parse(row.permissions) : {};
  return {revision:row?.revision??0,permissions:Object.fromEntries(dvKinds.map(k=>[k,saved[k]===true]))};
}
async function dvSetPolicy(db,v){
  if(!v?.permissions||!Number.isSafeInteger(v.revision)||v.revision<0||
     Object.keys(v.permissions).length!==dvKinds.length||
     !dvKinds.every(k=>typeof v.permissions[k]==='boolean'))return dvJson({error:'Ungültige Berechtigungen.'},400);
  const json=JSON.stringify(Object.fromEntries(dvKinds.map(k=>[k,v.permissions[k]])));
  const changed=v.revision===0
    ?await db.prepare('INSERT OR IGNORE INTO dv_rights (id,revision,permissions) VALUES (1,1,?) RETURNING revision').bind(json).first()
    :await db.prepare('UPDATE dv_rights SET revision=revision+1, permissions=? WHERE id=1 AND revision=? RETURNING revision').bind(json,v.revision).first();
  return changed?dvJson({permissions:JSON.parse(json),revision:changed.revision}):dvConflict();
}
async function dvRows(db){
  const {results}=await db.prepare('SELECT id,kind,payload,stamp FROM dv_entries ORDER BY stamp DESC,id').all();
  return results.map(r=>({id:r.id,kind:r.kind,stamp:r.stamp,...JSON.parse(r.payload)}));
}
async function dvRemove(env,v,admin){
  if(!v||!(dvUUID.test(v.id)||v.id==='spot')||!Number.isSafeInteger(v.stamp))return dvJson({error:'Ungültiger Eintrag.'},400);
  const db=env.DB;
  const row=await db.prepare('SELECT kind,stamp,payload FROM dv_entries WHERE id=?').bind(v.id).first();
  if(!row)return dvJson({ok:true});
  if(!dvKinds.includes(row.kind))return dvAccessError();
  if(row.stamp!==v.stamp)return dvConflict();
  // Check permissions in the same statement as the delete. A stale open tab
  // cannot reuse permissions that the owner has revoked in the meantime.
  const removed=await db.prepare(`DELETE FROM dv_entries WHERE id=? AND stamp=? AND kind=?
    AND (?=1 OR EXISTS(SELECT 1 FROM dv_rights WHERE id=1 AND json_extract(permissions,?)=1))
    RETURNING id`).bind(v.id,v.stamp,row.kind,admin?1:0,'$.'+row.kind).first();
  if(!removed)return !admin&&!(await dvPolicy(db)).permissions[row.kind]?dvAccessError():dvConflict();
  if(row.kind==='photo'){
    try{await env.BUCKET.delete('davos-26/'+v.id)}
    catch(err){
      await db.prepare('INSERT OR IGNORE INTO dv_entries (id,kind,payload,stamp) VALUES (?,?,?,?)').bind(v.id,row.kind,row.payload,row.stamp).run();
      throw err;
    }
  }
  return dvJson({ok:true});
}
async function dvSpot(db,payload,admin=false,stamp=0){
  if(admin){
    const changed=await db.prepare("UPDATE dv_entries SET payload=?,stamp=? WHERE id='spot' AND kind='spot' AND stamp=? RETURNING id")
      .bind(JSON.stringify(payload),Date.now(),stamp).first();
    return changed?dvJson({ok:true,id:'spot'}):dvConflict();
  }
  // Everyone can propose the first meeting point. Replacing it removes the old one.
  const changed=await db.prepare(`INSERT INTO dv_entries (id,kind,payload,stamp) VALUES ('spot','spot',?,?)
    ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,stamp=excluded.stamp
    WHERE EXISTS (SELECT 1 FROM dv_rights WHERE id=1 AND json_extract(permissions,'$.spot')=1) RETURNING id`)
    .bind(JSON.stringify(payload),Date.now()).first();
  return changed?dvJson({ok:true,id:'spot'}):dvAccessError();
}
async function dvSummary(env){
  const [rows,policy]=await Promise.all([dvRows(env.DB),dvPolicy(env.DB)]);
  const sizes=new Map();
  let storageOK=true;
  try{
    let cursor;
    do {
      const listing=await env.BUCKET.list({prefix:'davos-26/',limit:1000,...(cursor?{cursor}:{})});
      for(const f of listing.objects)sizes.set(f.key,f.size);
      cursor=listing.truncated?listing.cursor:null;
    }while(cursor);
  }catch{storageOK=false}
  const photos=rows.filter(r=>r.kind==='photo');
  const bytes=encoder.encode(JSON.stringify(rows)).byteLength;
  for(const p of photos)p.bytes=storageOK?(sizes.get('davos-26/'+p.id)??null):null;
  const media=Object.entries(DV.vault).map(([file,x])=>({file,bytes:x.size}));
  for(const [file,encoded] of [['hotel.jpg',DV.hotelPhoto],['panorama.webp',DV.public['panorama.webp'].b64]])
    media.push({file,bytes:Math.floor(encoded.length*3/4)-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0)});
  return dvJson({rows,policy,media,bytes,storageOK,created:Date.now(),chat:await dvChatAdmin(env)});
}
async function dvAdmin(req,env,url){
  const route=url.pathname.slice(dvAdminPath.length);
  const read=req.method==='GET'||req.method==='HEAD';
  const secret=env.PRIVATE_PAGE_PASSWORD;
  if(!secret||!env.DB||!env.DAVOS_PASSWORD||constantTimeEqual(secret,env.DAVOS_PASSWORD))
    return dvResponse('Die Verwaltung benötigt einen eigenen Privat-Zugang.',undefined,503);
  if(!await hasValidSession(req,secret)){
    if(read&&route==='')return htmlResponse(req.method==='HEAD'?null:privatePage('',true));
    return dvJson({error:'Deine private Sitzung ist abgelaufen. Bitte melde dich neu an.'},401);
  }
  if(read){
    const body=x=>req.method==='HEAD'?null:x;
    if(!route)return dvHtml(body(DV.admin.page));
    if(route==='admin.css')return dvResponse(body(DV.admin.css),'text/css; charset=utf-8');
    if(route==='admin.js'||route==='archive.js')return dvResponse(body(DV.admin[route]),'text/javascript; charset=utf-8');
    if(route==='api/state'&&req.method==='GET')return dvSummary(env);
    if(route.startsWith('api/photo/')&&dvUUID.test(route.slice(10)))return dvApi(req,env,route.slice(4),url);
    if(route==='media/hotel.jpg')return dvResponse(body(dvBytes(DV.hotelPhoto)),'image/jpeg');
    if(route==='media/panorama.webp')return dvResponse(body(dvBytes(DV.public['panorama.webp'].b64)),'image/webp');
    if(route.startsWith('media/'))return dvMedia(req,env,route.slice(6),true);
    return dvResponse('Nicht gefunden',undefined,404);
  }
  if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'||
     req.headers.get('X-Davos-Admin')!=='1')return dvJson({error:'Ungültige Anfrage.'},403);
  if(!req.headers.get('Content-Type')?.startsWith('application/json')||Number(req.headers.get('Content-Length'))>4096)
    return dvJson({error:'Ungültige Eingabe.'},400);
  const data=await req.json().catch(()=>null);
  if(route==='api/chat')return dvManageChat(env,data);
  if(route==='api/rights')return dvSetPolicy(env.DB,data);
  if(route==='api/remove')return dvRemove(env,data,true);
  if(route==='api/spot'&&data?.kind==='spot'&&Number.isSafeInteger(data.stamp)&&dvEntry(data))
    return dvSpot(env.DB,dvEntry(data),true,data.stamp);
  return dvJson({error:'Ungültige Anfrage.'},400);
}
