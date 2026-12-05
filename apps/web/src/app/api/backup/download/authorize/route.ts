import { jsonError, jsonOk } from "@/lib/api/route-helpers";
import { authorizeBackupDownload } from "@/lib/recovery/download";

export const dynamic = "force-dynamic";

/** Host backup download authorize — Ed25519 possession, catalog path only (no arbitrary URLs). */
export async function POST(request: Request) {
  try {
    const rawBodyText = await request.text();
    const result = await authorizeBackupDownload({ rawBodyText, request });
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
