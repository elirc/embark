/** `GET /api/auth/session`: who is signed in (`{ user: null }` for guests). */
import { publicUser } from "@/lib/auth/accounts";
import { currentSession, ok, withSession } from "@/lib/auth/api";

export async function GET(request: Request) {
  const session = currentSession(request);
  if (!session) return ok({ user: null });
  return withSession(ok({ user: publicUser(session.user) }), session, request);
}
