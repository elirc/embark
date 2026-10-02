/** `GET /api/progress`: the signed-in learner's full progress snapshot, settings and certificates. */
import { ok, requireSession, withSession } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";
import { listCertificates } from "@/lib/progress/certificates";
import { getStoredSettings, loadProgress } from "@/lib/progress/server";

export async function GET(request: Request) {
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const db = getDb();
  const userId = auth.session.user.id;
  return withSession(
    ok({
      data: loadProgress(db, userId),
      settings: getStoredSettings(db, userId),
      certificates: listCertificates(userId, db),
    }),
    auth.session,
    request,
  );
}
