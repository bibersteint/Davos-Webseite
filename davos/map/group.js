// The last fix is ephemeral. Do not put coordinates or a live lease into web storage.
const group=(()=>{
 const panel=$('#geo-dialog'),form=$('#geo-form'),submit=form.querySelector('[type=submit]');
 const issue=$('#geo-issue'),roster=$('#geo-list'),meet=$('#geo-meet'),canvas=$('#town-map');
 const state=()=>dvChat.get(),device=()=>state().device;
 const clock=t=>new Intl.DateTimeFormat('de-CH',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);
 const onMap=()=>location.hash==='#ort'&&!document.hidden&&people;
 const color=i=>'geo-colour-'+i;
 const key=p=>p.mode+p.person;
 let view,people=false,items=[],meeting=null,local=null,live=null,lastPerson,ownEnd=0;
 let generation=0,request=0,delta=0,loaded=false,zoomAll=false,waiting='',pick=false,inFlight=false;
 let busyGPS=false,gpsProblem='',networkProblem='',stopping=false,stoppedAt=0;
 const now=()=>Date.now()+delta;
 const markers=new Map();
 function notice(msg=''){
  issue.textContent=msg||networkProblem||gpsProblem;
  issue.hidden=!issue.textContent;
 }
 function banner(){
  const visible=ownEnd>now();
  $('#geo-banner').hidden=!visible;
  $('#geo-jump span').textContent=(live?'Standort aktiv':'Punkt geteilt')+' bis '+clock(live?.expires||ownEnd);
  $('#geo-stop').disabled=$('#geo-end').disabled=stopping;
  $('#geo-end').hidden=!visible;
  $('#geo-local').hidden=!!live;
  $('#geo-start').innerHTML=icon('Navigation')+(live?'Dauer ändern':'Standort teilen');
  $('#geo-local').innerHTML=icon('Compass')+(local?'Eigene Ortung entfernen':'Nur für mich orten');
  const msg=live?'Aktiv als '+names[live.person]+' bis '+clock(live.expires)+'. Bei gesperrtem Handy pausieren die Updates.':
   visible?'Letzter Punkt bis '+clock(ownEnd)+' geteilt. Keine laufende Ortung in diesem Fenster.':
   device()?'Du bist '+names[device().person]+'. Du teilst keinen Standort.':'Du teilst keinen Standort. Deinen Namen wählst du über die Glocke.';
  const txt=msg+(local?' Eigene Ortung nur in diesem Fenster.':'');
  if($('#geo-status').textContent!==txt)$('#geo-status').textContent=txt;
 }
 function expire(){
  const t=now();
  if(live&&live.expires<=t){live=null;generation++;gpsProblem='';notice()}
  if(local&&local.expires<=t)local=null;
  items=items.filter(p=>p.expires>t);
  if(ownEnd<=t)ownEnd=0;
  banner();
 }
 const stale=p=>p.mode!=='meeting'&&now()-p.measured>120000;
 function label(p){
  return p.mode==='meeting'?p.text:p.mode==='private'?'Nur ich':names[p.person]+(p.mode==='pin'?' · Pin':'');
 }
 function details(p){
  if(p.mode==='meeting')return p.when||'Treffpunkt';
  const age=Math.max(0,Math.floor((now()-p.measured)/60000));
  const ago=age?(age+' Min. alt'):'gerade eben';
  return (p.mode==='pin'?'Einmalig · ':'')+clock(p.measured)+' · '+ago+' · ±'+Math.round(p.accuracy)+' m';
 }
 function distance(p){
  const from=local||items.find(q=>q.mine&&q.mode==='live');
  if(!from||from===p||!view)return '';
  const n=view.map.distance(from,p);
  return ' · '+(n<1000?Math.round(n)+' m':(n/1000).toLocaleString('de-CH',{maximumFractionDigits:1})+' km')+' Luftlinie';
 }
 function points(){
  return [...items,...(local?[local]:[]),...(meeting?.point?[{...meeting,...meeting.point,mode:'meeting',person:5}]:[])];
 }
 function focus(p){
  if(!view||!p)return;
  view.map.setView(p,Math.max(16,view.map.getZoom()),{animate:false});
  const m=markers.get(key(p));
  m?.openPopup();
  canvas.scrollIntoView({block:'center'});
 }
 function fit(){
  if(!view||!onMap())return;
  const list=points();
  view.map.invalidateSize({pan:false,animate:false});
  if(!list.length)view.showAll();
  else view.map.fitBounds(list.map(p=>[p.lat,p.lng]),{padding:[56,58],maxZoom:16,animate:false});
  zoomAll=false;
 }
 function marker(p){
  const id=key(p),title=label(p),isMeet=p.mode==='meeting',cls=color(p.person)+(stale(p)?' geo-stale':'');
  const desc=details(p)+distance(p),short=isMeet?'Treffpunkt':title;
  const html='<span class="'+cls+'">'+esc(short)+'</span>';
  const popup='<b>'+esc(title)+'</b><br>'+esc(desc)+(isMeet?'':'<br>Bis '+clock(p.expires));
  let m=markers.get(id);
  if(!m){
   const pin=view.L.divIcon({className:'geo-marker',html,iconSize:[0,0],iconAnchor:[0,0],popupAnchor:[0,-38]});
   m=view.L.marker(p,{icon:pin,title:short,keyboard:true}).addTo(view.map).bindPopup(popup);
   m.getElement().setAttribute('aria-label',short);
   markers.set(id,m);
  }else{
   if(!m.getLatLng().equals(p))m.setLatLng(p);
   if(m.getElement().innerHTML!==html)m.getElement().innerHTML=html;
   if(m.getPopup().getContent()!==popup)m.setPopupContent(popup);
  }
 }
 function renderMap(){
  expire();
  const list=points(),active=onMap()?list:[];
  for(const [id,m] of markers)if(!active.some(p=>key(p)===id)){m.remove();markers.delete(id)}
  if(!people)return;
  const row=p=>'<button type="button" class="geo-row '+color(p.person)+(stale(p)?' geo-stale':'')+'" data-focus="'+key(p)+'"><span class="geo-dot"></span><span><b>'+esc(label(p))+'</b><small>'+esc(details(p)+distance(p))+'</small></span></button>';
  const html=names.map((name,i)=>{
   const ps=items.filter(p=>p.person===i);
   return ps.length?ps.map(row).join(''):'<div class="geo-row '+color(i)+'"><span class="geo-dot"></span><span><b>'+name+'</b><small>'+(loaded?'Kein Standort geteilt':'Wird geladen …')+'</small></span></div>';
  }).join('')+(local?row(local):'');
  if(roster.innerHTML!==html)roster.innerHTML=html;
  const spot=meeting?.point?row(list.at(-1)):meeting?'<p>'+esc(meeting.text)+'<br>'+esc(meeting.when)+'</p>':'<p>Noch kein Treffpunkt vereinbart.</p>';
  const area='<strong>Treffpunkt</strong>'+spot+(meeting&&!permissions.spot?'<p class="hint">Änderungen über die Administration.</p>':'');
  if(meet.innerHTML!==area)meet.innerHTML=area;
  $('#geo-pick').hidden=!!meeting&&!permissions.spot;
  if(!view||!onMap())return;
  active.forEach(marker);
  if(zoomAll&&loaded)fit();
  if(waiting&&loaded){
   const pin=items.find(p=>p.note===waiting);waiting='';
   if(pin)focus(pin);else notice('Dieser Punkt ist abgelaufen, ersetzt oder wurde zurückgezogen.');
  }
 }
 for(const root of [roster,meet])root.onclick=e=>{
  const id=e.target.closest('[data-focus]')?.dataset.focus;
  if(id)focus(points().find(p=>key(p)===id));
 };
 async function refresh(){
  if(!onMap()||stopping)return;
  const seq=++request;
  try{
   const data=await api('positions');
   if(seq!==request||!onMap()||stopping)return;
   if(loaded&&(data.positions.some(p=>!items.some(q=>key(q)===key(p)))||
     (data.meeting?.point&&data.meeting.stamp!==meeting?.stamp)))zoomAll=true;
   delta=data.now-Date.now();loaded=true;items=data.positions;meeting=data.meeting;
   ownEnd=Math.max(0,...items.filter(p=>p.mine).map(p=>p.expires));
   if(live&&!items.some(p=>p.mine===live.lease)){generation++;live=null;gpsProblem=''}
   networkProblem='';notice();renderMap();
  }catch(e){
   if(seq!==request)return;
   networkProblem='Karte nicht aktualisiert. '+e.message;notice();renderMap();
  }
 }
 function picking(on){
  pick=on;$('#geo-select').hidden=!on;canvas.classList.toggle('geo-picking',on);
  $('#geo-pick').setAttribute('aria-pressed',String(on));
  if(on)$('#geo-select').scrollIntoView({block:'center'});
 }
 function mode(active){
  people=active;picking(false);zoomAll=active;
  $('.town-picker').hidden=$('.town-details').hidden=active;
  $('#geo-roster').hidden=$('#geo-tools').hidden=!active;
  $('#geo-places').setAttribute('aria-pressed',String(!active));$('#geo-people').setAttribute('aria-pressed',String(active));
  $('#town-reset').innerHTML=icon('Expand')+(active?'Alle zeigen':'Alle Orte');
  canvas.setAttribute('aria-label',active?'Standorte und Treffpunkt der Davos-Gruppe':'Davos mit Hotel und Ausflugszielen');
  view?.mode(active);
  if(!active){waiting='';local=null;items=[];loaded=false;request++}
  renderMap();if(active)refresh();
 }
 function open(id=''){
  waiting=id;loaded=false;
  if(location.hash!=='#ort')location.hash='ort';
  mode(true);
  requestAnimationFrame(()=>$('#geo-menu').scrollIntoView({block:'start'}));
 }
 $('#geo-places').onclick=()=>mode(false);$('#geo-people').onclick=()=>mode(true);
 $('#geo-refresh').onclick=()=>{refresh();sync()};
 $('#geo-shortcut').onclick=$('#geo-jump').onclick=()=>open();
 window.addEventListener('dv-map-ready',e=>{
  view=e.detail;
  if(people)view.mode(true);
  view.map.on('click',e=>{if(pick)choose(e.latlng)});
  renderMap();
 });
 window.addEventListener('dv-fit',fit);
 window.addEventListener('hashchange',()=>{
  if(!onMap()){request++;picking(false);local=null;items=[];loaded=false;renderMap()}
  else{zoomAll=true;refresh()}
 });
 function locate(){
  return new Promise((resolve,reject)=>{
   if(!navigator.geolocation||document.hidden){reject(Error('Standort ist hier nicht verfügbar. Bitte öffne die App im Vordergrund.'));return}
   navigator.geolocation.getCurrentPosition(({coords:c,timestamp})=>{
    if(document.hidden){reject(Error('Ortung pausiert. Bitte versuche es erneut.'));return}
    resolve({lat:c.latitude,lng:c.longitude,accuracy:c.accuracy,measured:Math.round(timestamp)});
   },e=>reject(Error(e.code===1?'Kein Standortzugriff. Erlaube ihn bei Bedarf in den Einstellungen.':'Standort nicht verfügbar. Bitte versuche es draussen erneut.')),
   {enableHighAccuracy:true,maximumAge:5000,timeout:12000});
  });
 }
 async function pulse(){
  expire();
  if(!live||document.hidden||inFlight||busyGPS||stopping)return;
  const seq=generation,token=live;
  busyGPS=true;
  try{
   const point=await locate();
   if(seq!==generation||token!==live||document.hidden||now()>=token.expires)return;
   await api('positions',{action:'update',lease:token.lease,person:token.person,point});
   if(live===token){gpsProblem='';notice();refresh()}
  }catch(e){
   if(seq===generation&&live===token){
    gpsProblem='Letzter Standort bleibt sichtbar. '+e.message;notice();
    if(/nicht mehr aktiv|Name auf dem Gerät/.test(e.message)){live=null;generation++;sync()}
   }
  }finally{busyGPS=false}
 }
 function promptAction(title,fields,action,go){
  $('#geo-title').textContent=title;$('#geo-fields').innerHTML=fields;
  const err=form.querySelector('.error');err.hidden=true;
  submit.textContent=action;submit.disabled=false;
  panel.showModal();
  panel.oncancel=e=>{if(inFlight)e.preventDefault()};
  form.onsubmit=async e=>{
   e.preventDefault();if(inFlight)return;
   inFlight=true;const back=panel.querySelector('[data-close]');
   const data=new FormData(form);
   submit.disabled=back.disabled=true;submit.textContent='Bitte warten …';err.hidden=true;
   try{await go(data);panel.close()}
   catch(e){err.textContent=e.message;err.hidden=false}
   finally{submit.disabled=back.disabled=inFlight=false;submit.textContent=action}
  };
 }
 function share(here){
  if(inFlight||stopping)return;
  const d=device();
  if(!d){dvChat.settings('Wähle zuerst deinen Namen. Push-Empfang ist für die Ortung freiwillig.',true);return}
  if(here&&(!state().enabled||!state().publicKey||!d.send)){notice('Push ist pausiert. Du kannst weiterhin den Standort teilen.');return}
  const person=d.person,id=crypto.randomUUID();
  const text='<b>'+names[person]+'</b> · Sichtbar für alle mit Davos-Zugang.';
  const fields=here?'<p>'+text+' Der Punkt bleibt 30 Minuten auf der Karte. Der Text bleibt auf der Pinnwand, auch nach dem Stoppen.</p>'+
    '<label>Nachricht (optional)<input name="comment" maxlength="100" placeholder="Wer kommt zum Kaffee?"></label>'+
    (d.active&&d.receive?'<label class="dv-choice"><input type="checkbox" name="self">Auch an dieses Gerät senden</label>':''):
    '<p>'+text+' Die App sendet bei sichtbarem Fenster etwa alle 20 Sekunden deine aktuelle Position. Bei gesperrtem Handy bleibt der letzte Punkt bis zum Ablauf sichtbar. Du kannst jederzeit stoppen.</p>'+
    '<label>Dauer<select name="duration"><option value="30m">30 Minuten</option><option value="2h">2 Stunden</option><option value="day" '+(Number(clock(now()).slice(0,2))>=17?'disabled':'')+'>Heute bis 17 Uhr in Davos</option></select></label>';
  promptAction(here?'Hier bin ich!':'Standort teilen',fields,here?'Punkt als Gruppen-Push senden':'Jetzt teilen',async data=>{
   const seq=generation;
   const point=await locate();
   if(seq!==generation||device()?.person!==person||!onMap())throw Error('Abgebrochen. Bitte prüfe deinen Namen und öffne die Karte erneut.');
   request++;
   const r=await api('positions',{action:here?'here':'start',point,person,duration:data.get('duration'),comment:data.get('comment')||'',requestId:id,self:data.has('self')});
   request++;
   if(!here){
    delta=r.now-Date.now();live={lease:r.lease,person,expires:r.expires};
    ownEnd=Math.max(ownEnd,r.expires);local=null;generation++;gpsProblem='';banner();
    toast('Standort geteilt bis '+clock(r.expires)+' Uhr.');
   }else{
    ownEnd=Math.max(ownEnd,now()+1800000);banner();
    toast(r.repeat?'Bereits geteilt.':r.uncertain?'Punkt geteilt. Push-Status unklar.':!r.targets?'Punkt geteilt. Keine weiteren Geräte mit Push.':'Punkt geteilt. Push-Dienst hat '+r.accepted+' von '+r.targets+' Meldungen angenommen.');
   }
   zoomAll=true;refresh();sync();
  });
 }
 $('#geo-start').onclick=()=>share(false);$('#geo-here').onclick=()=>share(true);
 $('#geo-local').onclick=async()=>{
  if(local){local=null;renderMap();return}
  const b=$('#geo-local');b.disabled=true;
  try{
   const point=await locate();if(!onMap())return;
   local={...point,mode:'private',person:4,expires:now()+1800000};zoomAll=true;renderMap();
   toast('Nur auf deiner Karte sichtbar.');
  }catch(e){notice(e.message)}finally{b.disabled=false}
 };
 $('#geo-end').onclick=$('#geo-stop').onclick=async()=>{
  if(stopping||inFlight)return;
  stopping=true;live=null;generation++;request++;banner();
  try{
   await api('positions',{action:'stop'});
   ownEnd=0;items=items.filter(p=>!p.mine);gpsProblem='';stoppedAt=Date.now();notice();renderMap();
   toast('Du teilst auf diesem Gerät keinen Standort mehr.');sync();
  }catch(e){const msg='Updates gestoppt. Widerruf noch nicht bestätigt. Bitte erneut versuchen.';notice(msg);toast(msg)}
  finally{stopping=false;banner();refresh()}
 };
 function choose(p){
  if(!pick)return;
  picking(false);
  promptAction('Treffpunkt für alle','<p>Der gewählte Ort bleibt im Reiseplan und auf der Karte, bis er geändert oder gelöscht wird.</p>'+
    field('Ort','text',100,'Bei der Talstation')+field('Wann? (optional)','when',70,'Heute um 12 Uhr','',false),'Treffpunkt speichern',async data=>{
    await api('add',{kind:'spot',text:data.get('text'),when:data.get('when'),point:{lat:p.lat,lng:p.lng}});
    toast('Treffpunkt gespeichert.');zoomAll=true;refresh();sync();
   });
 }
 $('#geo-pick').onclick=()=>{if(view)picking(!pick);else notice('Die Karte ist noch nicht geladen.')};
 $('#geo-cancel').onclick=()=>picking(false);
 $('#geo-centre').onclick=()=>choose(view.map.getCenter());
 function synced(){
  const who=device()?.person;
  if(who!==lastPerson){
   generation++;live=null;local=null;lastPerson=who;ownEnd=0;gpsProblem='';items=[];loaded=false;
   if(onMap())refresh();
  }
  if(who===undefined)ownEnd=0;
  else if(!live&&Date.now()-stoppedAt>2000)ownEnd=device().sharing||0;
  meeting=kind('spot')[0]||null;renderMap();
 }
 document.addEventListener('visibilitychange',()=>{
  generation++;
  if(document.hidden){request++;local=null;items=[];loaded=false;renderMap()}
  else{renderMap();refresh();pulse()}
 });
 setInterval(()=>{if(!document.hidden&&(people||ownEnd))renderMap()},5000);
 setInterval(()=>{if(onMap())refresh()},15000);
 setInterval(()=>{if(live&&!document.hidden)pulse()},20000);
 banner();
 return {open,synced};
})();
