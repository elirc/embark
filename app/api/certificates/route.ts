/**
 * `GET /api/certificates`: the signed-in learner's certificates, newest first, for the
 * dashboard card: `{ certificates: [{ id, track, trackTitle, issuedAt }] }`. 401 for guests
 * (certificates are for signed-in learners only, SPEC 5.15).
 */
import { ok, requireSession, withSession } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";
import { listCertificates } from "@/lib/progress/certificates";
import { getContentIndex } from "@/lib/progress/server-index";

export async function GET(request: Request) {
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const titles = new Map(getContentIndex().tracks.map((t) => [t.slug, t.title]));
  const certificates = listCertificates(auth.session.user.id, getDb())
    .sort((a, b) => b.issuedAt - a.issuedAt)
    .map((c) => ({ ...c, trackTitle: titles.get(c.track) ?? c.track }));
  return withSession(ok({ certificates }), auth.session, request);
}
