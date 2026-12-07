// Django track: the batteries-included framework, from `startproject` to a
// deployed REST API.
import type { SectionSeed } from "./course-types";

const py = (code: string) => "```python\n" + code + "\n```";
const html = (code: string) => "```html\n" + code + "\n```";
const sh = (code: string) => "```bash\n" + code + "\n```";

export const DJANGO_CORE: SectionSeed = {
  id: "django-core",
  title: "Django core",
  lessons: [
    {
      id: "dj-1",
      title: "The Django model: project, apps, MTV",
      minutes: 8,
      md: `Django's bet is that most web applications need the same things — an ORM, migrations, an admin, auth, forms, templates, security middleware — so it ships all of them, wired together and documented as one system.

${sh(`django-admin startproject shop .
python manage.py startapp catalog
python manage.py runserver`)}
${py(`# shop/settings.py — the whole app is configured here
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "catalog",
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "shop",
    }
}`)}
### The three layers

- **Model** — a Python class mapping to a table (\`models.Model\`), and the ORM you query it with.
- **Template** — HTML with Django's template language.
- **View** — a function or class that takes a request and returns a response.

Django calls this **MTV**. It is MVC with different names: the "controller" is Django's URL dispatcher, and the "view" is the thing that produces the response.

### Project vs app

A **project** is the site: settings, root URLs, WSGI/ASGI entry point. An **app** is a feature module: models, views, templates, migrations, tests, all in one package. A project contains many apps, and a good app can be reused in another project. \`startapp\` is the unit of cohesion — one app per domain concept, not one per file type.

**When Django is the wrong tool:** a tiny JSON API (Flask is less ceremony), or an async-heavy typed service (FastAPI). The batteries are weight until you need them — and most full products need them.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What is a Django \"app\"?",
          options: [
            "A reusable feature package (models, views, templates, migrations, tests) inside a project",
            "The deployed website",
            "A separate process that Django starts",
          ],
          answer: 0,
          explanation:
            "The project is the site's configuration; each app is a cohesive feature module. `startapp` creates its models, views, admin, tests and migrations folders.",
        },
      ],
    },
    {
      id: "dj-2",
      title: "URLs and views",
      minutes: 9,
      md: `### The dispatcher

${py(`# shop/urls.py
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("catalog/", include("catalog.urls")),
]`)}
${py(`# catalog/urls.py
from django.urls import path
from . import views

app_name = "catalog"

urlpatterns = [
    path("", views.item_list, name="list"),
    path("<int:item_id>/", views.item_detail, name="detail"),
]`)}
${py(`from django.http import Http404, JsonResponse
from django.shortcuts import get_object_or_404, render
from .models import Item

def item_list(request):
    items = Item.objects.all()
    return render(request, "catalog/list.html", {"items": items})

def item_detail(request, item_id: int):
    item = get_object_or_404(Item, pk=item_id)
    return JsonResponse({"id": item.id, "name": item.name})`)}
### Path converters

\`<int:item_id>\`, \`<slug:slug>\`, \`<uuid:id>\`, \`<str:name>\`, \`<path:rest>\`. The URL order matters: the first matching pattern wins, so put specific paths before catch-alls.

### Never hard-code a URL

${py(`from django.urls import reverse

reverse("catalog:detail", args=[7])      # /catalog/7/
reverse("catalog:list")                  # /catalog/`)}
${html(`<a href="{% url 'catalog:detail' item.id %}">{{ item.name }}</a>`)}
The namespace comes from \`app_name\`. Rename a route and every link follows; a hard-coded \`href\` is a 404 waiting for a refactor.

### Function views vs class views

\`def view(request, ...)\` is explicit and easy to read. \`ListView\`, \`DetailView\`, \`CreateView\` remove boilerplate for the standard CRUD shapes. Mixed codebases are normal; pick the style the view's complexity earns.`,
      exercises: [
        {
          type: "fill-blank",
          prompt: "Complete the URL pattern so the view receives an integer `item_id`",
          template: 'path("___/", views.item_detail, name="detail")',
          blanks: [{ options: ["<int:item_id>", "<item_id:int>", "{item_id}"], answer: "<int:item_id>" }],
          explanation:
            "Django uses `<converter:name>`. The converter validates the segment and converts it before the view is called; `<item_id:int>` is Flask syntax.",
        },
      ],
    },
    {
      id: "dj-3",
      title: "Models, migrations and the ORM",
      minutes: 11,
      md: `${py(`# catalog/models.py
from django.db import models

class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)

    def __str__(self):
        return self.name

