// Local demo only. New passwords and empty stores on each launch.
import http from 'node:http';
import {Readable} from 'node:stream';
import {randomBytes} from 'node:crypto';
import worker from '../dist/server/index.js';
import {stores} from './davos-dev-store.mjs';

const host='127.0.0.1';
const idx=process.argv.indexOf('--port');
const port=Number(idx>=0?process.argv[idx+1]:process.env.PORT||5173);
if (!Number.isInteger(port)||port<1||port>65535) throw Error('Ungültiger Port.');
const origin='http://'+host+':'+port;
const env={
 ...stores(), DAVOS_MOBILES:'[]',
 DAVOS_PASSWORD:randomBytes(10).toString('hex'),
 PRIVATE_PAGE_PASSWORD:randomBytes(10).toString('hex'),
 DAVOS_MEDIA_KEY:randomBytes(32).toString('base64')
};
const server=http.createServer(async (req,res)=>{
 try{
  if (req.headers.host!==host+':'+port) {res.writeHead(400).end();return}
  const url=new URL(req.url,origin);
  if (url.origin!==origin) {res.writeHead(400).end();return}
  const opts={method:req.method,headers:new Headers(req.headers)};
  if(!['GET','HEAD'].includes(req.method)){opts.body=Readable.toWeb(req);opts.duplex='half'}
  const result=await worker.fetch(new Request(url,opts),env);
  const headers=Object.fromEntries(result.headers.entries());
  if(headers['set-cookie'])headers['set-cookie']=headers['set-cookie'].replace('; Secure','');
  res.writeHead(result.status,headers);
  if(result.body&&req.method!=='HEAD')Readable.fromWeb(result.body).pipe(res);else res.end();
 }catch{res.writeHead(500).end()}
});
server.listen(port,host,()=>{
 console.log('Lokale Vorschau mit leeren Testdaten. Beim Beenden gehen alle Änderungen verloren.');
 console.log('Reiseseite  ',origin+'/davos/','  Passwort',env.DAVOS_PASSWORD);
 console.log('Verwaltung  ',origin+'/privat/davos/','  Passwort',env.PRIVATE_PAGE_PASSWORD);
});
