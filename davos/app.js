(() => {
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], icon=window.dvIcon;
const names=['Christian','Evelin','Roger','Tom'],days=['Samstag','Sonntag','Montag'];
const pack=__PACKING__;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fr=c=>'CHF '+(c/100).toLocaleString('de-CH',{minimumFractionDigits:2,maximumFractionDigits:2});
const tz='Europe/Zurich';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const stamp=t=>new Intl.DateTimeFormat('de-CH',{timeZone:tz,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(t);
const dateTitle=d=>new Intl.DateTimeFormat('de-CH',{timeZone:tz,weekday:'long',day:'numeric',month:'short'}).format(new Date(d+'T12:00:00Z'));
const safeRead=k=>{try{return localStorage.getItem('dv26:'+k)}catch{}};
function remember(k,v){try{localStorage.setItem('dv26:'+k,String(v))}catch{}}
let person=Number(safeRead('person')||0);
if(!Number.isInteger(person)||person<0||person>3)person=0;
const opts=(people,active)=>people.map((x,i)=>'<option value="'+i+'"'+(i===active?' selected':'')+'>'+x+'</option>').join('');
const selectPerson=()=>'<select name="person" class="person" required>'+opts(names,person)+'</select>';
$$('select.person').forEach(s=>s.innerHTML=opts(names,person));
let permissions={},rows=[],ready=false,serial=0,sending=false,toastTimer;
const kind=k=>rows.filter(v=>v.kind===k);
const popup=$('#popup');
function toast(msg){
  const el=$('#toast'); el.hidden=false;el.textContent=msg;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3800);
}
function count(){
 const different=Math.round((Date.parse('2026-12-26')-Date.parse(today()))/86400000);
 $('#countdown').textContent=different>0?'Noch '+different+(different===1?' Tag':' Tage'):different>=-2?'Tag '+(1-different)+' von 3':'26. – 28.12.2026';
}
count();setInterval(count,60000);

function showPage(scroll=false){
 const ref=location.hash.slice(1),page=$$('[data-page]').some(s=>s.dataset.page===ref)?ref:'reise';
 $$('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);
 $$('.nav a').forEach(a=>a.hash==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(page!=='film')$('#movie')?.pause();
 if(scroll)window.scrollTo({top:Math.max(0,$('.hero').getBoundingClientRect().bottom+scrollY+4),behavior:'instant'});
}
window.addEventListener('hashchange',()=>showPage(true));
$('#nav').addEventListener('click',ev=>{if(ev.target.closest('a')?.hash===location.hash)showPage(true)});
showPage(!!location.hash);

const rain=$('#rain'),matrix=$('#matrix'),ctx=rain.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
let animation,last=0,columns=[],matrixActive=false;
function rainSize(){
 if(!matrixActive||!ctx)return;
 rain.width=innerWidth;rain.height=innerHeight;ctx.font='16px monospace';
 columns=Array.from({length:Math.ceil(rain.width/19)},()=>Math.floor(Math.random()*rain.height/17));
 for(let j=0;j<24;j++)drawRain();
}
function drawRain(){
 ctx.fillStyle='rgba(1,10,6,.082)';ctx.fillRect(0,0,rain.width,rain.height);
 const pool='01アイウエオカサシタハトヨユヤフスミヌキソワムナツネケテト0123456789';
 columns.forEach((y,i)=>{
  ctx.fillStyle=Math.random()>.9?'#abffca':'#25db70';
  ctx.fillText(pool[Math.floor(Math.random()*pool.length)],i*19,y*17);
  columns[i]=y*17>rain.height&&Math.random()>.9?0:y+1;
 });
}
function tick(time){
 if(!matrixActive||document.hidden||motion.matches||!ctx)return;
 if(time-last>68){last=time;drawRain()}
 animation=requestAnimationFrame(tick);
}
function matrixMode(on){
 matrixActive=on;cancelAnimationFrame(animation);matrix.setAttribute('aria-pressed',String(on));
 matrix.title=on?'Zum Bergpanorama wechseln':'Matrix-Hintergrund einschalten';
 document.body.classList.toggle('matrix',on);rain.hidden=!on;
 if(on){rainSize();tick(0)}
}
matrix.onclick=()=>{matrixMode(!matrixActive);remember('matrix',matrixActive?'1':'0')};
matrixMode(safeRead('matrix')==='1');
window.addEventListener('resize',rainSize);
motion.addEventListener?.('change',()=>matrixMode(matrixActive));
document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(animation);if(!document.hidden){tick(0);sync()}});

const external=(url,label,cls='')=>'<a target="_blank" rel="noopener noreferrer" class="'+cls+'" href="'+esc(url)+'">'+label+'</a>';
const route=where=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(where);
const linkgroups={
 ski:[
 ['CableCar','Offene Bahnen & Pisten','Aktueller Betriebsstatus','https://www.davos.ch/entdecken/berge-in-davos-klosters/wintersportbericht/anlagen-und-pistenbericht'],
 ['Snowflake','Schneebericht','Schneehöhe und Neuschnee auf Parsenn','https://snow.myswitzerland.com/schneebericht/davos-klosters-parsenn-379/'],
 ['Map','Pistenpläne','Interaktive Karte und Skigebiete','https://www.davos.ch/aktivitaeten/schneesport/ski-snowboard/pistenplaene'],
 ['Camera','Live-Webcams','Parsenn, Jakobshorn und weitere Berge','https://www.davosklostersmountains.ch/de/mountains/winter/live-info/webcams'],
 ['Ticket','Skipass kaufen','Tickets der Bergbahnen','https://www.davosklostersmountains.ch/de/mountains/webshop/winter-tickets'],
 ['MountainSnow','Wintersportbericht','Loipen, Schlitteln und Betriebszeiten','https://www.davos.ch/entdecken/berge-in-davos-klosters/wintersportbericht']
 ],
 travel:[
 ['Navigation','Route zum Hotel Strela','Obere Strasse 39, Davos Platz',$('#hotelRoute').href],
 ['CarFront','Verkehrslage','Strassen und Staus beim TCS','https://www.tcs.ch/de/tools/verkehrsinfo-verkehrslage/aktuelle-lage.php'],
 ['ParkingCircle','Parkplätze','Parkhäuser in Davos','https://www.davos.ch/informieren/gaeste-information/anreise-transport/parkplaetze'],
 ['TrainFront','Bahn & Bus','Verbindungen im SBB-Fahrplan','https://www.sbb.ch/de']
 ],
 eat:[
 ['Waves','Wellness im Hotel Strela','Sauna, Erlebnisdusche und Ruheraum nach dem Skifahren',$('#hotelWebsite').href],
 ['Utensils','Restaurants','Tisch reservieren','https://ferienshop.davos.ch/de/restaurants'],
 ['Wine','Après-Ski','Bars und Nachtleben','https://www.davos.ch/erleben/kulinarik-nightlife/nightlife-tipps/'],
 ['PartyPopper','Was läuft?','Veranstaltungen in Davos','https://www.davos.ch/erleben/events'],
 ['MapPin','Eisstadion','Route zum Spengler Cup',route('Eisstadion Davos, Eisbahnstrasse 5, Davos')]
 ]};
for(const [group,items] of Object.entries(linkgroups))$('#'+group).innerHTML=items.map(([ic,t,d,u])=>external(u,icon(ic)+'<span><b>'+t+'</b><small>'+d+'</small></span>'+icon('ArrowUpRight'))).join('');
$('#games').innerHTML=[
 ['SCL Tigers – Adler Mannheim','Frölunda HC – U.S. Collegiate Selects'],
 ['Ilves Tampere – Verlierer Spiel 1','HC Davos – Verlierer Spiel 2'],
 ['Sieger Spiel 1 – Ilves Tampere','Sieger Spiel 2 – HC Davos']
].map((g,i)=>'<h3>'+days[i]+', '+(i+26)+'. Dezember</h3>'+g.map((s,j)=>'<div class="game"><b>'+(j?'20.15':'15.10')+'</b><span>'+s+'</span></div>').join('')).join('');

// Keep the last real forecast independent of the playful view. Even a late
// network response or a failed refresh only changes the live panel.
let weather=null,retrievedAt=null,liveView=today()<='2026-12-26'&&today()>='2026-12-13'?'trip':'now';
const wishPanel=$('#wish-weather'),snow=$('#wish-snow');
function stopSunrise(){
 snow.replaceChildren();
 $$('.wish-scene [data-dawn]').forEach(el=>el.getAnimations?.().forEach(a=>a.cancel()));
}
function sunrise(){
 if(motion.matches||!snow.animate)return;
 const rise={duration:1500,delay:900,easing:'cubic-bezier(.21,.64,.31,1)',fill:'backwards'};
 $('#wish-sun').animate([{transform:'translateY(145px)'},{transform:'translateY(0)'}],rise);
 $('#wish-shade').animate([{opacity:.64},{opacity:0}],rise);
 // A brief flurry across the screen, with a different drift for each flake.
 for(let i=0;i<Math.min(82,Math.ceil(innerWidth/13));i++){
  const flake=document.createElement('span'),size=.42+Math.random()*.87;
  if(i%4===0)flake.innerHTML=icon('Snowflake');
  const x=Math.random()*108-4,y=Math.random()*92-10,dx=Math.random()*8-3;
  const frame=(t,opacity)=>({opacity,transform:'translate('+(x+t*dx+Math.sin(t*Math.PI)*3)+'vw,'+(y+t*(22+size*18))+'vh) rotate('+(t*100)+'deg) scale('+size+')'});
  snow.append(flake);
  const fall=flake.animate([frame(0,0),frame(.2,.95),frame(.75,.91),frame(1,0)],
    {duration:870+Math.random()*650,delay:Math.random()*320});
  fall.onfinish=()=>flake.remove();
  fall.oncancel=()=>flake.remove();
 }
}
function selectWeather(view){
 const wish=view==='wish';
 stopSunrise();
 for(const mode of ['trip','now','wish']){
  const btn=$('#forecast-'+mode);
  btn.classList.toggle('active',mode===view);
  btn.setAttribute('aria-pressed',String(mode===view));
 }
 $('#live-weather').hidden=wish;
 $('#reload').hidden=wish;
 $('#back-live').hidden=!wish;
 wishPanel.hidden=!wish;
 if(wish)sunrise();
 else{liveView=view;drawWeather()}
}
motion.addEventListener?.('change',stopSunrise);
window.addEventListener('hashchange',stopSunrise);
const fmt=(v,unit='',dec=0)=>v==null||!Number.isFinite(v)?'–':(Number(v.toFixed(dec))||0).toLocaleString('de-CH')+unit;
/* ski-weather */
function weatherIcon(symbol,text){
 return '<span class="ski-icon ski-'+symbol+'" role="img" title="'+esc(text)+'" aria-label="'+esc(text)+'">'+icon(symbol)+'</span>';
}
function skiCard(date,summit,valley){
 const mountain=skiDay(summit,date),town=skiDay(valley,date);
 const [grade,label]=mountain.rating;
 const places=[mountain,town];
 const heading=places.map(({outlook:[symbol,description],dailySun},i)=>
  '<div><span>'+(i?'Tal · 1’560 m':'Berg · 2’500 m')+'</span>'+weatherIcon(symbol,description)+
  '<strong>'+description+'</strong><small>'+fmt(dailySun,' h',1)+' Sonne am Tag</small></div>').join('');
 const hourly=places.map(({points},i)=>'<tr><th scope="row">'+(i?'Tal':'Berg')+'</th>'+
  points.filter(p=>p.hour%2===1).map(p=>'<td>'+weatherIcon(p.symbol,p.text)+'<b>'+fmt(p.temp,'°')+'</b></td>').join('')+'</tr>').join('');
 const cm=n=>n>0&&n<.1?'&lt; 0.1 cm':fmt(n,' cm',1);
 const row=(name,value)=>'<tr><th scope="row">'+name+'</th>'+places.map(p=>'<td>'+value(p)+'</td>').join('')+'</tr>';
 const section=name=>'<tr class="ski-section"><th>'+name+'</th><th scope="col">Berg</th><th scope="col">Tal</th></tr>';
 return '<section class="ski-card"><div class="ski-day"><h3>'+esc(dateTitle(date))+'</h3>'+
  '<strong class="ski-grade '+grade+'" aria-label="Skiwetter am Berg · '+label+'">'+label+'</strong></div>'+
  '<p class="ski-trend">'+mountain.outlook[2]+'</p>'+
  '<div class="ski-places">'+heading+'</div>'+
  '<table class="ski-hours" aria-label="Stundenprognose in Grad Celsius"><thead><tr><th scope="col">Uhr</th>'+
  [9,11,13,15].map(hour=>'<th scope="col">'+String(hour).padStart(2,'0')+'</th>').join('')+
  '</tr></thead><tbody>'+hourly+'</tbody></table>'+
  '<table class="ski-stats" aria-label="Wetterwerte für Berg und Tal"><tbody>'+
  section('09–16 Uhr')+row('Niederschlag',p=>fmt(p.probability,' %'))+row('Menge',p=>fmt(p.precipitation,' mm',1))+
  row('Wind max.',p=>fmt(p.wind,' km/h'))+row('Böen',p=>fmt(p.gust,' km/h'))+row('Sonne',p=>fmt(p.sun,' h',1))+
  section('Ganzer Tag')+row('Min. / Max.',p=>fmt(p.low,'°')+' / '+fmt(p.high,'°'))+
  row('Neuschnee',p=>cm(p.snow))+'</tbody></table>'+
  '<div class="ski-night">'+icon('Moon')+'<span>Neuschnee am Berg<small>Vornacht · 18–08 Uhr</small></span><b>'+cm(mountain.night)+'</b></div></section>';
}
function drawWeather(){
 if(!weather)return;
 const [valley,summit]=weather,from=liveView==='trip'?'2026-12-26':today();
 const condition=w=>weatherName(w.current.weather_code,w.current.is_day!==0);
 $('#current-symbol').innerHTML=icon(condition(valley)[0]);
 $('#current').innerHTML='<div class="temps">'+weather.map((w,i)=>'<div><small>'+(i?'Berg · 2’500 m':'Tal · 1’560 m')+'</small><strong>'+fmt(w.current.temperature_2m,'°')+'</strong><small>'+condition(w)[1]+'</small><small>Wind '+fmt(w.current.wind_speed_10m,' km/h')+'</small></div>').join('')+'</div>';
 const dates=Array.from({length:3},(_,i)=>new Date(Date.parse(from+'T00:00:00Z')+i*86400000).toISOString().slice(0,10));
 const available=dates.every(date=>weather.every(w=>w.daily.time.includes(date)));
 $('#ski-method').hidden=!available;
 if(!available){
  $('#forecast').innerHTML='<p class="empty">'+(liveView==='trip'?'Für die Reisetage ist keine aktuelle Prognose verfügbar. Wähle «Ab heute».':'Die nächsten drei Tage sind zurzeit nicht vollständig verfügbar.')+'</p>';
  return;
 }
 $('#forecast').innerHTML='<div class="ski-heading">'+icon('MountainSnow')+'<strong>Skiwetter am Berg</strong><span>09–16 Uhr · Ortszeit Davos</span></div>'+
  '<div class="ski-grid">'+dates.map(date=>skiCard(date,summit,valley)).join('')+'</div>';
}
async function getWeather(){
 if($('#reload').disabled)return;
 $('#reload').disabled=true;
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),11000);
 try{
  const q=new URLSearchParams({
   latitude:'46.8027,46.832',longitude:'9.836,9.806',elevation:'1560,2500',timezone:tz,forecast_days:'16',past_days:'1',
   current:'temperature_2m,weather_code,wind_speed_10m,is_day',
   hourly:'weather_code,temperature_2m,precipitation,snowfall,precipitation_probability,sunshine_duration,wind_speed_10m,wind_gusts_10m',
   daily:'temperature_2m_min,temperature_2m_max,snowfall_sum,sunshine_duration'
  });
  const response=await fetch('https://api.open-meteo.com/v1/forecast?'+q,{credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});
  if(!response.ok)throw Error();
  const data=await response.json();
  if(!Array.isArray(data)||data.length!==2||data.some(x=>!x?.current||!Array.isArray(x.daily?.time)||!Array.isArray(x.hourly?.time)))throw Error();
  weather=data;drawWeather();
  retrievedAt=stamp(new Date());
  $('#weatherStamp').textContent='Prognose abgerufen am '+retrievedAt+' Uhr';
  $('#weather-warning').hidden=true;
  $('#current-warning').hidden=true;
 }catch{
  if(weather){
   for(const warning of [$('#weather-warning'),$('#current-warning')]){
    warning.textContent='Aktualisierung fehlgeschlagen. Letzter Abruf am '+retrievedAt+' Uhr.';
    warning.hidden=false;
   }
   return;
  }
  $('#current-symbol').replaceChildren();
  $('#current').innerHTML='<p>Die Live-Prognose ist gerade nicht erreichbar.</p>';
  $('#ski-method').hidden=true;
  $('#forecast').innerHTML='<p class="empty">Die Prognose konnte nicht geladen werden. '+external('https://www.davos.ch/informieren/news-aktuelles/wetterprognosen','Wetter direkt bei Davos ansehen')+'</p>';
  $('#weatherStamp').textContent='';
 }finally{clearTimeout(timeout);$('#reload').disabled=false}
}
for(const mode of ['trip','now','wish'])$('#forecast-'+mode).onclick=()=>selectWeather(mode);
$('#back-live').onclick=()=>{selectWeather(liveView);$('#forecast-'+liveView).focus({preventScroll:true})};
$('#reload').onclick=getWeather;
selectWeather(liveView);getWeather();setInterval(()=>{if(!document.hidden)getWeather()},1800000);
const erase=(entry,desc='Eintrag')=>permissions[entry.kind]!==true?'':'<button type="button" class="erase" data-erase="'+entry.id+'" aria-label="'+desc+' löschen" title="'+desc+' löschen">'+icon('Trash2')+'</button>';
const empty=t=>'<p class="empty">'+t+'</p>';
function drawDays(){
 const plans=kind('plan').sort((a,b)=>a.time.localeCompare(b.time));
 const ideas=['Anreise und gemeinsames Nachtessen','Skifahren und Après-Ski','Letzte Abfahrt und Heimreise'];
 $('#days').innerHTML=days.map((name,i)=>{
  const day=i+26;
  return '<div class="day '+(today()==='2026-12-'+day?'today':'')+'"><div class="cal"><small>'+name.slice(0,2)+'</small><b>'+day+'</b></div><div><h3>'+name+', '+day+'. Dezember</h3>'+
  (i===0?'<p class="agenda-item"><span>Skitage in Davos bis Montag, 28.12.</span></p>':i===1?'<p class="agenda-item"><span>'+icon('Cake')+'Christians Geburtstag</span></p>':'')+
  plans.filter(x=>x.day===day).map(x=>'<div class="agenda-item ours"><span><strong>'+x.time.replace(':','.')+' Uhr</strong> · '+esc(x.text)+(x.place?'<small>'+external(route(x.place),esc(x.place))+'</small>':'')+'</span>'+erase(x,'Termin')+'</div>').join('')+
  '<p class="agenda-item idea"><span>'+ideas[i]+'</span></p></div></div>';
 }).join('');
 const m=kind('spot')[0];
 $('#meeting').innerHTML='<div class="tagicon">'+icon('MapPin')+'</div><h3>Treffpunkt</h3>'+(m?'<p>'+esc(m.text)+(m.when?'<br>'+esc(m.when):'')+'</p>'+external(route(m.text),'Route öffnen')+' '+erase(m,'Treffpunkt'):'<p>Noch nicht vereinbart.</p>')+(m&&!permissions.spot?'':'<button class="plain" data-pop="spot">'+(m?'Ändern':'Festlegen')+'</button>');
}
function drawPack(){
 const checked=kind('check').filter(x=>x.on&&x.person===person).map(x=>x.item);
 $('#packcount').textContent=checked.length+' von '+pack.length;
 $('#progress').style.width=checked.length*100/pack.length+'%';
 $('#checks').innerHTML=pack.map((s,i)=>'<label><input type="checkbox" data-item="'+i+'" '+(checked.includes(i)?'checked':'')+'>'+s+'</label>').join('');
}
function drawWall(){
 const notes=kind('note');
 $('#noteCount').hidden=notes.length===0;$('#noteCount').textContent=notes.length;
 $('#recentNote').textContent=notes[0]?names[notes[0].person]+' · '+notes[0].text:'Die erste Nachricht schreiben';
 $('#notes').innerHTML=notes.map(n=>'<div class="note"><div class="row"><div><b>'+names[n.person]+'</b><span class="hint">'+stamp(n.stamp)+' Uhr</span></div>'+erase(n,'Nachricht')+'</div><p>'+esc(n.text)+'</p></div>').join('')||empty('Noch keine Nachrichten. Wer schreibt zuerst?');
}
function drawBills(){
 const bills=kind('expense'),total=bills.reduce((sum,b)=>sum+b.cents,0),bal=[0,0,0,0];
 for(const b of bills){
  bal[b.person]+=b.cents;
  b.people.forEach((p,i)=>bal[p]-=Math.floor(b.cents/b.people.length)+(i<b.cents%b.people.length?1:0));
 }
 $('#total').innerHTML='<div class="total">Ausgaben zusammen<strong>'+fr(total)+'</strong></div>';
 $('#bills').innerHTML=bills.map(b=>'<div class="bill"><div><strong>'+esc(b.text)+'</strong><span class="hint">Bezahlt von '+names[b.person]+' · für '+(b.people.length===4?'alle':b.people.map(i=>names[i]).join(', '))+'</span></div><b>'+fr(b.cents)+'</b>'+erase(b,'Ausgabe')+'</div>').join('')||empty('Tragt hier gemeinsame Ausgaben in Schweizer Franken ein.');
 $('#balances').innerHTML=bal.map((v,i)=>'<div class="row balance">'+names[i]+'<b class="'+(v>0?'pos':v<0?'neg':'')+'">'+(v>0?'+ ':v<0?'− ':'')+fr(Math.abs(v))+'</b></div>').join('');
 let html='';
 while(bal.some(v=>v>0)){
  const a=bal.indexOf(Math.min(...bal)),b=bal.indexOf(Math.max(...bal)),due=Math.min(-bal[a],bal[b]);
  if(!due)break;
  html+='<div class="row transfer"><span>'+names[a]+' an '+names[b]+'</span><b>'+fr(due)+'</b></div>';
  bal[a]+=due;bal[b]-=due;
 }
 $('#settle').innerHTML=html||empty('Alles ausgeglichen.');
}
function drawPhotos(){
 $('#photos').innerHTML=kind('photo').map(p=>'<button type="button" class="photo" data-photo="'+p.id+'"><img loading="lazy" src="/davos/api/photo/'+p.id+'" alt="Foto von '+names[p.person]+'"><small>'+names[p.person]+' · '+stamp(p.stamp)+'</small></button>').join('')||empty('Hier ist Platz für eure gemeinsamen Fotos. Alle vier können sie anschauen und speichern.');
}
function render(){drawDays();drawPack();drawWall();drawBills();drawPhotos()}
function changePerson(v){
 person=Number(v);remember('person',person);
 $$('select.person').forEach(el=>el.value=String(person));drawPack();
}
document.addEventListener('change',e=>{if(e.target.matches('.person'))changePerson(e.target.value)});

