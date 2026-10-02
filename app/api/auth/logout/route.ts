/** `POST /api/auth/logout`: end this session (always succeeds). */
import { deleteSessionByToken } from "@/lib/auth/accounts";
import { clearSessionCookie, guardMutation, ok, sessionToken } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";

export async function POST(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;
  deleteSessionByToken(getDb(), sessionToken(request));
  const response = ok({ ok: true });
  clearSessionCookie(response);
  return response;
}
