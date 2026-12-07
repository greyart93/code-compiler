// FastAPI track: ASGI, type-driven validation and a typed API you can ship.
import type { SectionSeed } from "./course-types";

const py = (code: string) => "```python\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";

export const FASTAPI_CORE: SectionSeed = {
  id: "fastapi-core",
  title: "FastAPI core",
  lessons: [
    {
      id: "fa-1",
      title: "Why FastAPI: ASGI, types and OpenAPI",
      minutes: 7,
      md: `FastAPI is a thin layer over **Starlette** (ASGI) and **Pydantic** (validation). Three properties follow, and they are the whole pitch:

1. **Async-first.** It runs on an ASGI server, so one process can hold thousands of in-flight requests that are waiting on I/O.
2. **Types are the contract.** A function signature is the request schema, the response schema and the documentation.
3. **OpenAPI is generated, not written.** \`/docs\` (Swagger UI), \`/redoc\` and \`/openapi.json\` come from the annotations.

${py(`from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Shop API")

class Item(BaseModel):
    name: str
    price_cents: int

@app.post("/items", status_code=201)
def create(item: Item) -> Item:
    return item`)}
${sh(`pip install "fastapi[standard]"
fastapi dev main.py          # reload + docs
fastapi run main.py          # production-ish`)}
### What you get without writing it

- Request body parsed and validated; a bad body is a **422** with the exact field path.
- \`/docs\` with a working "Try it out" form.
- \`/openapi.json\` you can feed to a typed client generator.
- A JSON \`detail\` error shape that is consistent across endpoints.

### The trade-off

You must be comfortable with type annotations and Pydantic models; FastAPI has almost no tolerance for untyped dicts flowing through the app. In exchange, a whole class of bugs (wrong field, missing field, string where an int belongs) is rejected at the edge instead of inside your business logic.

**When not to use it:** a server-rendered, form-heavy site is still Django's job. FastAPI has no templates/admin/auth/session system — you assemble those yourself, exactly like Flask.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Where do the request and response schemas in a FastAPI endpoint come from?",
          options: [
            "The function's type annotations and Pydantic models, which also generate the OpenAPI docs",
            "A separate YAML file you must keep in sync",
            "Docstrings parsed at startup",
          ],
          answer: 0,
          explanation:
            "Annotations drive validation, serialisation and /openapi.json. One source of truth, so docs cannot drift from behaviour.",
        },
      ],
    },
    {
      id: "fa-2",
      title: "Path operations and parameters",
      minutes: 8,
      md: `${py(`from fastapi import FastAPI, Query, Path

app = FastAPI()

@app.get("/items/{item_id}")
def get_item(
    item_id: int = Path(ge=1),                       # from the path
    q: str | None = Query(default=None, max_length=50),   # from ?q=
    page: int = 1,                                    # also a query param
):
    return {"id": item_id, "q": q, "page": page}`)}
### The rules FastAPI follows

- A parameter named in the path template comes from the path.
- A parameter declared in a Pydantic model (or a \`Body\` annotation) comes from the JSON body.
- **Everything else is a query parameter.** \`page: int = 1\` is \`?page=\`, with a default and automatic \`int\` conversion.

\`Path\`, \`Query\`, \`Header\`, \`Cookie\` and \`Body\` add validation and metadata:

${py(`from fastapi import Header

@app.get("/me")
def me(x_token: str = Header(alias="X-Token")):
    return {"token": x_token[:4]}`)}
### Responses

${py(`@app.post("/items", status_code=201, response_model=ItemOut)
def create(item: ItemIn) -> ItemOut:
    ...

@app.delete("/items/{item_id}", status_code=204)
def delete(item_id: int) -> None:
    ...`)}
\`response_model\` filters the output to the declared fields — a database row with \`password_hash\` cannot leak through an endpoint whose model does not list it. That is the cheapest security control in the framework.

Route order matters: \`/items/featured\` must be declared **before** \`/items/{item_id}\`, or the dynamic route swallows it and \`featured\` fails to parse as an int.`,
      exercises: [
        {
          type: "mcq",
          prompt: "In `def list(page: int = 1, q: str | None = None)`, where do `page` and `q` come from?",
          options: [
            "The query string, because neither is in the path nor in a body model",
            "The JSON body",
            "Path parameters named after the function arguments",
          ],
          answer: 0,
          explanation:
            "Anything not declared in the path or as a body model is treated as a query parameter, validated by its annotation.",
        },
      ],
    },
    {
      id: "fa-3",
      title: "Pydantic models: validation at the edge",
      minutes: 9,
      md: `${py(`from pydantic import BaseModel, Field, field_validator, ConfigDict

class ItemIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=120)
    price_cents: int = Field(ge=0, le=1_000_000)
    tags: list[str] = []

    @field_validator("name")
    @classmethod
    def no_angle_brackets(cls, v: str) -> str:
        if "<" in v or ">" in v:
            raise ValueError("must not contain HTML")
        return v

class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)   # read from ORM objects

    id: int
    name: str
    price_cents: int`)}
### One model in, another out

\`ItemIn\` validates the request; \`ItemOut\` shapes the response. Keeping them separate is what lets the input grow a field the output must not expose, and vice versa. \`from_attributes=True\` lets \`ItemOut\` be built from a SQLAlchemy object without a manual mapping layer.

### What Pydantic v2 gives you

- **Coercion with rules**: \`"42"\` becomes \`42\` for an \`int\` field in JSON; \`"abc"\` becomes a 422, not an exception in your code.
- **Nested models** validate recursively; a list of models validates every element.
- **Computed fields** and \`model_dump(exclude=...)\` for shaping output.
- **\`model_validate(obj)\`** for parsing arbitrary input (config, a cached dict) at a boundary.

### The 422 shape

${py(`{
  "detail": [
    {"type": "greater_than_equal", "loc": ["body", "price_cents"],
     "msg": "Input should be greater than or equal to 0", "input": -5}
  ]
}`)}
\`loc\` tells the client exactly where the problem is. Do not swallow this and return a generic "invalid request" — it is the most useful error the framework produces.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why define separate `ItemIn` and `ItemOut` models instead of one `Item`?",
          options: [
            "Input and output have different rules — output can omit or add fields, and `response_model` filters the rest",
            "Pydantic forbids reusing a model twice",
            "It halves the response size automatically",
          ],
          answer: 0,
          explanation:
            "Separate models keep the public contract explicit: a field accepted on create (or an internal column) does not automatically appear in responses.",
        },
      ],
    },
    {
      id: "fa-4",
      title: "Dependencies and routers",
      minutes: 9,
      md: `### \`Depends\` is how FastAPI does injection

${py(`from fastapi import Depends, FastAPI
from sqlalchemy.orm import Session

def get_db():
    db = SessionLocal()
    try:
        yield db            # runs before the endpoint
    finally:
        db.close()          # runs after, even on error

@app.get("/items")
def list_items(db: Session = Depends(get_db)):
    return db.query(Item).all()`)}
A dependency can be a function, a class, or another dependency. A **generator** dependency gets a \`finally\` — that is where sessions close, transactions roll back, and locks release. This is also the seam tests replace (\`app.dependency_overrides[get_db] = fake_db\`).

### Reusable guards

${py(`from fastapi import HTTPException, status

def require_admin(user = Depends(current_user)):
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "admin only")
    return user

@app.delete("/items/{item_id}", dependencies=[Depends(require_admin)])
def delete_item(item_id: int): ...`)}
Dependencies are cached per request, so a guard used by both the router and the endpoint runs once.

### Routers

${py(`# app/items/router.py
from fastapi import APIRouter

router = APIRouter(prefix="/items", tags=["items"])

@router.get("")
def list_items(): ...

# app/main.py
from app.items.router import router as items_router
app.include_router(items_router)`)}
\`tags\` groups endpoints in \`/docs\`; \`prefix\` keeps the path in one place; \`dependencies=[...]\` on the router applies a guard to every route in it. Split by domain, and keep \`main.py\` to app creation, middleware, routers and startup hooks.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why is `get_db` written as a generator with `yield`?",
          options: [
            "The code after yield runs as cleanup when the request ends, even if the endpoint raised",
            "FastAPI requires every dependency to be a generator",
            "It makes the database query asynchronous automatically",
          ],
          answer: 0,
          explanation:
            "FastAPI runs the dependency up to yield, calls the endpoint, then resumes it — so the finally block closes or rolls back the session reliably.",
        },
      ],
    },
    {
      id: "fa-5",
      title: "Errors, status codes and exception handlers",
      minutes: 8,
      md: `${py(`from fastapi import FastAPI, HTTPException, status

@app.get("/items/{item_id}")
def get_item(item_id: int):
    item = repo.find(item_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="item not found",
        )
    return item`)}
\`HTTPException\` short-circuits and returns \`{"detail": ...}\` with the status you chose. Raise it from a dependency too — the same shape applies.

### Domain exceptions, mapped once

${py(`class OutOfStock(Exception):
    def __init__(self, sku: str):
        self.sku = sku

@app.exception_handler(OutOfStock)
async def out_of_stock(request, exc: OutOfStock):
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": f"{exc.sku} is out of stock"},
    )`)}
Now services can raise \`OutOfStock\` without importing FastAPI, and the HTTP mapping lives at the edge. That is the difference between a framework-shaped domain and a framework-independent one.

### Status codes worth being deliberate about

- **201** created (with \`Location\` when you can), **204** no content for a delete.
- **400** malformed, **422** validation (FastAPI's default), **404** absent, **409** conflict.
- **401** no/invalid credentials, **403** authenticated but not allowed.
- **429** rate limited, with \`Retry-After\`.

**Constraint:** do not return exception text from a 500. Register a catch-all handler that logs the traceback and returns a generic \`detail\` plus a request id.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What status does FastAPI return when a request body fails Pydantic validation?",
          options: ["422 Unprocessable Content, with a `detail` list pointing at each field", "400 with an empty body", "500, because validation raised"],
          answer: 0,
          explanation:
            "Validation failures are 422 with a machine-readable `loc` pointing at the offending field — not a server error.",
        },
      ],
    },
  ],
};

export const FASTAPI_PRO: SectionSeed = {
  id: "fastapi-pro",
  title: "FastAPI in production",
  lessons: [
    {
      id: "fa-6",
      title: "Async, sync and the event loop",
      minutes: 10,
      md: `### The one rule