async function api(path,data){
 const upload=data instanceof Blob,post=data!==undefined;
 const r=await fetch('/davos/api/'+path,{cache:'no-store',method:post?'POST':'GET',headers:post?{'Content-Type':upload?'image/jpeg':'application/json','X-Davos':'1'}:{},body:post?(upload?data:JSON.stringify(data)):undefined});
 if(r.status===401){location.replace('/davos/');throw Error('Bitte erneut anmelden.')}
 const result=await r.json().catch(()=>null);
 if(!r.ok||!result)throw Error(result?.error||'Verbindung fehlgeschlagen. Bitte versuche es erneut.');
 return result;
}
async function sync(){
 const seq=++serial;
 try{
  const data=await api('data');if(seq!==serial)return;
  if(!ready||JSON.stringify(rows)!==JSON.stringify(data.rows)||JSON.stringify(permissions)!==JSON.stringify(data.permissions)){
    rows=data.rows;permissions=data.permissions||{};render();
  }
  ready=true;$('#status').hidden=true;
 }catch{
  if(seq!==serial)return;
  $('#status').hidden=false;$('#status').textContent='Die gemeinsamen Einträge konnten nicht aktualisiert werden. Bitte prüfe die Verbindung.';
 }
}
$('#sync').onclick=()=>sync();setInterval(()=>{if(!document.hidden&&!sending&&!popup.open)sync()},60000);
render();sync();

