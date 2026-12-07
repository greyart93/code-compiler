import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { findOrIssueCertificate } from "@/lib/certificates";
import { cached, isUnavailable } from "@/lib/server-cache";

// GET /api/certificates?user=<username>  → that learner's certificates (public)
// GET /api/certificates?course=<slug>    → the signed-in learner's certificate
//                                          for a course, issued on first read if
//                                          the course is complete
//
// `findOrIssueCertificate` looks the certificate up first and only issues when
// there is none: an already-earned one is returned regardless of current
// progress, because unticking a lesson later must not take it away. Issuing
// itself checks CourseProgress, so an unfinished course still gets nothing new.
// The rule is unit-tested in certificate-rules.test.ts (CERT-12…15).

type Row = {
  serial: string;
  courseSlug: string;
  issuedAt: Date;
  username: string;
  name: string | null;
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get("user");
    const courseSlug = searchParams.get("course");

    if (courseSlug) {
      const viewer = await getCurrentUser();
      if (!viewer) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

      const certificate = await findOrIssueCertificate(viewer.id, courseSlug);
      if (!certificate) return NextResponse.json({ certificate: null });

      return NextResponse.json({
        certificate: {
          serial: certificate.serial,
          courseSlug: certificate.courseSlug,
          issuedAt: certificate.issuedAt,
        },
      });
    }

    if (!username) {
      return NextResponse.json({ error: "user or course is required" }, { status: 400 });
    }

    const rows = await cached(`certificates:${username}`, 5_000, () =>
      prisma.$queryRaw<Row[]>`
        SELECT ct.serial, ct."courseSlug", ct."issuedAt", u.username, u.name
        FROM "Certificate" ct
        JOIN "User" u ON u.id = ct."userId"
        WHERE u.username = ${username}
        ORDER BY ct."issuedAt" DESC
      `
    );

    return NextResponse.json({
      user: rows[0] ? { username: rows[0].username, name: rows[0].name } : { username, name: null },
      certificates: rows.map((row) => ({
        serial: row.serial,
        courseSlug: row.courseSlug,
        issuedAt: row.issuedAt,
      })),
    });
  } catch (error) {
    console.error("certificates GET error:", error);
    return NextResponse.json(
      { error: "Failed to load certificates" },
      { status: isUnavailable(error) ? 503 : 500 }
    );
  }
}
