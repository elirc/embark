/**
 * `/api/account`: `PATCH` changes the display name; `DELETE` (with the password) deletes the
 * account and every row that belongs to it (sessions, progress, code, certificates cascade).
 */
import { deleteUser, publicUser, setDisplayName } from "@/lib/auth/accounts";
import {
  apiError,
  clearSessionCookie,
  guardMutation,
  limitUser,
  ok,
  readBody,
  requireSession,
  withSession,
} from "@/lib/auth/api";
import { verifyPassword } from "@/lib/auth/password";
import { DeleteAccountSchema, ProfileSchema } from "@/lib/auth/schemas";
import { getDb } from "@/lib/db/client";

export async function PATCH(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  // Per account (it needs a session): 10 renames, then one every 30 s.
  const limited = limitUser("profile", auth.session.user.id);
  if (limited) return limited;
  const body = await readBody(request, ProfileSchema);
  if ("response" in body) return body.response;
  const user = setDisplayName(getDb(), auth.session.user.id, body.data.displayName);
  if (!user) return apiError(401, "unauthorized", "Log in to continue.");
  return withSession(ok({ user: publicUser(user) }), auth.session, request);
}

export async function DELETE(request: Request) {
  const blocked = guardMutation(request, "account");
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const limited = limitUser("account", auth.session.user.id);
  if (limited) return limited;
  const body = await readBody(request, DeleteAccountSchema);
  if ("response" in body) return body.response;
  const { user } = auth.session;
  if (!(await verifyPassword(user.passwordHash, body.data.password))) {
    const message = "That password is not right.";
    return apiError(400, "invalid_credentials", message, { password: message });
  }
  deleteUser(getDb(), user.id);
  const response = ok({ ok: true });
  clearSessionCookie(response);
  return response;
}
