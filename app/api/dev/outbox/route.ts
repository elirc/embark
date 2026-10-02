/**
 * Development only: the last email sent to `?to=<address>` (password-reset links), so
 * end-to-end tests can follow a reset link without reading the dev server's console. 404 in
 * production unless `HOIST_DEV_HARNESS=1`, like the `/dev/*` harness pages.
 */
import type { NextRequest } from "next/server";
import { apiError, ok } from "@/lib/auth/api";
import { devMailEnabled, devOutbox } from "@/lib/mail";

export async function GET(request: NextRequest) {
  if (!devMailEnabled()) return apiError(404, "not_found", "Not found.");
  const to = request.nextUrl.searchParams.get("to")?.trim().toLowerCase();
  const message = to ? devOutbox().get(to) : undefined;
  if (!message) return apiError(404, "not_found", "No message for that address.");
  return ok(message);
}
