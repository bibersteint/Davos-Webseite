import {strict as assert} from 'node:assert';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileName,archive,workbook,packing} from '../davos/admin/archive.js';
assert.equal(packing.length,13);
assert.deepEqual(packing.slice(10),['Kulturbeutel','Kleider für den Abend','Badehosen']);
const created=Date.parse('2026-12-27T13:30:00Z');
const example={created,policy:{permissions:{photo:false,note:false,plan:false,expense:false,spot:false}},
 rows:[
  {kind:'note',text:'=1+2 & Grüsse\n<script>alert("Test")</script>',person:0},
  {kind:'expense',text:'Hütte',cents:3001,person:2,people:[0,1,2,3]},
  {kind:'expense',text:'Bahn',cents:1234,person:3,people:[0,3]},
  {kind:'plan',day:27,time:'10:30',text:'Ski',place:'Talstation'},
  {kind:'spot',text:'Davos Platz',when:'Um 10.00 Uhr'},
  {kind:'check',item:0,on:true,person:0},
  {kind:'check',item:10,on:true,person:1},
  {kind:'check',item:11,on:true,person:2},
  {kind:'check',item:12,on:true,person:3},
  {kind:'photo',person:1,bytes:512}
 ].map((r,i)=>({...r,id:crypto.randomUUID(),stamp:created+i})),
 media:[{file:'film.mp4',bytes:512},{file:'hotel.jpg',bytes:512}],storageOK:true};
const fake=async()=>new Blob([new Uint8Array(512).fill(123)]);
const save=(data,type,loader=fake,signal,sink)=>archive(data,type,loader,()=>{},signal,sink);
const excel=await workbook(example),photos=await save(example,'album'),full=await save(example,'all');
assert.ok(excel.size>4000&&photos.size>512&&full.size>excel.size+photos.size);
assert.match(fileName('all',created),/20261227_143000.zip$/);
const empty={...example,rows:[]};
const blank=await workbook(empty);
await assert.rejects(save(empty,'album'),/keine Fotos/);
await assert.rejects(save(example,'all',async()=>new Blob(['test'])),/unvollständig/);
await assert.rejects(save(example,'album',fake,AbortSignal.abort()),e=>e.name==='AbortError');
const big={...example,rows:Array.from({length:300},()=>({...example.rows.at(-1),id:crypto.randomUUID()}))};
const chunks=[];
await save(big,'album',fake,undefined,{write:b=>chunks.push(b)});
assert.equal(chunks.length,301);
const files={'Auswertung.xlsx':excel,'Leer.xlsx':blank,'Fotos.zip':photos,'Reise.zip':full,'Alle300.zip':new Blob(chunks)};
if(process.argv.includes('--samples')){
 const folder=new URL('../.local-preview/exports/',import.meta.url);
 await mkdir(folder,{recursive:true});
 for(const [file,blob] of Object.entries(files))await writeFile(new URL(file,folder),new Uint8Array(await blob.arrayBuffer()));
}
console.log('PASS ZIP, Excel, empty album, 300 photos, interrupted and incomplete exports');
