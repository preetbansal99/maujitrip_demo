import {catalogResponse} from "@/lib/server/catalog";

export const dynamic = "force-dynamic";
export const GET=(request:Request)=>catalogResponse(request,"activities");
