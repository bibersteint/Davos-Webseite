/*! Lucide icons. See /davos/LICENSE-lucide */
import {archive,workbook,fileName,escape as esc,money,names,dateLabel} from './archive.js';
const icons=__ICONS__;
const icon=n=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[n]||'')+'</svg>';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const groups={photo:['Fotos','Foto','Images'],note:['Pinnwand','Nachricht','MessageSquareText'],expense:['Ausgaben','Ausgabe','Wallet'],plan:['Termine','Termin','CalendarDays'],spot:['Treffpunkt','Treffpunkt','MapPin']};
const kinds=Object.keys(groups);
const dialog=$('#dialog'),panel=$('#body');
let state,busy=false,changed=false,selected='photo',page=0,controller,invalid=false;
const pageSize=12,rows=k=>state.rows.filter(r=>r.kind===k);
const bytes=n=>{
 if(n==null)return 'Unbekannt';
 const u=n>=1e9?3:n>=1e6?2:n>=1e3?1:0;
 return (n/(1000**u)).toLocaleString('de-CH',{maximumFractionDigits:u?2:0})+' '+['B','KB','MB','GB'][u];
};
function notice(msg='',error=false){
 const el=$('#notice');el.textContent=msg;el.hidden=!msg;el.className=error?'error':'';
 if(invalid){
   const link=document.createElement('a');link.textContent='Neu anmelden';link.href='/privat/davos/';
   el.append(' ',link);
 }
 if(error)el.scrollIntoView({block:'nearest'});
}
function syncButtons(){
 const locked=busy||invalid||!state;
 $('#refresh').disabled=busy||invalid;
 $('fieldset').disabled=locked;
 $('#apply').disabled=locked||!changed;
 all('[data-dl]').forEach(b=>b.disabled=locked||(b.dataset.dl==='album'&&!rows('photo').length));
 all('#items button').forEach(b=>b.disabled=locked);
 all('#pushAdmin button,#pushAdmin input').forEach(b=>b.disabled=locked||b.dataset.locked==='1');
}
function lock(value){busy=value;syncButtons()}
function fail(e){
 if(e.name==='AbortError'){notice('Download abgebrochen.');return}
 if(e.status===401){invalid=true;state=null;$('#pushPeople').replaceChildren();$('#items').replaceChildren();$('#tabs').replaceChildren();$('#controls').replaceChildren();syncButtons()}
 notice(e instanceof TypeError?'Verbindung unterbrochen. Bitte versuche es nochmals.':e.message,true);
}
async function request(path,body,signal,file=false){
 const post=body!==undefined;
 const res=await fetch(path,{method:post?'POST':'GET',cache:'no-store',credentials:'same-origin',signal,redirect:'error',
   ...(post?{headers:{'X-Davos-Admin':'1','Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 if(!res.ok){
   const msg=await res.json().catch(()=>({}));
   throw Object.assign(Error(msg.error||'Datei oder Eintrag nicht verfügbar. Bitte aktualisieren.'),{status:res.status});
 }
 if(file){
   if(!/^(image\/(jpeg|webp)|video\/mp4)\b/.test(res.headers.get('content-type')||''))throw Error('Die Datei hat ein unerwartetes Format.');
   return res.blob();
 }
 return res.json();
}
function show(title,html){
 $('#dialogTitle').textContent=title;panel.innerHTML=html;
 if(!dialog.open)dialog.showModal();
}
$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>panel.replaceChildren();
$('#about').onclick=()=>show('Was wird gemessen?',
 '<p><b>Fotoalbum</b><br>Die App zählt die gespeicherten JPEG-Dateien in Cloudflare R2. Maximal 300 Fotos mit jeweils bis zu 4,8 MB sind möglich. Die Originale bleiben auf den Geräten.</p>'+
 '<p><b>Reiseeinträge</b><br>Grösse der gemeinsamen Daten als JSON, einschliesslich der Fotoverweise. Der Wert entspricht nicht der abgerechneten Datenbankgrösse.</p>'+
 '<p><b>Feste Medien</b><br>Hierzu zählen das Hotelbild, das Panorama und allfällige separat hinterlegte Dateien.</p>'+
 '<p>Die Gesamtsicherung enthält alle diese Inhalte, die Gruppenrechte und die Reiseseite als Offline-Album. Passwörter, Anmeldedaten und private Telefonnummern bleiben ausgenommen.</p>');
function renderStats(){
 const photos=rows('photo'),missing=photos.filter(p=>p.bytes==null).length;
 const size=state.storageOK&&!missing?photos.reduce((a,p)=>a+p.bytes,0):null;
 $('#albumSize').textContent=bytes(size);
 $('#quota').value=photos.length;
 $('#count').textContent=photos.length+' von 300 Fotos'+(!state.storageOK?' · Grösse zurzeit nicht abrufbar':missing?' · Fehlende Dateien: '+missing:'');
 $('#albumHint').textContent=photos.length?photos.length+(photos.length===1?' Foto':' Fotos')+' als ZIP'+(size?' · '+bytes(size):''):'Noch keine Fotos im Album';
 $('#dataSize').textContent=bytes(state.bytes);
 $('#mediaSize').textContent=bytes(state.media.reduce((a,m)=>a+m.bytes,0));
 $('#stamp').textContent='Stand '+new Intl.DateTimeFormat('de-CH',{timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit'}).format(state.created)+' Uhr';
}
function renderRights(){
 const p=state.policy.permissions,allowed=kinds.filter(k=>p[k]).length;
 $('#accessSummary').textContent=allowed?('Die Gruppe darf in '+allowed+' von 5 Bereichen löschen.'):'Aktuell darfst nur du löschen.';
 $('#controls').innerHTML=kinds.map(k=>'<label>'+icon(groups[k][2])+groups[k][0]+'<select aria-label="Löschrecht für '+groups[k][0]+'" name="'+k+'"><option value="owner">Nur ich</option><option value="group"'+(p[k]?' selected':'')+'>Gruppe</option></select></label>').join('');
 reflectRights();
}
function chosen(){return Object.fromEntries(all('#controls select').map(el=>[el.name,el.value==='group']))}
function reflectRights(){
 const v=chosen();
 all('#controls select').forEach(el=>el.classList.toggle('shared',v[el.name]));
 changed=kinds.some(k=>v[k]!==state.policy.permissions[k]);
 $('#rightsStatus').textContent=changed?'Änderungen noch nicht gespeichert.':'';
 syncButtons();
}
$('#controls').onchange=reflectRights;
$('#restrict').onclick=()=>{all('#controls select').forEach(el=>el.value='owner');reflectRights()};
$('#rights').onsubmit=async e=>{
 e.preventDefault();
 if(!changed||busy)return;
 const permissions=chosen();
 const newly=kinds.filter(k=>permissions[k]&&!state.policy.permissions[k]);
 if(newly.length&&!confirm('Löschrecht für die ganze Gruppe freigeben?\n\n'+newly.map(k=>groups[k][0]).join(', ')+'\n\nAlle mit dem Davos-Passwort dürfen dort auch fremde Einträge löschen.'))return;
 lock(true);notice();
 try{
   state.policy=await request('api/rights',{permissions,revision:state.policy.revision});
   renderRights();$('#rightsStatus').textContent='Löschrechte gespeichert.';
 }catch(err){fail(err)}finally{lock(false)}
};
function describe(r){
 if(r.kind==='photo')return ['Foto von '+names[r.person],dateLabel(r.stamp)+' · '+bytes(r.bytes)];
 if(r.kind==='note')return [r.text,names[r.person]+' · '+dateLabel(r.stamp)];
 if(r.kind==='expense')return [r.text+' · '+money(r.cents),names[r.person]+' für '+r.people.map(p=>names[p]).join(', ')];
 if(r.kind==='plan')return [r.text,r.day+'. Dezember · '+r.time+' Uhr'+(r.place?' · '+r.place:'')];
 return [r.text,r.when||'Ohne Zeitangabe'];
}
function drawList(){
 const count=k=>rows(k).length;
 $('#tabs').innerHTML=kinds.map(k=>'<button data-tab="'+k+'" aria-pressed="'+(k===selected)+'">'+groups[k][0]+' <b>'+count(k)+'</b></button>').join('');
 const list=rows(selected),max=Math.max(1,Math.ceil(list.length/pageSize)),photos=selected==='photo';
 page=Math.min(page,max-1);
 $('#number').textContent=list.length+(list.length===1?' Eintrag':' Einträge');
 const items=$('#items');items.className=photos&&list.length?'album':'';
 items.innerHTML=list.slice(page*pageSize,(page+1)*pageSize).map(r=>{
   const [desc,sub]=describe(r);
   const del='<button data-delete="'+r.id+'" class="delete" aria-label="'+groups[selected][1]+' löschen" title="Löschen">'+icon('Trash2')+'</button>';
   if(photos)return '<article class="photo"><button class="thumb" data-view="'+r.id+'"><img loading="lazy" src="api/photo/'+r.id+'" alt="'+esc(desc)+'"></button><div class="row"><div><strong>'+names[r.person]+'</strong><small>'+esc(sub)+'</small></div>'+del+'</div></article>';
   return '<article class="entry"><div><p>'+esc(desc)+'</p><small>'+esc(sub)+'</small></div><div class="entry-buttons">'+(r.kind==='spot'?'<button data-edit="spot">Ändern</button>':'')+del+'</div></article>';
 }).join('')||'<div class="blank">'+icon(groups[selected][2])+'<p>'+({photo:'Noch keine Fotos im Album.',note:'Noch keine Nachrichten auf der Pinnwand.',expense:'Noch keine Ausgaben erfasst.',plan:'Noch keine eigenen Termine eingetragen.',spot:'Noch kein Treffpunkt vereinbart.'})[selected]+'</p></div>';
 $('#pages').hidden=max===1;$('#prev').disabled=page===0;$('#next').disabled=page+1===max;
 $('#position').textContent=(page+1)+' von '+max;syncButtons();
}
$('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;selected=b.dataset.tab;page=0;drawList()};
$('#prev').onclick=()=>{if(page>0)page--;drawList()};
$('#next').onclick=()=>{page++;drawList()};
function renderPush(){
 const c=state.chat;if(!c)return;
 const enabled=c.configured&&c.enabled;
 $('#pushSwitch').textContent=c.enabled?'Push pausieren':'Push einschalten';
 $('#pushSwitch').setAttribute('aria-pressed',String(c.enabled));
 const registered=c.devices.filter(d=>d.active&&c.people[d.person].receive).length;
 $('#pushSummary').textContent=(!c.configured?'Push noch nicht verfügbar':enabled?'Aktiv':'Pausiert')+' · '+registered+' von '+c.devices.length+' Geräten für Push eingerichtet';
 const toggle=(p,k,on,title)=>'<label><input type="checkbox" data-person="'+p+'" data-rule="'+k+'" '+(on?'checked':'')+' aria-label="'+names[p]+' · '+title+'">'+title+'</label>';
 const date=n=>new Intl.DateTimeFormat('de-CH',{timeZone:'Europe/Zurich',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(n);
 $('#pushPeople').innerHTML=c.people.map((p,i)=>{
  const devices=c.devices.filter(d=>d.person===i);
  return '<div class="dv-admin-person"><div class="dv-admin-id"><h3>'+names[i]+'</h3>'+toggle(i,'send',p.send,'Senden')+toggle(i,'receive',p.receive,'Empfangen')+'</div>'+
  (devices.map(d=>'<div class="dv-admin-device"><div>'+icon('Smartphone')+' <b>'+esc(d.label)+'</b> · '+(d.active?(enabled&&p.receive?'Push aktiv':'Pausiert'):'Ohne Push')+'<div class="hint">Seit '+date(d.created)+' Uhr</div></div>'+
  '<div class="dv-admin-actions"><button type="button" data-test="'+d.id+'" data-locked="'+(enabled&&p.receive&&d.active?'0':'1')+'">'+icon('Bell')+' Test</button><button type="button" data-forget="'+d.id+'">Entfernen</button></div></div>').join('')||'<p class="hint">Noch kein Gerät eingerichtet.</p>')+'</div>';
 }).join('');
}
async function pushChange(action){
 if(busy||!state)return;
 const result=$('#pushResult');
 result.hidden=false;result.className='hint';result.textContent='Bitte warten …';
 lock(true);
 try{
  const r=await request('api/chat',action);
  if(action.action==='test')result.textContent='Der Push-Dienst hat den Test angenommen. Prüfe die Mitteilung auf dem ausgewählten Gerät.';
  else{state.chat=r;renderPush();result.textContent=action.action==='remove'?'Gerät entfernt. Eine erneute Einrichtung ist über die Glocke möglich.':'Einstellung gespeichert.'}
 }catch(e){
  if(e.status===401)fail(e);
  result.className='error';result.textContent=e.message;
  if(state){try{state.chat=(await request('api/state')).chat}catch{}renderPush()}
 }finally{lock(false)}
}
$('#pushPeople').onchange=e=>{
 const x=e.target;
 if(x.dataset.rule)pushChange({action:'rule',person:+x.dataset.person,key:x.dataset.rule,enabled:x.checked});
};
$('#pushPeople').onclick=e=>{
 const b=e.target.closest('button');if(!b||busy)return;
 const id=b.dataset.test||b.dataset.forget,d=state.chat.devices.find(x=>x.id===id);if(!d)return;
 const subject=names[d.person]+' ('+d.label+')';
 if(b.dataset.test&&confirm('Eine Testnachricht an '+subject+' senden?'))pushChange({action:'test',id});
 if(b.dataset.forget&&confirm('Gerät von '+subject+' entfernen? Die Pinnwand bleibt erhalten.'))pushChange({action:'remove',id});
};
$('#pushSwitch').onclick=()=>pushChange({action:'rule',person:-1,key:'send',enabled:!state.chat.enabled});
function acceptUpdate(fresh,reset){
 state=fresh;renderPush();renderStats();if(reset||!changed)renderRights();drawList();
}
async function refresh(){
 if(busy||(changed&&!confirm('Ungespeicherte Löschrechte verwerfen und Daten neu laden?')))return;
 lock(true);notice();
 try{acceptUpdate(await request('api/state'),true)}
 catch(err){$('#stamp').textContent='Aktualisierung fehlgeschlagen';fail(err)}
 finally{lock(false)}
}
$('#refresh').onclick=refresh;
async function modify(route,data,msg){
 if(busy)return;
 lock(true);dialog.close();notice();
 let saved=false;
 try{
   await request('api/'+route,data);saved=true;
   const fresh=await request('api/state');
   if(changed)fresh.policy=state.policy;
   acceptUpdate(fresh,false);notice(msg);
 }catch(e){if(saved)notice(msg+' Bitte aktualisiere jetzt die Ansicht.',true);else fail(e)}
 finally{lock(false)}
}
$('#items').onclick=e=>{
 const button=e.target.closest('button');if(!button||busy)return;
 const id=button.dataset.view||button.dataset.delete||button.dataset.edit;
 const r=state.rows.find(x=>x.id===id);if(!r)return;
 const [desc,sub]=describe(r),source='api/photo/'+r.id;
 if(button.dataset.view){
  show(desc,'<img src="'+source+'" alt="'+esc(desc)+'"><p>'+esc(sub)+'</p><div class="row"><a class="btn" href="'+source+'?download" download>Foto speichern</a></div>');
 }else if(button.dataset.edit){
  show('Treffpunkt ändern','<form id="edit"><label>Ort<input required name="text" maxlength="100"></label><label>Zeit (optional)<input name="when" maxlength="70"></label><div class="row"><button class="primary">Speichern</button></div></form>');
  const f=$('#edit');f.elements.text.value=r.text;f.elements.when.value=r.when;
  f.onsubmit=ev=>{ev.preventDefault();modify('spot',{kind:'spot',stamp:r.stamp,text:f.elements.text.value,when:f.elements.when.value,point:f.elements.text.value.trim()===r.text?r.point:undefined},'Treffpunkt geändert.')};
 }else{
  show(groups[r.kind][1]+' löschen?',(r.kind==='photo'?'<img src="'+source+'" alt="'+esc(desc)+'">':'')+'<p class="quoted">'+esc(desc)+'<br>'+esc(sub)+'</p><p>Dieser Eintrag wird für alle gelöscht. Du kannst das in der App nicht rückgängig machen.</p><div class="row"><button id="keep">Abbrechen</button><button class="remove" id="really">Endgültig löschen</button></div>');
  $('#keep').focus();$('#keep').onclick=()=>dialog.close();
  $('#really').onclick=()=>modify('remove',{id:r.id,stamp:r.stamp},groups[r.kind][1]+' gelöscht.');
 }
};
function download(blob,name){
 const link=document.createElement('a'),url=URL.createObjectURL(blob);
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),90000);
}
async function save(type){
 if(busy||!state)return;
 const name=fileName(type,Date.now());
 controller=new AbortController();
 const signal=controller.signal;
 const progress=(index,total)=>{
   $('#jobbar').max=total;$('#jobbar').value=index;
   $('#jobtext').textContent=index===total?'ZIP wird abgeschlossen …':'Datei '+(index+1)+' von '+total+' wird gesichert …';
 };
 const preferDisk=type!=='excel'&&window.showSaveFilePicker&&
    (rows('photo').length>35||rows('photo').reduce((t,r)=>t+(r.bytes||0),0)>96000000);
 let sink;
 lock(true);notice();$('#job').hidden=false;$('#jobbar').removeAttribute('value');$('#jobtext').textContent='Aktuellen Stand abrufen …';
 try{
   const handle=preferDisk?await window.showSaveFilePicker({suggestedName:name,types:[{description:'ZIP-Archiv',accept:{'application/zip':['.zip']}}]}):null;
   const snapshot=await request('api/state',undefined,signal);
   // Preserve an open form's revision, but export only the saved policy.
   acceptUpdate(changed?{...snapshot,policy:state.policy}:snapshot,false);
   if(handle)sink=await handle.createWritable();
   const result=type==='excel'?await workbook(snapshot):await archive(snapshot,type,(path,s)=>request(path,undefined,s,true),progress,signal,sink);
   if(signal.aborted)throw new DOMException('Abgebrochen','AbortError');
   const hint=type==='all'?' · Entpacke die ZIP-Datei und öffne «Reisealbum.html».':'';
   if(sink){await sink.close();sink=null;notice('Gespeichert · '+name+hint)}
   else{download(result,name);notice('Download gestartet · '+name+hint)}
 }catch(err){if(sink)await sink.abort().catch(()=>{});fail(err)}
 finally{controller=null;$('#job').hidden=true;lock(false)}
}
$('#abort').onclick=()=>controller?.abort();
all('[data-dl]').forEach(b=>b.onclick=()=>save(b.dataset.dl));
all('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
window.addEventListener('beforeunload',e=>{if(changed||controller){e.preventDefault();e.returnValue=true}});
refresh();
