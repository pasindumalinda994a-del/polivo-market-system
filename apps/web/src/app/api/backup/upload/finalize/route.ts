import { jsonError, jsonOk } from "@/lib/api/route-helpers";
import { finalizeBackupUpload, parseBackupAuthHeaders } from "@/lib/backup/upload";

export const dynamic = "force-dynamic";

/** Host backup upload finalize — Ed25519 possession, not Clerk. Rechecks revocation. */
export async function POST(request: Request) {
  try {
    const rawBodyText = await request.text();
    const auth = parseBackupAuthHeaders(request);
    const result = await finalizeBackupUpload({ rawBodyText, auth });
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
