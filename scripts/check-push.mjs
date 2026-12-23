import assert from 'node:assert/strict';
import {stores} from './davos-dev-store.mjs';
import worker from '../dist/server/index.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createPublicKey,verify} from 'node:crypto';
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
const root=await cookie(call('/privat/login','',new URLSearchParams({password:env.PRIVATE_PAGE_PASSWORD})),303);
const manage=(v,who=root)=>call('/privat/davos/api/chat',who,v);
const admin=async()=> (await json(call('/privat/davos/api/state',root))).chat;
const data=who=>json(call('/davos/api/data',who));
const chat=(who,action,v={})=>call('/davos/api/chat',who,{action,...v});
const join=async i=>{
 const c=await login(),device=await cookie(chat(c,'join',{person:i}),200);
 return c+'; '+device;
};
const clientKeys=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const keys={p256dh:Buffer.from(await crypto.subtle.exportKey('raw',clientKeys.publicKey)).toString('base64url'),auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')};
const sub=async(who,endpoint,preview=false,status=200)=>expect(chat(who,'subscribe',{subscription:{endpoint,keys},preview}),status);
const post=(who,person,o={})=>call('/davos/api/add',who,{person,text:'Heute um 8 im Hotel 🚠',kind:'note',push:true,requestId:crypto.randomUUID(),...o});
const dispatch=[],mock=new Map();
globalThis.fetch=async (url,init)=>{
 const {headers:h,body}=init;
 dispatch.push({url,h,body,mode:init.redirect});
 return new Response(null,{status:mock.get(url)||201});
};
const google='https://fcm.googleapis.com/fcm/send/abc';
const apple='https://web.push.apple.com/xyz',firefox='https://updates.push.services.mozilla.com/wpush/v2/p';
const [a,b,c,t]=await Promise.all([0,1,2,3].map(join));
await expect(chat('','join',{person:1}),401);
await expect(manage({action:'rule',person:-1,key:'send',enabled:false},a),401);
await expect(chat(t,'join',{person:2}),409);
await expect(call('/davos/api/chat',a,{action:'disable'},'https://other.example'),403);
await sub(a,'https://example.com/message',false,400);
await sub(a,'https://web.push.apple.com.example.org/test',false,400);
await sub(a,google);await sub(b,apple,true);await sub(c,firefox);await sub(t,google+'2');
await expect(post(t,1),409);await expect(post(await login(),3),403);
const regular=await json(post(t,3,{push:false}));assert.equal(dispatch.length,0);
const id=crypto.randomUUID(),msg=await json(post(t,3,{requestId:id}));
assert.deepEqual(msg,{ok:true,id,accepted:3,targets:3});
assert.equal((await json(post(t,3,{requestId:id}))).repeat,true);
assert.equal(dispatch.length,3);
assert(!dispatch.some(r=>r.url===google+'2'));
for(const {url,h,body,mode} of dispatch){
 assert.equal(mode,'error');assert.equal(h['content-encoding'],'aes128gcm');assert.equal(body.byteLength,4096);
 assert(!Buffer.from(body).includes(Buffer.from('Hotel')));
 const [,jwt,pub]=h.authorization.match(/^vapid t=([^,]+), k=(.*)$/);
 assert.equal(pub,env.DAVOS_VAPID_PUBLIC);
 const [head,claims,sig]=jwt.split('.');
 assert.equal(JSON.parse(Buffer.from(claims,'base64url')).aud,new URL(url).origin);
 assert(verify('sha256',Buffer.from(head+'.'+claims),{key:createPublicKey({key:await crypto.subtle.exportKey('jwk',kp.publicKey),format:'jwk'}),dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')));
}
console.log('PASS signed Web Push to 3 devices, no self-push, idempotency, private routes, ordinary posts silent');
const snap=await data(b);assert.equal(snap.chat.device.preview,true);
assert(!(JSON.stringify(snap)+JSON.stringify(await admin())).includes(keys.auth));
assert.equal((await admin()).devices.length,4);
assert.deepEqual(snap.chat.seen,{});
await expect(chat(a,'read',{ids:[id,id,regular.id],person:3}));await expect(chat(t,'read',{ids:[id]}));
assert.deepEqual((await data(t)).chat.seen[id],[0]);
await expect(chat(b,'preview',{preview:false}));
assert.equal((await data(b)).chat.device.preview,false);
const rule=(person,key,enabled)=>json(manage({action:'rule',person,key,enabled}));
await rule(1,'receive',false);await rule(3,'send',false);
await expect(post(t,3),403);await rule(3,'send',true);
await rule(-1,'send',false);await expect(post(t,3),403);await expect(chat(a,'test'),403);
await expect(post(a,0,{push:false}));await rule(-1,'send',true);
mock.set(firefox,410);
const partial=await json(post(t,3));assert.equal(partial.targets,2);assert.equal(partial.accepted,1);
assert.equal((await data(c)).chat.device.active,false);
const phone=(await admin()).devices.find(d=>d.person===0);
await expect(manage({action:'test',id:phone.id}));assert.equal(dispatch.at(-1).url,google);
await expect(manage({action:'remove',id:phone.id}));
assert.equal((await data(a)).chat.device,null);
await expect(post(a,0),403);
await expect(chat(t,'disable'));assert.equal((await data(t)).chat.device.active,false);
await expect(chat(b,'leave'));assert.equal((await data(b)).chat.device,null);
const row=(await data(t)).rows.find(n=>n.id===id);
await expect(call('/davos/api/remove',t,row),403);
await expect(call('/privat/davos/api/remove',root,row));
assert.equal((await data(t)).chat.seen[id],undefined);
await expect(call('/davos/logout',t,{}),303);
assert.equal((await admin()).devices.some(d=>d.person===3),false);
console.log('PASS sender/receiver permissions, read per person, global pause, admin test, expiry, partial failure, deletion and logout');
const handlers={},shown=[],opens=[];
const sw={location:{origin:site},addEventListener:(k,f)=>handlers[k]=f,registration:{showNotification:(title,init)=>shown.push([title,init])},clients:{matchAll:async()=>[],openWindow:u=>opens.push(u)}};
vm.runInNewContext(readFileSync('davos/sw.js','utf8'),{self:sw,URL});
let done;const waitUntil=p=>done=p;
for(const payload of [{id},{id,from:'Tom',body:'Unsere Nachricht'},{test:true}]){
 handlers.push({data:{json:()=>payload},waitUntil});await done;
}
assert(!JSON.stringify(shown[0]).includes('Tom'));assert(!JSON.stringify(shown[0]).includes('Unsere Nachricht'));
assert.equal(shown[1][1].body,'Unsere Nachricht');assert.match(shown[2][0],/Test/);
handlers.notificationclick({notification:{close(){},data:{id}},waitUntil});await done;
assert.equal(opens[0],'/davos/?nachricht='+id+'#wand');
console.log('PASS notification privacy, test, tap to message');
