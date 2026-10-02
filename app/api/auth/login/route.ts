/** `POST /api/auth/login` (SPEC 5.16). */
import { authenticate, createSession, publicUser } from "@/lib/auth/accounts";
import { apiError, guardMutation, ok, readBody, setSessionCookie } from "@/lib/auth/api";
import { LoginSchema } from "@/lib/auth/schemas";
import { getDb } from "@/lib/db/client";

export async function POST(request: Request) {
  const blocked = guardMutation(request, "login");
  if (blocked) return blocked;
  const body = await readBody(request, LoginSchema);
  if ("response" in body) return body.response;
  const db = getDb();
  const user = await authenticate(db, body.data.email, body.data.password);
  if (!user) {
    return apiError(401, "invalid_credentials", "That email and password don't match an account.");
  }
  const session = createSession(db, user.id);
  const response = ok({ user: publicUser(user) });
  setSessionCookie(response, session.token, session.expiresAt);
  return response;
}
