import {json, readJson, badOrigin} from "@/lib/server/http";
import {canonicalPlan} from "@/lib/planner/storage";
// This endpoint generates catalog itineraries. It never labels a rule plan as an AI rewrite.
export async function POST(req:Request){
 if(badOrigin(req))return json({ok:false,error:"Use this site's planner."},403);
 const body=await readJson(req);
 const result=body&&canonicalPlan(body.plan||body);
 if(!result)return json({ok:false,error:"Supply a catalog destination, days, travellers and total budget."},400);
 return json({ok:!!result.plan,code:result.feasibility.code,source:"demo-rules",...result});
}
