import { json, badOrigin, signInRequired } from "@/lib/server/http";
import { currentOwner } from "@/lib/server/owner";
import { getSnapshot, deleteSnapshot } from "@/lib/server/d1";
import { validId } from "@/lib/planner/storage";

export const dynamic="force-dynamic";
type Ctx={params:Promise<{id:string}>};

export async function GET(req:Request,ctx:Ctx) {
  const [{id},owner] = await Promise.all([ctx.params,currentOwner()]);
  if (!owner) return signInRequired();
  try {
    const trip = validId(id) ? await getSnapshot(owner,id) : null;
    return trip ? json({...trip,source:"demo"}) : json({error:"No saved trip found."},404);
  } catch {
    return json({error:"Saved trips are unavailable."},503);
  }
}

export async function DELETE(req:Request,ctx:Ctx) {
  if (badOrigin(req)) return json({error:"Use this site's planner."},403);
  const [{id},owner] = await Promise.all([ctx.params,currentOwner()]);
  if (!owner) return signInRequired();
  try {
    return validId(id) && await deleteSnapshot(owner,id)
      ? json({ok:true}) : json({error:"No saved trip found."},404);
  } catch {
    return json({error:"The trip could not be removed."},503);
  }
}
