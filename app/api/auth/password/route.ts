/**
 * `POST /api/auth/password`: change the password (needs the current one). Every session of the
 * account ends; this device gets a fresh one.
 */
import { createSession, deleteUserSessions, setPassword } from "@/lib/auth/accounts";
import {
  apiError,
  guardMutation,
  limitUser,
  ok,
  readBody,
  requireSession,
  setSessionCookie,
} from "@/lib/auth/api";
import { passwordProblem, verifyPassword } from "@/lib/auth/password";
import { ChangePasswordSchema } from "@/lib/auth/schemas";
import { getDb } from "@/lib/db/client";

export async function POST(request: Request) {
  const blocked = guardMutation(request, "password");
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const limited = limitUser("password", auth.session.user.id);
  if (limited) return limited;
  const body = await readBody(request, ChangePasswordSchema);
  if ("response" in body) return body.response;
  const { user } = auth.session;
  if (!(await verifyPassword(user.passwordHash, body.data.currentPassword))) {
    const message = "That is not your current password.";
    return apiError(400, "invalid_credentials", message, { currentPassword: message });
  }
  const problem = passwordProblem(body.data.newPassword, {
    email: user.email,
    displayName: user.displayName,
  });
  if (problem) return apiError(400, "weak_password", problem, { newPassword: problem });
  const db = getDb();
  await setPassword(db, user.id, body.data.newPassword);
  deleteUserSessions(db, user.id);
  const session = createSession(db, user.id);
  const response = ok({ ok: true });
  setSessionCookie(response, session.token, session.expiresAt);
  return response;
}
