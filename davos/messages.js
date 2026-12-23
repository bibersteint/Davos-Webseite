// Embedded inside the Davos app so sender selection never follows pack lists.
const dvChat=(()=>{
 const bell=$('#dvBell'),panel=$('#dvBox'),body=$('#dvBody'),form=$('#note'),who=$('#dvAuthor');
 const choices=[
  ['MapPin','Treffpunkt','Wo treffen wir uns?'],
  ['CableCar','Talstation','Ich warte bei der Talstation.'],
  ['Wine','Après-Ski','Zeit für ein Bier! 🍺'],
  ['Utensils','Essen','Wer kommt mit zum Essen?'],
  ['Hotel','Hotel','Ich gehe zurück ins Hotel.'],
  ['BedDouble','Zimmer 11','Houston, wir haben ein Problem! 😂']
 ];
 let state={enabled:false,device:null,seen:{}},active='',working=false,retry=null;
 let target=new URL(location.href).searchParams.get('nachricht')||'';
 try{target=target||sessionStorage.getItem('dv26:pending')||''}catch{}
 const chat=(action,extra={})=>api('chat',{action,...extra});
 const title=$('#dvTitle'),error=$('#dvError');
 const avatar=i=>'<span aria-hidden="true" class="dv-avatar dv-'+i+'">'+names[i][0]+'</span>';
 const readers=n=>state.seen[n.id]||[];
 const unread=n=>!!state.device&&n.person!==state.device.person&&!readers(n).includes(state.device.person);
 const inbox=()=>kind('note').filter(unread);
 const options=()=>'<option value="" disabled selected>Dein Name</option>'+opts(names,-1);
 who.innerHTML=options();
 const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 const needInstall=isIOS&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
 const supported=!!(window.isSecureContext&&navigator.serviceWorker&&window.PushManager&&window.Notification);
 const hasPermission=()=>supported&&Notification.permission==='granted';
 const activePush=()=>state.device?.active&&hasPermission();
 const enabled=()=>state.enabled&&state.publicKey;
 const canSend=()=>enabled()&&state.device?.send!==false;
 const canReceive=()=>enabled()&&state.device?.receive!==false;
 const button=(op,label,cls='')=>'<button type="button" class="'+cls+'" data-op="'+op+'">'+label+'</button>';
 const textErr=e=>e.name==='AbortError'?'Push konnte nicht eingerichtet werden. Prüfe die Benachrichtigungen auf dem Gerät und öffne Davos erneut.':e.name==='NotAllowedError'?'Push ist nicht erlaubt. Prüfe die Mitteilungen in den Einstellungen.':e instanceof TypeError?'Verbindung fehlgeschlagen. Bitte nochmals versuchen.':e.message;
 const noteBtn=(n)=>'<button class="dv-preview" data-open="'+n.id+'">'+avatar(n.person)+'<span><strong>'+names[n.person]+'</strong> · '+esc(n.text)+'</span></button>';
 function renderBadge(){
  const num=inbox().length;
  for(const b of [$('#dvUnread'),$('#noteCount')]){
   b.hidden=!num;b.textContent=num>99?'99+':String(num);
  }
  bell.setAttribute('aria-label','Nachrichten und Push'+(num?', '+num+' ungelesen':''));
  if(navigator.setAppBadge&&hasPermission()){
   try{(num?navigator.setAppBadge(num):navigator.clearAppBadge())?.catch(()=>{})}catch{}
  }
 }
 function refreshForm(){
  const d=state.device;
  if(d)who.value=String(d.person);
  who.disabled=!!d;
  $('#dvAuthorHint').textContent=d?'Auf diesem Gerät schreibst du als '+names[d.person]+'.':'Deine Auswahl gilt auf diesem Gerät auch für Lesebestätigungen.';
  $('#dvSend').disabled=sending||!canSend();
  const self=canSend()&&canReceive()&&d?.active;
  $('#dvSelfRow').hidden=!self;$('#dvSelf').disabled=sending;
  if(!self)$('#dvSelf').checked=false;
  const count=(state.others||0)+Number($('#dvSelf').checked);
  $('#dvReason').textContent=!canSend()?'Push ist pausiert. Die Pinnwand bleibt verfügbar.':count?
    'Push an '+count+(count===1?' Gerät':' Geräte')+' mit aktivem Empfang, auch bei gleichem Namen. Der Beitrag erscheint auf der Pinnwand.':
    'Kein weiteres Gerät empfängt Push.'+(self?' Für einen Test kannst du dieses Gerät einschliessen.':'');
  $('#dvStatus').textContent=d?names[d.person]+' · '+(!canReceive()?'Push pausiert':activePush()?'Push aktiv':'Push aus'):'Deine Nachrichten';
  $('#dvInfo').textContent=d?'Beim Öffnen einer Nachricht sehen die anderen, dass du sie gelesen hast.':'Wähle über die Glocke deinen Namen für Push und Lesebestätigungen.';
 }
 function draw(notes){
  renderBadge();refreshForm();
  $('#notes').innerHTML=notes.map(n=>'<div class="note'+(unread(n)?' dv-new':'')+'"><div class="row"><div class="dv-item">'+avatar(n.person)+'<div><b>'+names[n.person]+'</b><span class="hint">'+stamp(n.stamp)+' Uhr</span></div></div>'+erase(n,'Nachricht')+'</div>'+
   '<button type="button" class="dv-note-text" data-open="'+n.id+'">'+esc(n.text)+'</button>'+
   '<div class="dv-tail"><span class="dv-note-type">'+icon(n.push?'Bell':'Pin')+(n.push?'Gruppen-Push':'Pinnwand')+'</span><button type="button" class="dv-mark" data-open="'+n.id+'">'+
   (unread(n)?'Neu · Öffnen '+icon('ChevronRight'):icon('CheckCheck')+readers(n).length+' von 3 gelesen')+'</button></div></div>').join('')||empty('Noch keine Nachrichten. Wer schreibt zuerst?');
 }
 function show(label,html,id=''){
  active=id;title.textContent=label;body.innerHTML=html;error.hidden=true;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
 }
 function settings(msg='',focusOptions=false){
  if(!ready){toast('Daten werden geladen. Bitte gleich nochmals versuchen.');sync();return}
  const d=state.device,open=inbox();
  let html='';
  if(d&&open.length&&!focusOptions)html+='<div class="dv-inbox"><strong>'+open.length+' ungelesen</strong>'+open.slice(0,3).map(noteBtn).join('')+'</div>';
  html+='<div class="dv-options">'+(msg?'<p role="status" class="dv-detail">'+esc(msg)+'</p>':'');
  if(!d){
   html+='<p>Wer nutzt dieses Gerät? Der Name gilt für Nachrichten, Karte und Lesebestätigungen. Du kannst ihn durch Abmelden des Geräts wechseln.</p>'+
   '<label>Dein Name<select id="dvProfile">'+options()+'</select></label>'+button('join','Gerät einrichten','primary')+
   '<p class="hint">Öffnest du eine Nachricht, sieht die Gruppe deinen Lesestatus. Push erlaubst du im nächsten Schritt.</p>';
  }else{
   html+='<div class="dv-me"><div class="dv-item">'+avatar(d.person)+'<div><strong>'+names[d.person]+'</strong><span class="hint">'+esc(d.label)+' · '+(!canReceive()?'Push pausiert':activePush()?'Push aktiv':'Push aus')+'</span></div></div></div>';
   if(!canReceive())html+='<p>Der Empfang ist zurzeit pausiert. Alle Beiträge stehen auf der Pinnwand.</p>';
   else if(needInstall)html+='<p>Öffne Davos in Safari. Tippe auf «Teilen» und «Zum Home-Bildschirm». Öffne die App über das Gondel-Symbol und aktiviere Push dort.</p>';
   else if(!supported)html+='<p>Dieser Browser unterstützt Push hier nicht. Versuche Chrome auf Android oder die Home-Bildschirm-App auf dem iPhone ab iOS 16.4.</p>';
   else if(Notification.permission==='denied')html+='<p>Benachrichtigungen sind blockiert. Erlaube sie in den Website- oder Mitteilungseinstellungen und öffne Davos erneut.</p>';
   else if(!activePush())html+='<p>Erhalte neue Gruppenmeldungen auch bei geschlossener App. Ohne Vorschau bleibt der Inhalt auf dem Sperrbildschirm verborgen.</p>'+button('enable',icon('Bell')+' Push aktivieren','primary');
   else html+='<label class="dv-choice"><input type="checkbox" id="dvPreview" '+(d.preview?'checked':'')+'>Name und Text als Vorschau anzeigen</label><p class="hint">Die Vorschau kann auch auf dem Sperrbildschirm sichtbar sein.</p>'+button('test','Test an dieses Gerät');
   if(d.active)html+=button('disable','Push ausschalten');
   if(!d.send)html+='<p class="hint">Der Versand an die Gruppe wurde pausiert.</p>';
   html+=button('leave','Gerät abmelden','plain dv-manage');
  }
  html+=button('wall','Zur Pinnwand '+icon('ChevronRight'),'dv-manage')+'</div>';
  show('Nachrichten',html,'settings');
  if(!d&&who.value!=='')$('#dvProfile').value=who.value;
 }
 function receipt(n){
  const seen=readers(n);
  return '<div class="dv-options"><div class="dv-item">'+avatar(n.person)+'<div><strong>'+names[n.person]+'</strong><span class="hint">'+stamp(n.stamp)+' Uhr · '+(n.push?'Gruppen-Push':'Pinnwand')+'</span></div></div>'+
  '<p class="dv-detail">'+esc(n.text)+'</p>'+(n.here?button('pin',icon('MapPin')+' Auf Karte zeigen','primary'):'')+'<h3 class="dv-small">Lesestatus</h3><div>'+names.map((name,i)=>
   '<div class="dv-receipt">'+avatar(i)+'<b>'+name+'</b><span class="hint'+(seen.includes(i)?' read':'')+'">'+(i===n.person?'Absender':seen.includes(i)?icon('CheckCheck')+' Gelesen':'Noch nicht geöffnet')+'</span></div>').join('')+'</div>'+
   (!state.device?button('settings','Name für Lesestatus wählen'):'')+
   '<div class="dv-actions">'+button('wall','Zur Pinnwand')+button('reply',icon('MessageCircle')+' Antworten','primary')+'</div></div>';
 }
 async function openNote(id){
  const n=kind('note').find(n=>n.id===id);
  if(!n){toast('Diese Nachricht ist nicht mehr auf der Pinnwand.');return}
  show('Nachricht',receipt(n),id);
  if(!unread(n)||document.hidden)return;
  try{
   const identity=state.device.person;
   await chat('read',{ids:[id]});
   if(state.device?.person!==identity)return;
   const seen=readers(n);
   if(state.device&&!seen.includes(state.device.person))state.seen[id]=[...seen,state.device.person];
   drawWall();
   if(panel.open&&active===id)body.innerHTML=receipt(n);
   navigator.serviceWorker?.getRegistration('/davos/').then(r=>r?.getNotifications({tag:'davos-'+id})).then(a=>a?.forEach(x=>x.close())).catch(()=>{});
  }catch{if(panel.open&&active===id){error.textContent='Lesestatus konnte nicht gespeichert werden. Bitte erneut öffnen.';error.hidden=false}}
 }
 function goWall(reply=false){
  if(panel.open)panel.close();
  history.replaceState(null,'','#wand');showPage(true);
  requestAnimationFrame(()=>{
   const el=reply?form:$('.dv-feed');
   el.scrollIntoView({block:'start'});
   if(reply)form.elements.text.focus({preventScroll:true});
  });
 }
 function pending(){
  if(panel.open&&active!=='settings'&&!kind('note').some(n=>n.id===active)){
   panel.close();toast('Die Nachricht wurde entfernt.');
  }
  if(!target||document.hidden)return;
  const id=target;target='';
  try{sessionStorage.removeItem('dv26:pending')}catch{}
  history.replaceState(null,'','/davos/#wand');showPage(true);
  if(/^[a-f0-9-]{36}$/.test(id))openNote(id);
 }
 function decode(s){
  return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 }
 async function registration(){
  const reg=await navigator.serviceWorker.getRegistration('/davos/');
  if(!reg||new URL(reg.scope).pathname!=='/davos/'||!reg.active)throw Error('Bitte Davos neu öffnen und Push nochmals aktivieren.');
  return reg;
 }
 async function enable(){
  // iOS requires a user gesture for permission, before making network requests.
  const permit=await Notification.requestPermission();
  if(permit!=='granted')throw Error('Push wurde nicht erlaubt. Die Pinnwand bleibt verfügbar.');
  const r=await registration(),key=decode(state.publicKey);
  let s=await r.pushManager.getSubscription();
  if(s&&s.options?.applicationServerKey&&String(new Uint8Array(s.options.applicationServerKey))!==String(key)){
   await s.unsubscribe();s=null;
  }
  if(!s)s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  await chat('subscribe',{subscription:s.toJSON(),preview:false});
 }
 async function unsubscribe(){
  if(!supported)return;
  try{
   const r=await registration();
   await (await r.pushManager.getSubscription())?.unsubscribe();
   (await r.getNotifications()).forEach(n=>n.close());
  }catch{}
 }
 async function operate(op){
  if(working)return;
  if(op==='pin'){panel.close();group.open(active);return}
  if(op==='wall'||op==='reply'){goWall(op==='reply');return}
  if(op==='settings'){settings('',true);return}
  if(op==='leave'&&!confirm('Dieses Gerät abmelden, Standortfreigaben beenden und Push ausschalten? Die bisherigen Nachrichten bleiben erhalten.'))return;
  working=true;error.hidden=true;
  body.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);
  let msg='';
  try{
   if(op==='join'){
    const v=$('#dvProfile').value;if(!v)throw Error('Bitte wähle deinen Namen.');
    await chat('join',{person:Number(v)});msg='Dein Gerät ist eingerichtet.';
   }else if(op==='enable'){await enable();msg='Push ist eingeschaltet. Sende dir eine Testnachricht.'}
   else if(op==='preview'){await chat('preview',{preview:$('#dvPreview').checked});msg='Vorschau gespeichert.'}
   else if(op==='test'){await chat('test');msg='Der Push-Dienst hat den Test angenommen. Prüfe deine Mitteilungen.'}
   else if(op==='disable'||op==='leave'){
    await chat(op);await unsubscribe();msg=op==='disable'?'Push ist ausgeschaltet.':'Gerät abgemeldet.';
   }
   await sync();
   if(op==='join'&&!state.device)throw Error('Das Gerät konnte nicht zugeordnet werden. Bitte prüfe die Cookies für Davos.');
   if(panel.open&&active==='settings')settings(msg,true);
  }catch(e){
   if(op==='preview'&&$('#dvPreview'))$('#dvPreview').checked=!!state.device?.preview;
   error.textContent=textErr(e);error.hidden=false;
   if(op==='test'){await sync();if(!state.device?.active)settings('Bitte aktiviere Push auf diesem Gerät erneut.',true)}
  }finally{working=false;body.querySelectorAll('button,input,select').forEach(el=>el.disabled=false)}
 }
 $('#dvSelf').onchange=refreshForm;
 bell.onclick=()=>settings();
 $('#dvSettings').onclick=()=>settings('',true);
 body.addEventListener('change',e=>{if(e.target.id==='dvPreview')operate('preview')});
 body.addEventListener('click',e=>{const op=e.target.closest('[data-op]')?.dataset.op;if(op)operate(op)});
 for(const root of [$('#notes'),body])root.addEventListener('click',e=>{
  const id=e.target.closest('[data-open]')?.dataset.open;if(id)openNote(id);
 });
 $('#dvQuick').innerHTML=choices.map(([ic,label],i)=>'<button type="button" data-quick="'+i+'" aria-pressed="false">'+icon(ic)+label+'</button>').join('');
 form.elements.text.oninput=()=>{
  for(const b of $$('#dvQuick button'))b.setAttribute('aria-pressed',String(choices[b.dataset.quick][2]===form.elements.text.value));
  $('#dvSent').hidden=form.querySelector('.error').hidden=true;
 };
 $('#dvQuick').onclick=e=>{
  const b=e.target.closest('[data-quick]');if(!b)return;
  form.elements.text.value=choices[b.dataset.quick][2];form.elements.text.oninput();
 };
 // The first (implicit) submit is always silent. Push requires its own button.
 form.onsubmit=async e=>{
  e.preventDefault();if(sending||working)return;
  const push=e.submitter?.id==='dvSend',text=form.elements.text.value.trim(),i=state.device?.person??(who.value===''?-1:Number(who.value));
  const err=form.querySelector('.error'),out=$('#dvSent');
  out.hidden=err.hidden=true;
  if(i<0||!text){err.textContent='Bitte gib deinen Namen und eine Nachricht an.';err.hidden=false;return}
  if(push&&!canSend()){settings();return}
  busy(form,true);$('#dvSelf').disabled=who.disabled=form.elements.text.disabled=true;
  try{
   if(!state.device){
     await chat('join',{person:i});
     await sync();
     if(state.device?.person!==i)throw Error('Das Gerät konnte nicht zugeordnet werden. Bitte prüfe die Cookies für Davos.');
   }
   const payload={kind:'note',person:i,text};
   if(push){
    if(!retry||retry.text!==text||retry.person!==i)retry={text,person:i,id:crypto.randomUUID()};
    Object.assign(payload,{push:true,requestId:retry.id,self:$('#dvSelf').checked});
   }
   const r=await api('add',payload);retry=null;
   $('#dvSelf').checked=false;form.elements.text.value='';form.elements.text.oninput();
   const msg=!push?'Auf der Pinnwand geteilt.':r.repeat?'Bereits gespeichert. Kein zweiter Versand.':r.uncertain?'Gespeichert. Push-Status unklar.':!r.targets?'Gespeichert. Keine anderen Geräte mit aktivem Push.':
    'Gespeichert. Push-Dienst hat '+r.accepted+' von '+r.targets+' Meldungen angenommen.';
   toast(msg);out.textContent=msg;out.hidden=false;
  }catch(e){err.textContent=textErr(e);err.hidden=false}
  finally{busy(form,false);form.elements.text.disabled=false;await sync();refreshForm()}
 };
 navigator.serviceWorker?.addEventListener('message',e=>{
  if(e.data?.type==='dv-open'){
   target=e.data.id;if(!target)goWall();else try{sessionStorage.setItem('dv26:pending',target)}catch{}
   sync();
  }else if(e.data?.type==='dv-update'&&!document.hidden)sync();
 });
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){if(target)pending();sync()}
 });
 // Keep status current when viewing the wall, without marking background messages as read.
 setInterval(()=>{if(!document.hidden&&!sending&&!working&&(location.hash==='#wand'||panel.open))sync()},12000);
 return {draw,pending,settings,get:()=>state,update(next){
  if(!next||JSON.stringify(next)===JSON.stringify(state))return false;
  if(state.device&&!next.device)who.value='';
  state=next;
  if(panel.open&&active!=='settings'){
    const n=kind('note').find(a=>a.id===active);
    if(n)body.innerHTML=receipt(n);
  }
  return true;
 }};
})();
