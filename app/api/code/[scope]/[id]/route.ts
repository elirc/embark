/**
 * `/api/code/[scope]/[id]` (SPEC 7): a signed-in learner's saved files for a project, exercise,
 * challenge or snippet. `GET` returns the saved code (404 when none); `PUT` merges the upload
 * per file (the newer `fileUpdatedAt` wins) and returns the stored copy; `DELETE` removes it.
 *
 * Body of `PUT`: `{ files, fileUpdatedAt?, stepId?, name?, updatedAt? }`.
 */
import { apiError, guardMutation, ok, readBody, requireSession, withSession } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";
import { deleteCodeRow, getCode, putCode } from "@/lib/progress/server";
import { CodePutSchema, MAX_ID_CHARS, SavedCodeScopeSchema } from "@/lib/progress/sync-schema";
import type { SavedCodeScope } from "@/lib/progress/types";

interface Params {
  params: Promise<{ scope: string; id: string }>;
}

async function target(context: Params): Promise<{ scope: SavedCodeScope; id: string } | null> {
  const { scope, id } = await context.params;
  const parsed = SavedCodeScopeSchema.safeParse(scope);
  // Exercise ids contain "/", sent as %2F; Next may or may not have decoded the segment.
  let scopeId = id;
  try {
    if (/%[0-9a-f]{2}/i.test(id)) scopeId = decodeURIComponent(id);
  } catch {
    return null;
  }
  if (!parsed.success || !scopeId || scopeId.length > MAX_ID_CHARS) return null;
  return { scope: parsed.data, id: scopeId };
}

const notFound = () => apiError(404, "not_found", "No saved code here.");

export async function GET(request: Request, context: Params) {
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const t = await target(context);
  if (!t) return notFound();
  const code = getCode(getDb(), auth.session.user.id, t.scope, t.id);
  if (!code) return notFound();
  return withSession(ok(code), auth.session, request);
}

export async function PUT(request: Request, context: Params) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const t = await target(context);
  if (!t) return notFound();
  const body = await readBody(request, CodePutSchema, 4 * 1024 * 1024);
  if ("response" in body) return body.response;
  const saved = putCode(getDb(), auth.session.user.id, {
    scope: t.scope,
    scopeId: t.id,
    ...body.data,
  });
  return withSession(ok(saved), auth.session, request);
}

export async function DELETE(request: Request, context: Params) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const t = await target(context);
  if (!t) return notFound();
  deleteCodeRow(getDb(), auth.session.user.id, t.scope, t.id);
  return withSession(ok({ ok: true }), auth.session, request);
}
