// These shortcuts only navigate or open a form. They never ask for permissions,
// publish content, start location sharing or send a notification.
const guide=(()=>{
 const box=$('#guide'),player=$('#guide-player'),movie=$('#guide-movie'),watch=$('#guide-watch');
 const intro=$('#guide-intro'),list=$('#guide-topics'),error=$('#guide-error');
 const pages=[
  ['install','Smartphone','Wie installiere ich die App?',5,'Installationshilfe öffnen',[
    'Android · Öffne Davos in Chrome. Tippe im Dreipunkt-Menü auf «Installieren und Verknüpfung erstellen» oder «Zum Startbildschirm hinzufügen». Wähle «Installieren», falls angeboten.',
    'iPhone · Öffne Davos in Safari. Tippe auf «Teilen», bei Bedarf zuerst auf «Mehr». Wähle «Zu Home-Bildschirm hinzufügen». Schalte «Als Web-App öffnen» ein, falls angezeigt, und tippe auf «Hinzufügen».',
    'Öffne die App über das Gondel-Symbol. Halte das Davos-Passwort bereit. Für die Reiseinfos brauchst du Internet.'
  ]],
  ['bell','Bell','Wie aktiviere ich Push?',13,'Zur Glocke',[
    'Öffne oben die Glocke. Wähle deinen Namen und «Gerät einrichten». Auf dem iPhone öffnest du dafür die installierte App.',
    'Tippe auf «Push aktivieren» und erlaube Mitteilungen. Die Vorschau mit Name und Text ist freiwillig.',
    'Mit «Test an dieses Gerät» prüfst du den Empfang nur auf diesem Gerät. Bleibt es still, prüfe die Mitteilungen in den Einstellungen deines Handys.'
  ]],
  ['wall','MessageSquareText','Wie schreibe ich an alle?',23,'Zur neuen Nachricht',[
    'Öffne die Pinnwand und schreibe unter «Neue Nachricht» deinen Text oder wähle eine Schnellnachricht.',
    '«Nur auf der Pinnwand teilen» ist still. «An alle als Push senden» benachrichtigt die anderen Geräte mit aktivem Empfang, auch dein eigenes Handy, wenn du vom PC schreibst.',
    'Für eine Kopie am sendenden Gerät setze «Auch an dieses Gerät senden». Das geht bei aktiviertem Empfang. Öffnest du eine Nachricht, sieht die Gruppe deinen Lesestatus.'
  ]],
  ['share','Navigation','Wie teile ich meinen Standort?',35.6,'Zur Standortfreigabe',[
    'Unter «Vor Ort» öffnest du «Wo seid ihr?». Tippe auf «Standort teilen», wähle 30 Minuten, 2 Stunden oder heute bis 17 Uhr und bestätige mit «Jetzt teilen». Erlaube den Standortzugriff.',
    'Alle mit Davos-Zugang sehen deinen Punkt. Bei gesperrtem Handy pausieren die Updates. Der letzte Punkt bleibt bis zum Ablauf oder bis «Teilen beenden» sichtbar.',
    'Für einen einmaligen Treffvorschlag nimm «Hier bin ich!». Nach deiner Bestätigung erhält die Gruppe eine Push-Nachricht. Der Punkt bleibt 30 Minuten, der Text auf der Pinnwand.'
  ]],
  ['friends','MapPinned','Wo sind die anderen?',30.8,'Zur Gruppenkarte',[
    'Tippe auf «Wo seid ihr?» und dann auf einen Namen unter «Wir vier». Du siehst die letzte freiwillig geteilte Position und die Uhrzeit.',
    'Grau bedeutet, dass der Punkt über zwei Minuten alt ist. «Alle zeigen» bringt alle geteilten Punkte in den Kartenausschnitt.',
    'Mit «Nur für mich orten» siehst du die Luftlinie, ohne deinen Punkt zu teilen. Für eine Verabredung kannst du «Treffpunkt setzen» wählen, wenn noch keiner feststeht.'
  ]],
  ['photos','Camera','Wie lade ich Fotos hoch?',45,'Fotos auswählen',[
    'Unter «Film & Fotos» findest du «Unser Fotoalbum». Tippe auf «Fotos hinzufügen» und prüfe den Namen unter «Von».',
    'Wähle bis zu zehn Fotos aus. Tippe auf «Ins Album laden» und warte auf die Bestätigung.',
    'Alle mit Davos-Zugang sehen die Bilder. Wenn du keinen Papierkorb siehst, kann Tom ein Bild für dich entfernen.'
  ]],
  ['money','Wallet','Wie teile ich eine Ausgabe?',47.1,'Zum Ausgabenformular',[
    'Öffne «Kosten» und tippe auf «Ausgabe». Gib den Zweck und den gesamten Betrag in Franken ein.',
    'Wähle unter «Bezahlt von» die Person, die bezahlt hat. Lass bei «Aufteilen unter» nur die Beteiligten angehakt.',
    'Tippe auf «Speichern». Unter «Wer zahlt wem?» siehst du den Ausgleich. Ein Plus bedeutet Guthaben.'
  ]],
  ['pack','Backpack','Wie nutze ich die Packliste?',null,'Zur Packliste',[
    'Wähle in der Übersicht bei «Packliste» unter «Für wen?» deinen Namen. Die Auswahl für Push bleibt davon unabhängig.',
    'Hake eingepackte Dinge ab. Ein zweiter Tipp entfernt den Haken. Die App speichert die Liste für jeden Namen separat.',
    'An die Badehose für den Wellnessbereich im Hotel Strela gedacht?'
  ]],
  ['wish','Sun','Wie bestelle ich Sonne?',50.1,'Zum Wunschwetter',[
    'Öffne «Wetter & Ski» und tippe auf «Wunschwetter». Tom hat für alle drei Tage Sonne bestellt.',
    'Das ist die Spassprognose. Mit «Zur Prognose» wechselst du wieder zu den echten Wetterdaten für Berg und Tal.'
  ]]
 ];
 const ids=['install','bell','wall','share','friends','photos','money','pack','wish'];
 const control=(name,label,cls,attr)=>'<button type="button" class="'+cls+'" '+attr+'>'+icon(name)+esc(label)+'</button>';
 list.innerHTML=pages.map(([id,symbol,title,at,action,steps])=>
  '<details id="guide-'+id+'" name="davos-help"><summary>'+icon(symbol)+'<span>'+esc(title)+'</span>'+icon('ChevronDown')+'</summary>'+
  '<div class="guide-body"><img alt="" hidden data-shot="'+id+'" width="640">'+
  '<ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol><div class="guide-actions">'+
  control('MapPin',action,'soft','data-jump="'+id+'"')+
  (at==null?'':control('CirclePlay','Im Video','plain','data-at="'+at+'"'))+'</div></div></details>').join('');
 const topics=[...list.querySelectorAll('details')];
 function reveal(part){
  const img=part.querySelector('img');
  if(!img.getAttribute('src')){
   img.onload=()=>img.hidden=false;
   img.src='/davos/hilfe/'+img.dataset.shot+'.webp';
  }
  for(const other of topics)if(other!==part)other.open=false;
 }
 topics.forEach(part=>part.addEventListener('toggle',()=>{if(part.open)reveal(part)}));
 function dismiss(){intro.hidden=true;remember('guide-v17','1')}
 function stop(){
  movie.pause();player.hidden=true;watch.hidden=false;error.hidden=true;
 }
 function moveTo(node){
  box.scrollTo({top:Math.max(0,node.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop-$('.guide-heading').offsetHeight-8),behavior:'instant'});
 }
 function play(t=0){
  watch.hidden=true;player.hidden=false;error.hidden=true;
  if(!movie.hasAttribute('src')||movie.error)movie.src='/davos/hilfe/demo.mp4';
  movie.onloadedmetadata=()=>{if(t>0&&movie.currentTime<t-.25)movie.currentTime=t};
  movie.currentTime=t;
  movie.play().catch(e=>{if(e.name!=='AbortError'&&e.name!=='NotAllowedError')error.hidden=false});
  box.scrollTop=0;movie.focus({preventScroll:true});
 }
 function open(id=''){
  if(box.open)return;
  dismiss();$('#movie')?.pause();stop();
  const part=topics.find(p=>p.id==='guide-'+id);
  topics.forEach(p=>p.open=p===part);
  if(part)reveal(part);
  box.showModal();box.scrollTop=0;
  if(part)requestAnimationFrame(()=>{if(box.open){moveTo(part);part.querySelector('summary').focus({preventScroll:true})}});
 }
 function jump(id){
  if(!ids.includes(id))return;
  box.close();
  if(id==='install'){$('#howto').showModal();return}
  if(id==='bell'){dvChat.settings('',true);return}
  if(id==='friends'||id==='share'){group.open();return}
  const [hash,selector]=({photos:['film','#photos'],money:['kosten','#bills'],wall:['wand','#note'],pack:['reise','.pack'],wish:['berg','#forecast-wish']})[id];
  if(location.hash!=='#'+hash){history.pushState(null,'','#'+hash);window.dispatchEvent(new Event('hashchange'))}
  else showPage(true);
  if(id==='wish')selectWeather('wish');
  const target=$(selector).closest('article')||$(selector);
  target.scrollIntoView({block:'start'});
  if(id==='photos')ask('upload');
  if(id==='money')ask('expense');
  if(id==='wall')$('#note textarea').focus({preventScroll:true});
 }
 $('#guide-hide').onclick=dismiss;
 $('#guide-tour').onclick=()=>open();
 $('#guide-button').onclick=()=>open();
 watch.onclick=()=>play();
 $('#guide-less').onclick=()=>{stop();watch.focus({preventScroll:true})};
 movie.onerror=()=>error.hidden=false;
 box.addEventListener('close',stop);
 box.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.jump)jump(b.dataset.jump);
  if(b.dataset.at)play(Number(b.dataset.at));
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)movie.pause()});
 for(const [sel,id] of [['.pack h2','pack'],['.dv-compose h2','wall'],['.dv-feed h2','bell'],['#town-title','friends'],['#photos','photos'],['#bills','money'],['#reload','wish']]){
  const el=$(sel);if(!el)continue;
  const title=el.matches('h2')?el:el.closest('article')?.querySelector('h2');
  if(!title)continue;
  const b=document.createElement('button');b.type='button';b.className='guide-mini plain';
  b.innerHTML=icon('CircleHelp');b.setAttribute('aria-label','Hilfe · '+pages.find(p=>p[0]===id)[2]);b.onclick=()=>open(id);
  title.after(b);
 }
 const b=document.createElement('button');b.type='button';b.className='guide-mini plain';
 b.setAttribute('aria-label','Hilfe zur Standortfreigabe');b.innerHTML=icon('CircleHelp');b.onclick=()=>open('share');$('#geo-status').after(b);
 function fromLink(){
  let requested=location.hash==='#hilfe';
  try{
   requested||=(!location.hash||location.hash==='#reise')&&sessionStorage.getItem('dv26:guide-pending')==='1';
   sessionStorage.removeItem('dv26:guide-pending');
  }catch{}
  if(!requested)return;
  history.replaceState(null,'','#reise');showPage();open();
 }
 window.addEventListener('hashchange',()=>{if(box.open)box.close();fromLink()});
 intro.hidden=!!safeRead('guide-v17');
 fromLink();
 return {open};
})();
