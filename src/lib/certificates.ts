import "server-only";
import { prisma } from "@/lib/db";
import {
  certificateSerial,
  findOrIssueCertificate as resolve,
  issueCertificate as issue,
  type CertificateStore,
  type IssuedCertificate,
} from "@/lib/certificate-rules";

export { certificateSerial, type IssuedCertificate } from "@/lib/certificate-rules";

const store: CertificateStore = {
  find: (userId, courseSlug) =>
    prisma.certificate.findUnique({
      where: { userId_courseSlug: { userId, courseSlug } },
      select: { serial: true, courseSlug: true, issuedAt: true },
    }),
  create: ({ userId, courseSlug, serial }) =>
    prisma.certificate.create({
      data: { userId, courseSlug, serial },
      select: { serial: true, courseSlug: true, issuedAt: true },
    }),
};

const hasCompleted = async (userId: string, courseSlug: string) =>
  Boolean(
    await prisma.courseProgress.findUnique({
      where: { userId_slug: { userId, slug: courseSlug } },
      select: { id: true },
    })
  );

/**
 * The certificate this learner already holds for a course, if any.
 *
 * Deliberately independent of progress: a certificate is never revoked, so
 * unticking a lesson afterwards must not hide the one they earned.
 */
export async function findCertificate(
  userId: string,
  courseSlug: string
): Promise<IssuedCertificate | null> {
  return prisma.certificate.findUnique({
    where: { userId_courseSlug: { userId, courseSlug } },
    select: { serial: true, courseSlug: true, issuedAt: true },
  });
}

/**
 * What a page asks for: the certificate already held (whatever the current
 * progress), or one issued because the course is finished, or nothing yet.
 */
export async function findOrIssueCertificate(
  userId: string,
  courseSlug: string
): Promise<IssuedCertificate | null> {
  return resolve(userId, courseSlug, { store, hasCompleted });
}

/**
 * One certificate per learner per course, and only for a course they finished:
 * `null` means there is nothing to show yet. A concurrent first completion
 * resolves to the row that won, so the serial never changes once issued.
 */
export async function issueCertificate(
  userId: string,
  courseSlug: string
): Promise<IssuedCertificate | null> {
  return issue(userId, courseSlug, { store, hasCompleted });
}
