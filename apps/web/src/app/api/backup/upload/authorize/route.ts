import { jsonError, jsonOk } from "@/lib/api/route-helpers";
import { authorizeBackupUpload, parseBackupAuthHeaders } from "@/lib/backup/upload";

export const dynamic = "force-dynamic";

/** Host backup upload authorize — Ed25519 possession, not Clerk. */
export async function POST(request: Request) {
  try {
    const rawBodyText = await request.text();
    const auth = parseBackupAuthHeaders(request);
    const result = await authorizeBackupUpload({ rawBodyText, auth });
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
