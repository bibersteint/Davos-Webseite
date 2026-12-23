import {strict as assert} from 'node:assert';
import {readFileSync,existsSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {stores} from './davos-dev-store.mjs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const hasMedia=existsSync(new URL('../davos/vault.json',import.meta.url));
const origin='https://davos.example', mediaKey=process.argv.includes('--media')?readFileSync(0,'utf8').trim():null;
const env={...stores(),DAVOS_MOBILES:JSON.stringify([1,2,3,4].map(n=>'4176000000'+n)),DAVOS_PASSWORD:'davos-local-test',DAVOS_MEDIA_KEY:mediaKey||'dummy',PRIVATE_PAGE_PASSWORD:'separate-local-test'};
const get=(path,cookie='',options={})=>worker.fetch(new Request(origin+path,{method:options.method||'GET',body:options.body,headers:{Cookie:cookie,...options.headers}}),env);
const base='/davos/';
const post=(route,cookie,data={},headers={})=>get(base+route,cookie,{method:'POST',headers:{Origin:origin,'X-Davos':'1','Content-Type':'application/json',...headers},body:JSON.stringify(data)});
const login=(password,path=base+'login',originTest=origin)=>get(path,'',{method:'POST',headers:{Origin:originTest},body:new URLSearchParams({password})});
const status=async(r,code)=>{const q=await r;assert.equal(q.status,code,'Expected '+code+', got '+q.status);return q};
const cookie=r=>r.headers.get('Set-Cookie').split(';')[0];
const entry=await status(get(base),200);
assert.match(entry.headers.get('Cache-Control'),/no-store/);
// A native form POST from a no-referrer document can send Origin: null.
// Check the real document policy, including a second try and the logout form.
const checkFormPage=res=>assert.equal(res.headers.get('Referrer-Policy'),'same-origin');
checkFormPage(entry);
const gate=await entry.text();assert.match(gate,/type="password"/);assert.doesNotMatch(gate,/wa\.me|Christian|Roger|Evelin|Zimmer.?11|film\.mp4/i);
await status(get('/davos'),308);
assert.equal((await status(get(base+'login'),303)).headers.get('Location'),base);
assert.doesNotMatch(gate,/Strela|Obere Strasse|hotel\.jpg|Wunschwetter|Badehosen|Davos-Karte|Jakobshornbahn/);
for(const path of ['app.js','app.css','media/hotel.jpg','media/film.mp4','media/film.mp4?download','media/roger.webp','api/data','media/poster.webp','api/photo/abc','vault.json']){
 await status(get(base+path),401);await status(get(base+path,'dv_trip=bad',{method:'HEAD'}),401);
}
for(const path of ['/davos%2Fmedia%2Ffilm.mp4','/vault.json','/app.js','/worker/davos.js','/assets/davos/vault.json','/worker/index.js'])await status(get(path),404);
for(const p of ['manifest.webmanifest','base.js','base.css','sw.js','icon-512.png','icon-180.png','panorama.webp']){
 const res=await status(get(base+p),200);
 if(p.endsWith('.js'))new vm.Script(await res.text());
 if(p.endsWith('webmanifest')){const app=await res.json();assert.equal(app.start_url,base);assert.equal(app.scope,base);assert.equal(app.id,base)}
}
const wrong=await status(login('incorrect'),401);
checkFormPage(wrong);
assert.match(await wrong.text(),/Das Davos-Passwort stimmt nicht/);
await status(login(env.PRIVATE_PAGE_PASSWORD),401);
await status(login(env.DAVOS_PASSWORD,base+'login','https://bad.example'),403);
const form=(route,session,headers={},data={})=>get(base+route,session,{
 method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','Sec-Fetch-Mode':'navigate',...headers},
 body:new URLSearchParams(data)
});
const loginFields={username:'Davos',password:env.DAVOS_PASSWORD};
const stale=await status(form('login','',{Origin:'null'},loginFields),403);
assert.equal(stale.headers.has('Set-Cookie'),false);
checkFormPage(stale);
assert.match(await stale.text(),/action="\/davos\/login"/);
await status(form('login','',{'Sec-Fetch-Site':'cross-site'},loginFields),403);
const signedIn=await status(form('login','',{},loginFields),303);
assert.equal(signedIn.headers.get('Location'),base);
const session=cookie(signedIn);
const home=await status(get(base,session),200);
checkFormPage(home);
assert.match(await home.text(),/action="\/davos\/logout"/);
await status(form('logout',session,{Origin:'null'}),403);
await status(get(base+'api/data',session),200);
await status(form('logout',session),303);
await status(get(base+'api/data',session),401);
const prior=await status(login(env.PRIVATE_PAGE_PASSWORD,'/privat/login'),303),priorToken=cookie(prior);
assert.match(await (await get('/privat',priorToken)).text(),/href="\/davos\/"/);
assert.doesNotMatch(await (await get(base,priorToken)).text(),/wa\.me/);
const a=await status(login(env.DAVOS_PASSWORD),303),b=await status(login(env.DAVOS_PASSWORD),303),ta=cookie(a),tb=cookie(b);
assert.notEqual(ta,tb);
assert.match(a.headers.get('set-cookie'),/Path=\/davos\/;.* Secure; HttpOnly;/);
assert.match(await (await get('/privat',ta)).text(),/type="password"/);
const page=await(await get(base,ta)).text();
assert.equal(page.match(/https:\/\/wa.me\/417\d{8}/g).length,4);
assert.match(page,/Hotel Strela/);
assert.match(page,/Obere Strasse 39<br>7270 Davos Platz/);
assert.match(page,/tel:\+41814176590/);
assert.doesNotMatch(page,/Hotel noch offen|Christian meldet uns/);
const map=new URL(page.match(/id="hotelRoute"[^>]*href="([^"]+)"/)[1].replaceAll('&amp;','&'));
assert.equal(map.origin,'https://www.google.com');
assert.equal(map.searchParams.get('destination'),'Hotel Strela, Obere Strasse 39, 7270 Davos Platz, Schweiz');
const hotelPhoto=await status(get(base+'media/hotel.jpg',ta),200);
assert.match(hotelPhoto.headers.get('Cache-Control'),/no-store/);
assert.equal(hotelPhoto.headers.get('Content-Type'),'image/jpeg');
assert.equal(Buffer.from(await hotelPhoto.arrayBuffer()).readUInt16BE(),0xffd8);
assert.match(page,/Spezieller Hintergrund für Christian/);assert.doesNotMatch(page,/__MOBILE|<!--(meta|install|wish-weather|mountains|town-map)-->/);
assert.match(page,/Wellness im Haus mit Sauna, Erlebnisdusche und Ruheraum/);
for(const id of ['forecast-trip','forecast-now','forecast-wish','wish-weather','live-weather','wish-sun','wish-snow','town-map','town-choice','town-route','town-walk']){
 assert.equal(page.split('id="'+id+'"').length,2,id);
}
assert.match(page,/Wetterzentrale Zimmer 11/);
assert.match(page,/Sonderprognose für Christians Geburtstag/);
assert.match(home.headers.get('Content-Security-Policy'),/img-src [^;]*https:\/\/wmts\.geo\.admin\.ch/);
const ui=await(await get(base+'app.js',ta)).text();
new vm.Script(ui);
assert.doesNotMatch(ui,/__PACKING__|\/\* ski-weather \*\//);
assert.match(ui,/function skiDay\(/);
assert.match(ui,/past_days:'1'/);
assert.match(ui,/hourly:'weather_code,temperature_2m,precipitation,snowfall,precipitation_probability,sunshine_duration,wind_speed_10m,wind_gusts_10m'/);
assert.doesNotMatch(ui,/daily:'weather_code/);
assert.match(page,/Wie wird das Skiwetter bewertet/);
assert.match(ui,/"Kulturbeutel","Kleider für den Abend","Badehosen"\]/);
const leaflet=await(await status(get(base+'leaflet.js'),200)).text();
new vm.Script(leaflet);
assert.match(leaflet,/BSD 2-Clause License/);
assert.doesNotMatch(leaflet,/Strela|Jakobshornbahn|Wunschwetter|Badehosen/);
const data=async t=>(await(await status(get(base+'api/data',t),200)).json()).rows;
const add=v=>post('api/add',ta,v);
assert.equal((await data(ta)).length,0);
await status(post('api/add',ta,{kind:'note',text:'attack',person:0},{Origin:'https://bad.example'}),403);
await status(add({kind:'expense',text:'Test',person:2,people:[0,0],cents:900}),400);
await status(add({kind:'plan',text:'Test',day:25,time:'10:00'}),400);
await status(add({kind:'plan',text:'Hütte',place:'Davos',day:27,time:'12:00'}),200);
await status(add({kind:'expense',text:'Test',person:2,people:[0,1,2,3],cents:3001}),200);
await status(add({kind:'note',text:'Hallo',person:2}),200);
await status(add({kind:'spot',text:'Bahnhof'}),200);
await status(add({kind:'spot',text:'Talstation'}),403);
await status(add({kind:'check',person:1,item:5,on:true}),200);
assert.equal((await data(tb)).length,5);
assert.equal((await data(tb)).find(x=>x.id==='spot').text,'Bahnhof');
const photo=new Uint8Array(150);photo.set([255,216,255]);photo.set([255,217],148);
const upload=await status(get(base+'api/upload?person=0',tb,{method:'POST',headers:{'Content-Type':'image/jpeg','X-Davos':'1',Origin:origin},body:photo}),200);
const id=(await upload.json()).id;
const key=base+'api/photo/'+id;
await status(get(key),401);assert.deepEqual(new Uint8Array(await(await status(get(key,ta),200)).arrayBuffer()),photo);
const admin='/privat/davos/';
const manage=(route,params,token=priorToken,headers={})=>get(admin+'api/'+route,token,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Davos-Admin':'1',...headers},body:JSON.stringify(params)});
const adminLogin=await status(get(admin,ta),200);
assert.match(await adminLogin.text(),/privat\/login\?next=davos/);
assert.equal((await status(login(env.PRIVATE_PAGE_PASSWORD,'/privat/login?next=davos'),303)).headers.get('Location'),admin);
assert.match(await (await status(get(admin,priorToken),200)).text(),/Gesamtsicherung/);
for(const path of ['api/state','admin.css','admin.js','archive.js','media/film.mp4','media/hotel.jpg','api/photo/'+id]){
 await status(get(admin+path),401);
 await status(get(admin+path,ta),401);
 await status(get(admin+path,'biberstein_private=1234567890.fake'),401);
 const resp=await status(get(admin+path,priorToken,{method:path==='media/film.mp4'?'HEAD':'GET'}),200);
 assert.match(resp.headers.get('Cache-Control'),/no-store/);
}
const adminState=async()=>await (await status(get(admin+'api/state',priorToken),200)).json();
const initial=await adminState();
assert.equal(initial.rows.length,6);
assert.equal(initial.rows.find(r=>r.kind==='photo').bytes,photo.length);
assert.equal(initial.media.length,hasMedia?8:4);
for(const name of ['film.mp4','poster.webp'])assert.ok(initial.media.some(m=>m.file===name&&m.bytes>0));
assert.doesNotMatch(JSON.stringify(initial),/separate-local-test|davos-local-test|mobiles|dv_sessions|dv_attempts|biberstein_private/);
const denied={photo:false,note:false,expense:false,plan:false,spot:false};
assert.deepEqual(initial.policy,{permissions:denied,revision:0});
const openNote={permissions:{...denied,note:true},revision:0};
await status(manage('rights',openNote,ta),401);
await status(manage('rights',openNote,priorToken,{Origin:'https://foreign.example'}),403);
await status(manage('rights',openNote,priorToken,{'X-Davos-Admin':''}),403);
await status(manage('rights',{permissions:{note:true},revision:0}),400);
await status(manage('rights',{permissions:{...denied,photo:'true'},revision:0}),400);
for(const row of await data(ta)){
 if(row.kind==='check')continue;
 await status(post('api/remove',tb,{id:row.id,stamp:row.stamp,admin:true,person:3,kind:'note'}),403);
}
assert.equal((await data(ta)).length,6);
await status(get(key,tb),200);
await status(manage('rights',openNote),200);
await status(manage('rights',openNote),409);
assert.deepEqual((await (await get(base+'api/data',ta)).json()).permissions,openNote.permissions);
const note=(await data(tb)).find(r=>r.kind==='note');
const img=(await data(tb)).find(r=>r.kind==='photo');
await status(post('api/remove',tb,img),403);
await status(post('api/remove',tb,note),200);
await status(add({kind:'note',person:3,text:'Neu'}),200);
await status(manage('rights',{permissions:denied,revision:1}),200);
const last=(await data(tb)).find(r=>r.kind==='note');
await status(post('api/remove',tb,last),403);
await status(manage('remove',{id:img.id,stamp:img.stamp-1}),409);
await status(get(key,ta),200);
const meeting=(await data(tb)).find(r=>r.kind==='spot');
await status(manage('spot',{...meeting,text:'Talstation'}),200);
assert.equal((await data(ta)).find(r=>r.id==='spot').text,'Talstation');
await status(manage('rights',{permissions:{...denied,spot:true},revision:2}),200);
await status(add({kind:'spot',text:'Bahnhof'}),200);
await status(manage('rights',{permissions:denied,revision:3}),200);
for(const row of await data(ta)){
 if(row.kind==='check')continue;
 await status(manage('remove',{id:row.id,stamp:row.stamp}),200);
}
assert.deepEqual((await adminState()).policy.permissions,denied);
console.log('PASS private administration, protected files, independent permissions, revocation and stale data');
assert.equal((await data(ta)).length,1);await status(get(key,ta),404);
for(const person of [0,1,2,3]){
 await status(add({kind:'check',person,item:12,on:true}),200);
}
await status(add({kind:'check',person:2,item:12,on:false}),200);
const savedChecks=(await data(tb)).filter(row=>row.kind==='check');
assert.equal(savedChecks.find(r=>r.item===5&&r.person===1).on,true);
assert.deepEqual([0,1,2,3].map(p=>savedChecks.find(r=>r.item===12&&r.person===p).on),[true,true,false,true]);
console.log('PASS private weather, map assets, wellness and four independent packing lists');
await status(get(base+'media/film.mp4',ta,{headers:{Range:'bytes=50000000-'}}),416);
if(!hasMedia)assert.doesNotMatch(page,/media\/(tom|christian|roger|evelin)\./);
assert.ok(page.includes('src="/davos/media/film.mp4"'));
assert.ok(page.includes('poster="/davos/media/poster.webp"'));
const publicMovie=readFileSync(new URL('../davos/media/film.mp4',import.meta.url));
assert.equal(publicMovie.toString('ascii',4,8),'ftyp');
assert.ok(publicMovie.indexOf('moov')>0&&publicMovie.indexOf('moov')<publicMovie.indexOf('mdat'));
const film=await status(get(base+'media/film.mp4',ta),200);
assert.equal(film.headers.get('Content-Type'),'video/mp4');
assert.ok(publicMovie.equals(Buffer.from(await film.arrayBuffer())));
for(const [range,start,end] of [['bytes=0-1',0,2],['bytes=195000-210000',195000,210001],['bytes=-500',-500]]){
 const part=await status(get(base+'media/film.mp4',tb,{headers:{Range:range}}),206);
 assert.ok(publicMovie.subarray(start,end).equals(Buffer.from(await part.arrayBuffer())));
}
const save=await status(get(base+'media/film.mp4?download',ta,{method:'HEAD'}),200);
assert.match(save.headers.get('Content-Disposition'),/attachment/);
const cover=await status(get(base+'media/poster.webp',ta),200);
assert.equal(cover.headers.get('Content-Type'),'image/webp');
assert.ok(readFileSync(new URL('../davos/media/poster.webp',import.meta.url)).equals(Buffer.from(await cover.arrayBuffer())));
const contacts=env.DAVOS_MOBILES;
env.DAVOS_MOBILES='[]';
const offlinePage=await(await status(get(base,ta),200)).text();
assert.doesNotMatch(offlinePage,/wa\.me|__MOBILE|class="whats"/);
assert.equal(offlinePage.match(/class="contact"/g).length,4);
env.DAVOS_MOBILES=contacts;
if(mediaKey){
 const digest=b=>createHash('sha256').update(b).digest('hex').slice(0,20);
 for(const file of ['christian.webp','evelin.webp','tom.webp','roger.webp','poster.webp','film.mp4']){
 const res=await status(get(base+'media/'+file,ta),200);
 const bytes=Buffer.from(await res.arrayBuffer());assert.equal(bytes.length,Number(res.headers.get('Content-Length')));
 console.log(file,bytes.length,digest(bytes));
 if(file==='film.mp4'){
  assert.equal(bytes.toString('ascii',4,8),'ftyp');
  for(const [range,left,right] of [['bytes=0-1',0,2],['bytes=190000-204800',190000,204801],['bytes=-500',-500,undefined],['bytes=2000000-',2000000,undefined]]){
   const part=await status(get(base+'media/'+file,tb,{headers:{Range:range}}),206);
   assert.deepEqual(Buffer.from(await part.arrayBuffer()),bytes.subarray(left,right));
  }
  const download=await status(get(base+'media/'+file+'?download',tb,{method:'HEAD'}),200);
  assert.match(download.headers.get('Content-Disposition'),/attachment/);
 }}
}
await status(post('logout',ta),303);await status(get(base+'api/data',ta),401);await status(get(base+'api/data',tb),200);
for(let i=0;i<10;i++)await status(login('wrong'),401);await status(login('wrong'),429);
console.log('PASS Davos: separation, login, app, shared data, uploads, logout, throttling, media protection'+(mediaKey?', decryption + byte ranges':''));
