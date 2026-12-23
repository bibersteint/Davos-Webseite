import assert from 'node:assert/strict';
import {stores} from './davos-dev-store.mjs';
import worker from '../dist/server/index.js';
const site='https://biberstein-it.com';
const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const env={...stores(),DAVOS_PASSWORD:'test-group',DAVOS_MOBILES:JSON.stringify([1,2,3,4].map(n=>'4176000000'+n)),DAVOS_MEDIA_KEY:'test',PRIVATE_PAGE_PASSWORD:'test-private',
 DAVOS_VAPID_PUBLIC:Buffer.from(await crypto.subtle.exportKey('raw',kp.publicKey)).toString('base64url'),
 DAVOS_VAPID_PRIVATE:(await crypto.subtle.exportKey('jwk',kp.privateKey)).d};
const call=(path,cookie,body,origin=site)=>worker.fetch(new Request(site+path,{method:body?'POST':'GET',
 headers:{cookie,origin,'Content-Type':body instanceof URLSearchParams?'application/x-www-form-urlencoded':'application/json','X-Davos':'1','X-Davos-Admin':'1'},
 body:body instanceof URLSearchParams?body:JSON.stringify(body)}),env);
const expect=async(q,n=200)=>{const r=await q;if(r.status!==n)throw Error('Expected '+n+', got '+r.status+': '+(await r.text()).slice(0,90));return r};
const json=async q=>(await expect(q)).json();
const cookie=async(q,code)=>(await expect(q,code)).headers.get('set-cookie').split(';')[0];
const login=()=>cookie(call('/davos/login','',new URLSearchParams({password:env.DAVOS_PASSWORD})),303);
import {readFile} from 'node:fs/promises';
globalThis.fetch=async()=>{throw Error('unexpected call')};
const session=await login(),path='/davos/hilfe/',movie=path+'demo.mp4';
await expect(call(movie,''),401);
const home=await (await expect(call('/davos/',session))).text();
const app=await (await expect(call('/davos/app.js',session))).text();
new Function(app);
for(const key of ['guide-button','guide-intro','guide','guide-movie','guide-watch','guide-topics'])assert.ok(home.includes('id="'+key+'"'));
assert.ok(!home.includes('/davos/hilfe/demo.mp4'));
assert.ok(app.includes('/davos/hilfe/demo.mp4')&&app.includes('dv26:guide-pending'));
assert.ok(!app.includes('/* help guide */'));
import {existsSync} from 'node:fs';
if(existsSync(new URL('../davos/help/demo.mp4',import.meta.url))){
const data=await readFile(new URL('../davos/help/demo.mp4',import.meta.url));
assert.ok(data.indexOf('moov')<data.indexOf('mdat'));
const load=(method,extras={})=>worker.fetch(new Request(site+movie,{method,headers:{cookie:session,...extras}}),env);
const head=await expect(load('HEAD'));
assert.equal(head.headers.get('Content-Type'),'video/mp4');
assert.equal(Number(head.headers.get('Content-Length')),data.length);assert.equal(head.body,null);
for(const [a,b,range] of [[0,1,'bytes=0-1'],[195000,198000,'bytes=195000-198000'],[data.length-33,data.length-1,'bytes=-33'],[data.length-257,data.length-1,'bytes='+(data.length-257)+'-']]){
 const r=await expect(load('GET',{Range:range}),206);
 assert.equal(r.headers.get('Content-Range'),'bytes '+a+'-'+b+'/'+data.length);
 assert.ok(data.subarray(a,b+1).equals(Buffer.from(await r.arrayBuffer())));
}
for(const Range of ['bytes=3-2','bytes=0-2,4-5','bytes='+data.length+'-','bytes=-0'])await expect(load('GET',{Range}),416);
const video=await expect(load('GET'));
assert.match(video.headers.get('cache-control'),/no-store/);
assert.ok(data.equals(Buffer.from(await video.arrayBuffer())));
}else{
 await expect(call(movie,session),404);
 assert.ok(home.includes('https://biberstein-it.com/davos/#hilfe'));
}
for(const id of ['install','bell','wall','share','friends','photos','money','pack','wish']){
 const filename=id+'.webp';
 await expect(call(path+filename,''),401);
 const r=await expect(call(path+filename,session));
 assert.equal(r.headers.get('Content-Type'),'image/webp');
 assert.ok(Buffer.from(await r.arrayBuffer()).equals(await readFile(new URL('../davos/help/images/'+filename,import.meta.url))));
 assert.ok(app.includes("['"+id+"',"));
}
for(const p of ['hilfe/film.mp4','media/demo.mp4','hilfe/__proto__','hilfe/unknown.webp','hilfe/demo.mp4/test'])await expect(call('/davos/'+p,session),404);
await expect(call('/davos/logout',session,{}),303);
await expect(call(movie,session),401);
console.log('Davos guide verified. Nine images, media access, logout.');