An ASGI server runs your \`async def\` endpoints on one event loop per worker. If an async endpoint blocks — \`time.sleep\`, a synchronous database driver, \`requests.get\` — **every** request on that worker waits.

${py(`# ❌ blocks the loop for every request
@app.get("/slow")
async def slow():
    time.sleep(3)
    return {}

# ✅ a blocking library, in a worker thread
@app.get("/slow")
def slow_sync():
    time.sleep(3)          # def endpoints run in a threadpool
    return {}

# ✅ truly async I/O
@app.get("/slow")
async def slow_async():
    await asyncio.sleep(3)
    return {}`)}
FastAPI inspects the signature: \`async def\` runs on the loop, plain \`def\` runs in a threadpool (default ~40 threads). So CPU-bound or blocking work belongs in \`def\`, or better, in a task queue.

### Talking to other services

${py(`import httpx

@app.get("/rates")
async def rates():
    async with httpx.AsyncClient(timeout=5) as client:
        res = await client.get("https://api.example.com/rates")
        res.raise_for_status()
        return res.json()`)}
Always set a timeout; an un-timed await is a hung request. For independent calls, \`asyncio.gather\` runs them concurrently.

### Databases

A sync driver (\`psycopg2\`) inside \`async def\` blocks the loop. Either use an async engine (\`asyncpg\` + \`AsyncSession\`) or keep the endpoint \`def\`. Mixing without knowing which is which is the most common FastAPI performance bug — and it does not show up under a single-user test.

### Background tasks

${py(`from fastapi import BackgroundTasks