class Item(models.Model):
    name = models.CharField(max_length=120)
    price_cents = models.PositiveIntegerField(default=0)
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, related_name="items"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["name", "category"], name="uniq_item_per_category")
        ]`)}
### Migrations are code

${sh(`python manage.py makemigrations catalog
python manage.py sqlmigrate catalog 0001     # read the SQL
python manage.py migrate

python manage.py makemigrations --check --dry-run   # CI: fail if models drifted`)}
A migration is a Python file committed with the change. \`makemigrations\` compares models to the previous state; \`migrate\` applies them in order and records what ran in \`django_migrations\`. Never edit an applied migration — add another.

### QuerySets are lazy

${py(`qs = Item.objects.filter(price_cents__lt=5000)   # no SQL yet
qs = qs.order_by("-created_at")[:10]              # still none
list(qs)                                          # now one query

Item.objects.get(pk=7)                 # raises DoesNotExist
Item.objects.filter(...).exists()      # cheap EXISTS
Item.objects.values("name")            # dicts, not models
Item.objects.annotate(n=Count("id"))   # GROUP BY`)}
Lookups use \`__\`: \`price_cents__gte\`, \`name__icontains\`, \`created_at__date\`, \`category__name\`. Chaining builds SQL; nothing runs until you iterate, slice with a step, or call \`len()\`.

### The N+1 you will write

${py(`for item in Item.objects.all():
    print(item.category.name)      # one query PER item

Item.objects.select_related("category")   # JOIN — for forward FK
Item.objects.prefetch_related("tags")     # second query — for M2M / reverse`)}
\`select_related\` joins a single-valued relation; \`prefetch_related\` runs one extra query and stitches in Python for many-valued ones. \`django-debug-toolbar\` shows the query count per page — use it before optimising anything.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which command applies pending migrations to the database?",
          options: ["`python manage.py migrate`", "`python manage.py makemigrations`", "`python manage.py collectstatic`"],
          answer: 0,
          explanation:
            "`makemigrations` writes the migration files; `migrate` runs them against the database and records them in django_migrations.",
        },
      ],
    },
    {
      id: "dj-4",
      title: "The admin, and why it changes the plan",
      minutes: 7,
      md: `A free CRUD back office is Django's most underrated feature. Three lines turn a model into a usable interface:

${py(`# catalog/admin.py
from django.contrib import admin
from .models import Category, Item

@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ("name", "price_cents", "category", "created_at")
    list_filter = ("category",)
    search_fields = ("name",)
    autocomplete_fields = ("category",)
    ordering = ("name",)

admin.site.register(Category)`)}
${sh(`python manage.py createsuperuser
python manage.py runserver      # /admin/`)}
### What it buys you

- Create, read, update, delete for every registered model, with validation from the model fields.
- Search, filters, pagination, date hierarchies, bulk actions, CSV-ish exports via actions.
- Permissions tied to the auth system: staff users, groups, per-model add/change/delete.

### What it is not

It is not a public interface and not a design tool. It is made for staff, it bypasses your API's business rules (it saves the model directly), and its URLs are guessable — never expose it without auth, and consider restricting it by IP or a separate host in production.

