import {catalogResponse,readInfo} from "@/lib/server/catalog";
import {json} from "@/lib/server/http";

export const dynamic = "force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(section==="destinations"||section==="categories"||section==="offers"||section==="searchForms")
    return catalogResponse(request,section);
  if(section==="policies"||section==="faqs"||section==="guides"){
    try {
      const rows=await readInfo(section,500);
      return json({ok:true,source:"maujitrip-public",count:rows.length,[section]:rows});
    } catch {return json({ok:false,error:"The travel catalogue is temporarily unavailable."},503);}
  }
  return json({ok:false,error:"No such catalogue section."},404);
}
