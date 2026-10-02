/**
 * `POST /api/progress/sync` (SPEC 7): merge a guest snapshot (sign-up, log-in) and/or a batch of
 * events from a signed-in device into the account, then evaluate achievements and issue any
 * certificate earned. Returns the event ids applied and, for a snapshot or `full: true`, the
 * merged state.
 */
import { guardMutation, ok, readBody, requireSession, withSession } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";
import { listCertificates, maybeIssueCertificates } from "@/lib/progress/certificates";
import { applySync } from "@/lib/progress/server";
import { getContentIndex } from "@/lib/progress/server-index";
import { SyncRequestSchema } from "@/lib/progress/sync-schema";

/** A guest snapshot with a lot of saved code can be large. */
const MAX_SYNC_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const body = await readBody(request, SyncRequestSchema, MAX_SYNC_BYTES);
  if ("response" in body) return body.response;
  const db = getDb();
  const userId = auth.session.user.id;
  const index = getContentIndex();
  const result = applySync(db, userId, body.data, {
    index,
    afterWrite: (data) => maybeIssueCertificates(userId, { index, db, data }),
  });
  return withSession(
    ok({ ...result, certificates: listCertificates(userId, db) }),
    auth.session,
    request,
  );
}
