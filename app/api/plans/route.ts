import { json, badOrigin, readJson, signInRequired } from "@/lib/server/http";
import { currentOwner } from "@/lib/server/owner";
import { saveSnapshot, listSnapshots } from "@/lib/server/d1";
import { canonicalPlan } from "@/lib/planner/storage";

export const dynamic="force-dynamic";

export async function GET() {
  const owner = await currentOwner();
  if (!owner) return signInRequired();
  try {
    return json({plans: await listSnapshots(owner), source:"demo"});
  } catch {
    return json({error:"Saved trips are unavailable."},503);
  }
}

export async function POST(req:Request) {
  if (badOrigin(req)) return json({error:"Use this site's planner."},403);
  const owner = await currentOwner();
  if (!owner) return signInRequired();
  const body = await readJson(req);
  const result = body && canonicalPlan(body.plan || body);
  if (!result) return json({error:"Choose a catalog destination, 2–21 days, 1–20 travellers and a positive total budget."},400);
  if (!result.plan) return json({error:result.feasibility.reason,code:result.feasibility.code},422);
  try {
    const saved = await saveSnapshot(owner,result.plan);
    if (!saved) return json({error:"You have reached 100 saved trips. Remove a trip to make room."},409);
    return json({id:saved.id,url:`/planner/${saved.id}`,source:"demo"}, saved.created?201:200);
  } catch {
    return json({error:"The trip could not be saved. Please try again."},503);
  }
}
