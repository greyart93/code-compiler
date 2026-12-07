import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isUnavailable } from "@/lib/server-cache";

// GET /api/certificates/<serial> → one certificate, by its public serial.
// Anyone holding the link can verify it; nothing private is exposed.

type Row = {
  serial: string;
  courseSlug: string;
  issuedAt: Date;
  username: string;
  name: string | null;
  image: string | null;
};

export async function GET(_request: Request, { params }: { params: Promise<{ serial: string }> }) {
  try {
    const { serial } = await params;
    const rows = await prisma.$queryRaw<Row[]>`
      SELECT ct.serial, ct."courseSlug", ct."issuedAt", u.username, u.name, u.image
      FROM "Certificate" ct
      JOIN "User" u ON u.id = ct."userId"
      WHERE ct.serial = ${serial}
      LIMIT 1
    `;

    const row = rows[0];
    if (!row) return NextResponse.json({ error: "Certificate not found" }, { status: 404 });

    return NextResponse.json({
      certificate: {
        serial: row.serial,
        courseSlug: row.courseSlug,
        issuedAt: row.issuedAt,
        learner: { username: row.username, name: row.name, image: row.image },
      },
    });
  } catch (error) {
    console.error("certificate GET error:", error);
    return NextResponse.json(
      { error: "Failed to load certificate" },
      { status: isUnavailable(error) ? 503 : 500 }
    );
  }
}
