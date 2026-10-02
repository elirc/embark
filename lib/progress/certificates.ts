/**
 * Certificates (SPEC 5.15): one per track, issued to a signed-in learner once every lesson and
 * project in that track is complete. The public id is 10 random base32 characters (50 bits),
 * shown on the certificate and used by `/certificates/[id]` and `GET /api/certificates/[id]`.
 * Milestone 11 builds the printable page.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import { certificates, users } from "@/lib/db/schema";
import { completedTracks } from "./achievements";
import type { ContentIndex } from "./content-index";
import { loadProgress } from "./server";
import type { ProgressData } from "./types";

const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";
export const CERTIFICATE_ID_LENGTH = 10;

/** A random public id: 10 characters of lower-case RFC 4648 base32. */
export function newCertificateId(): string {
  const bytes = randomBytes(CERTIFICATE_ID_LENGTH);
  let id = "";
  for (let i = 0; i < CERTIFICATE_ID_LENGTH; i++) id += BASE32[bytes[i]! & 31];
  return id;
}

export const isCertificateId = (id: string) => /^[a-z2-7]{10}$/.test(id);

export interface IssuedCertificate {
  id: string;
  track: string;
  issuedAt: number;
}

export function listCertificates(userId: string, db: Db = getDb()): IssuedCertificate[] {
  return db
    .select()
    .from(certificates)
    .where(eq(certificates.userId, userId))
    .all()
    .map((c) => ({ id: c.id, track: c.track, issuedAt: c.issuedAt.getTime() }));
}

/**
 * Issue a certificate for every completed track that has none yet. Returns the new ones.
 * `data` defaults to the learner's stored progress; `index` is the curriculum.
 */
export function maybeIssueCertificates(
  userId: string,
  options: { index: ContentIndex; db?: Db; data?: ProgressData; now?: number },
): IssuedCertificate[] {
  const db = options.db ?? getDb();
  const data = options.data ?? loadProgress(db, userId);
  const have = new Set(listCertificates(userId, db).map((c) => c.track));
  const issued: IssuedCertificate[] = [];
  for (const track of completedTracks(data, options.index)) {
    if (have.has(track)) continue;
    const cert = { id: newCertificateId(), track, issuedAt: options.now ?? Date.now() };
    const result = db
      .insert(certificates)
      .values({ id: cert.id, userId, track, issuedAt: new Date(cert.issuedAt) })
      .onConflictDoNothing()
      .run();
    if (result.changes > 0) issued.push(cert);
  }
  return issued;
}

export interface PublicCertificate {
  id: string;
  displayName: string;
  trackTitle: string;
  issuedAt: number;
}

/** What `GET /api/certificates/[id]` shows; null when there is no such certificate. */
export function getPublicCertificate(
  id: string,
  index: ContentIndex,
  db: Db = getDb(),
): PublicCertificate | null {
  if (!isCertificateId(id)) return null;
  const row = db
    .select({
      id: certificates.id,
      track: certificates.track,
      issuedAt: certificates.issuedAt,
      displayName: users.displayName,
    })
    .from(certificates)
    .innerJoin(users, and(eq(users.id, certificates.userId)))
    .where(eq(certificates.id, id))
    .get();
  if (!row) return null;
  return {
    id: row.id,
    displayName: row.displayName,
    trackTitle: index.tracks.find((t) => t.slug === row.track)?.title ?? row.track,
    issuedAt: row.issuedAt.getTime(),
  };
}
