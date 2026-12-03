import { describe, expect, it } from "vitest";
import { SQL_PRACTICE } from "@/data/sql-practice";
import { gradeSql } from "@/lib/code-test-sql";

/**
 * The SQL practice queries are graded against a reference query, so the thing
 * worth testing is that every reference query actually runs on the seeded
 * practice database and returns rows — a typo there would fail every learner.
 */
const exercises = SQL_PRACTICE.lessons
  .map((lesson) => lesson.exercise)
  .filter((exercise) => exercise?.type === "sql");

describe("SQL practice exercises", () => {
  it("has one graded query per lesson", () => {
    expect(exercises).toHaveLength(SQL_PRACTICE.lessons.length);
    expect(exercises.length).toBeGreaterThanOrEqual(6);
  });

  it("every reference query runs and matches itself", async () => {
    for (const exercise of exercises) {
      if (exercise?.type !== "sql") continue;

      const result = await gradeSql(exercise.solution, exercise.solution, exercise.ordered !== false);
      expect(result.error, `${exercise.prompt}: ${result.error ?? ""}`).toBeNull();
      expect(result.pass).toBe(true);
      expect(result.rows.length).toBeGreaterThan(0);
    }
  }, 120_000);

  it("returns the rows documented by the first lesson", async () => {
    const filter = exercises[0];
    if (filter?.type !== "sql") throw new Error("expected the filter exercise first");

    // newest pro signup is Fatima Sheikh (2025-05-27)
    const result = await gradeSql(filter.solution, filter.solution);
    expect(result.pass).toBe(true);
    expect(result.rows).toHaveLength(5);
    expect(result.rows[0][0]).toBe("Fatima Sheikh");
  }, 60_000);

  it("fails a query that returns the wrong rows", async () => {
    const filter = exercises[0];
    if (filter?.type !== "sql") throw new Error("expected the filter exercise first");

    const wrong = await gradeSql(
      filter.solution,
      "SELECT name, signup_at FROM customers ORDER BY id"
    );
    expect(wrong.error).toBeNull();
    expect(wrong.pass).toBe(false);
    expect(wrong.want.length).toBeGreaterThan(0);
  }, 60_000);

  it("reports a SQL error instead of a wrong answer", async () => {
    const filter = exercises[0];
    if (filter?.type !== "sql") throw new Error("expected the filter exercise first");

    const broken = await gradeSql(filter.solution, "SELECT nope FROM customers");
    expect(broken.pass).toBe(false);
    expect(broken.error).toBeTruthy();
  }, 60_000);
});
