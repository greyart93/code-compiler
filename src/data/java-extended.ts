// Java, continued: modern language features, the contracts interviews assume,
// and what the JVM is actually doing. Sections 4-6 of the Java track; the
// Spring Boot and Hibernate sections live in java-backend.ts.
import type { SectionSeed } from "./course-types";

const jv = (code: string) => "```java\n" + code + "\n```";

// ───────────────────── 4. Modern Java (8 → 21) ─────────────────────

export const JAVA_MODERN: SectionSeed = {
  id: "modern",
  title: "Modern Java",
  lessons: [
    {
      id: "jv-21",
      title: "Records: data classes without the ceremony",
      minutes: 8,
      md: `A record declares **immutable data** and the compiler writes the boring parts:

${jv(`public record Point(int x, int y) {}

Point p = new Point(1, 2);
p.x();                  // 1 — accessor, no "get" prefix
System.out.println(p);  // Point[x=1, y=2]`)}
That one line generates a canonical constructor, one accessor per component, \`equals\`, \`hashCode\` and \`toString\`. Compare the 40 lines of a hand-written value class.

### Adding rules

A **compact constructor** validates without repeating the parameters:

${jv(`public record Range(int lo, int hi) {
    public Range {                 // no parameter list
        if (lo > hi) throw new IllegalArgumentException("lo > hi");
    }
}`)}
Records can also add methods, static factories and implement interfaces. They **cannot** extend a class, and their fields are final — a record is a value, not a mutable object.

### The shallow-immutability trap

${jv(`public record Team(String name, List<String> members) {}

Team t = new Team("core", new ArrayList<>());
t.members().add("late arrival");   // allowed: the LIST is mutable`)}
The reference is final, the list is not. A defensive copy in the constructor (\`members = List.copyOf(members)\`) is what actually makes it immutable.

**Use a record for:** DTOs, API responses, compound map keys, small results. **Use a class for:** identity that changes over time, JPA entities (Hibernate needs a no-arg constructor and mutable fields), and objects with many optional fields.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which members does the compiler generate for `record Point(int x, int y) {}`?",
          options: [
            "Accessors `x()`/`y()`, `equals`, `hashCode`, `toString`, and a canonical constructor",
            "Getters `getX()`/`getY()`, setters, and a no-arg constructor",
            "Only the constructor — everything else is left to the developer",
          ],
          answer: 0,
          explanation:
            "A record is a transparent carrier: accessors named after the components, value-based equals/hashCode/toString, plus the canonical constructor. There are no setters, because the components are final.",
        },
      ],
    },
    {
      id: "jv-22",
      title: "`var`, text blocks and switch expressions",
      minutes: 8,
      md: `### \`var\` is inference, not dynamic typing

${jv(`var names = new ArrayList<String>();   // inferred: ArrayList<String>
var count = 0;                        // int
// var x;                            // ❌ needs an initializer`)}
The type is fixed at compile time — \`var count = 0; count = "x";\` does not compile. It only saves you from repeating a type you already wrote on the right. Avoid it when the right-hand side does not reveal the type (\`var result = service.run();\`).

### Text blocks

${jv(`String json = """
    {
      "name": "Ada",
      "lang": "Java"
    }
    """;`)}
The opening \`"""\` must be followed by a newline. Common indentation is stripped, \`\\s\` preserves a trailing space, and quotes inside need no escaping.

### Switch expressions

${jv(`String kind = switch (status) {
    case 200, 201 -> "ok";
    case 404 -> "missing";
    case 500 -> "server error";
    default -> "unknown";
};

// a block can compute with yield
int days = switch (month) {
    case 2 -> 28;
    case 4, 6, 9, 11 -> 30;
    default -> 31;
};`)}
Arrow labels **do not fall through**, so there is no \`break\` and no accidental bug from a missing one. \`yield\` returns a value from a block. A switch expression must be exhaustive: the compiler insists on a \`default\` (or, with enums/sealed types, every case).

**Why it matters:** fall-through \`switch\` was the source of a whole class of bugs; the expression form makes the result a value you can assign.`,
      exercises: [
        {
          type: "fill-blank",
          prompt: "Complete the keyword that lets the compiler infer the local type",
          template: '___ names = new ArrayList<String>();',
          blanks: [{ options: ["var", "let", "auto"], answer: "var" }],
          explanation:
            "`var` is local variable type inference (Java 10+). The type is still static — it is decided once, at compile time, from the initializer.",
        },
        {
          type: "mcq",
          prompt: "What happens after a `case 200 -> ...;` arm runs in a switch expression?",
          options: [
            "Control leaves the switch — arrow arms never fall through",
            "Execution continues into the next case unless you write `break`",
            "It throws unless the switch has a default",
          ],
          answer: 0,
          explanation:
            "Arrow (`->`) labels do not fall through, which is why they need no `break`. Only the old colon form falls through.",
        },
      ],
    },
    {
      id: "jv-23",
      title: "Sealed types and pattern matching",
      minutes: 9,
      md: `### \`sealed\` closes the family

${jv(`public sealed interface Shape permits Circle, Square, Rect {}
public record Circle(double r) implements Shape {}
public record Square(double side) implements Shape {}
public record Rect(double w, double h) implements Shape {}`)}
\`permits\` lists every allowed implementation, so the compiler — and the reader — knows the complete set. Implementations must be \`final\`, \`sealed\` or \`non-sealed\`; nothing else can join later.

### Pattern matching turns that into exhaustive code

${jv(`double area(Shape s) {
    return switch (s) {
        case Circle c -> Math.PI * c.r() * c.r();
        case Square q -> q.side() * q.side();
        case Rect r -> r.w() * r.h();
    };                              // no default: the compiler proved it
}`)}
Adding a fourth shape makes this method **stop compiling** until every switch handles it. That is the point: a new case becomes a compiler error instead of a silent fall-through to \`default\`.

### Type patterns and guards

${jv(`if (obj instanceof String s && s.length() > 3) { ... }   // no cast

String label = switch (shape) {
    case Circle c when c.r() > 100 -> "big circle";       // guard
    case Circle c -> "circle";
    case Square q -> "square";
    case Rect r -> "rect";
};

// record deconstruction (Java 21)
case Rect(double w, double h) -> w * h;`)}
**Trade-off:** sealed + exhaustive switch couples the type hierarchy to every consumer. That is good inside a module you own (a closed set of shapes, events, results), and painful for a public library other people must extend. Use it where "these are all the cases, forever" is true.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why can the `area` switch above omit `default`?",
          options: [
            "`Shape` is sealed and its permitted subtypes are all covered, so the compiler can prove exhaustiveness",
            "Because it returns a primitive",
            "Because a default is optional in every switch expression",
          ],
          answer: 0,
          explanation:
            "Sealed types give the compiler a closed list of subtypes. Covering them all makes the switch exhaustive, and a new permitted type breaks the build until it is handled.",
        },
      ],
    },
    {
      id: "jv-24",
      title: "Optional, and designing the null out",
      minutes: 8,
      md: `\`Optional<T>\` is a container that either holds a value or is empty. Its value is in the **return type**: "there may be nothing here" becomes part of the signature instead of a comment.

${jv(`Optional<User> find(long id) {
    return repo.find(id);            // empty instead of null
}

String name = find(1)
    .map(User::name)
    .orElse("guest");

find(2).orElseThrow(() -> new NotFound("user 2"));

find(3).ifPresent(System.out::println);`)}
### The rules that keep it useful

- **Return** \`Optional\`; do not take it as a parameter, do not store it in a field, and never wrap a collection (\`List\` already models "none").
- **Never call \`get()\`** without \`isPresent()\` — that is \`null\` with extra steps. Use \`orElse\`, \`orElseGet\`, \`orElseThrow\`, \`ifPresentOrElse\`.
- \`map\` transforms, \`flatMap\` when the function already returns an \`Optional\`, \`filter\` rejects.
- Primitives have \`OptionalInt\`/\`OptionalLong\`/\`OptionalDouble\` to avoid boxing.

### What it does not fix

\`Optional\` is not a null-safety system. Fields and parameters can still be null, and Jackson, Hibernate and old APIs hand you nulls regardless. For those, fail fast:

${jv(`this.name = Objects.requireNonNull(name, "name");`)}
and annotate boundaries (\`@Nullable\`/\`@NonNull\`) so static analysis can help.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Where does `Optional<T>` belong?",
          options: [
            "As a return type that may legitimately have no value",
            "As a field type on an entity, to store a nullable column",
            "As a parameter type, so callers can pass nothing",
          ],
          answer: 0,
          explanation:
            "Optional is a return-type signal. As a field it adds a wrapper around something Hibernate and serializers handle poorly; as a parameter it forces every caller to wrap.",
        },
      ],
    },
    {
      id: "jv-25",
      title: "Dates and times, done once and correctly",
      minutes: 7,
      md: `\`java.time\` replaced \`Date\`/\`Calendar\` in Java 8. Everything is **immutable**, so \`plusDays\` returns a new object:

${jv(`LocalDate today = LocalDate.now();
LocalDate due = today.plusDays(14);
boolean late = LocalDate.now().isAfter(due);

LocalTime at = LocalTime.of(9, 30);
LocalDateTime meeting = LocalDateTime.of(due, at);

Instant created = Instant.now();                 // UTC timestamp
Duration took = Duration.between(start, Instant.now());
Period twoWeeks = Period.ofWeeks(2);

ZoneId zone = ZoneId.of("Asia/Kolkata");
ZonedDateTime local = created.atZone(zone);
String shown = local.format(DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm"));`)}
### The four decisions

| I have… | Use |
|---|---|
| a calendar date (birthday, due date) | \`LocalDate\` |
| a wall-clock time on one day | \`LocalDateTime\` |
| a moment in time (created_at, logs) | \`Instant\` (store UTC) |
| a time to show a user | \`ZonedDateTime\` at the edge |

Store \`Instant\` or \`LocalDate\`, never a \`String\`, and never \`LocalDateTime\` for "when did this happen" — it has no zone, so two servers disagree about what it means. Parse with \`DateTimeFormatter.ISO_LOCAL_DATE\` rather than a hand-rolled \`split\`. \`java.sql.Date\` and \`Calendar\` are legacy: convert at the JDBC boundary if an old driver forces it.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which type should a `created_at` column be mapped to in Java?",
          options: [
            "`Instant` — an unambiguous UTC moment",
            "`LocalDateTime` — it holds both date and time",
            "`String` — so the database format is preserved exactly",
          ],
          answer: 0,
          explanation:
            "`Instant` is a point on the global timeline. `LocalDateTime` has no zone, so it means different moments on different machines; a String throws away all date arithmetic.",
        },
      ],
    },
  ],
};

// ───────────────────── 5. Language deep cuts ─────────────────────

export const JAVA_DEEP: SectionSeed = {
  id: "deep",
  title: "Language deep cuts",
  lessons: [
    {
      id: "jv-26",
      title: "equals, hashCode and the contract",
      minutes: 9,
      md: `Two methods decide whether your object works in a \`HashMap\`, a \`HashSet\`, or an \`assert\` — and they must agree.

### The contract

1. \`x.equals(x)\` is true (reflexive).
2. \`x.equals(y)\` implies \`y.equals(x)\` (symmetric).
3. Transitive, and consistent while the object does not change.
4. **Equal objects must have equal hash codes.** The reverse is not required — a hash collision is legal, just slower.

${jv(`@Override
public boolean equals(Object o) {
    if (this == o) return true;
    if (!(o instanceof Money other)) return false;
    return cents == other.cents && currency.equals(other.currency);
}

@Override
public int hashCode() {
    return Objects.hash(cents, currency);
}`)}
### What breaks if you get it wrong

${jv(`Map<Money, String> labels = new HashMap<>();
labels.put(new Money(100, "INR"), "hundred");   // hashed into bucket A
labels.get(new Money(100, "INR"));              // null — hashCode differs`)}
Override \`equals\` without \`hashCode\` and two "equal" keys land in different buckets, so lookups miss. Use a **mutable field** in \`hashCode\` and editing the object after \`put\` strands the entry in the wrong bucket. That is why map keys should be immutable — which is another reason records are good keys.

Hibernate entities are the exception worth knowing: a generated id is \`null\` until insert, so a naive id-based \`equals\` is false before and true after saving. Base entity equality on a **business key**, or on id with a null guard, and never include mutable associations.`,
      exercises: [
        {
          type: "mcq",
          prompt: "You override `equals` but not `hashCode`. What happens to a `HashMap` keyed by that class?",
          options: [
            "Lookups can miss, because equal objects may hash into different buckets",
            "Nothing — HashMap calls equals for every entry",
            "It throws at compile time",
          ],
          answer: 0,
          explanation:
            "HashMap finds a bucket by hashCode and only then compares with equals. Two equal objects with different hashes never meet, so `get` returns null even though the key is 'there'.",
        },
      ],
    },
    {
      id: "jv-27",
      title: "Enums that carry behaviour",
      minutes: 8,
      md: `An enum is a fixed set of instances, not a set of ints. That means it can have fields, constructors and methods:

${jv(`public enum Plan {
    FREE(0, 2),
    PRO(499, 20),
    TEAM(1999, 100);

    private final int price;
    private final int seats;

    Plan(int price, int seats) {       // constructors are private
        this.price = price;
        this.seats = seats;
    }

    public boolean fits(int people) { return people <= seats; }
}

Plan p = Plan.valueOf("PRO");      // throws if absent
Plan.values();                     // array of constants`)}
### Per-constant behaviour

${jv(`public enum Op {
    ADD { int apply(int a, int b) { return a + b; } },
    MUL { int apply(int a, int b) { return a * b; } };

    abstract int apply(int a, int b);
}`)}
Each constant supplies its own method body — a strategy pattern with no factory and no reflection.

### Use them properly

- \`EnumMap\`/\`EnumSet\` are array-backed and faster than \`HashMap\`/\`HashSet\` for enum keys.
- \`switch\` on an enum is exhaustive and checked.
- **Never persist \`ordinal()\`** — reordering the constants silently rewrites your data. Store \`name()\` or an explicit code field.
- Constants are singletons: \`==\` is safe, and they serialise by name.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why is storing `plan.ordinal()` in a database a bug waiting to happen?",
          options: [
            "Reordering or inserting an enum constant changes every stored value",
            "ordinal() returns a String, which does not fit an int column",
            "ordinal() is random between JVM runs",
          ],
          answer: 0,
          explanation:
            "ordinal is the declaration position. Insert a constant in the middle and yesterday's rows silently point at a different plan. Persist `name()` or a stable code instead.",
        },
      ],
    },
    {
      id: "jv-28",
      title: "Nested, inner and anonymous classes",
      minutes: 8,
      md: `Java has four kinds of class-inside-a-class, and the difference that matters is whether it holds a reference to an outer instance.

${jv(`public class Outer {
    private int x = 1;

    static class Nested {           // no outer instance
        int read() { return 0; }    // cannot touch x
    }

    class Inner {                   // holds Outer.this
        int read() { return x; }     // implicit outer.x
    }
}`)}
### Anonymous and local

${jv(`Comparator<String> byLength = new Comparator<>() {
    @Override public int compare(String a, String b) {
        return a.length() - b.length();
    }
};                                   // a lambda is shorter when the interface is functional

Runnable r = new Runnable() {        // needs a class when it is not functional
    public void run() { System.out.println("ran"); }
};`)}
### The leak

An \`Inner\` instance keeps its outer object alive. Put one in a static list or a long-lived cache and the whole outer graph — including whatever it references — can never be collected. Static nested classes do not have this problem.

**Default to \`static\`.** Use an inner class only when the object genuinely belongs to an instance (an iterator over that list, a builder that reads the outer fields). Lambdas replace most anonymous classes and are clearer; keep an anonymous class when you need state, multiple methods, or a \`this\` that refers to the object.`,
      exercises: [
        {
          type: "quiz",
          prompt: "Which nested class keeps a reference to its outer instance?",
          answers: ["inner", "an inner class", "inner class", "non-static inner class"],
          hint: "The static one does not.",
          explanation:
            "A non-static inner class holds an implicit `Outer.this`. That reference is why an inner instance kept alive can keep the whole outer object (and its graph) alive.",
        },
      ],
    },
    {
      id: "jv-29",
      title: "Annotations and reflection",
      minutes: 9,
      md: `An annotation is **metadata attached to code**. On its own it does nothing — a framework reads it, usually at startup, via reflection.

${jv(`@Retention(RetentionPolicy.RUNTIME)   // keep it past compilation
@Target(ElementType.METHOD)           // where it may appear
public @interface Timed {
    String value() default "";
}`)}
\`RetentionPolicy.SOURCE\` annotations are discarded by the compiler (\`@Override\`), \`CLASS\` ones land in the bytecode but not in the runtime model, and \`RUNTIME\` ones are what Spring, JPA and Jackson read.

### Reading them

${jv(`for (Method m : service.getClass().getDeclaredMethods()) {
    Timed t = m.getAnnotation(Timed.class);
    if (t == null) continue;
    long start = System.nanoTime();
    m.invoke(service);                 // reflection: checked exceptions, no compile-time args
    System.out.println(m.getName() + " " + (System.nanoTime() - start));
}`)}
### What frameworks do with it

- Spring scans for \`@Component\` and builds a bean per class.
- JPA reads \`@Entity\`/\`@Column\` to build mappings and SQL.
- Jackson reads \`@JsonProperty\` to shape JSON.
- JUnit reads \`@Test\` and invokes those methods.

**Costs:** reflection skips compile-time checking (a typo in a string property name fails at startup, not build), defeats some JIT inlining in hot paths, and can break under JPMS if a package is not opened (\`opens com.app to spring.core\`). Use annotations to declare intent; keep the reflection itself in framework code, not in your business logic.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which retention policy must an annotation have for Spring to read it at runtime?",
          options: [
            "`RUNTIME`",
            "`SOURCE`",
            "`CLASS`",
          ],
          answer: 0,
          explanation:
            "Only RUNTIME annotations survive into the reflective model. SOURCE is discarded by the compiler; CLASS is in the bytecode but not visible through reflection.",
        },
      ],
    },
  ],
};

// ───────────────────── 6. The JVM ─────────────────────

export const JAVA_JVM: SectionSeed = {
  id: "jvm",
  title: "The JVM",
  lessons: [
    {
      id: "jv-30",
      title: "From .java to running bytecode",
      minutes: 8,
      md: `The pipeline has four steps, and knowing them explains most classpath errors:

${jv(`Main.java  --javac-->  Main.class  --classloader-->  JVM  --JIT-->  machine code`)}
\`javac\` produces **bytecode**: a compact instruction set for a stack machine, plus a constant pool of names. \`javap -c Main\` shows it:

${jv(`public static void main(java.lang.String[]);
  Code:
     0: getstatic     #7   // Field java/lang/System.out
     3: ldc           #13  // String Hello
     5: invokevirtual #15  // Method java/io/PrintStream.println`)}
### Class loading

Three loaders delegate upward: **bootstrap** (the JDK), **platform**, then the **application** classloader. A class is loaded once per loader by its fully-qualified name; two copies of a jar on different loaders are two different classes, which is the classic \`ClassCastException: com.app.Foo cannot be cast to com.app.Foo\`.

- \`ClassNotFoundException\` — you asked for a class by name and nothing on the classpath matched.
- \`NoClassDefFoundError\` — it was there when something referenced it, but its initialisation failed or it has since gone missing.

### Then the JIT

The interpreter runs bytecode immediately; the JIT compiles hot methods to machine code after they prove themselves (tiered compilation: C1 fast, C2 optimised). That warm-up is why a benchmark's first iterations are meaningless and why \`System.nanoTime()\` around a single call tells you nothing.`,
      exercises: [
        {
          type: "quiz",
          prompt: "What does `javac` produce — source, bytecode or machine code?",
          answers: ["bytecode", "java bytecode", "jvm bytecode"],
          hint: "It is what the JVM executes.",
          explanation:
            "`javac` emits `.class` files of JVM bytecode. The JIT turns hot bytecode into machine code later, at runtime.",
        },
      ],
    },
    {
      id: "jv-31",
      title: "Memory, garbage collection and leaks",
      minutes: 9,
      md: `### Where things live

- **Stack** — one frame per method call: primitives, local references, return addresses. Freed on return, no GC involved.
- **Heap** — every object and array. Shared across threads, collected by the GC.
- **Metaspace** — class metadata, grown at runtime (it replaced PermGen in Java 8).

${jv(`void f() {
    int n = 3;                 // stack
    String s = "hi";           // reference on the stack, object on the heap (interned literal)
    int[] xs = new int[10];    // reference on the stack, array on the heap
}`)}
### Generational collection

Most objects die young, so the heap is split: new objects start in **Eden**, survivors are copied between **survivor** spaces, and long-lived ones are promoted to the **old generation**. Collectors (G1 by default on modern JDKs, ZGC for very low pauses) do the copying. You influence it with **allocation rate**, not with \`System.gc()\`.

\`\`\`bash
java -Xms512m -Xmx512m -XX:+UseG1GC -Xlog:gc App   # fixed heap, GC log
java -XX:MaxRAMPercentage=75 -jar app.jar         # in a container
\`\`\`

### "Leaks" in a GC language

The GC frees what is **unreachable**. A leak is something still reachable that you no longer need:

- a \`static\` \`Map\` used as a cache with no eviction,
- listeners registered and never removed,
- \`ThreadLocal\` values left behind in a pooled thread,
- an inner class holding an outer object in a long-lived collection.

\`OutOfMemoryError: Java heap space\` is the symptom; a heap dump (\`-XX:+HeapDumpOnOutOfMemoryError\`) and a dominator tree find the path that keeps it alive. \`Metaspace\` OOM usually means classes are being generated at runtime and never released — a redeploy loop, or a proxy-per-request bug.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Where do objects live in Java?",
          options: [
            "On the heap; references to them may sit on the stack",
            "On the stack, next to the method frame",
            "In metaspace, with the class metadata",
          ],
          answer: 0,
          explanation:
            "Objects and arrays are heap-allocated. The stack holds frames with primitives and references. Metaspace holds class metadata, not instances.",
        },
      ],
    },
    {
      id: "jv-32",
      title: "Virtual threads and CompletableFuture",
      minutes: 10,
      md: `### Platform threads are expensive

A classic Java thread maps to an OS thread with a reserved stack (often ~1 MB). A few thousand is a lot; each blocked thread costs memory and a scheduler slot. That is why servers used pools — small, reused, and a bottleneck under slow I/O.

**Virtual threads** (Java 21) are scheduled by the JVM, not the OS. They are cheap enough to create per task, and when one blocks on I/O it *unmounts* from its carrier thread instead of holding it:

${jv(`try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
    for (var url : urls) {
        pool.submit(() -> fetch(url));   // thousands are fine
    }
}   // closes and waits`)}
Rules that matter: do not pool them (create per task), keep them for **blocking I/O**, and avoid long \`synchronized\` blocks — a virtual thread pinned inside one cannot unmount (much improved in later JDKs). CPU-bound work still needs platform threads.

### Composing async work

${jv(`CompletableFuture<User> user = findUser(id);   // already running

CompletableFuture<String> email = user
    .thenApply(User::email)
    .exceptionally(ex -> "unknown");

// two calls in parallel, then combine
var both = user.thenCombine(loadOrders(id), Dashboard::new);
CompletableFuture.allOf(a, b).join();`)}
\`thenApply\` maps, \`thenCompose\` flattens a future-returning function, \`thenCombine\` joins two independent results, \`handle\` sees success or failure, \`exceptionally\` recovers. Unhandled exceptions vanish silently unless something calls \`join()\`/\`get()\` — attach a handler at the edge.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What are virtual threads for?",
          options: [
            "Cheap concurrency for blocking I/O — many tasks without many OS threads",
            "Faster CPU-bound computation, because they skip the JIT",
            "Replacing the garbage collector for short-lived objects",
          ],
          answer: 0,
          explanation:
            "Virtual threads make blocking code scale: the JVM multiplexes thousands of them onto a few carrier threads. They do not make CPU work faster, and they are not pooled.",
        },
      ],
    },
    {
      id: "jv-33",
      title: "Measure first: JFR, JMH and packaging",
      minutes: 9,
      md: `### A benchmark you can trust

A hand-rolled loop is wrong in three ways: no warm-up (the JIT has not compiled anything), dead-code elimination (the JIT deletes work whose result is unused), and no statistics. **JMH** handles all three:

${jv(`@Benchmark
public String builder() {
    return new StringBuilder().append("a").append(1).toString();
}`)}
\`\`\`bash
java -jar benchmarks.jar -f 2 -wi 5 -i 5
\`\`\`

### Profiling in production

**Java Flight Recorder** is built in and cheap enough to leave on:

\`\`\`bash
java -XX:StartFlightRecording=duration=60s,filename=app.jfr -jar app.jar
jcmd <pid> JFR.start name=profile duration=30s filename=hot.jfr
jfr print --events jdk.ExecutionSample hot.jfr
\`\`\`

Read the flame graph before changing code. Typical real wins are allocations in a hot loop, an N+1 query behind a getter, lock contention, and log statements doing string concatenation on a disabled level.

### Shipping

${jv(`mvn -q clean package          // target/app.jar (Boot) or app-1.0.jar
java -jar app.jar
java -XX:MaxRAMPercentage=75 -jar app.jar     // respects the container limit`)}
A **fat jar** carries its dependencies and needs only a JRE; a thin jar relies on a classpath. \`jlink\`/\`jpackage\` build a trimmed runtime or a native installer. In Docker, copy the jar last so a code change does not invalidate the dependency layer, and run as a non-root user.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why is a simple `nanoTime()` loop around one call a bad benchmark?",
          options: [
            "No warm-up and no dead-code protection, so the JIT can distort or delete the work",
            "nanoTime has millisecond resolution",
            "Java forbids timing inside a loop",
          ],
          answer: 0,
          explanation:
            "Tiered compilation means early iterations run interpreted, and the JIT may eliminate a computation whose result is unused. JMH exists to control warm-up, dead code and statistics.",
        },
      ],
    },
  ],
};
