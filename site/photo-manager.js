const $=id=>document.getElementById(id);
const endpoint="/.netlify/functions/photos";
let token="", urls=[], generation=0;
const status=s=>{$("status").textContent=s;};
async function api(action,options={},id=""){const r=await fetch(endpoint+"?"+new URLSearchParams({action,id}),{...options,cache:"no-store",headers:{...options.headers,Authorization:"Bearer "+token}});if(!r.ok){let error="Request failed";try{error=(await r.json()).error||error;}catch{}throw Error(error);}return r;}
function clear(){generation++;urls.forEach(URL.revokeObjectURL);urls=[];$("archive").replaceChildren();}
async function refresh(){clear();const run=generation;const photos=await (await api("list")).json();if(run!==generation)return;
 for(const p of photos){const card=document.createElement("article"),img=document.createElement("img"),h=document.createElement("h3"),caption=document.createElement("p"),button=document.createElement("button");card.className="photo-entry";img.alt=p.title;h.textContent=p.title;caption.textContent=p.collection+" · "+(p.visible?"Public":"Private");button.type="button";button.className="button";button.textContent=p.visible?"Hide from website":"Show on website";button.addEventListener("click",async()=>{button.disabled=true;try{await api("visibility",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({visible:!p.visible})},p.id);status(p.visible?"Photograph hidden. Previously saved copies cannot be recalled.":"Photograph published.");await refresh();}catch(e){status(e.message);button.disabled=false;}});card.append(img,h,caption,button);$("archive").append(card);
 try{const blob=await (await api("image",{},p.id)).blob();if(run!==generation)return;const url=URL.createObjectURL(blob);urls.push(url);img.src=url;}catch{}}
 if(!photos.length)$("archive").textContent="No photographs uploaded yet.";
}
$("login").addEventListener("submit",async e=>{e.preventDefault();token=$("password").value;$("password").value="";try{await refresh();$("workspace").hidden=false;$("login").hidden=true;status("Signed in. Your private archive is ready.");}catch(e){token="";clear();status(e.message);}});
$("logout").addEventListener("click",()=>{token="";clear();$("workspace").hidden=true;$("login").hidden=false;status("Signed out.");});
async function webCopy(file){const b=await createImageBitmap(file);try{const scale=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale));const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(b,0,0,c.width,c.height);return await new Promise((resolve,reject)=>c.toBlob(x=>x?resolve(x):reject(Error("Cannot create web copy")),"image/jpeg",.82));}finally{b.close();}}
$("upload").addEventListener("submit",async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{const photo=await webCopy($("photo").files[0]),f=new FormData();f.append("photo",photo,"web-copy.jpg");for(const key of ["title","collection","placement","credit"])f.append(key,$(key).value);await api("upload",{method:"POST",body:f});$("upload").reset();status("Added privately. Select Show on website to publish.");await refresh();}catch(e){status(e.message);}finally{button.disabled=false;}});

$("batch-import").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.submitter, report=$("batch-status");button.disabled=true;
 try{
 const file=$("batch-file").files[0];if(!file||file.size>40*1024*1024)throw Error("Choose a collection file under 40 MB");
 const pack=JSON.parse(await file.text());if(pack.version!==1||!Array.isArray(pack.photos)||pack.photos.length>100)throw Error("Invalid collection file");
 let added=0, skipped=0, failed=0;
 for(const p of pack.photos){
  if(!token){report.textContent="Signed out. Import stopped.";break;}
  report.textContent="Importing "+(added+skipped+failed+1)+" of "+pack.photos.length+"…";
  try{
   if(typeof p.jpeg!=="string"||p.jpeg.length>2800000)throw Error("Invalid image");
   const bytes=Uint8Array.from(atob(p.jpeg),c=>c.charCodeAt(0)),f=new FormData();
   f.append("photo",new Blob([bytes],{type:"image/jpeg"}),"web-copy.jpg");
   for(const k of ["title","collection","placement","credit"])f.append(k,String(p[k]||""));
   await api("upload",{method:"POST",body:f});added++;
  }catch(err){if(err.message.includes("Duplicate"))skipped++;else failed++;}
 }
 report.textContent=added+" added privately; "+skipped+" duplicates skipped; "+failed+" failed. Use Show on website to publish.";
 if(token)await refresh();
 }catch(err){report.textContent=err.message;}finally{button.disabled=false;}
});
