/** `POST /api/auth/signup` (SPEC 5.16): create an account and sign in. */
import { createSession, createUser, EmailTakenError, publicUser } from "@/lib/auth/accounts";
import { apiError, guardMutation, ok, readBody, setSessionCookie } from "@/lib/auth/api";
import { passwordProblem } from "@/lib/auth/password";
import { SignupSchema } from "@/lib/auth/schemas";
import { getDb } from "@/lib/db/client";

export async function POST(request: Request) {
  const blocked = guardMutation(request, "signup");
  if (blocked) return blocked;
  const body = await readBody(request, SignupSchema);
  if ("response" in body) return body.response;
  const { email, password, displayName } = body.data;
  const problem = passwordProblem(password, { email, displayName });
  if (problem) return apiError(400, "weak_password", problem, { password: problem });
  const db = getDb();
  let user;
  try {
    user = await createUser(db, { email, password, displayName });
  } catch (error) {
    if (error instanceof EmailTakenError) {
      const message = "An account with this email already exists. Log in instead.";
      return apiError(409, "email_taken", message, { email: message });
    }
    throw error;
  }
  const session = createSession(db, user.id);
  const response = ok({ user: publicUser(user) }, { status: 201 });
  setSessionCookie(response, session.token, session.expiresAt);
  return response;
}
