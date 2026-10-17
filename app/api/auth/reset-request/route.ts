/**
 * `POST /api/auth/reset-request`: email a single-use reset link (valid for one hour). Always
 * answers 200 with the same body, so it never reveals whether an account exists.
 */
import { createResetToken, findUserByEmail } from "@/lib/auth/accounts";
import { guardMutation, limitEmail, ok, readBody } from "@/lib/auth/api";
import { expectedOrigin } from "@/lib/auth/request";
import { ResetRequestSchema } from "@/lib/auth/schemas";
import { getDb } from "@/lib/db/client";
import { getMailer } from "@/lib/mail";

export async function POST(request: Request) {
  const blocked = guardMutation(request, "reset-request");
  if (blocked) return blocked;
  const body = await readBody(request, ResetRequestSchema);
  if ("response" in body) return body.response;
  // Per email as well as per IP, for known and unknown emails alike, so a 429 reveals nothing.
  const limited = limitEmail("reset-request", body.data.email);
  if (limited) return limited;
  const db = getDb();
  const user = findUserByEmail(db, body.data.email);
  if (user) {
    const token = createResetToken(db, user.id);
    const link = `${expectedOrigin(request)}/login/reset?token=${encodeURIComponent(token)}`;
    try {
      await getMailer().send({
        to: user.email,
        subject: "Reset your Hoist password",
        text: [
          `Hi ${user.displayName},`,
          "",
          "Someone asked to reset the password for your Hoist account. If it was you, open this",
          "link within an hour to choose a new password:",
          "",
          link,
          "",
          "If it was not you, ignore this email; your password stays the same.",
        ].join("\n"),
      });
    } catch (error) {
      console.error("[auth] reset email failed:", error instanceof Error ? error.message : error);
    }
  }
  return ok({ ok: true, message: "If an account uses that email, a reset link is on its way." });
}