**The plan change:** for internal tools, "build an admin page" often becomes "register the model and write three lines". That is real time saved on a project — and a reason to choose Django when the product has an operations side.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why should the Django admin not be exposed as your application's public UI?",
          options: [
            "It is a staff tool that writes models directly, bypassing your API's business rules",
            "It cannot handle more than one user",
            "It does not support authentication",
          ],
          answer: 0,
          explanation:
            "The admin is powerful precisely because it talks to models, not to your services. It is for trusted staff behind auth — not a public surface with your domain rules.",
        },
      ],
    },
    {
      id: "dj-5",
      title: "Templates, static files and forms",
      minutes: 10,
      md: `### Templates

${html(`{# catalog/templates/catalog/list.html #}
{% extends "base.html" %}
{% block content %}
  <h1>Items</h1>
  {% for item in items %}
    <a href="{% url 'catalog:detail' item.id %}">{{ item.name }}</a>
  {% empty %}
    <p>No items yet.</p>
  {% endfor %}
{% endblock %}`)}
Autoescaping is on by default; \`{{ value|safe }}\` opts out, and \`{% csrf_token %}\` is mandatory inside every POST form. Template lookup searches \`APP_DIRS\` templates folders, so \`catalog/templates/catalog/list.html\` namespaces cleanly.

### Static and media

${py(`STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"     # collectstatic target
MEDIA_URL = "/media/"                     # user uploads
MEDIA_ROOT = BASE_DIR / "media"`)}
${sh(`python manage.py collectstatic --noinput`)}
\`static/\` is for files you ship (CSS, JS); \`media/\` is for files users upload. In production a web server or CDN serves both — Django should not stream static assets.

### Forms do validation properly

${py(`# catalog/forms.py
from django import forms
from .models import Item

class ItemForm(forms.ModelForm):
    class Meta:
        model = Item
        fields = ["name", "price_cents", "category"]

    def clean_name(self):
        name = self.cleaned_data["name"].strip()
        if len(name) < 3:
            raise forms.ValidationError("at least 3 characters")
        return name`)}
${py(`def create(request):
    form = ItemForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        item = form.save()
        return redirect("catalog:detail", item.id)
    return render(request, "catalog/form.html", {"form": form})`)}
A \`ModelForm\` derives fields, widgets and validation from the model, and re-renders with errors and the user's input intact. Doing this by hand is where "the form cleared itself" bugs come from.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why must every POST form rendered by Django include `{% csrf_token %}`?",
          options: [
            "It adds the token Django's CSRF middleware checks, so another site cannot submit as the logged-in user",
            "It encrypts the form fields",
            "It is required for file uploads only",
          ],
          answer: 0,
          explanation:
            "The middleware rejects POSTs without a matching token. The template tag renders the hidden input; `CsrfViewMiddleware` is on by default.",
        },
      ],
    },
  ],
};

export const DJANGO_PRO: SectionSeed = {
  id: "django-pro",
  title: "Django in production",
  lessons: [
    {
      id: "dj-6",
      title: "Auth, users and permissions",
      minutes: 9,
      md: `${py(`from django.contrib.auth.decorators import login_required, permission_required

@login_required
def dashboard(request):
    return render(request, "dashboard.html")

@permission_required("catalog.change_item", raise_exception=True)
def edit_item(request, item_id):
    ...`)}
${py(`# class-based
from django.contrib.auth.mixins import LoginRequiredMixin, PermissionRequiredMixin

class ItemUpdate(LoginRequiredMixin, PermissionRequiredMixin, UpdateView):
    model = Item
    permission_required = "catalog.change_item"
    fields = ["name", "price_cents"]`)}
### What ships in the box

- \`User\`, \`Group\`, \`Permission\` models and the migration that creates them.
- Password hashing (PBKDF2 by default, Argon2 if you configure it) and \`check_password\`.
- Login/logout/password-reset **views** you wire into your URLs; the admin login is separate.
- \`request.user\` — an \`AnonymousUser\` when signed out, so \`is_authenticated\` is a property, not a call.

### The one decision to make on day one

If you need extra user fields or email-as-username, define a **custom user model** at the start:

${py(`# accounts/models.py
from django.contrib.auth.models import AbstractUser

class User(AbstractUser):
    display_name = models.CharField(max_length=80, blank=True)`)}
${py(`# settings.py
AUTH_USER_MODEL = "accounts.User"`)}
Swapping it after migrations exist is a painful data migration. On a new project it is ten minutes.

### Object-level rules stay in code

Groups and permissions cover "may this user edit items at all". "May they edit **this** item" is ownership, and belongs in the view or a service:

${py(`if item.owner_id != request.user.id:
    raise PermissionDenied`)}`,
      exercises: [
        {
          type: "mcq",
          prompt: "When should you introduce a custom user model?",
          options: [
            "Before the first migration of a new project, since swapping it later is a data migration",
            "Only when you need OAuth",
            "Never — Django's User model is always sufficient",
          ],
          answer: 0,
          explanation:
            "AUTH_USER_MODEL is referenced by foreign keys everywhere. Adding it at the start is cheap; changing it later means migrating every relation that points at User.",
        },
      ],
    },
    {
      id: "dj-7",
      title: "Settings, environments and the security checklist",
      minutes: 9,
      md: `### Split settings by environment, not by mood

${py(`# shop/settings/base.py
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]        # fail at boot, not later
DEBUG = False
ALLOWED_HOSTS = os.environ.get("ALLOWED_HOSTS", "").split(",")`)}
${py(`# shop/settings/dev.py
from .base import *

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}`)}
${sh(`DJANGO_SETTINGS_MODULE=shop.settings.prod python manage.py check --deploy`)}
### The production list

- \`DEBUG = False\` — with it on, an error page leaks settings, SQL and source.
- \`ALLOWED_HOSTS\` set to the real hostnames (an empty list with DEBUG off rejects every request).
- \`SECRET_KEY\` from the environment, long and random.
- HTTPS: \`SECURE_SSL_REDIRECT\`, \`SESSION_COOKIE_SECURE\`, \`CSRF_COOKIE_SECURE\`, \`SECURE_HSTS_SECONDS\`.
- \`X_FRAME_OPTIONS = "DENY"\`, \`SECURE_CONTENT_TYPE_NOSNIFF\`.
- \`DATABASES\` with \`CONN_MAX_AGE\` for pooled connections, and a real database user with only the privileges it needs.
- \`LOGGING\` to stdout, so the platform collects it.

\`manage.py check --deploy\` is not optional reading — it flags exactly these settings and is cheap to run in CI.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What breaks if `DEBUG` stays `True` in production?",
          options: [
            "Error pages expose settings, SQL and tracebacks, and some security defaults are relaxed",
            "Only the static files stop loading",
            "Nothing — DEBUG only affects logging verbosity",
          ],
          answer: 0,
          explanation:
            "The technical 404/500 pages show configuration, queries and source paths. DEBUG also changes behaviour around error reporting, so it must be off in production.",
        },
      ],
    },
    {
      id: "dj-8",
      title: "Testing: TestCase, client and factories",
      minutes: 9,
      md: `${py(`# catalog/tests/test_items.py
from django.test import TestCase
from django.urls import reverse
from catalog.models import Category, Item

class ItemApiTests(TestCase):
    def setUp(self):
        self.cat = Category.objects.create(name="mugs")
        self.item = Item.objects.create(name="Mug", price_cents=1200, category=self.cat)

    def test_list(self):
        res = self.client.get(reverse("catalog:list"))
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, "Mug")

    def test_detail_404(self):
        res = self.client.get(reverse("catalog:detail", args=[9999]))
        self.assertEqual(res.status_code, 404)`)}
