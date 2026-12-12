export async function GET() {
 return Response.json({ok:false,error:"External supplier access is disabled in this demo."},{status:503});
}
