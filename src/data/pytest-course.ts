// Python testing track: pytest from the first test to a tested web API.
import type { SectionSeed } from "./course-types";

const py = (code: string) => "```python\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";
const txt = (code: string) => "```text\n" + code + "\n```";
const ini = (code: string) => "```ini\n" + code + "\n```";

export const PYTEST_CORE: SectionSeed = {
  id: "pytest-core",
  title: "pytest core",
  lessons: [
    {
      id: "pt-1",
      title: "Why pytest: plain asserts, real failure messages",
      minutes: 8,
      md: `A test is a function that fails loudly when an assumption breaks. pytest finds them by name, runs them, and shows you the values.

${sh(`pip install pytest
pytest -q`)}
${py(`# test_cart.py
from shop.cart import Cart

def test_total_adds_lines():
    cart = Cart()
    cart.add("mug", price_cents=1200, qty=2)
    cart.add("pen", price_cents=150, qty=1)
    assert cart.total_cents() == 2550`)}
### The thing people underestimate

\`assert\` is a keyword, not a function, so a plain assertion normally tells you *that* it failed and nothing else. pytest **rewrites** the assertion bytecode in test modules, so on failure it prints the actual values:

${txt(`E   assert 2700 == 2550
E    +  where 2700 = <bound method Cart.total_cents of <Cart ...>>()`)}
That is why you do not need \`assertEqual\`, \`assertTrue\`, \`assertIn\`. One operator, one comparison, a real diff. (It only works for test modules pytest imports; an assertion inside library code is not rewritten — but that code is not what you are asserting on.)

### What pytest gives you by default

- **Discovery** — \`test_*.py\` or \`*_test.py\`, functions \`test_*\`, classes \`Test*\` with no \`__init__\`.
- **Isolation** — each test is its own function call; no shared state unless you build it.
- **Selection** — \`pytest path::test_name\`, \`-k "cart and not slow"\`, \`-x\` to stop at the first failure.
- **Tracebacks** — one line per frame you own, not forty frames of framework.
- **Ecosystem** — fixtures, parametrisation, mocking helpers, coverage, xdist, and plugins that follow one API.

### unittest is not wrong, it is just older

\`unittest\` is in the standard library and still fine for a Django or legacy codebase that already uses \`TestCase\`. What you lose is brevity: \`self.assertEqual\`, class boilerplate, and assertion methods chosen from memory. For new Python code, write functions with \`assert\`.

**Constraint that matters later:** tests must be independent and order-free. A suite that passes only in declaration order is a suite that will fail in CI on the day you split it across workers.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why does a failing plain `assert x == y` show the values of `x` and `y` in pytest?",
          options: [
            "pytest rewrites assertions in test modules, so the expression's sub-results are reported",
            "Python's `assert` statement always prints both operands",
            "pytest runs the test twice and compares the outputs",
          ],
          answer: 0,
          explanation:
            "Assertion rewriting is what replaces `assertEqual`-style methods. It works in modules pytest imports as tests, not inside arbitrary library code.",
        },
      ],
    },
    {
      id: "pt-2",
      title: "Structure, conftest and your first fixture",
      minutes: 9,
      md: `### Where tests live

${txt(`shop/
  cart.py
  pricing.py
tests/
  conftest.py
  test_cart.py
  test_pricing.py`)}
A \`tests/\` directory at the root, imports from your package, and \`conftest.py\` for anything shared. pytest adds the rootdir to \`sys.path\` (or you install the package) — no \`__init__.py\` juggling needed.

### A fixture is a named setup function

${py(`# tests/conftest.py
import pytest
from shop.cart import Cart

@pytest.fixture
def cart():
    return Cart()`)}
${py(`# tests/test_cart.py
def test_empty_total_is_zero(cart):
    assert cart.total_cents() == 0`)}
A test asks for \`cart\` by **name**, and pytest passes the fixture's return value. No import, no decorator on the test, no \`setUp\`.

### Conftest is layering, not a dumping ground

Fixtures in \`tests/conftest.py\` are visible to every test below that directory. A \`conftest.py\` inside \`tests/api/\` is visible only there. That is the whole scoping mechanism: put a fixture next to the tests that need it, not in the root file by habit.

### Teardown is code after \`yield\`

${py(`@pytest.fixture
def temp_config(tmp_path):
    path = tmp_path / "config.json"
    path.write_text('{"debug": false}')
    yield path            # the test runs here
    # teardown: runs even if the test failed
    path.unlink(missing_ok=True)`)}
Everything after \`yield\` runs at teardown, in reverse order of setup for stacked fixtures. A fixture that raises before \`yield\` fails the test cleanly, with the fixture named in the error.

**Why fixtures beat \`setUp\`:** they are composable (a fixture can request another), reusable across files, lazily created (only if requested), and their scope is declared rather than implied.`,
      exercises: [
        {
          type: "fill-blank",
          prompt: "Complete the decorator that turns a function into a fixture",
          template: "___\ndef db_session():\n    ...",
          blanks: [{ options: ["@pytest.fixture", "@fixture", "@pytest.fixture()"], answer: "@pytest.fixture" }],
          explanation:
            "`@pytest.fixture` (with or without parentheses) registers the function. Tests then request it by its function name.",
        },
      ],
    },
    {
      id: "pt-3",
      title: "Fixture scope and lifecycle",
      minutes: 10,
      md: `By default a fixture is **function-scoped**: built before each test that asks for it, torn down after. Other scopes trade isolation for speed.

${py(`@pytest.fixture(scope="session")
def db_engine():
    engine = create_engine(TEST_DB_URL)
    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS test"))
    yield engine
    engine.dispose()

@pytest.fixture(scope="function")
def db_session(db_engine):
    connection = db_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection)
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()   # every test starts from the same state
        connection.close()`)}
### The scopes that exist

| Scope | Built | Use for |
|---|---|---|
| \`function\` | per test (default) | anything that changes state |
| \`class\` | per test class | a slow resource shared by a class |
| \`module\` | per test module | a parsed fixture file |
| \`session\` | once per pytest run | the engine, a container, an HTTP client |

A higher-scoped fixture can only request fixtures of the same or higher scope. Asking for a function-scoped \`db_session\` from a session-scoped fixture is a \`ScopeMismatch\` error — and a hint that the dependency is wrong, not that the error should be silenced.

### \`autouse\` — use sparingly

${py(`@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    monkeypatch.setenv("HTTP_PROXY", "http://127.0.0.1:9")`)}
\`autouse=True\` applies a fixture to every test in scope without asking. Correct for cross-cutting guards (no network, freeze time); wrong for setup, because reading a test no longer tells you what it depends on.

### Factories when you need many objects

${py(`@pytest.fixture
def make_user(db_session):
    def _make(**kwargs):
        user = User(email=kwargs.pop("email", f"u{next(counter)}@x.test"), **kwargs)
        db_session.add(user)
        db_session.flush()
        return user
    return _make

def test_two_users(make_user):
    a, b = make_user(), make_user()
    assert a.email != b.email`)}
A factory hides the "which unique email" question and keeps each test's own objects visible in that test.

**The teardown rule:** clean up what you created and nothing else. A session-scoped fixture that truncates tables after each test quietly destroys the isolation a function-scoped one would have given you.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which scope should a fixture that opens a database engine for the whole run use?",
          options: ["`session`", "`function`", "`module`"],
          answer: 0,
          explanation:
            "Connecting is expensive and the pool can be shared; per-test isolation comes from a function-scoped session that rolls back, layered on top of it.",
        },
      ],
    },
    {
      id: "pt-4",
      title: "tmp_path, monkeypatch and capsys",
      minutes: 9,
      md: `Three built-in fixtures cover most of what \`try/finally\` used to.

### \`tmp_path\` — a real directory per test

${py(`def test_writes_report(tmp_path):
    out = tmp_path / "report.csv"
    write_report(out, rows=[{"id": 1}])
    assert out.read_text().splitlines() == ["id", "1"]`)}
Unique per test, cleaned up by pytest, no collisions under \`-n auto\`. Use \`tmp_path_factory\` when a session-scoped fixture needs one.

### \`monkeypatch\` — undo on exit

${py(`def test_uses_staging(monkeypatch):
    monkeypatch.setenv("API_BASE", "https://staging.test")
    assert client_config().base_url == "https://staging.test"

def test_no_token(monkeypatch):
    monkeypatch.delenv("API_TOKEN", raising=False)
    monkeypatch.setattr("shop.settings.TIMEOUT", 0.01)
    monkeypatch.chdir(tmp_path)`)}
Every change is reverted when the test ends, including on failure. That is the whole point: no leaked environment between tests, and no cleanup code to forget.

\`setattr\` takes a dotted **import path** — \`"shop.settings.TIMEOUT"\`, not the imported value. Patching \`settings.TIMEOUT\` where it was already imported leaves the module-level copy unchanged.

### \`capsys\` — assert on output

${py(`def test_cli_prints_summary(capsys):
    main(["--count"])
    out = capsys.readouterr()
    assert "3 rows" in out.out
    assert out.err == ""`)}
\`caplog\` does the same for logging (\`caplog.set_level("WARNING")\`, then \`caplog.records\`). Prefer asserting on returned values; assert on text only when text *is* the interface (CLI output, formatted logs).

**Pitfall:** patching something at import time in the *same module* the test imported it from will not affect the reference the code already holds. Patch where it is looked up, not where it is defined.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What happens to an environment variable set with `monkeypatch.setenv` after the test?",
          options: [
            "pytest restores the previous value automatically, even if the test failed",
            "It stays set for the rest of the session",
            "It stays set unless the process exits",
          ],
          answer: 0,
          explanation:
            "monkeypatch records the old state and undoes every change at teardown, which is why it replaces hand-written try/finally cleanup.",
        },
      ],
    },
    {
      id: "pt-5",
      title: "Parametrisation: one test, many cases",
      minutes: 9,
      md: `Copy-pasting a test to change one value is the most common testing smell. Parametrise instead.

${py(`import pytest

@pytest.mark.parametrize("cents, expected", [
    (0, "0.00"),
    (5, "0.05"),
    (1200, "12.00"),
    (99999, "999.99"),
])
def test_format_price(cents, expected):
    assert format_price(cents) == expected`)}
Each tuple becomes its own test in the report — four cases, four independent pass/fail lines — with the values in the id: \`test_format_price[1200-12.00]\`.

### Several parameters stack

${py(`@pytest.mark.parametrize("currency", ["INR", "USD"])
@pytest.mark.parametrize("cents", [0, 100])
def test_formats_every_currency(cents, currency):
    assert format_price(cents, currency).startswith(("₹" if currency == "INR" else "$"))`)}
Two stacked decorators give the **cartesian product** (4 cases). One decorator with two arguments gives pairs — they are different operations, and mixing them up is how you get 40 tests when you meant 4.

### Naming, marks and expected failures

${py(`@pytest.mark.parametrize("body, status", [
    pytest.param({}, 400, id="empty"),
    pytest.param({"name": "mug"}, 201, id="valid"),
], ids=["empty", "valid"])
def test_create_item(client, body, status):
    assert client.post("/items", json=body).status_code == status

@pytest.mark.parametrize("case", [
    pytest.param(1, marks=pytest.mark.xfail(reason="known bug #412")),
    pytest.param(2),
])
def test_known_case(case):
    ...`)}
- \`ids=\` makes CI output readable (\`test_create_item[empty]\`, not \`test_create_item[body0-400]\`).
- \`pytest.param(..., marks=...)\` marks a single case — \`xfail\` for a tracked bug, \`skip\` for a platform.
- \`pytest.skip("needs docker")\` inside a test is the dynamic version, for a condition you only know at runtime.

**When not to parametrise:** if the cases need different assertions, they are different tests. A parametrised test with an \`if\` inside is a test suite hiding in a loop.`,
      exercises: [
        {
          type: "mcq",
          prompt: "`@pytest.mark.parametrize(\"a\", [1, 2])` above `@pytest.mark.parametrize(\"b\", [\"x\", \"y\"])` produces how many cases?",
          options: ["4 — the cartesian product", "2 — the later decorator wins", "1 — the last value of each"],
          answer: 0,
          explanation:
            "Stacked parametrise decorators multiply: every combination of arguments is generated, each as its own test id.",
        },
      ],
    },
    {
      id: "pt-6",
      title: "Exceptions, warnings and markers",
      minutes: 9,
      md: `### Assert the exception, not its absence

${py(`import pytest

def test_rejects_negative_qty():
    with pytest.raises(ValueError, match="quantity must be positive"):
        Cart().add("mug", price_cents=100, qty=-1)`)}
\`match\` is a **regex** searched against \`str(exc)\`. Without it, a \`ValueError\` raised for the wrong reason passes your test — the classic false green. Use \`pytest.raises(..., match=r"qty=\\d+")\` when the text matters, or a custom exception type when it does not.

\`pytest.raises\` returns an \`ExcInfo\` if you need the object:

${py(`with pytest.raises(ValueError) as exc:
    parse("nope")
assert exc.value.args[0].startswith("invalid")`)}
### Warnings are testable too

${py(`def test_deprecated_helper_warns():
    with pytest.warns(DeprecationWarning, match="use total_cents"):
        legacy_total(cart)`)}
Treat warnings as errors in CI so new ones cannot accumulate:

${ini(`# pyproject.toml
[tool.pytest.ini_options]
filterwarnings = ["error"]`)}
A deliberate exception is fine locally (\`filterwarnings = ["error", "ignore::DeprecationWarning:thirdparty"]\`) — deliberate, listed, reviewable.

### Markers you register yourself

${py(`@pytest.mark.slow
def test_full_import():
    ...`)}
${ini(`# pyproject.toml
[tool.pytest.ini_options]
markers = [
  "slow: takes more than a few seconds",
  "integration: needs a real database",
]`)}
Registering them stops pytest warning about unknown marks, and makes \`pytest -m "not slow"\` a reliable fast lane. \`@pytest.mark.skipif(sys.platform == "win32", reason="no fork")\` is the declarative version; \`pytest.xfail()\` marks a failure you expect but still report.

**Rule:** a bug you mark \`xfail\` needs a link to an issue. An \`xfail\` with no owner is a disabled test with better marketing.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is the risk of `pytest.raises(ValueError)` with no `match=`?",
          options: [
            "Any ValueError passes — including one raised for an unrelated reason, so the test can go green on a real bug",
            "It only accepts ValueErrors raised by pytest",
            "It fails when there is no exception message",
          ],
          answer: 0,
          explanation:
            "Asserting the type alone is a weak assertion. `match=` (a regex) pins the reason, which is usually the behaviour you actually meant to test.",
        },
      ],
    },
  ],
};

export const PYTEST_APPS: SectionSeed = {
  id: "pytest-apps",
  title: "APIs, mocks and coverage",
  lessons: [
    {
      id: "pt-7",
      title: "Mocking: patch the boundary, not your own code",
      minutes: 10,
      md: `A mock is a stand-in for something you do not control: a network call, the clock, a payment provider, randomness. Everything else should be real.

${py(`from unittest.mock import patch, MagicMock

def test_payment_failure_keeps_order_pending(monkeypatch):
    fail = MagicMock(side_effect=PaymentError("declined"))
    monkeypatch.setattr("shop.checkout.charge_card", fail)

    order = place_order(cart_fixture, card="tok_visa")

    assert order.status == "pending"
    fail.assert_called_once()`)}
### Patch where it is looked up

${py(`# shop/checkout.py
from shop.payments import charge_card     # name imported into this module`)}
Patching \`shop.payments.charge_card\` does **nothing** to \`checkout\`, because \`checkout\` already holds its own reference. Patch \`shop.checkout.charge_card\` — the attribute the code under test actually reads.

### The tools, in order of preference

| Tool | Use |
|---|---|
| \`monkeypatch.setattr\` | swap a function/constant for this test, auto-undone |
| \`unittest.mock.patch\` | same, as a decorator/context manager, with \`assert_called_*\` |
| \`pytest-mock\`'s \`mocker\` | \`mocker.patch(...)\`, \`mocker.spy(obj, "method")\` — no decorator ordering pain |
| \`responses\` / \`respx\` / \`vcrpy\` | fake an HTTP API at the transport layer |

${py(`def test_stripe_timeout(mocker):
    mocker.patch("shop.checkout.charge_card", side_effect=TimeoutError)
    with pytest.raises(PaymentTimeout):
        place_order(cart, card="tok_visa")`)}
### Make the mock strict

${py(`mocker.patch("shop.checkout.charge_card", autospec=True)
# wrong argument names now raise instead of silently passing`)}
\`autospec=True\` (or \`spec=\`) validates call signatures, so a refactor that changes the real function breaks the test instead of the mock quietly accepting anything.

### When not to mock

- **Your own code** — mock it and you test the mock. Use a real object, or refactor to a seam.
- **The database** — use a real Postgres (Testcontainers) or SQLite in memory; ORM bugs live in the SQL, not in your fake.
- **Anything you could assert on** — if the function returns a value, assert the value instead of asserting it was called.

**Constraint:** a test that only asserts \`assert_called_once()\` and never checks the result verifies wiring, not behaviour. Assert the outcome first, the interaction second.`,
      exercises: [
        {
          type: "mcq",
          prompt: "`checkout.py` does `from payments import charge_card`. Which target makes a test replace the call `checkout` makes?",
          options: [
            "`shop.checkout.charge_card` — the name the module under test looks up",
            "`shop.payments.charge_card` — where the function is defined",
            "`payments.charge_card` — the third-party module",
          ],
          answer: 0,
          explanation:
            "The import bound the name in `checkout`'s namespace at import time. Patching the origin module leaves that binding untouched, which is why the test silently calls the real thing.",
        },
      ],
    },
    {
      id: "pt-8",
      title: "Testing a Flask API",
      minutes: 10,
      md: `Flask ships a test client; the discipline is in the fixtures.

${py(`# app/__init__.py
from flask import Flask

def create_app(config=None):
    app = Flask(__name__)
    app.config.update(TESTING=True, DATABASE_URI="sqlite://")
    if config:
        app.config.update(config)
    register_routes(app)
    return app`)}
${py(`# tests/conftest.py
import pytest
from app import create_app
from app.db import db

@pytest.fixture
def app(tmp_path):
    app = create_app({
        "DATABASE_URI": f"sqlite:///{tmp_path/'test.db'}",
        "SECRET_KEY": "test",
    })
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()`)}
### Assert the contract, not the implementation

${py(`def test_create_item(client):
    res = client.post("/api/items", json={"name": "Mug", "price_cents": 1200})
    assert res.status_code == 201
    body = res.get_json()
    assert body["name"] == "Mug"
    assert body["id"]

def test_rejects_missing_name(client):
    res = client.post("/api/items", json={"price_cents": 1200})
    assert res.status_code == 422
    assert "name" in res.get_json()["errors"]`)}
Both the happy path and the rejection are part of the contract. An API test suite with only 200s is a demo, not a test.

### Rules that keep API tests honest

- **One app instance per test** (or a transaction rollback per test) — never a shared database whose rows depend on execution order.
- **Test through HTTP**, not by calling view functions. Status codes, serialisation, error handlers and auth all live at that boundary.
- **Override config, never production env** — pass a dict to \`create_app\`, do not read \`.env\` in the fixture.
- **External services get mocked at the seam** (\`monkeypatch.setattr("app.services.mailer.send", ...)\`), and the *config* for them points at the fake.
- **Assert the error shape**, not just the code: a 400 whose body says nothing is a bug users will report.

**Auth:** a helper that logs in through the real route and returns the session cookie beats a fixture that fabricates a login. The login route is code you must test anyway.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why create the Flask app inside a fixture instead of at module level?",
          options: [
            "Each test gets its own app, config and database, so tests cannot leak state into each other",
            "Flask refuses to import a module-level app in tests",
            "The test client only works with a function-scoped app",
          ],
          answer: 0,
          explanation:
            "A module-level app is shared mutable state: one test's writes become another's fixtures. A fixture makes isolation the default.",
        },
      ],
    },
    {
      id: "pt-9",
      title: "Testing a FastAPI API",
      minutes: 10,
      md: `${py(`from fastapi.testclient import TestClient
from app.main import app
from app.db import get_db, Base, engine

def override_db():
    with Session(engine) as session:
        yield session

def test_create_item():
    app.dependency_overrides[get_db] = override_db
    try:
        with TestClient(app) as client:
            res = client.post("/items", json={"name": "Mug", "price_cents": 1200})
            assert res.status_code == 201
            assert res.json()["name"] == "Mug"
    finally:
        app.dependency_overrides.clear()`)}
\`dependency_overrides\` is the supported seam: it replaces \`Depends(get_db)\` without patching internals, and it is keyed by the dependency function itself.

### Put that boilerplate in fixtures

${py(`@pytest.fixture
def client(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as c:      # "with" runs startup/shutdown
        yield c
    app.dependency_overrides.clear()   # autouse or fixture teardown`)}
The \`with\` matters: lifespan handlers (connection pools, caches) only run inside the context manager. A bare \`TestClient(app)\` skips them, and you debug a "pool is closed" error that does not exist in production.

### Async endpoints

\`TestClient\` is synchronous and handles \`async def\` fine — httpx does the event loop for you. For genuinely async tests (streaming, concurrency, \`await client.get\`), use an async client:

${py(`import pytest
from httpx import ASGITransport, AsyncClient

@pytest.mark.anyio
async def test_stream():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        res = await ac.get("/stream")
        assert res.status_code == 200`)}
\`anyio\` (with the trio backend excluded) or \`pytest-asyncio\` provides the loop; pick one and configure it in \`pyproject.toml\` so \`async def\` tests are not silently skipped.

### What to assert

- **Status and body shape** — including the 422 \`detail[].loc\` path, since that is the contract clients parse.
- **\`response_model\` filtering** — a leaked ORM field is a real bug; assert the field is absent.
- **Auth** — 401 without a token, 403 for a wrong role, 200 with the right one. Signed-out paths are the cheapest security tests you own.
- **Pagination** — same page twice, different pages do not overlap, \`limit=0\` is a 422.

**Cleanup:** overrides are global to the app object. Clear them in fixture teardown (or an autouse fixture) or the next test inherits a fake database.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does `TestClient(app)` inside a `with` block add over constructing it bare?",
          options: [
            "It runs the app's startup and shutdown lifespan handlers around the tests",
            "It enables pytest assertion rewriting inside the app",
            "Nothing — the two are identical",
          ],
          answer: 0,
          explanation:
            "The context manager triggers lifespan startup/shutdown, so pools and caches are configured as in production. Bare construction skips that and can hide or invent failures.",
        },
      ],
    },
    {
      id: "pt-10",
      title: "Coverage, CI and a suite worth trusting",
      minutes: 10,
      md: `${sh(`pip install pytest-cov
pytest --cov=shop --cov-report=term-missing --cov-branch`)}
\`term-missing\` lists the line numbers nobody executed; \`--cov-branch\` counts \`if\` branches that were never taken. Without branch coverage, a function with one passing path reads as 100%.

### Coverage is a map, not a score

- **100% with weak assertions** proves lines ran, not that anything is correct.
- **A low number is a question**, not a verdict: generated code, error handlers, \`__main__\` blocks are legitimately untested.
- Better than a global percentage: **fail CI on a drop** (\`--cov-fail-under\`), and require coverage on the modules that matter (\`--cov=shop.billing\`).
- \`# pragma: no cover\` is honest when a branch cannot be reached in tests (a \`raise SystemExit\`); sprinkled everywhere it is just a lie with a comment.

${ini(`# pyproject.toml
[tool.pytest.ini_options]
addopts = "-q --strict-markers --strict-config"
testpaths = ["tests"]
filterwarnings = ["error"]

[tool.coverage.run]
branch = true
source = ["shop"]

[tool.coverage.report]
show_missing = true
exclude_lines = ["pragma: no cover", "if TYPE_CHECKING:"]`)}
\`--strict-markers\` and \`--strict-config\` turn a typo in a marker or an unknown ini key into an error instead of a silently ignored setting.

### Speed and stability

- \`pytest -n auto\` (pytest-xdist) parallelises **only if** tests are independent — which is a property you should test by shuffling.
- \`pytest --lf\` (last failed) and \`--ff\` are for local iteration; CI should always run everything.
- \`--maxfail=1\` in CI gives you the first real failure instead of 200 downstream ones.
- A flaky test is a bug in the test (or in the code it hides). Quarantine it with an owner, do not retry it silently.

${sh(`pytest -q -n auto --cov=shop --cov-branch --cov-fail-under=85`)}
### What a trustworthy suite looks like

Failures name the behaviour (\`test_rejects_missing_name\`), cases are parametrised instead of copy-pasted, external calls cross exactly one mock seam, and no test depends on another's leftovers. That is the suite you can run before every deploy.`,
      exercises: [
        {
          type: "build",
          prompt:
            "Write the test suite for a small Flask or FastAPI items API: fixtures, parametrised validation, one mocked external call and a coverage gate.",
          requirements: [
            "A conftest with an app/client fixture per test, using a temporary test database and clearing state afterwards",
            "Happy path asserted on status and JSON body, plus a parametrised set of invalid payloads each asserting the error shape",
            "An external payment/email call replaced at one seam, with the outcome (not just the call) asserted",
            "A pytest config in pyproject.toml with a coverage gate, branch coverage and warnings as errors, and a command CI can run",
          ],
          starterCode: `# tests/conftest.py
import pytest

@pytest.fixture
def client():
    # 1. create the app with test config
    # 2. create/drop the schema around the test
    # 3. yield a client, then clean up
    ...

# tests/test_items.py
@pytest.mark.parametrize("body, status", [
    # fill in: missing name, negative price, valid payload
])
def test_create_item(client, body, status):
    ...
`,
          hints: [
            "`tmp_path` gives each test its own SQLite file — no truncation needed, no shared state.",
            "`pytest.mark.parametrize` with `pytest.param(..., id=\"missing-name\")` keeps CI output readable.",
            "Patch the name as the module under test imports it, e.g. `monkeypatch.setattr(\"app.services.mailer.send\", fake)`.",
            "`--cov-fail-under=85 --cov-branch` plus `filterwarnings = [\"error\"]` in `[tool.pytest.ini_options]`.",
          ],
          solution: `# tests/conftest.py
import pytest
from app import create_app
from app.db import db

@pytest.fixture
def app(tmp_path):
    app = create_app({
        "TESTING": True,
        "DATABASE_URI": f"sqlite:///{tmp_path / 'test.db'}",
        "SECRET_KEY": "test",
    })
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

# tests/test_items.py
import pytest

def test_create_item(client):
    res = client.post("/api/items", json={"name": "Mug", "price_cents": 1200})
    assert res.status_code == 201
    assert res.get_json()["name"] == "Mug"

@pytest.mark.parametrize("body, status", [
    pytest.param({"price_cents": 1200}, 422, id="missing-name"),
    pytest.param({"name": "Mug", "price_cents": -1}, 422, id="negative-price"),
    pytest.param({"name": "Mug", "price_cents": 1200}, 201, id="valid"),
])
def test_create_item_validation(client, body, status):
    assert client.post("/api/items", json=body).status_code == status

def test_receipt_email_failure_does_not_fail_order(client, monkeypatch):
    def boom(*args, **kwargs):
        raise MailerDown("smtp refused")

    monkeypatch.setattr("app.services.orders.send_receipt", boom)
    res = client.post("/api/items", json={"name": "Mug", "price_cents": 1200})
    assert res.status_code == 201          # the order still exists
    assert res.get_json()["receipt_sent"] is False

# pyproject.toml
# [tool.pytest.ini_options]
# addopts = "-q --strict-markers --strict-config --cov=app --cov-branch --cov-fail-under=85"
# testpaths = ["tests"]
# filterwarnings = ["error"]
`,
        },
      ],
    },
  ],
};
