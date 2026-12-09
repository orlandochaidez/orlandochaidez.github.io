
const send=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const units=(n,i,k)=>Math.floor(n/k)+(i<n%k?1:0);
export default {async fetch(req,env){
const path=new URL(req.url).pathname;

if(path!='/pitch-in/api')return new Response('',{status:404});
try{
const db=env.DB;
await db.prepare('CREATE TABLE IF NOT EXISTS offers (id TEXT PRIMARY KEY, body TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0)').run();
let token=(req.headers.get('Cookie')||'').match(/(?:^|; )pitch=([a-f0-9-]{36})(?:;|$)/)?.[1];
if(req.method==='GET'){
token ||=crypto.randomUUID();
const rows=(await db.prepare('SELECT body FROM offers ORDER BY rowid DESC').all()).results;
const result=send(rows.map(row=>{const d=JSON.parse(row.body);return {...d,people:new Set(d.owners.filter(Boolean)).size,owners:d.owners.map(o=>o===token?'you':o?'taken':'')};}));
result.headers.append('Set-Cookie','pitch='+token+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=31536000');return result;}
if(req.method!=='POST'||!token||req.headers.get('Origin')!==new URL(req.url).origin)return send('Refresh the page and try again.',403);
const b=await req.json();
if(b.action==='create'){
if(!['title','unit','place','category'].every(k=>typeof b[k]==='string'&&b[k].trim()&&b[k].length<=120)||!Number.isInteger(b.parts)||b.parts<2||b.parts>50||!Number.isInteger(b.count)||b.count<b.parts||b.count>10000||!Number.isInteger(b.cents)||b.cents<b.count||b.cents>10000000||!Number.isFinite(b.deadline)||b.deadline<=Date.now()||!Number.isFinite(b.pickup)||b.pickup<b.deadline)return send('Check the quantities, price and pickup times.',400);
const {title,unit,place,category,parts,count,cents,deadline,pickup}=b;
const d={id:crypto.randomUUID(),title,unit,place,category,parts,count,cents,deadline,pickup,owners:Array(parts).fill('')};d.owners[0]=token;
await db.prepare('INSERT INTO offers(id,body) VALUES(?,?)').bind(d.id,JSON.stringify(d)).run();return send(true);}
const row=await db.prepare('SELECT body,rev FROM offers WHERE id=?').bind(String(b.id)).first();if(!row)return send('Listing unavailable.',404);
const d=JSON.parse(row.body);
if(b.action!=='claim'||d.deadline<=Date.now()||!Array.isArray(b.slots)||!b.slots.length||b.slots.some(i=>!Number.isInteger(i)||i<0||i>=d.parts||d.owners[i]))return send('These shares are unavailable. Refresh and choose again.',409);
b.slots.forEach(i=>d.owners[i]=token);
const r=await db.prepare('UPDATE offers SET body=?,rev=rev+1 WHERE id=? AND rev=?').bind(JSON.stringify(d),d.id,row.rev).run();return r.meta.changes?send(true):send('Someone just joined. Please try again.',409);
}catch{return send('Could not save or load splits. Please retry.',503);}
}};