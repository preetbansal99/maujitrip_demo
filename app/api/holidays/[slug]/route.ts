import {readPackage} from "@/lib/server/catalog";
import {json} from "@/lib/server/http";

export const dynamic="force-dynamic";
export async function GET(_:Request,{params}:{params:Promise<{slug:string}>}){
  try{
    const item=await readPackage((await params).slug);
    return item?json({ok:true,source:"maujitrip-public",liveAvailability:false,package:item})
      :json({ok:false,error:"No such package."},404);
  }catch{return json({ok:false,error:"The travel catalogue is temporarily unavailable."},503);}
}
