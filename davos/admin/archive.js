// Browser-only export. Files are read one by one from the signed-in same-origin
// API. ZIP uses stored entries: already compressed JPEG/WebP/MP4s need no recoding.
const utf8=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  let c=n; for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;
  return c>>>0;
});
const check=signal=>{if(signal?.aborted)throw new DOMException('Abgebrochen','AbortError')};
async function crc(blob,signal){
  let c=-1;
  for(let pos=0;pos<blob.size;pos+=512*1024){
    check(signal);
    const a=new Uint8Array(await blob.slice(pos,pos+512*1024).arrayBuffer());
    for(let i=0;i<a.length;i++)c=crcTable[(c^a[i])&255]^(c>>>8);
  }
  return (c^-1)>>>0;
}
function record(n){
  const buf=new Uint8Array(n),v=new DataView(buf.buffer);
  return {buf,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)};
}
class Zip {
  constructor(sink,signal){this.sink=sink;this.signal=signal;this.parts=[];this.index=[];this.offset=0}
  async write(blob){
    check(this.signal);
    if(this.sink)await this.sink.write(blob);else this.parts.push(blob);
    this.offset+=blob.size;
  }
  async add(path,data,stamp){
    if(!/^[a-zA-Z0-9_./\[\]-]+$/.test(path)||path.includes('..')||path.startsWith('/'))throw Error('Ungültiger Archivname.');
    const blob=data instanceof Blob?data:new Blob([data]),name=utf8.encode(path);
    const hash=await crc(blob,this.signal),date=new Date(stamp);
    if(this.offset+blob.size>0xffffffff-1000000)throw Error('Diese Sicherung ist für das ZIP-Format zu gross.');
    const h=record(30+name.length),d=record(46+name.length);
    h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);
    h.u16(10,(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1));
    h.u16(12,((date.getFullYear()-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate());
    h.u32(14,hash);h.u32(18,blob.size);h.u32(22,blob.size);h.u16(26,name.length);h.buf.set(name,30);
    d.u32(0,0x02014b50);d.u16(4,20);d.buf.set(h.buf.subarray(4,30),6);d.u32(42,this.offset);d.buf.set(name,46);
    this.index.push(d.buf);
    await this.write(new Blob([h.buf,blob]));
  }
  async finish(type='application/zip'){
    const body=new Blob(this.index),end=record(22);
    end.u32(0,0x06054b50);end.u16(8,this.index.length);end.u16(10,this.index.length);
    end.u32(12,body.size);end.u32(16,this.offset);
    await this.write(new Blob([body,end.buf]));
    if(!this.sink)return new Blob(this.parts,{type});
  }
}
export const names=['Christian','Evelin','Roger','Tom'];
// Indices are permanent check IDs in D1. Append new items, never reorder.
export const packing=['Ski & Stöcke','Skischuhe','Helm & Skibrille','Handschuhe','Skijacke & Skihose','Thermowäsche','Mütze & Schal','Sonnencreme','Ausweis & Karten','Ladekabel','Kulturbeutel','Kleider für den Abend','Badehosen'];
const wellness='Sauna, Erlebnisdusche und Ruheraum';
const timeZone='Europe/Zurich';
const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const iso=t=>dayFormat.format(new Date(t));
const isoFile=t=>iso(t).replaceAll('-','').replaceAll(':','').replace(' ','_');
export const dateLabel=t=>new Intl.DateTimeFormat('de-CH',{timeZone,dateStyle:'medium',timeStyle:'short'}).format(t);
export const money=c=>'CHF '+(c/100).toLocaleString('de-CH',{minimumFractionDigits:2,maximumFractionDigits:2});
export const escape=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const xml=s=>escape(String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/_x([a-f0-9]{4})_/gi,'_x005F_x$1_'));
const declaration='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function rels(items){
  return declaration+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
  items.map(([kind,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+kind+'" Target="'+path+'"/>').join('')+'</Relationships>';
}
function sheetStyles(){
 const fonts=[['20354F',10,0],['FFFFFF',14,1],['FFFFFF',10,1],['124D67',10,1]];
 const fills=['none','gray125','103254','246784','EDF6FA'];
 const formats=[[0,0,0],[1,2,0],[2,3,0],[0,0,164],[0,0,165],[3,4,164],[3,4,0]];
 return declaration+'<styleSheet xmlns="'+ns+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00;[Red](#,##0.00);&quot;–&quot;"/><numFmt numFmtId="165" formatCode="dd.mm.yyyy hh:mm"/></numFmts>'+
 '<fonts count="4">'+fonts.map(([c,s,b])=>'<font>'+(b?'<b/>':'')+'<sz val="'+s+'"/><color rgb="FF'+c+'"/><name val="Calibri"/></font>').join('')+'</fonts>'+
 '<fills count="5">'+fills.map((c,i)=>i<2?'<fill><patternFill patternType="'+c+'"/></fill>':'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills>'+
 '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="7">'+formats.map(([f,b,n])=>'<xf numFmtId="'+n+'" fontId="'+f+'" fillId="'+b+'" borderId="0" xfId="0" applyAlignment="1" applyFill="1" applyNumberFormat="1" applyFont="1"><alignment vertical="center" wrapText="1"'+(n?' horizontal="right"':'')+'/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
const col=i=>String.fromCharCode(65+i);
const amount=(n,formula)=>({v:n/100,s:formula?5:3,formula});
const when=t=>({v:Date.parse(iso(t).replace(' ','T')+'Z')/86400000+25569,s:4});
function cell(pos,x,style=0){
  // Only code-defined totals use formulas. Member text is always literal, including "=".
  if(typeof x==='object'&&x!==null&&Number.isFinite(x.v))return '<c r="'+pos+'" s="'+x.s+'">'+(x.formula?'<f>'+xml(x.formula)+'</f>':'')+'<v>'+x.v+'</v></c>';
  return '<c r="'+pos+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(x)+'</t></is></c>';
}
function sheet({title,cols,widths,rows,footer}){
 const edge=col(cols.length-1);
 const row=(n,xs,h,s=0)=>'<row r="'+n+'" ht="'+h+'" customHeight="1">'+xs.map((x,i)=>cell(col(i)+n,x,s)).join('')+'</row>';
 const height=xs=>Math.min(405,Math.max(24,...xs.map((x,i)=>typeof x==='string'?6+15*x.split('\n').reduce((n,l)=>n+Math.max(1,Math.ceil(l.length/(widths[i]*.85))),0):0)));
 const bottom=rows.length+2;
 return declaration+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0" showGridLines="1"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+
 widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+
 row(1,[title],32,1)+row(2,cols,30,2)+rows.map((r,i)=>row(i+3,r,height(r))).join('')+(footer?row(bottom+1,footer,28,6):'')+
 '</sheetData><autoFilter ref="A2:'+edge+bottom+'"/><mergeCells count="1"><mergeCell ref="A1:'+edge+'1"/></mergeCells><pageMargins left="0.35" right="0.35" top="0.6" bottom="0.6" header="0.2" footer="0.2"/></worksheet>';
}
function byKind(state,k){return state.rows.filter(r=>r.kind===k).sort((a,b)=>a.stamp-b.stamp)}
const nameList=r=>r.people.map(p=>names[p]).join(', ');
export async function workbook(state){
 const z=new Zip(),put=(path,x)=>z.add(path,x,state.created);
 const notes=byKind(state,'note'),bills=byKind(state,'expense'),plans=byKind(state,'plan'),spot=byKind(state,'spot')[0];
 const paid=names.map(()=>0),shares=names.map(()=>0);
 const expenses=bills.map(b=>{
    paid[b.person]+=b.cents;
    const split=names.map(()=>0);
    b.people.forEach((p,i)=>{const n=Math.floor(b.cents/b.people.length)+(i<b.cents%b.people.length?1:0);shares[p]+=n;split[p]=n});
    return [when(b.stamp),b.text,names[b.person],amount(b.cents),nameList(b),...split.map(n=>amount(n))];
 });
 const sum=(letter,n)=>bills.length?amount(n,'SUM('+letter+'3:'+letter+(bills.length+2)+')'):amount(0);
 const pages=[
 {name:'Pinnwand',title:'Davos 2026   /   Pinnwand',cols:['Zeit (Schweiz)','Von','Nachricht'],widths:[23,18,82],rows:notes.map(n=>[when(n.stamp),names[n.person],n.text])},
 {name:'Ausgaben',title:'Davos 2026   /   Ausgaben und Anteile in CHF',cols:['Erfasst (Schweiz)','Ausgabe','Bezahlt von','Betrag (CHF)','Aufgeteilt auf',...names],widths:[22,34,17,16,34,15,15,15,15],rows:expenses,
 footer:['','Total aller Ausgaben','',sum('D',paid.reduce((a,b)=>a+b,0)),'',...shares.map((n,i)=>sum(col(i+5),n))]},
 {name:'Salden',title:'Davos 2026   /   Abrechnung in CHF',cols:['Person','Bezahlt','Eigener Anteil','Guthaben (+) / Schuld (−)'],widths:[22,19,22,31],rows:names.map((n,i)=>[n,amount(paid[i]),amount(shares[i]),amount(paid[i]-shares[i],'B'+(3+i)+'-C'+(3+i))])},
 {name:'Programm',title:'Davos 2026   /   Reiseprogramm',cols:['Datum','Uhrzeit','Termin','Ort'],widths:[18,17,46,44],rows:[
 ['26.–28.12.2026','','Skitage in Davos','Hotel Strela, Obere Strasse 39, Davos Platz'],['27.12.2026','','Christians Geburtstag',''],
 ...plans.sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time)).map(p=>[p.day+'.12.2026',p.time,p.text,p.place]),
 ...(spot?[['Treffpunkt',spot.when,'Vereinbarter Ort',spot.text]]:[])]},
 {name:'Packlisten',title:'Davos 2026   /   Packlisten',cols:['Gegenstand',...names],widths:[32,17,17,17,17],rows:packing.map((v,i)=>[v,...names.map((_,p)=>state.rows.some(r=>r.kind==='check'&&r.item===i&&r.person===p&&r.on)?'Erledigt':'Offen')])}
 ];
 const overrides=[['workbook.xml','sheet.main'],['styles.xml','styles'],...pages.map((_,i)=>['worksheets/sheet'+(i+1)+'.xml','worksheet'])];
 await put('[Content_Types].xml',declaration+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
 overrides.map(([p,t])=>'<Override PartName="/xl/'+p+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+t+'+xml"/>').join('')+'</Types>');
 await put('_rels/.rels',rels([['officeDocument','xl/workbook.xml']]));
 await put('xl/workbook.xml',declaration+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+pages.map((p,i)=>'<sheet name="'+p.name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 await put('xl/_rels/workbook.xml.rels',rels([...pages.map((_,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']),['styles','styles.xml']]));
 await put('xl/styles.xml',sheetStyles());
 for(const [i,p] of pages.entries())await put('xl/worksheets/sheet'+(i+1)+'.xml',sheet(p));
 return z.finish(mime);
}

function offline(state,photos){
  const wall=byKind(state,'note'),bills=byKind(state,'expense'),plans=byKind(state,'plan'),spot=byKind(state,'spot')[0];
  const list=(xs,fn)=>xs.length?xs.map(fn).join(''):'<p>Keine Einträge.</p>';
  return '<!doctype html><html lang="de-CH"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src &apos;self&apos; file:; media-src &apos;self&apos; file:; base-uri &apos;none&apos;">'+
    '<title>Davos 2026 · Reisealbum</title><style>*{box-sizing:border-box}body{margin:auto;padding:20px;max-width:1020px;font:17px/1.55 system-ui;background:#edf3f9;color:#102e54}header{background:linear-gradient(90deg,#082341cc,transparent),url(Medien/panorama.webp) center/cover;border-radius:22px;padding:6% 5%;color:white}h1{font-size:clamp(40px,8vw,76px);margin:0;letter-spacing:-.05em}h2{margin-top:1.6em}p{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#16577d}video{width:100%;max-height:74vh;border-radius:16px;background:black}.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(215px,100%),1fr));gap:15px}figure,article{margin:0 0 10px;background:white;padding:15px;border-radius:14px}figure img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px}figcaption,small{font-size:14px}article p{margin:.4em 0}</style>'+
    '<header>26. – 28. Dezember 2026<h1>Davos</h1>Christian · Evelin · Roger · Tom</header>'+
    '<p>Gesichert am '+escape(dateLabel(state.created))+' · <a href="Davos.xlsx">Excel mit Kosten, Salden, Terminen und Packlisten</a></p>'+
    (state.media.some(m=>m.file==='film.mp4')?'<h2>Zimmer 11</h2><video controls preload="none" poster="Medien/poster.webp" src="Medien/film.mp4"></video>':'')+
    '<h2>Unser Fotoalbum</h2><div class="gallery">'+list(photos,p=>'<figure><a href="'+p.file+'"><img loading="lazy" src="'+p.file+'" alt="Albumfoto"></a><figcaption>'+names[p.person]+' · '+escape(dateLabel(p.stamp))+'</figcaption></figure>')+'</div>'+
    '<h2>Unsere Skitage</h2><article><b><a href="Medien/hotel.jpg">Hotel Strela</a></b><p>Obere Strasse 39, 7270 Davos Platz · 081 417 65 90</p><p>Wellness im Haus · '+wellness+'</p><p>27. Dezember · Christians Geburtstag</p>'+
    (spot?'<p>Treffpunkt · '+escape(spot.text)+' '+escape(spot.when)+'</p>':'')+plans.sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time)).map(p=>'<p>'+p.day+'. Dezember · '+escape(p.time)+' · '+escape(p.text)+' '+escape(p.place)+'</p>').join('')+'</article>'+
    '<h2>Pinnwand</h2>'+list(wall,n=>'<article><b>'+names[n.person]+'</b> · '+escape(dateLabel(n.stamp))+'<p>'+escape(n.text)+'</p></article>')+
    '<h2>Ausgaben · '+escape(money(bills.reduce((s,b)=>s+b.cents,0)))+'</h2>'+list(bills,b=>'<article><b>'+escape(money(b.cents))+'</b> · '+escape(b.text)+'<p>Bezahlt von '+names[b.person]+' für '+nameList(b)+'</p></article>')+
    '<p><small>Die Fotos entsprechen der gespeicherten Albumqualität. Das Archiv ist privat und unverschlüsselt.</small></p></html>';
}
export function fileName(type,stamp){
  return 'Davos_2026_'+({album:'Fotos',all:'Gesamtsicherung',excel:'Reisedaten'})[type]+'_'+isoFile(stamp)+(type==='excel'?'.xlsx':'.zip');
}
export async function archive(state,type,getBlob,progress,signal,sink){
  const full=type==='all';
  const photos=byKind(state,'photo').map(p=>({...p,file:'Fotos/'+isoFile(p.stamp)+'_'+names[p.person]+'_'+p.id+'.jpg'}));
  if(!full&&!photos.length)throw Error('Noch keine Fotos im Album.');
  if(state.storageOK&&photos.some(p=>p.bytes==null))throw Error('Ein Foto fehlt im Speicher. Sicherung abgebrochen. Bitte aktualisieren.');
  const z=new Zip(sink,signal);
  const jobs=photos.map(p=>({from:'api/photo/'+p.id,to:p.file,bytes:p.bytes,stamp:p.stamp}));
  if(full){
    await z.add('Reisealbum.html',offline(state,photos),state.created);
    await z.add('Davos.xlsx',await workbook(state),state.created);
    const snapshot={format:'Davos 2026',version:1,stand:new Date(state.created).toISOString(),timeZone,
      reise:{beginn:'2026-12-26',ende:'2026-12-28',ort:'Davos Platz',hotel:'Hotel Strela',adresse:'Obere Strasse 39, 7270 Davos Platz',tel:'+41814176590',wellness,kalender:['Skitage in Davos','27.12.2026 – Christians Geburtstag']},
      personen:names,packliste:packing,gruppenrechte:state.policy.permissions,eintraege:state.rows,
      fotos:photos.map(p=>({id:p.id,link:p.file})),medien:state.media};
    await z.add('Reisedaten.json',JSON.stringify(snapshot,null,2),state.created);
    for(const m of state.media)jobs.push({from:'media/'+m.file,to:'Medien/'+m.file,bytes:m.bytes,stamp:state.created});
  }
  for(const [i,job] of jobs.entries()){
    check(signal);progress(i,jobs.length);
    const blob=await getBlob(job.from,signal);
    if(!blob.size||(job.bytes!=null&&blob.size!==job.bytes))throw Error('Eine Datei ist unvollständig. Bitte lade die Sicherung erneut.');
    await z.add(job.to,blob,job.stamp);
  }
  progress(jobs.length,jobs.length);check(signal);
  return z.finish();
}
