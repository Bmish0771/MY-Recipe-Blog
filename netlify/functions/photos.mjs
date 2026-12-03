import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual, randomUUID } from "node:crypto";
const MAX=2*1024*1024;
const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, noarchive"};
const json=(data,status=200)=>Response.json(data,{status,headers});
const hash=s=>createHash("sha256").update(s).digest();
function allowed(req){
 const secret=process.env.PHOTO_ADMIN_PASSWORD;
 return Boolean(secret && secret.length>=24 && timingSafeEqual(hash(req.headers.get("authorization")||""),hash("Bearer "+secret)));
}
function clean(s,max){return typeof s==="string"?s.trim().slice(0,max):"";}
const validId=s=>/^[a-f0-9-]{36}$/.test(s||"");
export default async function(req){
 try{
 const u=new URL(req.url), action=u.searchParams.get("action")||"gallery", id=u.searchParams.get("id");
 const store=getStore({name:"editorial-photo-archive",consistency:"strong"});
 const admin=allowed(req);
 if(action==="gallery"&&req.method==="GET"){
  const {blobs}=await store.list({prefix:"meta/"});
  const rows=await Promise.all(blobs.map(b=>store.get(b.key,{type:"json"})));
  return json(rows.filter(x=>x?.visible).map(({id,title,collection,credit,placement})=>({id,title,collection,credit,placement})));
 }
 if(action==="image"&&req.method==="GET"){
  if(!validId(id))return json({error:"Not found"},404);
  const meta=await store.get("meta/"+id,{type:"json"});
  if(!meta||(!meta.visible&&!admin))return json({error:"Not found"},404);
  const photo=await store.get("image/"+id,{type:"arrayBuffer"});
  if(!photo)return json({error:"Not found"},404);
  return new Response(photo,{headers:{...headers,"Content-Type":"image/jpeg"}});
 }
 if(!admin)return json({error:"Administrator authentication required"},401);
 if(action==="list"&&req.method==="GET"){
  const {blobs}=await store.list({prefix:"meta/"});
  return json((await Promise.all(blobs.map(b=>store.get(b.key,{type:"json"})))).filter(Boolean));
 }
 if(action==="upload"&&req.method==="POST"){
  if(Number(req.headers.get("content-length")||0)>MAX+16384)return json({error:"Image too large"},413);
  const f=await req.formData(), photo=f.get("photo"), title=clean(f.get("title"),120), collection=clean(f.get("collection"),60), credit=clean(f.get("credit"),150);
  const placement=f.get("placement")==="bio"?"bio":"gallery";
  if(!(photo instanceof Blob)||photo.size>MAX||!title||!collection)return json({error:"JPEG up to 2 MB, title and collection required"},400);
  const bytes=new Uint8Array(await photo.arrayBuffer());
  if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return json({error:"JPEG required"},400);
  const {blobs}=await store.list({prefix:"meta/"});
  const all=await Promise.all(blobs.map(b=>store.get(b.key,{type:"json"})));
  const fingerprint=createHash("sha256").update(bytes).digest("hex");
  if(all.some(x=>x&&(x.fingerprint===fingerprint||(placement==="gallery"&&x.placement==="gallery"&&x.collection.toLowerCase()===collection.toLowerCase()&&x.title.toLowerCase()===title.toLowerCase()))))return json({error:"Duplicate photo or cocktail in this collection"},409);
  const newId=randomUUID(), meta={id:newId,title,collection,credit,placement,visible:false,fingerprint};
  await store.set("image/"+newId,bytes.buffer);
  await store.setJSON("meta/"+newId,meta);
  return json(meta,201);
 }
 if(action==="visibility"&&req.method==="POST"){
  if(!validId(id))return json({error:"Not found"},404);
  const old=await store.get("meta/"+id,{type:"json"}), body=await req.json();
  if(!old)return json({error:"Not found"},404);
  if(typeof body.visible!=="boolean")return json({error:"Invalid visibility"},400);
  const next={...old,visible:body.visible};await store.setJSON("meta/"+id,next);return json(next);
 }
 return json({error:"Not found"},404);
 }catch(e){console.error("Photo service failure",e?.name);return json({error:"Photo service temporarily unavailable"},503);}
}
