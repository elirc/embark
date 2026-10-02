/** `POST /api/auth/reset-confirm`: set a new password with a reset token; ends every session. */
import {
  consumeResetToken,
  deleteUserSessions,
  findUserById,
  invalidateResetTokens,
  setPassword,
} from "@/lib/auth/accounts";
import { apiError, guardMutation, ok, readBody } from "@/lib/auth/api";
import { passwordProblem } from "@/lib/auth/password";
import { ResetConfirmSchema } from "@/lib/auth/schemas";
import { getDb } from "@/lib/db/client";

export async function POST(request: Request) {
  const blocked = guardMutation(request, "reset-confirm");
  if (blocked) return blocked;
  const body = await readBody(request, ResetConfirmSchema);
  if ("response" in body) return body.response;
  // Check the password before using up the token, so a weak choice can be corrected.
  const problem = passwordProblem(body.data.password);
  if (problem) return apiError(400, "weak_password", problem, { password: problem });
  const db = getDb();
  const userId = consumeResetToken(db, body.data.token);
  const user = userId ? findUserById(db, userId) : undefined;
  if (!user) {
    return apiError(
      400,
      "invalid_token",
      "This reset link has expired or was already used. Ask for a new one.",
    );
  }
  await setPassword(db, user.id, body.data.password);
  invalidateResetTokens(db, user.id);
  deleteUserSessions(db, user.id);
  return ok({ ok: true });
}
