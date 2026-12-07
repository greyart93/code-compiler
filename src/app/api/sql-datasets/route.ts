import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionClaims } from "@/lib/auth";
import { isUnavailable } from "@/lib/server-cache";
import { SQL_ENGINES } from "@/lib/sql-lab";
import {
  MAX_DATASET_NAME,
  MAX_SAVED_DATASETS,
  normalizeTables,
  type SavedSqlDataset,
} from "@/lib/sql-datasets";

// SQL Lab saved data lives with the account:
//   GET               → the viewer's datasets, newest first
//   POST {name,...}    → save/update one by name (case-insensitive)
//   DELETE ?id=        → remove one (owner only)
//
// Datasets are private to their owner; no other user can read or delete one.

type DatasetRow = {
  id: string;
  name: string;
  schema: string;
  tables: unknown;
  engine: string;
  createdAt: Date;
};

function toDataset(row: DatasetRow): SavedSqlDataset {
  return {
    id: row.id,
    name: row.name,
    schema: row.schema,
    tables: Array.isArray(row.tables) ? (row.tables as SavedSqlDataset["tables"]) : [],
    engine: row.engine as SavedSqlDataset["engine"],
    savedAt: row.createdAt.getTime(),
  };
}

const engines = SQL_ENGINES.map((engine) => engine.value);

export async function GET() {
  try {
    const user = await getSessionClaims();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rows = await prisma.sqlDataset.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: MAX_SAVED_DATASETS,
    });
    return NextResponse.json({ datasets: rows.map(toDataset) });
  } catch (error) {
    console.error("sql-datasets GET error:", error);
    return NextResponse.json(
      { error: "Failed to load saved data" },
      { status: isUnavailable(error) ? 503 : 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionClaims();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

    const name = typeof body.name === "string" ? body.name.trim().slice(0, MAX_DATASET_NAME) : "";
    const schema = typeof body.schema === "string" ? body.schema : "";
    const engine =
      typeof body.engine === "string" && (engines as string[]).includes(body.engine)
        ? (body.engine as SavedSqlDataset["engine"])
        : null;
    const tables = normalizeTables(body.tables);

    if (!name || !engine || !tables) {
      return NextResponse.json(
        { error: "A name, engine and at least one table are required" },
        { status: 400 }
      );
    }

    // Saving the same name updates that entry rather than stacking copies.
    const existing = await prisma.sqlDataset.findFirst({
      where: { userId: user.id, name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });

    const row = existing
      ? await prisma.sqlDataset.update({
          where: { id: existing.id },
          data: { name, schema, tables, engine },
        })
      : await prisma.sqlDataset.create({
          data: { userId: user.id, name, schema, tables, engine },
        });

    // Keep the library to the same size the browser uses.
    const overflow = await prisma.sqlDataset.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      skip: MAX_SAVED_DATASETS,
      select: { id: true },
    });
    if (overflow.length) {
      await prisma.sqlDataset.deleteMany({
        where: { userId: user.id, id: { in: overflow.map((item) => item.id) } },
      });
    }

    return NextResponse.json({ dataset: toDataset(row) }, { status: existing ? 200 : 201 });
  } catch (error) {
    console.error("sql-datasets POST error:", error);
    return NextResponse.json(
      { error: "Failed to save data" },
      { status: isUnavailable(error) ? 503 : 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionClaims();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    const existing = await prisma.sqlDataset.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Saved data not found" }, { status: 404 });
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.sqlDataset.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("sql-datasets DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete saved data" },
      { status: isUnavailable(error) ? 503 : 500 }
    );
  }
}