### What \`TestCase\` gives you

- Each test runs inside a transaction that is rolled back — the database is clean per test without recreating it.
- \`self.client\` is a real request/response cycle: middleware, URL resolution, templates.
- \`setUp\` runs before each test; \`setUpTestData\` runs once per class for read-only fixtures.
- \`assertNumQueries(n)\` catches an N+1 regression before production does.

${sh(`python manage.py test
python manage.py test catalog.tests.test_items.ItemApiTests.test_list`)}
For data, **factory_boy** or model-bakery beats hand-writing \`create\` calls once the model grows: a factory states the defaults once and overrides per test, so a new required field does not break fifty tests.

**Constraint:** cache and email backends are real in tests unless you override them. Set \`EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"\` and a locmem cache so tests never call out.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why does Django's `TestCase` wrap each test in a transaction?",
          options: [
            "To roll it back afterwards, so every test starts from the same clean database state",
            "To make queries faster",
            "To prevent the test client from using cookies",
          ],
          answer: 0,
          explanation:
            "Rollback per test isolates cases without rebuilding the schema. `TransactionTestCase` is the slower exception when a test genuinely needs commits.",
        },
      ],
    },
    {
      id: "dj-9",
      title: "Django REST Framework",
      minutes: 10,
      md: `Django returns HTML by default. **DRF** adds serialisation, authentication, permissions, pagination and a browsable API on top.

${py(`# catalog/api.py
from rest_framework import serializers, viewsets, permissions
from .models import Item

class ItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = Item
        fields = ["id", "name", "price_cents", "category"]
        read_only_fields = ["id"]

class ItemViewSet(viewsets.ModelViewSet):
    queryset = Item.objects.select_related("category")
    serializer_class = ItemSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]`)}
