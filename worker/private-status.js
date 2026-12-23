// A single-purpose Sites tool for one authenticated owner. The caller can
// select a status, never a recipient, text, destination or subscription.
const dvPrivateMessages=Object.freeze({
  no_change:'Keine neue Antwort von Google Play.',
  new_reply:'Neue Rückmeldung von Google Play. Details findest du in ChatGPT.',
  check_failed:'Das Postfach konnte nicht vollständig geprüft werden. Details in ChatGPT.'
});
const dvPrivateToolList=[
  {name:'davos_play_receipt',title:'Privaten Push-Status prüfen',
   description:'Prüft ohne Versand, ob das hinterlegte Handy erreichbar ist und ob der Push-Dienst den letzten Versand angenommen hat. Kein Zugriff auf E-Mails.',
   inputSchema:{type:'object',properties:{},additionalProperties:false},
   annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'davos_play_status',title:'Privaten Google-Play-Status senden',
   description:'Sendet nur einen vorgegebenen Kurzstatus an das hinterlegte Android-Handy des Inhabers. Keine Pinnwand, kein Gruppenversand. Nur nach autorisierter Postfachprüfung verwenden. Pro Prüfintervall einmal.',
   inputSchema:{type:'object',properties:{status:{type:'string',enum:Object.keys(dvPrivateMessages),description:'new_reply für neue Rückmeldung, no_change bei unverändertem Stand, check_failed bei unvollständiger Prüfung.'}},required:['status'],additionalProperties:false},
   annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true}}
];
async function dvPrivateTarget(env){
  if(!dvPushKey(env)||!env.DAVOS_STATUS_DEVICE_HASH||
     !/^[0-9a-f-]{36}$/.test(env.DAVOS_STATUS_CHAT||''))return null;
  const rules=await dvRules(env.DB);
  if(!rules.enabled||!rules.people[3].receive)return null;
  // A name or OS alone is insufficient. Bind the one verified installation.
  const {results}=await env.DB.prepare(
    "SELECT id,created,expires,subscription,endpoint FROM dv_devices WHERE person=3 AND label='Android' AND expires>? AND preview=1 AND subscription IS NOT NULL"
  ).bind(Date.now()).all();
  for(const d of results){
    if(await dvDigest('help17/'+d.id+'/'+d.created)!==env.DAVOS_STATUS_DEVICE_HASH)continue;
    const sub=JSON.parse(d.subscription);
    if(dvPushEndpoint(sub.endpoint)&&d.endpoint===await dvDigest(sub.endpoint))return d;
  }
  return null;
}
async function dvPrivateRun(env,status){
  const db=env.DB,device=await dvPrivateTarget(env),now=Date.now();
  // Swiss checks are due every two hours from 17:46 on 23 December.
  // A 30-minute margin accommodates modest scheduler jitter.
  const slot=Math.floor((now-Date.UTC(2026,11,23,16,16))/7200000);
  const receipt=async()=> {
    const r=await db.prepare('SELECT slot,stamp,outcome FROM dv_private_receipt WHERE id=1').first();
    return {ready:!!device,current:!!r&&r.slot===slot,latest:r?.outcome||'none',
      time:r?new Date(r.stamp).toISOString():null};
  };
  if(!status)return receipt();
  if(!device)return {error:'push_unavailable',ready:false};
  // Fail closed on a timeout. Never retry an ambiguous dispatch or broadcast.
  const claim=await db.prepare("INSERT INTO dv_private_receipt(id,slot,stamp,outcome) VALUES(1,?,?,'reserved') ON CONFLICT(id) DO UPDATE SET slot=excluded.slot, stamp=excluded.stamp, outcome='reserved' WHERE dv_private_receipt.slot<excluded.slot RETURNING slot").bind(slot,now).first();
  if(!claim)return {...await receipt(),repeat:true};
  const stamp=new Intl.DateTimeFormat('de-CH',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Zurich'}).format(now);
  const data={kind:'private-status',id:crypto.randomUUID(),from:'Google Play',
    body:stamp+' · '+dvPrivateMessages[status],chat:env.DAVOS_STATUS_CHAT};
  const accepted=await dvSendPayload(env,device,data,1800);
  await db.prepare('UPDATE dv_private_receipt SET outcome=?,stamp=? WHERE id=1 AND slot=?')
    .bind(accepted?'accepted':'failed',Date.now(),slot).run();
  return {...await receipt(),repeat:false};
}
async function dvPrivateTools(req,env){
  if(req.method!=='POST')return dvResponse('Method not allowed','text/plain',405,{Allow:'POST'});
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return dvJson({error:'JSON required'},415);
  if(Number(req.headers.get('content-length')||0)>32768)return dvJson({error:'Request too large'},413);
  const rpc=await req.json().catch(()=>null);
  const id=typeof rpc?.id==='string'||typeof rpc?.id==='number'?rpc.id:null;
  const ok=result=>dvJson({jsonrpc:'2.0',id,result});
  const fail=(code,message)=>dvJson({jsonrpc:'2.0',id,error:{code,message}});
  if(rpc?.jsonrpc!=='2.0'||typeof rpc.method!=='string')return fail(-32600,'Invalid request');
  const versions=['2026-07-28','2025-11-25','2025-06-18','2025-03-26'];
  const info={name:'davos-private-status',version:'1.0.0'},capabilities={tools:{}};
  if(rpc.method==='server/discover')return ok({supportedVersions:versions,capabilities,serverInfo:info});
  if(rpc.method==='initialize')return ok({protocolVersion:versions.includes(rpc.params?.protocolVersion)?rpc.params.protocolVersion:versions[0],serverInfo:info,capabilities});
  if(rpc.method==='notifications/initialized')return new Response(null,{status:202});
  if(rpc.method==='ping')return ok({});
  if(rpc.method==='tools/list')return ok({tools:dvPrivateToolList});
  if(rpc.method!=='tools/call')return fail(-32601,'Method not found');
  // Sites supplies the verified, scoped identity on authenticated MCP calls.
  // No access through the trip password or a shared browser session.
  const actor=req.headers.get('oai-authenticated-user-id')?.trim();
  const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  // Enable only behind a gateway that supplies and verifies both identity headers.
  if(env.DAVOS_TRUSTED_MCP!=='1'||!env.DAVOS_STATUS_OWNER_HASH||
     id===null||!actor||!email||req.headers.has('origin')||
     await dvDigest('private-push/v1/'+email)!==env.DAVOS_STATUS_OWNER_HASH)return fail(-32003,'Forbidden');
  const name=rpc.params?.name,args=rpc.params?.arguments??{};
  if(!args||typeof args!=='object'||Array.isArray(args))return fail(-32602,'Invalid arguments');
  const read=name==='davos_play_receipt';
  if(!read&&name!=='davos_play_status')return fail(-32602,'Unknown tool');
  if(read?Object.keys(args).length!==0:
    Object.keys(args).length!==1||!Object.hasOwn(args,'status')||typeof args.status!=='string'||!Object.hasOwn(dvPrivateMessages,args.status))return fail(-32602,'Invalid status');
  const answer=(result,isError=false)=>ok({content:[{type:'text',text:JSON.stringify(result)}],isError});
  try{
    const result=await dvPrivateRun(env,read?null:args.status);
    return answer(result,!read&&(!result.current||result.latest!=='accepted'));
  }catch{return answer({error:'status_unknown'},true)}
}
