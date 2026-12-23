// Independent from /privat: an opaque, revocable cookie can access this trip only.
const DV = __DAVOS_PAYLOAD__;
const dvSafe = {
  "Cache-Control":"private, no-store, max-age=0",
  "X-Robots-Tag":"noindex, nofollow, noarchive, nosnippet",
  "X-Frame-Options":"DENY","X-Content-Type-Options":"nosniff",
  "Referrer-Policy":"no-referrer", "Cross-Origin-Resource-Policy":"same-origin",
  "Content-Security-Policy":"default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' blob: https://wmts.geo.admin.ch; connect-src 'self' https://api.open-meteo.com; media-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
};
function dvResponse(body, type='text/plain; charset=utf-8', status=200, extra={}) {
  return new Response(body,{status,headers:{...dvSafe,'Content-Type':type,...extra}});
}
function dvJson(value,status=200) {return dvResponse(JSON.stringify(value),'application/json; charset=utf-8',status)}
function dvHtml(content,status=200) {
  // Native form submissions need the page origin. Keep referrers private off-site.
  return dvResponse(content,'text/html; charset=utf-8',status,{'Referrer-Policy':'same-origin'});
}
function dvLogin(msg='',status=200) {return dvHtml(DV.login.replace('<!--message-->',msg?'<p class="error" role="alert">'+msg+'</p>':''),status)}
function dvRedirect(token='') {
  return dvResponse(null,'text/plain',303,{'Location':'/davos/','Set-Cookie':'dv_trip='+token+'; Path=/davos/; Max-Age='+(token?604800:0)+'; Secure; HttpOnly; SameSite=Lax'});
}
const dvUUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function dvCookie(request){
  const token=(request.headers.get('Cookie')||'').match(/(?:^|;\s*)dv_trip=([^;]+)/)?.[1]||'';
  return dvUUID.test(token)?token:'';
}
async function dvDigest(s){
  const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(s));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
}
async function dvAttempt(req,env,area){
  const db=env.DB,now=Date.now();
  const address=await dvDigest(area+'/'+env.DAVOS_MEDIA_KEY+'/'+(req.headers.get('CF-Connecting-IP')||'shared'));
  const attempts=await db.prepare('INSERT INTO dv_attempts (id,attempts,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN expires<=? THEN 1 ELSE attempts+1 END, expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING attempts').bind(address,now+10*60000,now,now).first();
  return {address,limited:attempts.attempts>10};
}
async function dvSignIn(req,env){
  if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('Content-Type')||'') || +req.headers.get('Content-Length')>4096) return dvLogin('Bitte gib das Passwort erneut ein.',400);
  const db=env.DB, now=Date.now();
  const {address,limited}=await dvAttempt(req,env,'davos');
  if(limited) return dvLogin('Zu viele Versuche. Bitte warte zehn Minuten.',429);
  const value=new URLSearchParams(await req.text()).get('password')||'';
  if (!value||value.length>256||!constantTimeEqual(value,env.DAVOS_PASSWORD))return dvLogin('Das Davos-Passwort stimmt nicht. Versuche es erneut.',401);
  const token=crypto.randomUUID();
  await db.batch([
    db.prepare('DELETE FROM dv_attempts WHERE id=? OR expires<=?').bind(address,now),
    db.prepare('DELETE FROM dv_sessions WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM dv_positions WHERE expires<=?').bind(now),
    db.prepare('INSERT INTO dv_sessions (id,expires) VALUES (?,?)').bind(await dvDigest(token),now+604800000)
  ]);
  return dvRedirect(token);
}
function dvBytes(encoded){
  const data=atob(encoded),bytes=new Uint8Array(data.length);
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
  return bytes;
}
async function dvMedia(req,env,name,download,guide=false){
  const vault=guide?DV.guideFiles:DV.vault;
  if(!Object.hasOwn(vault,name))return dvResponse('Nicht gefunden',undefined,404);
  const file=vault[name],video=name===(guide?'demo.mp4':'film.mp4'),type=video?'video/mp4':'image/webp';
  let a=0,b=file.size-1;
  const range=req.method==='GET'?req.headers.get('Range'):null;
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
    if(!match||(!match[1]&&!match[2]))return dvResponse(null,type,416,{'Content-Range':'bytes */'+file.size});
    if(!match[1])a=Math.max(file.size-Number(match[2]),0);
    else {a=Number(match[1]); if(match[2])b=Math.min(b,Number(match[2]));}
    if(a>b||a>=file.size)return dvResponse(null,type,416,{'Content-Range':'bytes */'+file.size});
  }
  const h={'Accept-Ranges':'bytes','Content-Length':String(b-a+1)};
  if(range)h['Content-Range']='bytes '+a+'-'+b+'/'+file.size;
  if(!guide&&download&&video)h['Content-Disposition']='attachment; filename="Zimmer_11_Davos_Gesamtfilm.mp4"';
  if(req.method==='HEAD')return dvResponse(null,type,200,h);
  const plain=guide||(file.published===true&&(name==='film.mp4'||name==='poster.webp'));
  const key=plain?null:await crypto.subtle.importKey('raw',dvBytes(env.DAVOS_MEDIA_KEY),'AES-GCM',false,['decrypt']);
  const chunkSize=192*1024;
  let index=Math.floor(a/chunkSize);
  const body=new ReadableStream({
    async pull(controller){
      const i=index++,offset=i*chunkSize;
      const block=dvBytes(file.chunks[i]);
      const decoded=plain?block:await crypto.subtle.decrypt({name:'AES-GCM',iv:block.subarray(0,12),additionalData:encoder.encode(name+'/'+i)},key,block.subarray(12));
      controller.enqueue(new Uint8Array(decoded).subarray(Math.max(a-offset,0),b-offset+1));
      if(offset+chunkSize>b) controller.close();
    }
  });
  if(typeof FixedLengthStream!=='undefined'){
    const fixed=new FixedLengthStream(b-a+1);
    body.pipeTo(fixed.writable).catch(()=>{ /* Client stopped or sought the video. */ });
    return dvResponse(fixed.readable,type,range?206:200,h);
  }
  return dvResponse(body,type,range?206:200,h);
}
const dvPeople=value=>Number.isInteger(value)&&value>=0&&value<4;
function dvText(x,max){return typeof x==='string'&&x.trim().length<=max?x.trim():''}
function dvEntry(v){
  if(!v||typeof v!=='object')return null;
  const text=dvText(v.text, v.kind==='note'?600:100);
  if(v.kind==='note'&&text&&dvPeople(v.person))return {text,person:v.person};
  if(v.kind==='plan'&&text&&[26,27,28].includes(v.day)&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v.time))return {text,day:v.day,time:v.time,place:dvText(v.place,130)};
  if(v.kind==='spot'&&text){
    if(v.point!=null&&!dvValidPoint(v.point))return null;
    return {text,when:dvText(v.when,70),...(v.point?{point:{lat:+v.point.lat.toFixed(5),lng:+v.point.lng.toFixed(5)}}:{})};
  }
  if(v.kind==='expense'&&text&&dvPeople(v.person)&&Number.isInteger(v.cents)&&v.cents>0&&v.cents<=9999999&&Array.isArray(v.people)&&v.people.length>=1&&v.people.length<=4&&v.people.every(dvPeople)&&new Set(v.people).size===v.people.length)return {text,person:v.person,people:v.people,cents:v.cents};
  if(v.kind==='check'&&dvPeople(v.person)&&Number.isInteger(v.item)&&v.item>=0&&v.item<32&&typeof v.on==='boolean')return {person:v.person,item:v.item,on:v.on};
  return null;
}
async function dvSave(db,kind,payload,id=crypto.randomUUID()){
  await db.prepare('INSERT INTO dv_entries (id,kind,payload,stamp) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,stamp=excluded.stamp').bind(id,kind,JSON.stringify(payload),Date.now()).run();
  return dvJson({ok:true,id});
}
async function dvApi(req,env,name,url){
  const db=env.DB;
  if(name==='positions'&&req.method==='GET')return dvPositions(req,env,'list');
  if(name==='data'&&req.method==='GET'){
    const [rows,policy]=await Promise.all([dvRows(db),dvPolicy(db)]);
    return dvJson({rows,permissions:policy.permissions,chat:await dvChatData(req,env)});
  }
  if(name.startsWith('photo/')&&dvUUID.test(name.slice(6))&&['GET','HEAD'].includes(req.method)){
    const id=name.slice(6);
    if(!await db.prepare("SELECT id FROM dv_entries WHERE id=? AND kind='photo'").bind(id).first())return dvResponse(null,undefined,404);
    const obj=await env.BUCKET.get('davos-26/'+id);
    if(!obj)return dvResponse(null,undefined,404);
    return dvResponse(req.method==='GET'?obj.body:null,'image/jpeg',200,{'Content-Length':String(obj.size),...(url.searchParams.has('download')?{'Content-Disposition':'attachment; filename="Davos-'+id+'.jpg"'}:{})});
  }
  if(req.method!=='POST'||req.headers.get('X-Davos')!=='1')return dvJson({error:'Diese Funktion ist nicht verfügbar.'},405);
  const size=Number(req.headers.get('Content-Length')||0);
  if(name==='upload'){
    const person=Number(url.searchParams.get('person'));
    if(!url.searchParams.has('person')||!dvPeople(person)||req.headers.get('Content-Type')!=='image/jpeg'||size>4800000)return dvJson({error:'Bitte ein Foto bis 4,8 MB wählen.'},400);
    const bytes=new Uint8Array(await req.arrayBuffer());
    if(bytes.length<32||bytes.length>4800000||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-1)!==217||bytes.at(-2)!==255)return dvJson({error:'Dieses Foto kann nicht gelesen werden.'},400);
    const count=await db.prepare("SELECT count(*) AS n FROM dv_entries WHERE kind='photo'").first();
    if(count.n>=300)return dvJson({error:'Das Album enthält schon 300 Fotos.'},409);
    const id=crypto.randomUUID(),key='davos-26/'+id;
    await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'}});
    try{return await dvSave(db,'photo',{person},id)}catch(err){await env.BUCKET.delete(key);throw err}
  }
  if(size>8192||!req.headers.get('Content-Type')?.startsWith('application/json'))return dvJson({error:'Ungültige Eingabe.'},400);
  const v=await req.json().catch(()=>null);
  if(name==='positions'&&v&&typeof v.action==='string'&&v.action!=='list')return dvPositions(req,env,v.action,v);
  if(name==='chat')return dvChatAction(req,env,v);
  if(name==='remove')return dvRemove(env,v,false);
  if(name==='add'){
    const payload=dvEntry(v);
    if(payload){
      if(v.kind==='check')return dvSave(db,v.kind,payload,'check-'+v.person+'-'+v.item);
      if(v.kind==='spot')return dvSpot(db,payload);
      const count=await db.prepare("SELECT count(*) AS n FROM dv_entries WHERE kind IN ('expense','plan','note')").first();
      if(count.n>=650)return dvJson({error:'Die Liste ist voll. Entfernt zuerst alte Einträge.'},409);
      if(v.kind==='note')return dvGroupNote(req,env,v,payload);
      return dvSave(db,v.kind,payload);
    }
  }
  return dvJson({error:'Bitte prüfe die Angaben.'},400);
}
async function davos(req,env,url){
  if(url.pathname==='/davos')return dvResponse(null,'text/plain',308,{Location:'/davos/'});
  const route=url.pathname.slice(7),read=req.method==='GET'||req.method==='HEAD';
  if(read&&route==='login')return dvResponse(null,'text/plain',303,{Location:'/davos/'});
  if(!read&&(req.method!=='POST'||!sameOriginPost(req,url)||req.headers.get('Sec-Fetch-Site')==='cross-site')){
    // A tab opened before the policy change may still submit with Origin: null.
    if(route==='login'&&req.method==='POST')return dvLogin('Wir haben das Anmeldeformular neu geladen. Bitte gib dein Davos-Passwort nochmals ein.',403);
    if(route==='logout'&&req.method==='POST')return dvHtml('<!doctype html><html lang="de-CH"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Davos</title><p>Die Abmeldung ist fehlgeschlagen. Bitte <a href="/davos/">öffne Davos neu</a> und melde dich nochmals ab.</p></html>',403);
    return dvResponse(null,undefined,403);
  }
  if(read&&Object.hasOwn(DV.public,route)){
    const asset=DV.public[route];
    return dvResponse(req.method==='HEAD'?null:dvBytes(asset.b64),asset.type,200,{'Cache-Control':asset.type.startsWith('image/')?'public, max-age=3600':'no-cache'});
  }
  if(!env.DAVOS_PASSWORD||!env.DAVOS_MEDIA_KEY||!env.DB||!env.DAVOS_MOBILES)return dvLogin('Die Anmeldung ist vorübergehend nicht verfügbar.',503);
  if(route==='login'&&req.method==='POST')return dvSignIn(req,env);
  const cookie=dvCookie(req),token=cookie?await dvDigest(cookie):'';
  if(route==='logout'&&req.method==='POST'){
    await dvForget(req,env.DB);
    if(token)await env.DB.prepare('DELETE FROM dv_sessions WHERE id=?').bind(token).run();
    return dvRedirect();
  }
  const active=token&&await env.DB.prepare('SELECT id FROM dv_sessions WHERE id=? AND expires>?').bind(token,Date.now()).first();
  if(!active)return route===''&&read?dvLogin():dvJson({error:'Bitte melde dich erneut an.'},401);
  if(route===''&&read){
    const numbers=JSON.parse(env.DAVOS_MOBILES);
    if(Array.isArray(numbers)&&numbers.length===0){
      const home=DV.home
        .replace('<span class="sub">WhatsApp</span>','')
        .replace(/<a class="contact"[^>]*>(.*?)<span class="whats">.*?<\/a>/g,'<div class="contact">$1</div>');
      return dvHtml(req.method==='HEAD'?null:home);
    }
    if(!Array.isArray(numbers)||numbers.length!==4||numbers.some(n=>!/^417\d{8}$/.test(n)))return dvLogin('Die Kontaktdaten sind unvollständig.',503);
    return dvHtml(req.method==='HEAD'?null:DV.home.replace(/__MOBILE([0-3])__/g,(_,i)=>numbers[i]));
  }
  if(read&&route==='app.js')return dvResponse(req.method==='HEAD'?null:DV.app,'text/javascript; charset=utf-8');
  if(read&&route==='app.css')return dvResponse(req.method==='HEAD'?null:DV.css,'text/css; charset=utf-8');
  if(read&&route==='media/hotel.jpg')return dvResponse(req.method==='HEAD'?null:dvBytes(DV.hotelPhoto),'image/jpeg');
  if(read&&route.startsWith('hilfe/'))return dvMedia(req,env,route.slice(6),false,true);
  if(route.startsWith('media/')&&read)return dvMedia(req,env,route.slice(6),url.searchParams.has('download'));
  if(route.startsWith('api/'))return dvApi(req,env,route.slice(4),url);
  return dvResponse('Nicht gefunden',undefined,404);
}