${py(`# catalog/urls.py
from rest_framework.routers import DefaultRouter
from .api import ItemViewSet

router = DefaultRouter()
router.register("items", ItemViewSet, basename="item")
urlpatterns = router.urls`)}
That is a full CRUD API: \`GET /items/\`, \`POST /items/\`, \`GET /items/7/\`, \`PUT\`, \`PATCH\`, \`DELETE\` — with validation from the serializer and JSON errors per field.

### The decisions that matter

- **Serializers are the boundary.** \`fields = "__all__"\` leaks every column you add later; list them.
- **\`perform_create\`** is where you set the owner: \`serializer.save(owner=self.request.user)\`, so a client cannot choose it.
- **Permissions are per view**, not global: \`IsAuthenticatedOrReadOnly\` for a catalogue, \`IsAuthenticated\` for orders.
- **Pagination** is off by default; set \`DEFAULT_PAGINATION_CLASS\` and a page size, or a list endpoint will eventually return everything.
- **Throttling** (\`AnonRateThrottle\`) is the cheap defence against scraping.

JWT for a mobile client: \`djangorestframework-simplejwt\` with \`TokenObtainPairView\` and \`JWTAuthentication\` — or session auth if the client is your own server-rendered site. Do not build either by hand.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why list serializer fields explicitly instead of `fields = \"__all__\"`?",
          options: [
            "A new model column would otherwise appear in the API automatically, including internal ones",
            "DRF refuses to run with __all__",
            "It makes the response smaller only",
          ],
          answer: 0,
          explanation:
            "The serializer is your public contract. `__all__` silently expands it on every migration, which is how internal fields, ids and flags end up exposed.",
        },
      ],
    },
    {
      id: "dj-10",
      title: "Deploying Django",
      minutes: 10,
      md: `### The release checklist

${sh(`python manage.py check --deploy
python manage.py migrate              # release step, once
python manage.py collectstatic --noinput
gunicorn shop.wsgi:application --workers 4 --bind 0.0.0.0:8000`)}
- **\`wsgi.py\`/\`asgi.py\`** are the entry points; gunicorn imports the WSGI app, uvicorn does ASGI.
- **Migrations run once per deploy**, not per worker. A job or release command, then start the workers.
- **Static files** are collected to \`STATIC_ROOT\` and served by Nginx/CDN, or by WhiteNoise if you must serve from the process.
- **Media files** need object storage (S3, R2) once there is more than one instance — a local disk is per-container and disappears.
- **\`CONN_MAX_AGE\`** keeps database connections open between requests; size it against the database's connection limit, and use a pooler if the platform provides one.

### Docker, briefly

${sh(`FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN python manage.py collectstatic --noinput
USER 10001
CMD ["gunicorn","shop.wsgi:application","--workers","4","--bind","0.0.0.0:8000"]`)}
### What actually breaks in production

Long queries with no timeout, an endpoint doing N+1 across a page, sessions in the database growing unbounded, and a missing index found by a slow query log. Django gives you the tools — \`connection.queries\` in dev, the slow query log in Postgres, \`assertNumQueries\` in tests — but none of them run themselves.`,
      exercises: [
        {
          type: "build",
          prompt:
            "Design the deployment checklist for a Django API that stores user uploads and serves a public catalogue.",
          requirements: [
            "Settings split by environment, with DEBUG off and a SECRET_KEY from the environment",
            "A migration and collectstatic step that runs once per release, before workers start",
            "A decision for media storage that survives more than one instance",
            "At least one database concern (indexes or connection age) and one logging/health item",
          ],
          starterCode: `# deploy/README.md
## Release steps
1.
2.
3.

## Media
- decision:

## Database
- decision:

## Health
- endpoint:
`,
          hints: [
            "`manage.py check --deploy` lists most of the settings you must change.",
            "A local media directory is fine for one container and wrong for two.",
            "A health endpoint that only returns 200 proves nothing; it should check the database.",
          ],
          solution: `## Release steps
1. \`python manage.py check --deploy\` (fails the build on warnings you accept as errors)
2. \`python manage.py migrate\` — as a release command, once, not per worker
3. \`python manage.py collectstatic --noinput\`, then start gunicorn workers

## Media
- Object storage (S3/R2) behind a CDN; MEDIA_ROOT is not used in production.
- Uploads validated by content type and size before they are stored.

## Database
- Indexes on the columns used by filters and ordering (category_id, created_at).
- CONN_MAX_AGE sized against the database connection limit; a pooler in front.
- Slow query log enabled and reviewed after each release.

## Health
- GET /healthz checks the database with a trivial query and returns 503 when it fails.
- Structured logs to stdout with request id, method, path, status and duration.
`,
        },
      ],
    },
  ],
};
