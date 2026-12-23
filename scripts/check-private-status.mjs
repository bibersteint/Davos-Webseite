import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {stores} from './davos-dev-store.mjs';
import worker from '../dist/server/index.js';

const call=(method,params,headers={})=>new Request('https://example.test/mcp',{
  method:'POST',headers:{'content-type':'application/json',...headers},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
const env=stores();
const list=await (await worker.fetch(call('tools/list',{}),env)).json();
assert.deepEqual(list.result.tools.map(t=>t.name),['davos_play_receipt','davos_play_status']);
const who={'oai-authenticated-user-id':'user','oai-authenticated-user-email':'owner@example.test'};
const arg={name:'davos_play_status',arguments:{status:'new_reply'}};
for(const a of [{},who,{'cookie':'dv_trip=x'}, {...who,Origin:'https://example.test'}]){
  const denied=await (await worker.fetch(call('tools/call',arg,a),env)).json();
  assert.equal(denied.error.code,-32003);
}
const code=readFileSync('worker/private-status.js','utf8');
let now=Date.UTC(2026,11,23,16,46);
class Clock extends Date {static now(){return now}}
async function test(state){
  const e={...stores(),DAVOS_TRUSTED_MCP:'1',DAVOS_STATUS_OWNER_HASH:'test-key',
   DAVOS_STATUS_DEVICE_HASH:'test-key',DAVOS_STATUS_CHAT:'00000000-0000-4000-8000-000000000001'},db=e.DB,sent=[];
  const f=vm.runInNewContext(code+'\ndvPrivateTools',{
    Response,crypto,Intl,Date:Clock,dvJson:(v,s)=>Response.json(v,{status:s||200}),
    dvPushKey:()=>state!=='nokey',dvRules:async()=>({enabled:state!=='paused',people:[{},{},{},{receive:state!=='disabled'}]}),
    dvPushEndpoint:()=>true,dvDigest:async s=>['help17/exact/5','private-push/v1/owner@example.test'].includes(s)?'test-key':s,
    dvSendPayload:async(env,row,payload,ttl)=>{sent.push([row.id,payload,ttl]);return state!=='failed'}
  });
  for(const [id,p,os] of [['laptop',3,'Windows'],['another',3,'Android'],['other',1,'Android'],['exact',state==='changed'?2:3,'Android']]){
    const sub=JSON.stringify({endpoint:id});
    await db.prepare('INSERT INTO dv_devices(id,fingerprint,person,label,created,expires,subscription,endpoint,preview) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(id,id,p,os,5,now+(state==='expired'?-1:86400000),state==='unsubscribed'?null:sub,state==='mismatch'?'other-'+id:id,state==='hidden'?0:1).run();
  }
  const run=async(params=arg,headers=who)=> (await f(call('tools/call',params,headers),e)).json();
  const read=async()=>JSON.parse((await run({name:'davos_play_receipt',arguments:{}})).result.content[0].text);
  for(const v of [{status:'new_reply',recipient:'all'}, {body:'private'}, {status:'__proto__'}, {status:['new_reply']}, {}])
    assert.equal((await run({...arg,arguments:v})).error.code,-32602);
  assert.equal((await run(arg,{...who,origin:'https://example.test'})).error.code,-32003);
  const ready=['active','failed'].includes(state);
  assert.equal((await read()).ready,ready);
  assert.equal(sent.length,0);
  await Promise.all([run(),run(),run()]);
  assert.equal(sent.length,ready?1:0);
  if(ready){
    assert.equal(sent[0][0],'exact');assert.match(sent[0][1].body,/17:46 · Neue Rückmeldung/);
    assert.equal(sent[0][2],1800);
    assert.equal((await read()).latest,state==='active'?'accepted':'failed');
    const receipt=await db.prepare('SELECT * FROM dv_private_receipt').first();
    assert.deepEqual(Object.keys(receipt),['id','slot','stamp','outcome']);
  }
  if(state==='active'){
    const initial=now;
    for(const [s,pattern] of [['no_change',/Keine neue/],['check_failed',/nicht vollständig/]]){
      now+=7200000;
      assert.equal((await read()).current,false);
      await run({...arg,arguments:{status:s}});
      assert.match(sent.at(-1)[1].body,pattern);
    }
    assert.equal(sent.length,3);now=initial;
    const handlers={},opened=[],notes=[];
    const self={addEventListener:(k,h)=>handlers[k]=h,location:{origin:'https://example.test'},
      clients:{openWindow:url=>opened.push(url),matchAll:()=>{throw Error('group event')}},
      registration:{showNotification:(title,opt)=>notes.push(opt)}};
    vm.runInNewContext(readFileSync('davos/sw.js','utf8'),{self,URL});
    let completion;const waitUntil=p=>completion=p;
    handlers.push({data:{json:()=>sent[0][1]},waitUntil});await completion;
    assert.equal(notes[0].tag,'davos-private-status');
    handlers.notificationclick({notification:{data:notes[0].data,close(){}},waitUntil});await completion;
    assert.equal(opened[0],'https://chatgpt.com/c/'+sent[0][1].chat);
  }
  assert.equal((await db.prepare('SELECT count(*) AS n FROM dv_entries').first()).n,0);
}
for(const state of ['active','failed','changed','nokey','paused','disabled','expired','unsubscribed','mismatch','hidden'])await test(state);
console.log('PASS owner restriction, fixed device, status allowlist, no group events, deduplication, receipt, next slots and chat link');