@app.post("/orders")
def create(order: OrderIn, bg: BackgroundTasks):
    saved = save(order)
    bg.add_task(send_receipt, saved.id)   # after the response
    return saved`)}
Fine for a receipt email. Not a queue: it dies with the process, has no retry and no visibility. Anything that must happen gets Celery/RQ/Arq and a real worker.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What happens if an `async def` endpoint calls a synchronous, blocking database driver?",
          options: [
            "It blocks the event loop, so other requests on that worker wait",
            "FastAPI moves it to a threadpool automatically",
            "It raises an error before running",
          ],
          answer: 0,
          explanation:
            "Only `def` endpoints get the threadpool. A blocking call inside `async def` stalls the loop for the whole worker.",
        },
      ],
    },
    {
      id: "fa-7",
      title: "SQLAlchemy, sessions and migrations",
      minutes: 10,
      md: `${py(`from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

class Base(DeclarativeBase): ...

class Item(Base):
    __tablename__ = "items"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    price_cents: Mapped[int]`)}
${py(`def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.get("/items", response_model=list[ItemOut])
def list_items(db: Session = Depends(get_db)):
    return db.scalars(select(Item).order_by(Item.name)).all()`)}
### Session discipline

- One session per request, created by the dependency and closed in \`finally\`.
- Commit in the service, not in the dependency — the endpoint decides the unit of work.
- \`expire_on_commit=False\` keeps attributes readable after commit, which matters when you serialise after saving.
- \`pool_pre_ping=True\` avoids handing out a connection the database already dropped.

### Migrations belong to Alembic

${sh(`alembic init migrations
alembic revision --autogenerate -m "items"
alembic upgrade head

