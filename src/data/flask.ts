// Flask track: the micro-framework, from one route to a deployed API.
import type { SectionSeed } from "./course-types";

const py = (code: string) => "```python\n" + code + "\n```";
const html = (code: string) => "```html\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";

export const FLASK_CORE: SectionSeed = {
  id: "flask-core",
  title: "Flask core",
  lessons: [
    {
      id: "fl-1",
      title: "What Flask is, and what it leaves to you",
      minutes: 7,
      md: `Flask is a **WSGI** micro-framework: it gives you routing, a request/response layer, templates and sessions — and nothing else. No ORM, no admin, no auth, no form library. "Micro" describes the *core*, not the ceiling; you add exactly the pieces you want.

${py(`from flask import Flask

app = Flask(__name__)

@app.get("/")
def index():
    return {"hello": "world"}

if __name__ == "__main__":
    app.run(debug=True)`)}
${sh(`python -m venv .venv
source .venv/bin/activate        # Windows: .venv\\Scripts\\activate
pip install flask
flask --app app run --debug`)}
### Why people pick it

- **Small surface.** You can read the whole request path in an afternoon.
- **Explicit.** Every dependency is a decision you made and can point at.
- **Easy to embed.** A JSON API is genuinely a dozen lines.
- **Huge extension set.** Flask-SQLAlchemy, Flask-Migrate, Flask-Login, Flask-WTF cover the usual needs.

### What you give up

Django hands you an admin, an ORM, migrations and auth on day one. Flask hands you a router. On a large CRUD application that difference is weeks of wiring you must write, test and maintain yourself.

The built-in server (\`app.run\`) is for development only: single-process, no hardening, no graceful restarts. Production is a WSGI server like gunicorn behind a proxy.

**Rule of thumb:** API or a handful of pages → Flask. Content-heavy app with admin, users and lots of forms → Django. High-concurrency typed API → FastAPI.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does calling Flask a \"micro\" framework actually mean?",
          options: [
            "Its core is small: routing, requests, templates — ORM, auth and admin are opt-in extensions",
            "It can only serve small applications",
            "It has no extension ecosystem",
          ],
          answer: 0,
          explanation:
            "Micro refers to the core's scope, not a limit on the app. Extensions (and plain libraries) provide the database, auth and forms; you choose and wire them.",
        },
      ],
    },
    {
      id: "fl-2",
      title: "Routing and view functions",
      minutes: 8,
      md: `A route maps a URL rule to a function. The function is a **view**, and its return value becomes the response.

${py(`@app.get("/items/<int:item_id>")
def get_item(item_id: int):
    return {"id": item_id}

@app.post("/items")
def create_item():
    ...

@app.route("/reports/<path:subpath>", methods=["GET", "HEAD"])
def report(subpath: str):
    ...`)}
### Converters

| Converter | Matches |
|---|---|
| \`<int:id>\` | digits, passed as \`int\` |
| \`<float:price>\` | decimal number |
| \`<path:rest>\` | slashes included |
| \`<uuid:id>\` | UUID string |
| \`<name>\` (default) | any text without a slash |

### URLs are built, not typed

${py(`from flask import url_for

url_for("get_item", item_id=7)     # /items/7
url_for("static", filename="app.css")`)}
\`url_for\` takes the **endpoint name** (usually \`module.function\`), so renaming a route updates every link. Hard-coded URLs break silently; that is the whole argument.

### Failures

${py(`from flask import abort

@app.get("/items/<int:item_id>")
def get_item(item_id):
    item = find(item_id)
    if item is None:
        abort(404, description="no such item")
    return item`)}
\`abort\` raises an \`HTTPException\` and Flask turns it into a response. A trailing slash on a rule (\`/items/\`) redirects \`/items\` to it; without one, \`/items/\` is a 404. Pick one and stay consistent.

**Constraint:** a view function name must be unique within its blueprint, and two rules cannot have the same URL and method — Flask raises at import time, which is better than a silent shadow.`,
      exercises: [
        {
          type: "fill-blank",
          prompt: "Complete the decorator for a GET endpoint at `/items`",
          template: '@app.___("/items")\ndef items():\n    return []',
          blanks: [{ options: ["get", "route_get", "GET"], answer: "get" }],
          explanation:
            "`@app.get(...)` is shorthand for `@app.route(..., methods=[\"GET\"])`. Flask 2+ provides get/post/put/patch/delete.",
        },
        {
          type: "mcq",
          prompt: "Why prefer `url_for(\"get_item\", item_id=7)` over writing `/items/7` in a template?",
          options: [
            "The URL is generated from the route rule, so renaming the route cannot break the link",
            "url_for adds caching headers",
            "It escapes the id for SQL",
          ],
          answer: 0,
          explanation:
            "url_for reverses the endpoint. Change the rule and every generated link follows; a hard-coded path quietly 404s.",
        },
      ],
    },
    {
      id: "fl-3",
      title: "Requests and responses",
      minutes: 9,
      md: `### Reading the request

${py(`from flask import request

@app.post("/items")
def create():
    name = request.args.get("name")        # ?name=mug
    page = request.args.get("page", 1, type=int)
    payload = request.get_json(silent=True) or {}   # JSON body
    title = request.form.get("title")      # form-encoded body
    token = request.headers.get("Authorization")
    upload = request.files.get("image")
    return {"name": name, "page": page, "title": title}, 201`)}
A JSON body and a form body are different content types — calling \`get_json()\` on form data returns \`None\` (or raises \`415\` without \`silent\`). That single mismatch causes most "the API ignores my data" bugs.

### Returning a response

${py(`from flask import jsonify, make_response

@app.get("/health")
def health():
    return jsonify(status="ok"), 200        # (body, status)

@app.get("/report")
def report():
    resp = make_response("downloading", 200)
    resp.headers["Content-Disposition"] = "attachment; filename=report.txt"
    resp.set_cookie("seen", "1", httponly=True, samesite="Lax")
    return resp`)}
Flask infers the content type: a \`dict\` or list becomes JSON (3.x), a \`str\` becomes \`text/html\`, bytes become \`application/octet-stream\`. Being explicit with \`jsonify\` or \`Response\` avoids surprises when you add a status code.

### Response object vs tuple

- \`return body\` — 200.
- \`return body, 201\` — status.
- \`return body, 201, {"Location": "/items/7"}\` — status and headers.
- \`make_response(...)\` — when you need to mutate the object (cookies, streaming, headers).

**Never return raw exception text.** A 500 page that prints a stack trace is a development convenience and a production leak.`,
      exercises: [
        {
          type: "mcq",
          prompt: "A client sends JSON with `Content-Type: application/json`, but the view reads `request.form`. What happens?",
          options: [
            "The form is empty, because JSON bodies are not parsed as form data",
            "Flask converts the JSON into form fields",
            "Flask raises a 500",
          ],
          answer: 0,
          explanation:
            "Form parsing only applies to application/x-www-form-urlencoded or multipart bodies. JSON must be read with `request.get_json()`.",
        },
      ],
    },
    {
      id: "fl-4",
      title: "Jinja templates, inheritance and escaping",
      minutes: 9,
      md: `Templates live in \`templates/\`, static files in \`static/\`, and rendering is one call:

${py(`from flask import render_template

@app.get("/items")
def list_items():
    items = [{"name": "Mug", "price": 1200}]
    return render_template("items.html", items=items, title="Items")`)}
${html(`{# templates/items.html #}
{% extends "base.html" %}
{% block content %}
  <h1>{{ title }}</h1>
  <ul>
  {% for item in items %}
    <li>{{ item.name }} — {{ item.price }}</li>
  {% else %}
    <li>Nothing yet.</li>
  {% endfor %}
  </ul>
{% endblock %}`)}
${html(`<!-- templates/base.html -->
<!doctype html>
<html>
  <head><link rel="stylesheet" href="{{ url_for('static', filename='app.css') }}"></head>
  <body>{% block content %}{% endblock %}</body>
</html>`)}
### Autoescaping is the security model

Jinja escapes \`<\`, \`>\`, \`&\`, \`\\"\` in \`{{ }}\` by default, so user text cannot inject a \`<script>\`. The escape hatch is explicit:

${html(`{{ bio }}          {# escaped — safe #}
{{ bio | safe }}   {# raw HTML — only for content you generated #}`)}
If you must render user-authored HTML (a rich-text bio), sanitize it server-side with an allowlist library (bleach/nh3) — \`|safe\` trusts the value completely.

### Context every template gets

- \`url_for\`, \`get_flashed_messages\`, \`request\`, \`session\`, \`config\`.
- \`app.context_processor\` can add globals (current user, feature flags) once for every template.

**Structure tip:** one \`base.html\` with blocks, one template per page, partials for repeated fragments. If a template starts computing business rules, that logic belongs in the view.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does Jinja's autoescaping protect against, and when does it stop protecting you?",
          options: [
            "HTML injection in `{{ }}` — until you mark content `| safe` or inject it outside a template expression",
            "SQL injection in every query",
            "CSRF on form posts",
          ],
          answer: 0,
          explanation:
            "Autoescape covers template expressions by default. `| safe` disables it for that value, so only pre-sanitized content may use it. SQL injection needs parameterized queries; CSRF needs tokens.",
        },
      ],
    },
    {
      id: "fl-5",
      title: "Blueprints and the app factory",
      minutes: 9,
      md: `A single \`app.py\` becomes unmanageable, and a module-level \`app\` makes testing awkward: importing the module builds the app before you can point it at a test config.

The **app factory** fixes both:

${py(`# app/__init__.py
from flask import Flask

def create_app(config_object="app.config.Config"):
    app = Flask(__name__)
    app.config.from_object(config_object)

    from .items.routes import bp as items_bp
    app.register_blueprint(items_bp, url_prefix="/api/items")

    return app`)}
${py(`# app/items/routes.py
from flask import Blueprint, jsonify

bp = Blueprint("items", __name__)

@bp.get("/")
def list_items():
    return jsonify(items=[])`)}
${py(`# wsgi.py — what gunicorn imports
from app import create_app

app = create_app()`)}
### Why this shape

- **No import cycle at module load.** The blueprint import happens inside \`create_app\`, after the app exists.
- **Two apps at once.** A test can call \`create_app(TestConfig)\` while the dev app still runs.
- **Endpoints are namespaced:** \`items.list_items\`, so \`url_for("items.list_items")\` is unambiguous.
- **Blueprints own their templates and static folders** (\`template_folder\`), which keeps a feature self-contained.

A blueprint is not an app: it has no config of its own, and \`before_request\` on it runs only for its routes. Shared setup (database init, login manager) belongs in \`create_app\`.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What problem does the app factory primarily solve?",
          options: [
            "It lets tests build an app with test config, and avoids importing a configured app at module load",
            "It makes Flask multi-threaded",
            "It replaces blueprints",
          ],
          answer: 0,
          explanation:
            "`create_app(config)` builds a fresh app on demand, so tests can use their own settings and imports stay free of side effects. Blueprints then group routes inside it.",
        },
      ],
    },
    {
      id: "fl-6",
      title: "Configuration and secrets",
      minutes: 7,
      md: `Configuration lives in \`app.config\`, a dict with defaults. Feed it from objects, files or the environment:

${py(`# app/config.py
import os

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only")
    SQLALCHEMY_DATABASE_URI = os.environ["DATABASE_URL"]
    JSON_SORT_KEYS = False

class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"`)}
${py(`app.config.from_object("app.config.Config")
app.config.from_prefixed_env()      # FLASK_SECRET_KEY -> SECRET_KEY`)}
### The rules

- **\`SECRET_KEY\` signs session cookies and CSRF tokens.** A default value in source is a public signing key: anyone can forge a session. Fail at startup in production if it is missing.
- **Never commit real values.** \`python-dotenv\` and a git-ignored \`.env\` are for local development; a platform's environment variables are for deployment.
- **\`DEBUG\` off in production.** The debugger exposes an interactive console on an error page, which is remote code execution.
- **Prefer env vars over flags** for anything that changes between machines: database URL, mail server, allowed hosts, feature flags.
- **Validate at boot.** Reading \`os.environ["DATABASE_URL"]\` with \`[]\` fails loudly at startup instead of at the first request.

Flask's own \`FLASK_APP\` and \`FLASK_DEBUG\` come from the environment too; the \`--app\` and \`--debug\` flags are just a convenience for development.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is the security consequence of a hard-coded `SECRET_KEY` default in a committed config file?",
          options: [
            "Anyone with the source can sign session/CSRF data, so they can forge a logged-in session",
            "It only makes cookies larger",
            "It disables HTTPS",
          ],
          answer: 0,
          explanation:
            "Flask signs its session cookie with SECRET_KEY. A known key means an attacker can craft a valid cookie. Production must require a real random key and refuse to boot without it.",
        },
      ],
    },
  ],
};

export const FLASK_PRO: SectionSeed = {
  id: "flask-pro",
  title: "Flask in production",
  lessons: [
    {
      id: "fl-7",
      title: "Database: SQLAlchemy, sessions and Alembic",
      minutes: 10,
      md: `${py(`from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class Item(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    price_cents = db.Column(db.Integer, nullable=False, default=0)

    def as_dict(self):
        return {"id": self.id, "name": self.name, "price_cents": self.price_cents}`)}
${py(`# in create_app
db.init_app(app)

@app.get("/items")
def items():
    rows = db.session.execute(db.select(Item).order_by(Item.name)).scalars()
    return {"items": [i.as_dict() for i in rows]}`)}
### The session is a unit of work

\`db.session\` is a scoped session: one per request context. Add objects, then \`db.session.commit()\`; on an error, \`rollback()\`. Flask-SQLAlchemy removes the session at the end of the request, so:

- **Commit explicitly.** Nothing is saved until you do.
- **Do not hold an object across requests.** An instance detached from a closed session raises \`DetachedInstanceError\` when you touch a lazy attribute.
- **Return dicts, not models,** so serialisation cannot trigger a lazy load after the session closed.

### Migrations are not optional

${sh(`flask db init          # once: creates migrations/
flask db migrate -m "add items"
flask db upgrade       # apply

# review migrations/versions/*.py before committing — autogenerate misses renames`)}
A rename looks like a drop plus an add, and that loses data. Read the generated script every time.

### Queries that scale

\`select(Item).where(...)\`, \`order_by\`, \`limit\`, \`join\`. For a list endpoint, load the associations you render with \`selectinload\`/\`joinedload\` rather than letting each row lazy-load — that is the N+1 problem, and it is invisible in development with ten rows.`,
      exercises: [
        {
          type: "mcq",
          prompt: "You changed an entity and ran `flask db migrate`. What must you do before trusting it?",
          options: [
            "Read the generated migration — autogenerate can turn a rename into drop+add and lose data",
            "Nothing, autogenerate is always correct",
            "Run `flask db init` again",
          ],
          answer: 0,
          explanation:
            "Alembic's autogenerate compares schema, not intent. Renames, type changes and data backfills need hand-editing or a second migration with an explicit data step.",
        },
      ],
    },
    {
      id: "fl-8",
      title: "Validation, errors and logging",
      minutes: 8,
      md: `### Validate before you trust

${py(`from flask import request
from werkzeug.exceptions import BadRequest

@app.post("/items")
def create():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise BadRequest("expected a JSON object")

    name = str(body.get("name", "")).strip()
    price = body.get("price_cents")

    errors = {}
    if not name:
        errors["name"] = "required"
    if not isinstance(price, int) or price < 0:
        errors["price_cents"] = "must be a non-negative integer"
    if errors:
        return {"errors": errors}, 422
    ...`)}
For HTML forms, **Flask-WTF** gives you the same thing with CSRF protection built in (\`{% csrf_token %}\` in the template, \`validate_on_submit()\` in the view). Never accept a form without a CSRF token if the session cookie authenticates it.

### One handler per failure class

${py(`from werkzeug.exceptions import HTTPException

@app.errorhandler(404)
def not_found(e):
    return {"error": "not found"}, 404

@app.errorhandler(HTTPException)
def http_error(e):
    return {"error": e.description}, e.code

@app.errorhandler(Exception)
def unexpected(e):
    app.logger.exception("unhandled")     # full trace in the log
    return {"error": "internal error"}, 500   # nothing internal to the client`)}
Order matters: the most specific handler wins, and \`HTTPException\` covers \`abort(403)\` and friends. A bare \`Exception\` handler is the backstop, not the plan.

### Logging

\`app.logger\` writes to stderr; in production let the platform collect it. Log the request id, method, path, status and duration once per request (\`before_request\`/\`after_request\`), log exceptions with \`logger.exception\` (it includes the traceback), and never log passwords, tokens or full request bodies.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which response is right for a JSON body that parses but fails field validation?",
          options: [
            "422 with a per-field error map",
            "500, because the server could not process it",
            "302 redirect back to the form",
          ],
          answer: 0,
          explanation:
            "The request is well-formed but semantically invalid — 422 (or 400) with field errors the client can render. 500 would blame the server and hide the real cause.",
        },
      ],
    },
    {
      id: "fl-9",
      title: "Testing, and shipping with gunicorn",
      minutes: 10,
      md: `### Test through the app, not around it

${py(`# tests/conftest.py
import pytest
from app import create_app
from app.config import TestConfig

@pytest.fixture
def client():
    app = create_app(TestConfig)
    with app.test_client() as c:
        yield c

# tests/test_items.py
def test_create(client):
    res = client.post("/api/items/", json={"name": "Mug", "price_cents": 1200})
    assert res.status_code == 201
    assert res.get_json()["name"] == "Mug"

def test_missing_name_is_rejected(client):
    res = client.post("/api/items/", json={"price_cents": 1})
    assert res.status_code == 422`)}
\`test_client()\` exercises routing, request parsing, your view and the response — the parts that actually break. Use a separate test database (SQLite in memory, or a Postgres container) and create/drop schema per session; never point tests at the development database.

### Production server

${sh(`pip install gunicorn
gunicorn --workers 4 --bind 0.0.0.0:8000 wsgi:app`)}
- **Workers** are processes. Start with \`2 × cores + 1\` for sync workers, then measure; memory per worker sets the ceiling.
- **A timeout** (\`--timeout 30\`) turns a hung worker into a restart instead of a dead service.
- **Behind a proxy**, \`ProxyFix\` restores the real scheme/host so \`url_for(_external=True)\` and secure cookies behave.
- **\`--preload\`** saves memory but shares state at fork time — be careful with connections opened at import.

${sh(`FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER 10001
CMD ["gunicorn","--workers","4","--bind","0.0.0.0:8000","wsgi:app"]`)}
Read config from the environment, run migrations as a release step (not on every boot from every worker), expose \`/healthz\`, and keep \`DEBUG\` off.`,
      exercises: [
        {
          type: "build",
          prompt:
            "Add a `/healthz` endpoint to a Flask app factory project, and a test for it.",
          requirements: [
            "A GET route that returns 200 and a JSON body with a status field",
            "The route lives in a blueprint, not in create_app",
            "The handler checks the database with `SELECT 1` and returns 503 when it fails",
            "A pytest test using the app's test_client asserts both the 200 case and the failure case",
          ],
          starterCode: `# app/health/routes.py
from flask import Blueprint, jsonify

bp = Blueprint("health", __name__)

@bp.get("/healthz")
def healthz():
    # check the database, then return 200 or 503
    ...
`,
          hints: [
            "`db.session.execute(db.text(\"SELECT 1\"))` is enough to prove the connection works.",
            "Return `(jsonify(status=\"ok\"), 200)` and swap the status in the except branch.",
            "For the failure case, point the test app at a bad database URL or monkeypatch the session to raise.",
          ],
          solution: `from flask import Blueprint, jsonify
from sqlalchemy import text
from app.extensions import db

bp = Blueprint("health", __name__)

@bp.get("/healthz")
def healthz():
    try:
        db.session.execute(text("SELECT 1"))
    except Exception:
        return jsonify(status="degraded"), 503
    return jsonify(status="ok"), 200

# tests/test_health.py
def test_ok(client):
    assert client.get("/healthz").status_code == 200

def test_down(client, monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("db down")
    monkeypatch.setattr(db.session, "execute", boom)
    assert client.get("/healthz").status_code == 503
`,
        },
      ],
    },
  ],
};
