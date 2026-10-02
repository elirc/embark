/** `GET /api/certificates/[id]` (public): `{ id, displayName, trackTitle, issuedAt }` or 404. */
import { apiError, ok } from "@/lib/auth/api";
import { getPublicCertificate } from "@/lib/progress/certificates";
import { getContentIndex } from "@/lib/progress/server-index";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const certificate = getPublicCertificate(id, getContentIndex());
  if (!certificate) return apiError(404, "not_found", "There is no certificate with that id.");
  return ok(certificate);
}
