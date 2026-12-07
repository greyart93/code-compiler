import { describe, expect, it, vi } from "vitest";
import {
  certificateSerial,
  findOrIssueCertificate,
  issueCertificate,
  type CertificateStore,
  type IssuedCertificate,
} from "../certificate-rules";

const SERIAL = /^CV-[0-9A-F]{4}-[0-9A-F]{4}$/;

/**
 * In-memory stand-in for the Certificate table: same unique keys as the schema
 * (`(userId, courseSlug)` and `serial`), reporting a collision the way Prisma
 * does with `P2002`.
 */
function memoryStore() {
  const rows = new Map<string, IssuedCertificate>();
  const key = (userId: string, courseSlug: string) => `${userId}:${courseSlug}`;
  let creates = 0;

  const store: CertificateStore & { creates: () => number; size: () => number } = {
    async find(userId, courseSlug) {
      return rows.get(key(userId, courseSlug)) ?? null;
    },
    async create({ userId, courseSlug, serial }) {
      creates += 1;
      const duplicate = () =>
        Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
      if ([...rows.values()].some((row) => row.serial === serial)) throw duplicate();
      if (rows.has(key(userId, courseSlug))) throw duplicate();
      const row = { serial, courseSlug, issuedAt: new Date("2026-12-05T12:00:00Z") };
      rows.set(key(userId, courseSlug), row);
      return row;
    },
    creates: () => creates,
    size: () => rows.size,
  };
  return store;
}

const finished = async () => true;
const unfinished = async () => false;

describe("certificateSerial", () => {
  it("is a readable CV-XXXX-XXXX serial", () => {
    for (let index = 0; index < 25; index += 1) {
      expect(certificateSerial()).toMatch(SERIAL);
    }
  });

  it("does not repeat across many issues", () => {
    const serials = new Set(Array.from({ length: 50 }, () => certificateSerial()));
    expect(serials.size).toBe(50);
  });
});

describe("issueCertificate", () => {
  it("issues nothing for a course that is not finished", async () => {
    const store = memoryStore();
    const result = await issueCertificate("user_1", "react", {
      store,
      hasCompleted: unfinished,
    });

    expect(result).toBeNull();
    expect(store.creates()).toBe(0);
    expect(store.size()).toBe(0);
  });

  it("checks completion before it looks at the store", async () => {
    const store = memoryStore();
    const seen: string[] = [];
    await issueCertificate("user_1", "react", {
      store: {
        find: async (...args) => {
          seen.push("find");
          return store.find(...args);
        },
        create: store.create,
      },
      hasCompleted: unfinished,
    });
    expect(seen).toEqual([]);
  });

  it("returns one serial for a finished course", async () => {
    const store = memoryStore();
    const issued = await issueCertificate("user_1", "react", { store, hasCompleted: finished });

    expect(issued).not.toBeNull();
    expect(issued?.serial).toMatch(SERIAL);
    expect(issued?.courseSlug).toBe("react");
    expect(store.creates()).toBe(1);
  });

  it("returns the same serial every time that course is asked about again", async () => {
    const store = memoryStore();
    const first = await issueCertificate("user_1", "react", { store, hasCompleted: finished });
    const second = await issueCertificate("user_1", "react", { store, hasCompleted: finished });
    const third = await issueCertificate("user_1", "react", { store, hasCompleted: finished });

    expect(second?.serial).toBe(first?.serial);
    expect(third?.serial).toBe(first?.serial);
    expect(store.creates()).toBe(1);
    expect(store.size()).toBe(1);
  });

  it("gives the same learner a different serial for a different course", async () => {
    const store = memoryStore();
    const react = await issueCertificate("user_1", "react", { store, hasCompleted: finished });
    const go = await issueCertificate("user_1", "go", { store, hasCompleted: finished });

    expect(go?.serial).not.toBe(react?.serial);
    expect(store.creates()).toBe(2);
  });

  it("gives a different learner their own serial for the same course", async () => {
    const store = memoryStore();
    const one = await issueCertificate("user_1", "react", { store, hasCompleted: finished });
    const two = await issueCertificate("user_2", "react", { store, hasCompleted: finished });

    expect(two?.serial).not.toBe(one?.serial);
    expect(store.creates()).toBe(2);
  });

  it("resolves a concurrent first completion to the certificate that won", async () => {
    const store = memoryStore();
    const [a, b] = await Promise.all([
      issueCertificate("user_1", "react", { store, hasCompleted: finished }),
      issueCertificate("user_1", "react", { store, hasCompleted: finished }),
    ]);

    expect(a?.serial).toBe(b?.serial);
    expect(store.size()).toBe(1);
  });

  it("retries past a rare serial collision instead of failing", async () => {
    const store = memoryStore();
    let first = true;
    const flaky: CertificateStore = {
      find: store.find,
      create: async (data) => {
        if (first) {
          first = false;
          // serial collision: no row for this course yet, so the retry succeeds
          throw Object.assign(new Error("Unique constraint failed on serial"), { code: "P2002" });
        }
        return store.create(data);
      },
    };

    const issued = await issueCertificate("user_1", "react", { store: flaky, hasCompleted: finished });
    expect(issued?.serial).toMatch(SERIAL);
  });

  it("surfaces a real database failure instead of swallowing it", async () => {
    const store = memoryStore();
    const broken: CertificateStore = {
      find: store.find,
      create: async () => {
        throw Object.assign(new Error("connection lost"), { code: "P1001" });
      },
    };

    await expect(
      issueCertificate("user_1", "react", { store: broken, hasCompleted: finished })
    ).rejects.toThrow("connection lost");
  });
});

/**
 * The lookup the certificate route and the learn page actually make: one call
 * that answers "the certificate they hold, or issue one, or nothing". This is
 * the rule behind the bug where unticking a lesson hid an earned certificate.
 */
describe("findOrIssueCertificate", () => {
  it("returns the certificate already held when the course is finished", async () => {
    const store = memoryStore();
    const first = await findOrIssueCertificate("user_1", "react", {
      store,
      hasCompleted: finished,
    });
    const again = await findOrIssueCertificate("user_1", "react", {
      store,
      hasCompleted: finished,
    });

    expect(first?.serial).toMatch(SERIAL);
    expect(again?.serial).toBe(first?.serial);
    expect(store.creates()).toBe(1);
  });

  it("returns an earned certificate without asking whether the course is finished", async () => {
    const store = memoryStore();
    const earned = await findOrIssueCertificate("user_1", "react", {
      store,
      hasCompleted: finished,
    });

    // A lesson was unticked since: progress says unfinished, the certificate stays.
    const hasCompleted = vi.fn(async () => false);
    const stillThere = await findOrIssueCertificate("user_1", "react", { store, hasCompleted });

    expect(stillThere?.serial).toBe(earned?.serial);
    expect(hasCompleted).not.toHaveBeenCalled();
    expect(store.creates()).toBe(1);
  });

  it("issues on first read for a finished course that has none yet", async () => {
    const store = memoryStore();
    const certificate = await findOrIssueCertificate("user_1", "python", {
      store,
      hasCompleted: finished,
    });

    expect(certificate?.serial).toMatch(SERIAL);
    expect(certificate?.courseSlug).toBe("python");
    expect(store.size()).toBe(1);
  });

  it("returns null and writes nothing for an unfinished course with no certificate", async () => {
    const store = memoryStore();
    const certificate = await findOrIssueCertificate("user_1", "react", {
      store,
      hasCompleted: unfinished,
    });

    expect(certificate).toBeNull();
    expect(store.creates()).toBe(0);
    expect(store.size()).toBe(0);
  });
});
