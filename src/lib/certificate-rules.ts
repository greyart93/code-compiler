import { randomBytes } from "crypto";

/**
 * The two rules a certificate has, kept free of Prisma so they can be tested:
 *
 * - a course earns one only once the learner finished it (an unfinished course
 *   gets `null`, and nothing is written);
 * - finishing it again returns the serial already issued, never a second one.
 */

/** `CV-4F2A-9B71`: short enough to read out, long enough not to collide. */
export function certificateSerial() {
  const raw = randomBytes(4).toString("hex").toUpperCase();
  return `CV-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export type IssuedCertificate = {
  serial: string;
  courseSlug: string;
  issuedAt: Date;
};

/** The slice of the database this needs; see `@/lib/certificates` for the real one. */
export type CertificateStore = {
  find(userId: string, courseSlug: string): Promise<IssuedCertificate | null>;
  create(data: { userId: string; courseSlug: string; serial: string }): Promise<IssuedCertificate>;
};

/** Whether the learner actually finished the course. */
export type CourseCompletion = (userId: string, courseSlug: string) => Promise<boolean>;

export async function issueCertificate(
  userId: string,
  courseSlug: string,
  deps: { store: CertificateStore; hasCompleted: CourseCompletion }
): Promise<IssuedCertificate | null> {
  const { store, hasCompleted } = deps;

  // Checked before any write: an unfinished course must not get a row at all,
  // not even a serial no page will show.
  if (!(await hasCompleted(userId, courseSlug))) return null;

  const existing = await store.find(userId, courseSlug);
  if (existing) return existing;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await store.create({ userId, courseSlug, serial: certificateSerial() });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      // A concurrent first completion (or a rare serial collision) won; its row
      // is the certificate, so return that rather than minting another.
      const row = await store.find(userId, courseSlug);
      if (row) return row;
    }
  }
  throw new Error("Could not issue a certificate");
}

/**
 * What a certificate lookup answers: the certificate this learner already
 * holds, else one issued now if they finished the course, else `null`.
 *
 * The stored row is checked first and returned before completion is even
 * consulted — that is what keeps an earned certificate reachable after a
 * lesson is unticked, since issuing alone would refuse an unfinished course.
 */
export async function findOrIssueCertificate(
  userId: string,
  courseSlug: string,
  deps: { store: CertificateStore; hasCompleted: CourseCompletion }
): Promise<IssuedCertificate | null> {
  const existing = await deps.store.find(userId, courseSlug);
  if (existing) return existing;
  return issueCertificate(userId, courseSlug, deps);
}
