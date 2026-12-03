import {getStore,getDeployStore} from '@netlify/blobs';
import {createHash,timingSafeEqual,randomUUID} from 'node:crypto';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
const json=(x,status=200)=>Response.json(x,{status,headers});
const hash=x=>createHash('sha256').update(x).digest();
const categories=['Beverage Science','Molecular Mixology','Modern Techniques','Indian Botanicals','Recipe Development','Fermentation','Films'];
const valid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
export default async function(req,context){
try{
 const url=new URL(req.url),action=url.searchParams.get('action')||'public',id=url.searchParams.get('id');
 const secret=process.env.PHOTO_ADMIN_PASSWORD,admin=!!(secret&&secret.length>=14&&timingSafeEqual(hash(req.headers.get('authorization')||''),hash('Bearer '+secret)));
 const store=context.deploy?.context==='production'?getStore({name:'liquid-content-v1',consistency:'strong'}):getDeployStore({name:'liquid-content-preview',consistency:'strong'});
 if(req.method==='GET'&&(action==='public'||(admin&&action==='list'))){
 const {blobs}=await store.list({prefix:'entry/'});
 const entries=(await Promise.all(blobs.map(b=>store.get(b.key,{type:'json'})))).filter(Boolean);
 return json(entries.filter(x=>action==='list'||x.published).sort((a,b)=>b.updated.localeCompare(a.updated)));
 }
 if(!admin)return json({error:'Administrator authentication required'},401);
 if(req.method!=='POST')return json({error:'Not found'},404);
 if(Number(req.headers.get('content-length')||0)>160000)return json({error:'Content too large'},413);
 const raw=await req.text();if(raw.length>160000)return json({error:'Content too large'},413);
 const b=JSON.parse(raw);
 if(action==='save'){
 const title=typeof b.title==='string'?b.title.trim():'',body=typeof b.body==='string'?b.body.trim():'',summary=typeof b.summary==='string'?b.summary.trim():'';
 if(!title||title.length>160||!body||body.length>80000||summary.length>600||!categories.includes(b.category))return json({error:'Invalid content fields'},400);
 if(b.id&&!valid(b.id))return json({error:'Invalid ID'},400);
 const key='entry/'+(b.id||randomUUID()),old=b.id?await store.get(key,{type:'json'}):null;
 if(b.id&&!old)return json({error:'Not found'},404);
 const entry={id:key.slice(6),title,body,summary,category:b.category,published:false,updated:new Date().toISOString()};
 await store.setJSON(key,entry);return json(entry);
 }
 if(action==='visibility'&&valid(id)&&typeof b.published==='boolean'){
 const key='entry/'+id,old=await store.getWithMetadata(key,{type:'json'});if(!old)return json({error:'Not found'},404);
 const next={...old.data,published:b.published,updated:new Date().toISOString()};const result=await store.setJSON(key,next,{onlyIfMatch:old.etag});if(!result.modified)return json({error:'Entry changed; reload and retry'},409);return json(next);
 }
 return json({error:'Not found'},404);
}catch(e){console.error('Content service failure',e.name);return json({error:'Content service unavailable or invalid request'},503);}
}