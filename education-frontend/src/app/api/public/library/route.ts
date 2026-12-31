import { getCachedLibrary } from "@/lib/public-content-cache";

export async function GET() {
  return Response.json(await getCachedLibrary());
}