function modal(title,html,wide=false){
 popup.classList.toggle('photo-large',wide);$('#poptitle').textContent=title;$('#formbox').innerHTML=html;
 if(!popup.open)popup.showModal();
}
const field=(label,name,max,placeholder='',val='',req=true)=>'<label>'+label+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(val)+'" placeholder="'+esc(placeholder)+'" '+(req?'required':'')+'></label>';
function ask(type){
 if(type==='notfall'){$('#notfall').showModal();return}
 const spot=kind('spot')[0];
 let title,fields,action='Speichern';
 if(type==='plan'){
  title='Termin hinzufügen';fields='<div class="row"><label>Tag<select name="day">'+days.map((d,i)=>'<option value="'+(26+i)+'">'+d+', '+(26+i)+'.12.</option>').join('')+'</select></label><label>Zeit<input type="time" name="time" required></label></div>'+field('Termin','text',100,'Nachtessen')+field('Ort oder Adresse (optional)','place',130,'Davos','',false);
 }else if(type==='spot'){
  title='Treffpunkt';fields=field('Ort oder Adresse','text',100,'Bahnhof Davos Platz',spot?.text)+field('Wann? (optional)','when',70,'Samstag um 10.00 Uhr',spot?.when,false);
 }else if(type==='expense'){
  title='Ausgabe hinzufügen';fields=field('Wofür?','text',100,'Mittagessen')+'<div class="row"><label>Betrag in CHF<input name="sum" type="text" inputmode="decimal" maxlength="8" placeholder="0.00" required></label><label>Bezahlt von'+selectPerson()+'</label></div><fieldset><legend>Aufteilen unter</legend><div class="checklist">'+names.map((x,i)=>'<label><input type="checkbox" name="people" value="'+i+'" checked>'+x+'</label>').join('')+'</div></fieldset>';
 }else if(type==='upload'){
  title='Fotos hinzufügen';action='Ins Album laden';fields='<label>Von'+selectPerson()+'</label><label>Fotos auswählen<input name="picture" type="file" accept="image/*" multiple required></label><p class="hint">Bis zu 10 Bilder auf einmal. Die Fotos werden für die Anzeige verkleinert und sind für die Gruppe sichtbar.</p>';
 }else return;
 modal(title,'<form class="form" id="editor" data-kind="'+type+'">'+fields+'<p class="error" hidden role="alert"></p><button class="primary">'+action+'</button></form>');
}
function viewPhoto(id){
 const p=rows.find(r=>r.id===id&&r.kind==='photo');if(!p)return;
 const src='/davos/api/photo/'+id;
 modal('Foto von '+names[p.person],'<img src="'+src+'" alt="Albumfoto"><div class="row"><a class="btn" href="'+src+'?download" download>'+icon('Download')+' Speichern</a>'+erase(p,'Foto')+'</div>',true);
}
function remove(id){
 const r=rows.find(v=>v.id===id);if(!r||!permissions[r.kind])return;
 const kindName={photo:'Foto',expense:'Ausgabe',plan:'Termin',spot:'Treffpunkt',note:'Nachricht'}[r.kind];
 modal(kindName+' löschen?','<p>Dieser Eintrag wird für die ganze Gruppe entfernt.</p><form class="form" data-kind="remove" data-id="'+id+'" data-stamp="'+r.stamp+'" id="editor"><p class="error" role="alert" hidden></p><div class="row"><button type="button" data-close>Abbrechen</button><button class="danger">Löschen</button></div></form>');
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn||sending)return;
 if(btn.dataset.pop)ask(btn.dataset.pop);
 if(btn.dataset.photo)viewPhoto(btn.dataset.photo);
 if(btn.dataset.erase)remove(btn.dataset.erase);
});
async function compress(file){
 if(!file||!file.size||file.size>36000000)throw Error('Bitte wähle Fotos bis 36 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;
  try{await image.decode()}catch{throw Error('Dieses Bild kann dein Browser nicht lesen. Versuche es mit JPG oder PNG.')}
  const scale=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight));
  const cn=document.createElement('canvas');cn.width=Math.max(1,Math.round(image.naturalWidth*scale));cn.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const draw=cn.getContext('2d',{alpha:false});draw.fillStyle='#fff';draw.fillRect(0,0,cn.width,cn.height);draw.drawImage(image,0,0,cn.width,cn.height);
  const blob=await new Promise(resolve=>cn.toBlob(resolve,'image/jpeg',.86));
  if(!blob||blob.size>4800000)throw Error('Foto konnte nicht verkleinert werden.');
  return blob;
 } finally {URL.revokeObjectURL(url)}
}
function busy(form,on){
 sending=on;
 for(const b of form.querySelectorAll('button'))b.disabled=on;
 if(popup.open)popup.querySelector('[data-close]').disabled=on;
 for(const b of $$('#checks input'))b.disabled=on;
}
popup.addEventListener('cancel',e=>{if(sending)e.preventDefault()});
document.addEventListener('submit',async e=>{
 const f=e.target;
 if(!['note','editor'].includes(f.id))return;
 e.preventDefault();
 if(sending)return;
 const data=new FormData(f),type=f.dataset.kind||'note',submit=f.querySelector('button:not([type="button"])'),before=submit.innerHTML,error=f.querySelector('.error');
 if(error)error.hidden=true;
 busy(f,true);
 let done=0;
 try{
  if(type==='upload'){
   const files=data.getAll('picture');
   if(files.length>10)throw Error('Bitte höchstens zehn Fotos wählen.');
   for(const file of files){
    submit.textContent='Foto '+(done+1)+' von '+files.length+' …';
    await api('upload?person='+person,await compress(file));done++;
   }
  }else if(type==='remove'){
   await api('remove',{id:f.dataset.id,stamp:Number(f.dataset.stamp)});
  }else{
   const value={kind:type,text:String(data.get('text')||'').trim(),person:Number(data.get('person'))};
   if(!value.text)throw Error('Bitte fülle das Textfeld aus.');
   if(type==='plan')Object.assign(value,{day:Number(data.get('day')),time:data.get('time'),place:data.get('place')});
   if(type==='spot')value.when=data.get('when');
   if(type==='expense'){
    const amount=String(data.get('sum')).replace(',','.').trim();
    if(!/^\d{1,5}(\.\d{1,2})?$/.test(amount)||Number(amount)<=0)throw Error('Bitte einen positiven Betrag in CHF eingeben.');
    value.cents=Math.round(Number(amount)*100);value.people=data.getAll('people').map(Number);
    if(!value.people.length)throw Error('Wähle mindestens eine Person.');
   }
   await api('add',value);
   if(type==='note')f.elements.text.value='';
  }
  if(popup.open)popup.close();
  toast(type==='remove'?'Gelöscht':type==='note'?'Nachricht geteilt':type==='upload'?'Fotos hinzugefügt':'Gespeichert');
 }catch(err){
  const msg=(done?done+' Fotos gespeichert. ':'')+(err instanceof TypeError?'Keine Verbindung. Versuche es erneut.':err.message);
  if(error){error.textContent=msg;error.hidden=false}else toast(msg);
  if(done)f.elements.picture.value='';
 }finally{
  if(submit.isConnected)submit.innerHTML=before;
  busy(f,false);popup.querySelector('[data-close]').disabled=false;await sync();
 }
});
$('#checks').addEventListener('change',async e=>{
 const el=e.target;if(!el.matches('input[data-item]')||sending)return;
 const data={kind:'check',person,item:Number(el.dataset.item),on:el.checked};
 sending=true;$$('#checks input').forEach(x=>x.disabled=true);
 try{await api('add',data)}catch{toast('Die Änderung konnte nicht gespeichert werden.')}
 finally{await sync();sending=false;drawPack()}
});
})();
