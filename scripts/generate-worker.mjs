import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { packing } from '../davos/admin/archive.js';

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const templatePath = path.join(root, "worker/index.template.js");
const outputPath = path.join(root, "dist/server/index.js");
const contentTypeFor = (name) => ({
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".pdf": "application/pdf",
}[path.extname(name).toLowerCase()] || "application/octet-stream");

const template = await readFile(templatePath, "utf8");
const load = (file) => readFile(path.join(root, "davos", file), 'utf8');
const meta=await load('meta.html'), install=await load('install.html');
const html=async f=>(await load(f)).replace('<!--meta-->',()=>meta).replace('<!--install-->',()=>install);
const dv={login:await html('login.html'),home:await html('home.html'),app:await load('app.js'),css:await load('app.css'),public:{},vault:{}};
const messages=await load('messages.js');
dv.app=dv.app.replace('/* davos messages */',()=>messages);
dv.css+='\n'+await load('messages.css');
dv.app=dv.app.replace('__PACKING__',()=>JSON.stringify(packing));
// Reuse the independently tested forecast functions in the protected app.
const skiForecast=(await load('ski-weather.js')).replace(/^export /gm,'');
dv.app=dv.app.replace('/* ski-weather */',()=>skiForecast);
dv.css+='\n'+await load('ski-weather.css');
// Keep the playful forecast and its animation inside the protected trip app.
const mountains=await load('wish/panorama.svg');
const wish=(await load('wish/weather.html')).replace('<!--mountains-->',()=>mountains);
dv.home=dv.home.replace('<!--wish-weather-->',()=>wish);
dv.css+='\n'+await load('wish/weather.css');
const groupMap=await load('map/group.html');
const mapPanel=(await load('map/panel.html')).replace('<!--group-->',()=>groupMap);
const groupCode=await load('map/group.js');
dv.app=dv.app.replace('/* group map */',()=>groupCode);
dv.home=dv.home.replace('<!--town-map-->',()=>mapPanel);
dv.app+='\n'+await load('map/map.js');
dv.css+='\n'+await load('map/leaflet/leaflet.css')+'\n'+await load('map/map.css')+'\n'+await load('map/group.css');
// Only the locally hosted Leaflet library is public. The map, places and
// all itinerary links stay in the authenticated page and application code.
const leaflet='/*!\n'+await load('map/leaflet/LICENSE')+'\n*/\n'+(await load('map/leaflet/leaflet.js')).split('//# sourceMappingURL')[0];
dv.public['leaflet.js']={type:contentTypeFor('map.js'),b64:Buffer.from(leaflet).toString('base64')};
// Keep the accommodation photo behind the same session as the itinerary.
dv.hotelPhoto=(await readFile(path.join(root,'davos','hotel.jpg'))).toString('base64');
const types={'.webp':'image/webp','.svg':'image/svg+xml'};
for(const name of ['base.css','base.js','manifest.webmanifest','sw.js','panorama.webp','icon.svg','icon-180.png','icon-192.png','icon-512.png','LICENSE-lucide']){
 let buf=await readFile(path.join(root,'davos',name));
 if(name==='base.js') {
   const icons=await load('icons.json');
   buf=Buffer.from('/*! Lucide icons. See /davos/LICENSE-lucide */\n'+buf.toString().replace('__ICONS__',()=>icons));
 }
 dv.public[name]={type:types[path.extname(name)]||contentTypeFor(name),b64:buf.toString('base64')};
}
const guideDialog=await load('help/dialog.html'), guideCode=await load('help/guide.js');
dv.home=dv.home.replace('<!--guide-dialog-->',()=>guideDialog);
dv.app=dv.app.replace('/* help guide */',()=>guideCode);
dv.css+='\n'+await load('help/guide.css');
// Keep guide media out of the public PWA's asset list. The authenticated
// handler reads 192 KiB blocks so a seek never needs to decode the full movie.
dv.guideFiles={};
for(const file of ['demo.mp4',...['install','bell','wall','share','friends','photos','money','pack','wish'].map(name=>name+'.webp')]){
 let buf;
 try{
  buf=await readFile(path.join(root,'davos','help',...(file.endsWith('.mp4')?[]:['images']),file));
 }catch(error){
  if(file==='demo.mp4'&&error.code==='ENOENT')continue;
  throw error;
 }
 const chunks=[],step=192*1024;
 for(let i=0;i<buf.length;i+=step)chunks.push(buf.subarray(i,i+step).toString('base64'));
 dv.guideFiles[file]={chunks,size:buf.length};
}

// The personalised movie stays with the group. Keep the illustrated help
// functional when building just the private repository without the local MP4.
if(!dv.guideFiles['demo.mp4']){
 dv.home=dv.home
   .replace('Hilfe und Demo-Video','Hilfe zur Davos-App')
   .replace('Hilfe und Demo-Video','Hilfe zur Davos-App')
   .replace('60 Sekunden für die erste Tour','Neun kurze Anleitungen')
   .replace('<button type="button" id="guide-watch"', '<p class="hint">Die persönliche Demo findest du nach der Anmeldung in der <a href="https://biberstein-it.com/davos/#hilfe" rel="noreferrer">Davos-App der Gruppe</a>.</p><button type="button" id="guide-watch"');
 dv.css+='\n#guide-watch, #guide-topics [data-at]{display:none!important}';
}
const adminIcons=await load('icons.json');
dv.admin={page:await load('admin/index.html'),css:await load('admin/admin.css'),
  'admin.js':(await load('admin/admin.js')).replace('__ICONS__',()=>adminIcons),
  'archive.js':await load('admin/archive.js')};
const server=(await Promise.all(['davos.js','admin.js','lib/webpush.js','push.js','positions.js'].map(f=>readFile(path.join(root,'worker',f),'utf8')))).join('\n');
// Portraits and video stay private. A separate, local media file is optional.
try {
  dv.vault=JSON.parse(await load('vault.json'));
} catch (error) {
  if (error.code!=='ENOENT') throw error;
}
if (!dv.vault['film.mp4']) {
  dv.home=dv.home
    .replace(/<a href="#film" class="teaser">.*?<\/a>/,'')
    .replace(/<article class="card cinema">[\s\S]*?<\/article>/,
      '<article class="card cinema"><h2>Zimmer 11 · Davos</h2><p>Der private Film ist nur auf der Reiseseite der Gruppe verfügbar.</p></article>');
}
dv.home=dv.home.replace(/<span class="avatar face(\d)"><img [^>]*src="\/davos\/media\/([a-z]+\.webp)"[^>]*><\/span>/g,
  (html,i,file)=>dv.vault[file]?html:'<span aria-hidden="true" class="avatar initial">'+['C','E','R','T'][i]+'</span>');
dv.css+='\n.avatar.initial{display:grid;place-items:center;background:var(--ice);color:var(--sky)}';
const result=template.replace('__DAVOS_SERVER__',()=>server.replace('__DAVOS_PAYLOAD__',()=>JSON.stringify(dv)));
await mkdir(path.dirname(outputPath),{recursive:true});
await writeFile(outputPath,result);
console.log('Davos · dist/server/index.js');
