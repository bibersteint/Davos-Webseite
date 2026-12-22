// Stand-ins for the D1 and R2 bindings for local tests only.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
export function stores(){
 const sql=new DatabaseSync(':memory:');
 const dir=new URL('../drizzle/',import.meta.url);
 for(const file of readdirSync(dir).filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync(new URL(file,dir),'utf8'));
 const DB={prepare(q){
   const stmt=sql.prepare(q);let args=[];
   return {bind(...params){args=params;return this},async first(){return stmt.get(...args)||null},async all(){return {results:stmt.all(...args)}},async run(){return stmt.run(...args)}}
 },batch:async statements=>Promise.all(statements.map(stmt=>stmt.run()))};
 const objects=new Map();
 const BUCKET={async list({prefix}){
   return {objects:[...objects].filter(([key])=>key.startsWith(prefix)).map(([key,v])=>({key,size:v.byteLength})),truncated:false};
 },async put(k,body){objects.set(k,body)},async get(k){const body=objects.get(k);return body?{body,size:body.byteLength}:null},async delete(k){objects.delete(k)}};
 return {DB,BUCKET};
}
