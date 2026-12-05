import { jsonError, jsonOk } from "@/lib/api/route-helpers";
import { replaceHostAuthority } from "@/lib/recovery/host-replace";

export const dynamic = "force-dynamic";

/** Owner-authorized host replacement (Clerk). Does not use restored local credentials. */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await replaceHostAuthority({ body });
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
