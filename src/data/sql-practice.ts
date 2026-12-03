import type { SectionSeed } from "./course-types";

/**
 * Graded SQL practice for the SQL track.
 *
 * Every query runs against the same seeded, deliberately messy shop database as
 * the /code-test SQL track (src/data/code-tests/sql-data.ts), and passes when
 * its result set matches the reference query's — a different-but-correct query
 * is accepted, so we grade answers rather than syntax.
 */
export const SQL_PRACTICE: SectionSeed = {
  id: "sql-practice",
  title: "SQL practice",
  lessons: [
    {
      id: "sql-practice-filter",
      title: "Practice: filter and sort",
      minutes: 10,
      md: `# Filter and sort

Every SQL round starts here: pick the rows you want, then decide their order. The grader compares your **rows** with the model query's rows, so the columns and their order must match — the column *names* do not.

**Tables**

- **customers(id, name, email, city, state, age, plan, signup_at)**
- **orders(id, customer_id, status, payment_method, created_at, total_amount)**
- **products(id, name, category, price, stock)**
- **order_items(id, order_id, product_id, quantity, unit_price, discount_pct)**
- **employees(id, name, department, salary, manager_id)**

**What this problem checks:** a **WHERE** filter on text, and **ORDER BY** on a date column. Row order matters here, so the sort is part of the answer.

**Watch out:** two customers have a NULL **city**, and one has a NULL **age** — a filter like **age > 30** silently drops that row.`,
      exercise: {
        type: "sql",
        prompt:
          "Return `name` and `signup_at` for every customer on the `'pro'` plan, newest signup first.",
        starterCode: `SELECT
  name,
  signup_at
FROM customers
-- filter, then sort`,
        hints: [
          "WHERE filters rows before anything is sorted or limited.",
          "plan is text, so the value needs quotes: plan = 'pro'.",
          "ORDER BY signup_at DESC puts the most recent signup first.",
        ],
        solution: `SELECT name, signup_at
FROM customers
WHERE plan = 'pro'
ORDER BY signup_at DESC;`,
      },
    },
    {
      id: "sql-practice-aggregate",
      title: "Practice: one aggregate per group",
      minutes: 12,
      md: `# Group and aggregate

The second question in almost every SQL interview: "how many, and how much, per …". One **GROUP BY** collapses every group into a single row; the aggregates read across the rows *inside* the group.

**What this problem checks**

- **GROUP BY** plus two different aggregates (a count and a sum) in one pass.
- **ORDER BY** on an aggregate — you order by the computed total, not by a stored column.
- That this is still one query, not a subquery per payment method.

**Tables:** see the practice database panel. **orders.status** mixes delivered, cancelled, returned, pending and shipped; this problem includes every one of them.

**Row order matters.** Ties would make the comparison flaky, so pick an order the data fully decides.`,
      exercise: {
        type: "sql",
        prompt:
          "Return `payment_method`, the number of orders as `orders`, and the summed `total_amount` as `revenue` for each payment method, biggest revenue first.",
        starterCode: `SELECT
  payment_method
  -- count and sum here
FROM orders
-- group, then order`,
        hints: [
          "GROUP BY payment_method turns each distinct method into one row.",
          "COUNT(*) AS orders counts rows in the group; SUM(total_amount) AS revenue totals the money.",
          "Write ORDER BY revenue DESC — Postgres lets you order by the alias instead of repeating the SUM.",
        ],
        solution: `SELECT payment_method,
       COUNT(*) AS orders,
       SUM(total_amount) AS revenue
FROM orders
GROUP BY payment_method
ORDER BY revenue DESC;`,
      },
    },
    {
      id: "sql-practice-join",
      title: "Practice: join, filter, group",
      minutes: 15,
      md: `# Joining before you aggregate

The classic analytics trio — join two tables, keep the rows that count, group by the customer — is the shape of most real reporting queries. The trap is forgetting which side a filter belongs to.

**What this problem checks**

- An **INNER JOIN** on the foreign key: **orders.customer_id** to **customers.id**.
- Filtering *after* the join but *before* grouping: only **delivered** orders are revenue.
- Grouping by the customer's id **and** name — grouping by name alone would merge two customers who share a name.
- A deterministic tie-break (**name**) after the spend sort.

**Tables:** **orders(id, customer_id, status, payment_method, created_at, total_amount)** and **customers(id, name, email, city, state, age, plan, signup_at)**.

**Remember:** customers with no delivered orders must not appear, which an inner join plus a **WHERE** already guarantees.`,
      exercise: {
        type: "sql",
        prompt:
          "Return each customer's `name` and total delivered spend as `spend`, biggest spender first, ties broken by name. Customers with no delivered orders should not appear.",
        starterCode: `SELECT c.name, SUM(o.total_amount) AS spend
FROM customers c
-- join, filter, group, order`,
        hints: [
          "Join on c.id = o.customer_id and alias both tables so the columns stay readable.",
          "WHERE o.status = 'delivered' keeps only the revenue that counts — before GROUP BY.",
          "Group by c.id, c.name, then ORDER BY spend DESC, c.name so equal totals have a fixed order.",
        ],
        solution: `SELECT c.name, SUM(o.total_amount) AS spend
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'delivered'
GROUP BY c.id, c.name
ORDER BY spend DESC, c.name;`,
      },
    },
    {
      id: "sql-practice-antijoin",
      title: "Practice: the anti-join",
      minutes: 12,
      md: `# Who is missing?

"Users with no orders", "products never sold", "students without a grade" — the same question every time, and the answer is a **LEFT JOIN** that keeps the unmatched left rows plus a check that the right side is NULL.

**What this problem checks**

- You choose the left table correctly: the one whose *absence* matters.
- You compare the right table's primary key to NULL, not any nullable column.
- You keep the **WHERE** on the outer query rather than in the **ON** — moving a status filter into **ON** is the bug interviewers look for.

**Tables:** **customers(id, name, …)** and **orders(id, customer_id, …)**.

**Why not NOT IN?** It works here, but returns nothing at all if the subquery ever produces a NULL. **NOT EXISTS** or the anti-join is the safer habit.

**Row order matters:** order by customer id.`,
      exercise: {
        type: "sql",
        prompt:
          "Return the `name` of every customer who has never placed an order, in customer `id` order.",
        starterCode: `SELECT c.name
FROM customers c
-- keep the unmatched rows`,
        hints: [
          "LEFT JOIN orders o ON o.customer_id = c.id keeps every customer, with NULL order columns when there is no match.",
          "WHERE o.id IS NULL then isolates exactly the customers without orders.",
          "Order by c.id — two customers match, and the expected row order is fixed.",
        ],
        solution: `SELECT c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL
ORDER BY c.id;`,
      },
    },
    {
      id: "sql-practice-subquery",
      title: "Practice: compare a row with its group",
      minutes: 15,
      md: `# Per-row versus per-group

"This order is bigger than that customer's average" cannot be answered with a single **GROUP BY** over orders, because you need the group's aggregate *next to* each row. Two standard shapes solve it: a correlated subquery, or a window function.

**What this problem checks**

- A subquery that references the outer row (correlated), or **AVG(...) OVER (PARTITION BY ...)**.
- That you compare against *the same customer's* average, not the global average — the distinction interviewers test on purpose.
- Ordering by id so the comparison is stable.

**Tables:** **orders(id, customer_id, status, payment_method, created_at, total_amount)**.

**Trap:** the average must include every order of that customer, including the order being tested. Excluding it (**o2.id <> o.id**) changes the answer.

**If you have time:** write it both ways and compare the plans — the window version scans once, the correlated version runs the subquery per row.`,
      exercise: {
        type: "sql",
        prompt:
          "Return the `id` and `total_amount` of every order larger than the average order of the same customer, ordered by id.",
        starterCode: `SELECT o.id, o.total_amount
FROM orders o
-- compare with this customer's average`,
        hints: [
          "A subquery inside WHERE can reference the outer row: o2.customer_id = o.customer_id.",
          "AVG(o2.total_amount) filtered to that customer returns a single number to compare against.",
          "Filter with o.total_amount > ( ... ), then ORDER BY o.id.",
        ],
        solution: `SELECT o.id, o.total_amount
FROM orders o
WHERE o.total_amount > (
  SELECT AVG(o2.total_amount)
  FROM orders o2
  WHERE o2.customer_id = o.customer_id
)
ORDER BY o.id;`,
      },
    },
    {
      id: "sql-practice-window",
      title: "Practice: a window over an aggregate",
      minutes: 18,
      md: `# Running totals

A window function adds a computed column without collapsing rows — exactly what "monthly revenue, plus the running total" needs. The tricky part is that in a grouped query the window reads the **aggregate**, so you write **SUM(SUM(total_amount)) OVER (...)**.

**What this problem checks**

- **DATE_TRUNC('month', created_at)::date** as the month key, grouped by that expression.
- **SUM(total_amount)** for the month, and **SUM(SUM(total_amount)) OVER (ORDER BY month)** for the cumulative total.
- The **WHERE status = 'delivered'** filter applied before both.
- Ordering the final result by month so the running total reads downwards.

**Tables:** **orders(id, customer_id, status, payment_method, created_at, total_amount)**, with **created_at** a plain date.

**Trap:** the **ORDER BY month** inside **OVER** uses the grouped month, not the raw rows — omit it and SUM(...) OVER () gives the same grand total on every row instead of a running figure.

**Row order matters.**`,
      exercise: {
        type: "sql",
        prompt:
          "Return `month`, delivered `revenue`, and the cumulative `running` total for each month with delivered orders, oldest first.",
        starterCode: `SELECT
  DATE_TRUNC('month', created_at)::date AS month,
  SUM(total_amount) AS revenue
  -- running total here
FROM orders
-- delivered only, grouped by month, ordered`,
        hints: [
          "Group by the same DATE_TRUNC(...) expression you select (Postgres also accepts GROUP BY 1).",
          "The window goes around the aggregate: SUM(SUM(total_amount)) OVER (ORDER BY DATE_TRUNC('month', created_at)).",
          "Filter status = 'delivered' in WHERE first, then ORDER BY 1 at the end.",
        ],
        solution: `SELECT DATE_TRUNC('month', created_at)::date AS month,
       SUM(total_amount) AS revenue,
       SUM(SUM(total_amount)) OVER (ORDER BY DATE_TRUNC('month', created_at)) AS running
FROM orders
WHERE status = 'delivered'
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY 1;`,
      },
    },
  ],
};
