import { json, badOrigin, readJson, signInRequired } from "@/lib/server/http";
import { currentOwner } from "@/lib/server/owner";
import { readNote, appendNote } from "@/lib/server/d1";
import { sanitizeMemoryText } from "@/lib/ai/system";

export const dynamic="force-dynamic";

export async function GET() {
  const owner = await currentOwner();
  if (!owner) return signInRequired();
  try {
    return json({ok:true,memory:await readNote(owner)});
  } catch {
    return json({error:"Preferences are unavailable."},503);
  }
}

export async function POST(req:Request) {
  if (badOrigin(req)) return json({error:"Use this site's planner."},403);
  const owner = await currentOwner();
  if (!owner) return signInRequired();
  const body = await readJson(req,4096);
  const text = typeof body?.append==="string" ? body.append.trim() : "";
  if (!text || text.length>200 || sanitizeMemoryText(text)!==text || /[\w.+-]+@[\w.-]+\.\w+|(?:\d[\s-]?){8,}/.test(text))
    return json({error:"Use a short travel preference, not contact details or credentials."},400);
  try {
    const memory = await appendNote(owner,text);
    return memory === null ? json({error:"Preference notes are full."},409) : json({ok:true,memory});
  } catch {
    return json({error:"The preference could not be saved."},503);
  }
}