# in CI: fail if models and migrations disagree
alembic check`)}
Read every autogenerated migration. Alembic compares schema, not intent: a rename appears as a drop plus an add, and a new non-nullable column needs a server default or a data step.

### Queries

\`select(Item).where(Item.price_cents < 500).order_by(...).limit(20)\`; \`selectinload\`/\`joinedload\` for associations you render; \`session.get(Item, id)\` for a primary-key lookup. Return Pydantic models from the endpoint so lazy loading cannot fire during serialisation.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Where does the database session get closed in the FastAPI pattern above?",
          options: [
            "In the dependency's `finally` block, after the response is produced",
            "In the endpoint, at the end of the function",
            "It is never closed; the pool reuses it",
          ],
          answer: 0,
          explanation:
            "A yield dependency is resumed after the endpoint returns (or raises), so `finally: db.close()` always runs and returns the connection.",
        },
      ],
    },
    {
      id: "fa-8",
      title: "Auth: OAuth2 password flow and JWT",
      minutes: 11,
      md: `### The pieces

${py(`from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash

hash = PasswordHash.recommended()          # argon2
oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/token")
SECRET = settings.jwt_secret               # >= 32 bytes, from the environment
ALGO = "HS256"

def create_token(sub: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": sub, "iat": now, "exp": now + timedelta(minutes=15)},
                      SECRET, algorithm=ALGO)

def current_user(token: str = Depends(oauth2)) -> User:
    try:
        payload = jwt.decode(token, SECRET, algorithms=[ALGO])   # pin the algorithm
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid token",
                            headers={"WWW-Authenticate": "Bearer"})
    user = users.find(payload["sub"])
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "unknown user")
    return user`)}
${py(`@app.post("/auth/token")
def login(form: OAuth2PasswordRequestForm = Depends()):
    user = users.find_by_email(form.username)
    if not user or not hash.verify(form.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "bad credentials")
    return {"access_token": create_token(user.id), "token_type": "bearer"}`)}
### Why each line matters

