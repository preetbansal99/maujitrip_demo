export function json(data:unknown,status=200) {
  return Response.json(data,{status, headers:{"Cache-Control":"private, no-store"}});
}
export function signInRequired(){
  return json({error:"Sign in to save trips or preferences."},401);
}
export function badOrigin(req:Request) {
  const origin = req.headers.get("origin"); if (!origin) return false;
  try { return origin !== new URL(req.url).origin && (new URL(origin).host !== req.headers.get("host") || !["http:","https:"].includes(new URL(origin).protocol)); } catch { return true; }
}
export async function readJson(req:Request, limit=49152):Promise<Record<string,unknown>|null> {
  if (!(req.headers.get("content-type")||"").toLowerCase().startsWith("application/json") || Number(req.headers.get("content-length")||0)>limit) return null;
  const reader = req.body?.getReader(); if(!reader) return null;
  const decoder=new TextDecoder(); let length=0, s="";
  try { for(;;) {const r=await reader.read(); if(r.done) break; length+=r.value.byteLength; if(length>limit){await reader.cancel();return null;} s+=decoder.decode(r.value,{stream:true});} const v:unknown=JSON.parse(s+decoder.decode()); return v && typeof v==="object" && !Array.isArray(v)? v as Record<string,unknown>:null; } catch {return null;}
}
