// The backend half of the Java track: Spring Boot, then Hibernate/JPA.
// These are the lessons that turn "I know Java" into "I can run a service".
import type { SectionSeed } from "./course-types";

const jv = (code: string) => "```java\n" + code + "\n```";
const yml = (code: string) => "```yaml\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";

// ───────────────────── 7. Spring Boot ─────────────────────

export const JAVA_SPRING: SectionSeed = {
  id: "spring-boot",
  title: "Spring Boot",
  lessons: [
    {
      id: "jv-34",
      title: "Why Spring exists, and what Boot adds",
      minutes: 9,
      md: `### Spring's one idea

Instead of objects creating their dependencies, a container creates them and hands them over. That is **inversion of control**, and **dependency injection** is how it is done:

${jv(`// without a container: this class is welded to a real database
class Signup {
    private final UserRepo repo = new PostgresUserRepo();
}

// with one: the dependency is a parameter, the test passes a fake
class Signup {
    private final UserRepo repo;
    Signup(UserRepo repo) { this.repo = repo; }
}`)}
The container owns the lifecycle of those objects — called **beans** — wires them by type, and lets you swap implementations without editing callers.

### What Spring Boot adds on top

- **Starters** — one dependency pulls a coherent set: \`spring-boot-starter-web\` brings Spring MVC, Jackson and an embedded Tomcat.
- **Auto-configuration** — beans are created based on what is on the classpath and what you have configured. You see a database driver and a URL, you get a \`DataSource\`; you do not, you do not.
- **Embedded server** — \`java -jar app.jar\` starts the app; no external Tomcat to install and deploy into.
- **Convention + overrides** — sensible defaults, and every one of them can be replaced by declaring your own bean or property.
- **Actuator** — health, metrics and diagnostics on standard endpoints.

### The trade-off you should be able to state

Auto-configuration is *conditional*, not magic. It backs off when you define your own bean (\`@ConditionalOnMissingBean\`), and \`--debug\` prints the condition evaluation report showing exactly which configuration matched and why. The cost is startup work and a stack trace that goes through fifteen framework frames; the benefit is that a CRUD service is a few dozen lines instead of a servlet and a servlet container. Understand the conditions and it stops being opaque.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does Spring Boot's auto-configuration actually do?",
          options: [
            "Registers beans conditionally, based on the classpath and your properties, backing off when you define your own",
            "Generates source code for your controllers at build time",
            "Scans your database and writes the entities for you",
          ],
          answer: 0,
          explanation:
            "It is a set of @Configuration classes guarded by conditions (class present, property set, no bean of this type yet). `--debug` prints the report of what matched.",
        },
      ],
    },
    {
      id: "jv-35",
      title: "Your first REST API",
      minutes: 10,
      md: `A complete service is one class plus one record:

${jv(`@SpringBootApplication
public class ShopApplication {
    public static void main(String[] args) {
        SpringApplication.run(ShopApplication.class, args);
    }
}`)}
${jv(`@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService service;          // constructor injection

    public ProductController(ProductService service) {
        this.service = service;
    }

    @GetMapping                                   // GET /api/products
    public List<Product> all() {
        return service.all();
    }

    @GetMapping("/{id}")                          // GET /api/products/7
    public Product one(@PathVariable long id) {
        return service.find(id);                  // throws -> handled centrally
    }

    @PostMapping                                  // POST /api/products
    @ResponseStatus(HttpStatus.CREATED)
    public Product create(@RequestBody NewProduct body) {
        return service.create(body);
    }
}

record NewProduct(String name, int priceCents) {}
record Product(long id, String name, int priceCents) {}`)}
### What each annotation buys

- \`@RestController\` = \`@Controller\` + \`@ResponseBody\`: the return value is serialised (Jackson to JSON), not resolved as a view name.
- \`@RequestMapping\` sets a prefix; \`@GetMapping\`/\`@PostMapping\` are shortcuts with the method baked in.
- \`@PathVariable\` reads from the path, \`@RequestParam\` from the query string, \`@RequestBody\` deserialises the body.
- \`ResponseEntity<T>\` when you need to control status and headers.

\`\`\`bash
mvn spring-boot:run
curl localhost:8080/api/products
curl -X POST localhost:8080/api/products -H 'Content-Type: application/json' \\
     -d '{"name":"Mug","priceCents":1200}'
\`\`\`

**Design notes:** return DTO records, not entities — an entity drags lazy associations and database columns into your public JSON. Keep controllers thin: parse, delegate, map to a response. And use \`long\`/\`Long\` deliberately for ids: a missing id is \`null\`, not \`0\`.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does `@RestController` change compared with `@Controller`?",
          options: [
            "Return values are written to the response body (JSON), not resolved as view names",
            "It registers the class as a servlet filter",
            "It makes every method transactional",
          ],
          answer: 0,
          explanation:
            "@RestController = @Controller + @ResponseBody, so Jackson serialises the return value. With plain @Controller, a String return means a view/template name.",
        },
      ],
    },
    {
      id: "jv-36",
      title: "Dependency injection in practice",
      minutes: 9,
      md: `### Three ways to declare a bean

${jv(`@Service                       // stereotype: a component with meaning
public class PricingService { }

@Repository                    // component + persistence exception translation
public interface OrderRepo extends JpaRepository<Order, Long> { }

@Configuration
public class ClockConfig {
    @Bean                      // explicit: useful for third-party types
    Clock clock() { return Clock.systemUTC(); }
}`)}
\`@Component\`/\`@Service\`/\`@Repository\`/\`@Controller\` are all picked up by component scanning under \`@SpringBootApplication\`'s package. \`@Bean\` methods in a \`@Configuration\` class are how you register a class you cannot annotate.

### Inject through the constructor

${jv(`@Service
public class Checkout {
    private final PricingService pricing;
    private final Clock clock;

    public Checkout(PricingService pricing, Clock clock) {   // no @Autowired needed
        this.pricing = pricing;
        this.clock = clock;
    }
}`)}
Constructor injection makes the dependencies part of the type, keeps fields final, and lets a plain unit test call \`new Checkout(fakePricing, fixedClock)\` with no Spring at all. Field injection (\`@Autowired\` on a field) hides dependencies, prevents \`final\`, and requires reflection to test — it exists for legacy code, not new code.

### Scopes and lifecycle

- **singleton** is the default: one instance per container. It must be stateless — no per-request fields.
- **prototype**: a new instance per lookup.
- **request**/**session**: web-scoped.
- \`@PostConstruct\` runs after wiring; \`@PreDestroy\` before shutdown.

A circular dependency at startup (\`A → B → A\`) is usually a design signal: extract the shared piece into a third bean rather than reaching for \`@Lazy\`.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why is constructor injection preferred over `@Autowired` fields?",
          options: [
            "Dependencies are explicit and final, and the class is testable without Spring",
            "It is the only form Spring supports",
            "It creates a new bean per call",
          ],
          answer: 0,
          explanation:
            "A constructor states the class's requirements, allows final fields and a plain `new` in tests. Field injection needs reflection and hides the dependency graph.",
        },
      ],
    },
    {
      id: "jv-37",
      title: "Configuration, profiles and secrets",
      minutes: 9,
      md: `### One file, many sources

${yml(`# src/main/resources/application.yml
server:
  port: 8080

spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/shop
    username: shop
    password: shop

app:
  currency: INR
  page-size: 20`)}
The same keys can come from \`application-{profile}.yml\`, environment variables (\`APP_CURRENCY\`, \`SPRING_DATASOURCE_URL\`), command-line flags (\`--server.port=9000\`) or a secrets manager. Later sources win; \`@Profile("dev")\` on a bean makes it conditional.

### Type-safe configuration

${jv(`@ConfigurationProperties(prefix = "app")
@Validated
public record AppProps(
    @NotBlank String currency,
    @Min(1) int pageSize
) {}`)}
Register it with \`@EnableConfigurationProperties(AppProps.class)\` (or \`@ConfigurationPropertiesScan\`) and inject \`AppProps\` anywhere. Compared with sprinkling \`@Value\` strings, this validates at startup, supports relaxed binding (\`page-size\` ↔ \`pageSize\` ↔ \`PAGE_SIZE\`) and is refactorable.

### Secrets

\`application.yml\` in git is for defaults, never credentials. Inject the real value from the environment or a vault; the \`spring.datasource.password\` above is a local-only default. Profiles help in the opposite direction too: \`application-prod.yml\` should be the strictest file — \`ddl-auto: validate\`, no SQL logging, no stack traces in responses.

\`\`\`bash
SPRING_PROFILES_ACTIVE=prod java -jar app.jar
\`\`\``,
      exercises: [
        {
          type: "mcq",
          prompt: "Why prefer `@ConfigurationProperties` over scattered `@Value` injections?",
          options: [
            "It binds a whole group, validates it at startup, and supports relaxed naming",
            "It bypasses validation so the app starts faster",
            "It stores the values in the database",
          ],
          answer: 0,
          explanation:
            "A bound record/class is one typed object, validated when the context starts, and understands pageSize / page-size / PAGE_SIZE as the same key.",
        },
      ],
    },
    {
      id: "jv-38",
      title: "Persistence with Spring Data JPA",
      minutes: 10,
      md: `### An entity and a repository

${jv(`@Entity
@Table(name = "products")
public class Product {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    private int priceCents;

    protected Product() { }                    // JPA needs one

    public Product(String name, int priceCents) {
        this.name = name;
        this.priceCents = priceCents;
    }

    // getters; no setters unless a field is genuinely mutable
}`)}
${jv(`public interface ProductRepo extends JpaRepository<Product, Long> {
    List<Product> findByPriceCentsLessThan(int max);      // derived query
    Optional<Product> findByNameIgnoreCase(String name);

    @Query("select p from Product p where p.priceCents > :min order by p.name")
    List<Product> dearerThan(@Param("min") int min);
}`)}
Spring Data writes the implementation: a derived method name becomes a query, \`@Query\` takes JPQL (not SQL — entities and fields, not tables and columns), and paging/sorting come free (\`Pageable\`, \`Page<Product>\`).

### The service owns the transaction

${jv(`@Service
public class ProductService {
    private final ProductRepo repo;

    public ProductService(ProductRepo repo) { this.repo = repo; }

    @Transactional(readOnly = true)
    public List<ProductDto> all() {
        return repo.findAll().stream().map(ProductDto::from).toList();
    }

    @Transactional
    public ProductDto create(NewProduct body) {
        var saved = repo.save(new Product(body.name(), body.priceCents()));
        return ProductDto.from(saved);
    }
}`)}
\`@Transactional\` belongs on the service method: it marks where the unit of work starts and ends, and a lazy association touched after it returns blows up with \`LazyInitializationException\`. Controllers stay out of transactions.

**Mapping note:** return DTOs from the service, not entities. An entity returned from a controller is serialised by Jackson, which walks getters and can trigger lazy loads outside the transaction — and leaks your schema.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is `@Query` in a Spring Data repository written in?",
          options: [
            "JPQL — entity names and fields, translated to SQL by the provider",
            "Raw SQL, exactly as the database sees it",
            "A Spring-specific expression language",
          ],
          answer: 0,
          explanation:
            "The default is JPQL over entities and their fields; `nativeQuery = true` opts into database SQL when you need it.",
        },
      ],
    },
    {
      id: "jv-39",
      title: "Validation, errors and honest status codes",
      minutes: 9,
      md: `### Validate at the boundary

${jv(`record NewProduct(
    @NotBlank @Size(max = 120) String name,
    @Min(1) @Max(1_000_000) int priceCents
) { }

@PostMapping
@ResponseStatus(HttpStatus.CREATED)
public Product create(@Valid @RequestBody NewProduct body) {
    return service.create(body);
}`)}
\`@Valid\` triggers the Jakarta Bean Validation annotations (Hibernate Validator on the classpath). A failure throws \`MethodArgumentNotValidException\` before your code runs — a 400 with no business logic involved.

### One place for every error

${jv(`@RestControllerAdvice
public class ApiErrors {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalid(MethodArgumentNotValidException ex) {
        var problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setTitle("Invalid request");
        problem.setProperty("errors", ex.getBindingResult().getFieldErrors().stream()
            .map(f -> f.getField() + ": " + f.getDefaultMessage())
            .toList());
        return problem;
    }

    @ExceptionHandler(ProductNotFound.class)
    ProblemDetail missing(ProductNotFound ex) {
        var problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setTitle("Product not found");
        problem.setDetail(ex.getMessage());
        return problem;
    }
}`)}
\`ProblemDetail\` is RFC 9457 \`application/problem+json\` — a standard shape (\`type\`, \`title\`, \`status\`, \`detail\`, plus extensions) instead of an ad-hoc \`{ "error": ... }\`.

### Status codes that carry meaning

- **400** malformed or invalid input, **401** not authenticated, **403** authenticated but not allowed.
- **404** the resource is not there, **409** conflict (duplicate, version clash), **422** syntactically fine but semantically rejected.
- **500** is a bug. Never map a validation failure to 500, and never let a stack trace or SQL string reach the client.

Log the exception server-side with a correlation id and return that id in the problem body — that is how support finds the trace without leaking internals.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which status code fits a duplicate email on signup?",
          options: ["409 Conflict", "500 Internal Server Error", "401 Unauthorized"],
          answer: 0,
          explanation:
            "The request is valid but conflicts with existing state. 401 is about authentication, 500 says the server broke.",
        },
      ],
    },
    {
      id: "jv-40",
      title: "Security basics: authentication vs authorization",
      minutes: 10,
      md: `Two different questions, often confused:

- **Authentication** — who are you? (login, token, session)
- **Authorization** — may you do this? (roles, ownership, scopes)

Spring Security is a chain of servlet filters in front of your controllers. Each request passes \`authenticate → authorize → your handler\`, and a stateless API usually configures it like this:

${jv(`@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .csrf(csrf -> csrf.disable())                 // only for a token API
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/public/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/products").hasRole("ADMIN")
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
            .build();
    }

    @Bean
    PasswordEncoder encoder() { return new BCryptPasswordEncoder(); }
}`)}
### The decisions behind that snippet

- \`csrf.disable()\` is correct **only** because the client sends a bearer token, not a cookie. A cookie-authenticated app needs CSRF protection, because the browser attaches cookies to cross-site requests automatically.
- \`STATELESS\` means no server session: every request carries its own proof, which scales and matches a JWT resource server.
- \`hasRole("ADMIN")\` expects an authority \`ROLE_ADMIN\` — the prefix is added for you. \`hasAuthority(...)\` does not.
- Passwords are hashed with **bcrypt** (or argon2), never stored or logged in plain text, and never returned in a DTO.

Authorization is not only roles. Most real rules are ownership — "this order belongs to the caller" — which belongs in the service, checked against the authenticated principal, not in the URL pattern.`,
      exercises: [
        {
          type: "mcq",
          prompt: "When is disabling CSRF in Spring Security acceptable?",
          options: [
            "When authentication is a bearer token rather than a cookie, so the browser cannot attach it cross-site",
            "Always — CSRF is handled by HTTPS",
            "Never, in any configuration",
          ],
          answer: 0,
          explanation:
            "CSRF abuses ambient cookie credentials. With a stateless Authorization header the browser does not send it automatically, so the attack does not apply — but cookie sessions still need the token.",
        },
      ],
    },
    {
      id: "jv-41",
      title: "Testing and shipping a Boot service",
      minutes: 10,
      md: `### Three slices, three costs

${jv(`@WebMvcTest(ProductController.class)          // web layer only, service mocked
class ProductControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean ProductService service;

    @Test
    void returnsJson() throws Exception {
        given(service.all()).willReturn(List.of(new ProductDto(1, "Mug", 1200)));
        mvc.perform(get("/api/products"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$[0].name").value("Mug"));
    }
}`)}
- \`@WebMvcTest\` — controllers, filters, JSON, no database. Fast.
- \`@DataJpaTest\` — repositories and mappings against a real database (Testcontainers) or H2. Catches JPQL and mapping bugs.
- \`@SpringBootTest\` — the whole context; slow, use it for a handful of end-to-end flows, not for every class.

A plain unit test still beats all three when the logic has no framework in it: \`new PricingService(fixedClock)\` needs no annotations.

### Health and metrics

${yml(`management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics
  endpoint:
    health:
      probes:
        enabled: true`)}
\`/actuator/health\` is what a load balancer and Kubernetes probe; \`liveness\` and \`readiness\` groups answer different questions (restart me vs send me traffic). Never expose \`env\` or \`heapdump\` publicly.

### Ship it

${jv(`mvn -q clean package
java -jar target/shop-0.0.1-SNAPSHOT.jar`)}
${sh(`FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/shop.jar app.jar
USER 10001
ENTRYPOINT ["java","-XX:MaxRAMPercentage=75","-jar","app.jar"]`)}
The jar is built by \`mvn package\` in a build stage or in CI, then copied in — dependency layers stay cached and the runtime image carries no Maven.

Configure through environment variables, run \`ddl-auto: validate\` in production (migrations are Flyway's job), enable graceful shutdown (\`server.shutdown=graceful\`), and log to stdout so the platform collects it.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which test slice loads controllers and JSON but not the database?",
          options: ["`@WebMvcTest`", "`@DataJpaTest`", "`@SpringBootTest`"],
          answer: 0,
          explanation:
            "@WebMvcTest wires the web layer only, with collaborators mocked. @DataJpaTest is the persistence slice; @SpringBootTest starts everything.",
        },
      ],
    },
  ],
};

// ───────────────────── 8. Hibernate & JPA ─────────────────────

export const JAVA_HIBERNATE: SectionSeed = {
  id: "hibernate",
  title: "Hibernate & JPA",
  lessons: [
    {
      id: "jv-42",
      title: "JPA, Hibernate and Spring Data — who is what",
      minutes: 7,
      md: `Three names, three layers, often used interchangeably by mistake:

| Layer | What it is | You touch it for |
|---|---|---|
| **JPA** | A specification (\`jakarta.persistence\`) — annotations and \`EntityManager\` | \`@Entity\`, \`@Id\`, JPQL |
| **Hibernate** | The implementation that actually generates SQL | behaviour, fetch strategies, caching |
| **Spring Data JPA** | A repository abstraction on top of \`EntityManager\` | \`JpaRepository\`, derived queries |

So \`@Entity\` is JPA, \`@BatchSize\` is Hibernate, and \`findByEmail\` is Spring Data. Replacing Hibernate with EclipseLink keeps the JPA annotations and loses the Hibernate-specific ones.

### What the ORM does for you

It maps rows to objects, tracks changes, generates SQL, handles identity and relationships, and translates exceptions into a consistent hierarchy. What it does **not** do is hide the database: every performance problem you will meet is a SQL problem (N+1, missing index, bad pagination) wearing an object costume.

### When to drop to SQL

- Reporting and aggregates with window functions or CTEs: JPQL cannot express everything; \`nativeQuery = true\` is fine.
- Bulk updates across thousands of rows: a single \`UPDATE\` beats loading entities one by one.
- Hot read paths: a projection query returning exactly the columns needed is smaller and faster than materialising entities.

Dropping to SQL is not a failure of the abstraction. Knowing *when* is the skill.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which of these is a JPA annotation rather than a Hibernate or Spring Data one?",
          options: ["`@Entity`", "`@BatchSize`", "`findByEmail` in a repository interface"],
          answer: 0,
          explanation:
            "@Entity comes from jakarta.persistence. @BatchSize is Hibernate-specific; derived query methods are a Spring Data JPA feature.",
        },
      ],
    },
    {
      id: "jv-43",
      title: "Entities and the persistence context",
      minutes: 10,
      md: `### The context is a first-level cache

Inside a transaction, Hibernate keeps every entity it has loaded in the **persistence context**. Two \`find\` calls for the same id return the **same instance**, and the second does not hit the database.

${jv(`@Transactional
public void rename(long id) {
    var p1 = em.find(Product.class, id);   // SELECT
    var p2 = em.find(Product.class, id);   // no SQL — cache hit
    System.out.println(p1 == p2);          // true
}`)}
### Dirty checking

You do not call \`update\`. Change a managed entity and Hibernate compares it to the snapshot it took at load time; at **flush** it writes an \`UPDATE\` for the fields that differ.

${jv(`@Transactional
public void rename(long id, String name) {
    var p = repo.findById(id).orElseThrow();
    p.rename(name);        // no save() call
}                          // flush -> UPDATE products SET name=? WHERE id=?`)}
\`save()\` exists for new entities and for detached ones; calling it on a managed entity is a no-op merge.

### Ids

- \`IDENTITY\` — the database auto-increment column; simple, but Hibernate cannot batch inserts because it needs the id immediately.
- \`SEQUENCE\` — a database sequence with allocation; allows batching and is the better default on PostgreSQL.
- \`AUTO\` — let the provider choose (usually sequence); \`UUID\` when ids must be generated client-side.

### Equality, again

Entity \`equals\`/\`hashCode\` must survive a \`null\` id before insert and a generated one after. Base them on a stable business key or a null-guarded id, and never on mutable fields or lazy associations (touching one inside \`hashCode\` can trigger a load).`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why can a managed entity be updated without calling `save()`?",
          options: [
            "Hibernate dirty-checks it against the load-time snapshot and flushes the differences",
            "Spring Data schedules an update for every getter call",
            "The database triggers compare every row on commit",
          ],
          answer: 0,
          explanation:
            "The persistence context holds a snapshot. At flush time Hibernate diffs managed entities and emits UPDATEs for changed fields.",
        },
      ],
    },
    {
      id: "jv-44",
      title: "Mapping relationships without regret",
      minutes: 10,
      md: `### The owning side

Every bidirectional relationship has one side that owns the foreign key. \`mappedBy\` marks the other side as the inverse — it is a pointer for reading, not a column.

${jv(`@Entity
public class Order {
    @Id @GeneratedValue(strategy = GenerationType.SEQUENCE)
    private Long id;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderLine> lines = new ArrayList<>();

    public void addLine(OrderLine line) {     // keep both sides in sync
        lines.add(line);
        line.setOrder(this);
    }

    public void removeLine(OrderLine line) {
        lines.remove(line);
        line.setOrder(null);
    }
}

@Entity
public class OrderLine {
    @Id @GeneratedValue(strategy = GenerationType.SEQUENCE)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)   // owning side
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;
}`)}
Only the \`@ManyToOne\` side has the \`order_id\` column. Adding to \`order.lines\` alone does nothing on flush; setting \`line.order\` alone leaves the in-memory list stale. The helper method keeps both true — that is why it exists.

### Cascade and orphan removal

- \`CascadeType.PERSIST\` — saving the parent saves new children.
- \`CascadeType.ALL\` on a **child-to-parent** \`@ManyToOne\` is dangerous: deleting a line could try to delete the order.
- \`orphanRemoval = true\` deletes a child removed from the collection. Without it you get rows pointing at a parent that no longer lists them.

### Choosing the shape

Prefer \`@ManyToOne\` with an explicit join column, and model the collection only when the UI needs it. A \`@ManyToMany\` is usually a missing entity: "student takes course" has enrolment date and grade, so it deserves its own table with its own columns.`,
      exercises: [
        {
          type: "mcq",
          prompt: "In a bidirectional `@OneToMany` / `@ManyToOne`, which side holds the foreign key?",
          options: [
            "The `@ManyToOne` side — the `@OneToMany` side uses `mappedBy` and is the inverse",
            "The `@OneToMany` side, because it owns the collection",
            "Both sides, in two columns",
          ],
          answer: 0,
          explanation:
            "The many-side row carries the FK. `mappedBy` on the one-side says 'this collection is the inverse view of that field' and adds no column.",
        },
      ],
    },
    {
      id: "jv-45",
      title: "Fetching, N+1 and projections",
      minutes: 11,
      md: `### The N+1 problem

${jv(`List<Order> orders = repo.findAll();          // 1 SELECT

for (Order o : orders) {
    System.out.println(o.getLines().size());  // 1 SELECT per order
}                                             // 1 + N queries`)}
Nothing throws. It is just slow, and the slowdown grows with the data — the classic production incident that a code review will not catch.

### Three fixes, in order of preference

${jv(`// 1. a projection: ask for exactly what the page needs
@Query("""
   select new com.app.OrderSummary(o.id, count(l))
   from Order o left join o.lines l
   group by o.id
   """)
List<OrderSummary> summaries();

// 2. fetch join: one query, entities included
@Query("select distinct o from Order o join fetch o.lines where o.id = :id")
Optional<Order> withLines(@Param("id") long id);

// 3. batch loading: fetch associations in chunks
@BatchSize(size = 50)          // Hibernate-specific, on the collection
private List<OrderLine> lines;`)}
\`@EntityGraph(attributePaths = "lines")\` is the Spring Data spelling of the fetch join.

### The traps

- **Do not \`join fetch\` a collection and paginate.** The join multiplies rows, so Hibernate either paginates in memory (loads everything) or silently switches strategy. Paginate ids first, then fetch the page's associations.
- **\`FetchType.LAZY\` is only lazy inside a transaction.** Serialising a lazy collection after the transaction has closed throws \`LazyInitializationException\` — the fix is a DTO built inside the service, not \`EAGER\` everywhere.
- **\`EAGER\` is a global decision** made once and paid on every query, including ones that never needed the data. Default to \`LAZY\` and be explicit at the queries that need more.

Turn on SQL logging while working on this (\`spring.jpa.show-sql=true\` or a logger level), count the statements for one page, and treat an unexpected count as a bug.`,
      exercises: [
        {
          type: "mcq",
          prompt: "A page loads 20 orders and then touches each order's `lines`. How many queries is that, and what is the name of the problem?",
          options: [
            "21 — one for the orders plus one per order; the N+1 problem",
            "1 — Hibernate joins automatically",
            "2 — the orders and then all the lines in one query",
          ],
          answer: 0,
          explanation:
            "Each lazy collection initialises on first access, so 1 + 20. A fetch join, an entity graph, batch size or a projection brings it back to one or two.",
        },
      ],
    },
    {
      id: "jv-46",
      title: "Transactions, propagation and locking",
      minutes: 10,
      md: `### Where the boundary goes

A transaction is a unit of work: it either commits or rolls back. Put \`@Transactional\` on **service methods** — a repository call is already inside one, and a controller should not decide the transaction's scope.

${jv(`@Service
public class TransferService {

    @Transactional
    public void transfer(long from, long to, long cents) {
        var a = accounts.findForUpdate(from).orElseThrow();
        var b = accounts.findForUpdate(to).orElseThrow();
        a.debit(cents);          // throws -> rollback
        b.credit(cents);
    }
}`)}
### Things that surprise people

- **Only unchecked exceptions roll back by default.** A checked exception commits unless you write \`@Transactional(rollbackFor = Exception.class)\`.
- **Self-invocation bypasses the proxy.** Calling \`this.otherTransactionalMethod()\` from inside the same bean does not start a transaction — the call never crosses the proxy. Move the method to another bean or inject the proxy.
- **Propagation** decides the join behaviour: \`REQUIRED\` (default, join or create), \`REQUIRES_NEW\` (suspend the outer one — careful with connection pool size), \`MANDATORY\`, \`NEVER\`, \`SUPPORTS\`, \`NOT_SUPPORTED\`.
- \`readOnly = true\` tells Hibernate not to dirty-check, and some drivers optimise for it.

### Losing an update

Two users read \`balance = 100\`, both add 10, both write 110 — one update vanishes. Optimistic locking makes that a detected conflict:

${jv(`@Entity
public class Account {
    @Version
    private long version;      // Hibernate bumps it on every update
}`)}
The second write now fails with \`OptimisticLockException\` (HTTP 409 at the edge) instead of silently overwriting. **Pessimistic** locking (\`SELECT ... FOR UPDATE\`, \`@Lock(PESSIMISTIC_WRITE)\`) prevents the race up front, but holds a row lock for the transaction's duration — correct for the transfer above, expensive as a default.`,
      exercises: [
        {
          type: "mcq",
          prompt: "A `@Transactional` method throws a checked exception and nothing else happens. What does Spring do?",
          options: [
            "Commits — only unchecked exceptions roll back by default",
            "Rolls back — every exception rolls back",
            "Restarts the transaction automatically",
          ],
          answer: 0,
          explanation:
            "The default rollback rule covers RuntimeException and Error. Use `@Transactional(rollbackFor = ...)` for checked exceptions.",
        },
      ],
    },
    {
      id: "jv-47",
      title: "Schema, migrations and caching",
      minutes: 9,
      md: `### \`ddl-auto\` is a development tool

\`spring.jpa.hibernate.ddl-auto\` can create, update, validate or drop your schema at startup. \`update\` looks convenient and is a production hazard: it adds columns, never removes them, cannot rename without data loss, and behaves differently across databases.

${yml(`spring:
  jpa:
    hibernate:
      ddl-auto: validate     # prod: fail fast if the schema drifted
    open-in-view: false      # do not hold a session for the whole request`)}
The schema belongs to **migrations**, not to the ORM. Flyway or Liquibase applies versioned SQL in order, records what ran, and runs in CI before the app starts:

\`\`\`text
src/main/resources/db/migration/
  V1__create_products.sql
  V2__add_order_tables.sql
\`\`\`
Changing an entity without a migration then fails \`validate\` at boot — which is exactly the moment you want to find out.

### Caching, carefully

- **First-level cache** — the persistence context, per transaction. Free, automatic, already explained.
- **Second-level cache** — shared across sessions (\`@Cacheable\`, Ehcache/Caffeine). Opt in per entity, and only for data that is read far more than written. It is a **consistency** decision: every node can serve a stale row, and a native bulk update bypasses it.
- **Query cache** — caches result ids for an exact query+parameters; invalidated by writes to those tables.

A cache is not a fix for a bad query. Measure, add the index, project the columns, then cache if reads still dominate.

### Batching

For bulk writes, set \`hibernate.jdbc.batch_size\` (for example 30), use \`SEQUENCE\` ids so inserts can be batched, and \`flush()\`/\`clear()\` periodically in a large loop or the persistence context grows without bound and dirty checking gets slower with every row.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why is `ddl-auto: update` a poor production choice?",
          options: [
            "It mutates the schema at startup, never drops or renames safely, and leaves no versioned history",
            "It is slower than validate",
            "It only works with H2",
          ],
          answer: 0,
          explanation:
            "Migration tools apply reviewed, ordered, recorded SQL. `update` silently drifts the schema and cannot express a rename or a data backfill; `validate` in prod plus Flyway/Liquibase is the safe pairing.",
        },
      ],
    },
  ],
};