- **\`tokenUrl\`** is what makes the "Authorize" button in \`/docs\` work.
- **\`algorithms=[ALGO]\`** — never let the token's header choose the algorithm (that is algorithm confusion).
- **\`exp\` is seconds.** A millisecond timestamp is a token that expires in the year 57000.
- **Hash passwords with argon2/bcrypt**, verify in constant time, and use the same error for "no such user" and "wrong password" (user enumeration).
- **\`HTTPException(401)\` with \`WWW-Authenticate: Bearer\`** is the correct signal; 403 is for a valid user who lacks a permission.

### The parts you still own

Short-lived access tokens need refresh tokens, and a JWT cannot be revoked without state — a \`jti\` denylist or a per-user token version. There is no session row here, so sign-out means "the client forgets the token" unless you add that state deliberately.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why pass `algorithms=[\"HS256\"]` to `jwt.decode` instead of trusting the token header?",
          options: [
            "Trusting the header enables algorithm confusion, where an attacker re-signs with a weaker/other algorithm",
            "It makes decoding faster",
            "It is required to read the payload",
          ],
          answer: 0,
          explanation:
            "The verifier must pin the expected algorithm. Accepting the `alg` the token names is how `none` and public-key-as-HMAC attacks work.",
        },
      ],
    },
    {
      id: "fa-9",
      title: "Testing and deployment",
      minutes: 10,
      md: `### Test the app, override the edges

${py(`from fastapi.testclient import TestClient
from app.main import app
from app.db import get_db

def test_create_item(client, fake_db):
    app.dependency_overrides[get_db] = lambda: fake_db
    res = client.post("/items", json={"name": "Mug", "price_cents": 1200})
    assert res.status_code == 201
    assert res.json()["name"] == "Mug"
    app.dependency_overrides.clear()

def test_rejects_negative_price(client):
    res = client.post("/items", json={"name": "Mug", "price_cents": -1})
    assert res.status_code == 422
    assert res.json()["detail"][0]["loc"] == ["body", "price_cents"]`)}
\`TestClient\` is httpx under the hood, so the whole stack runs: routing, Pydantic, dependencies, handlers. \`dependency_overrides\` is the seam for a test database or a fake service — no monkeypatching internals.

For a real database in tests, a session-scoped fixture that creates the schema and a transaction rollback per test keeps it fast and isolated. \`pytest\` + \`pytest-asyncio\` if the endpoints are async and the fixture needs \`await\`.

### Deploy

${sh(`uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
# or, with the fastapi CLI
fastapi run app/main.py`)}
- **\`--workers\`** are processes; the event loop is per worker. \`2 × cores + 1\` is a starting point, not a law.
- **Behind a proxy**, run uvicorn with \`--proxy-headers --forwarded-allow-ips="*"\` only if the proxy is trusted.
- **Health**: a \`/healthz\` that touches the database, separate from \`/docs\`.
- **Docs in production**: leave \`/docs\` on if the API is public and you want it; disable it (\`docs_url=None\`) if it exposes an internal surface.
- **Startup**: use the lifespan context for pools, not module-level side effects, so tests can import the app without opening connections.

${sh(`FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER 10001
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000","--workers","4"]`)}`,
      exercises: [
        {
          type: "build",
          prompt:
            "Add a paginated `GET /items` endpoint to a FastAPI app, with a test.",
          requirements: [
            "Query parameters `limit` (1–100, default 20) and `offset` (>= 0, default 0)",
            "The response is a list of an `ItemOut` model, not ORM objects",
            "Ordering is stable (by name, then id) so pages do not overlap",
            "A test asserts the 422 for `limit=0` and that the returned page honours both parameters",
          ],
          starterCode: `from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

router = APIRouter()

@router.get("/items")
def list_items(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    # return one page, ordered stably
    ...
`,
          hints: [
            "`db.scalars(select(Item).order_by(Item.name, Item.id).offset(offset).limit(limit)).all()`",
            "Declare `response_model=list[ItemOut]` so ORM objects are projected by Pydantic.",
            "A limit of 0 is rejected by `ge=1` before your code runs — assert the 422 shape.",
          ],
          solution: `from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

router = APIRouter()

@router.get("/items", response_model=list[ItemOut])
def list_items(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = select(Item).order_by(Item.name, Item.id).offset(offset).limit(limit)
    return db.scalars(stmt).all()

# tests/test_items.py
def test_page(client):
    res = client.get("/items", params={"limit": 2, "offset": 0})
    assert res.status_code == 200
    assert len(res.json()) == 2

def test_zero_limit_rejected(client):
    res = client.get("/items", params={"limit": 0})
    assert res.status_code == 422
`,
        },
      ],
    },
  ],
};
