// Docker & deployment track: images, volumes, compose, and shipping a Python service.
import type { SectionSeed } from "./course-types";

const sh = (code: string) => "```bash\n" + code + "\n```";
const Dockerfile = (code: string) => "```dockerfile\n" + code + "\n```";
const yml = (code: string) => "```yaml\n" + code + "\n```";
const py = (code: string) => "```python\n" + code + "\n```";
const txt = (code: string) => "```text\n" + code + "\n```";

export const DOCKER_CORE: SectionSeed = {
  id: "docker-core",
  title: "Docker core",
  lessons: [
    {
      id: "dt-1",
      title: "Images vs containers, and why it is not a VM",
      minutes: 8,
      md: `An **image** is a frozen filesystem plus a little config: the command to run, environment defaults, the working directory. A **container** is an image with a writable layer and a running process on top.

${sh(`docker pull python:3.12-slim
docker run --rm python:3.12-slim python -c "print('hi')"`)}
- \`pull\` downloads the image (layers, by content hash).
- \`run\` creates a container from it, starts the process, and \`--rm\` deletes the container afterwards.
- The image is unchanged. Every \`run\` starts from the same bytes.

### The mental model that stops confusion

| Thing | What it really is |
|---|---|
| image | a stack of read-only layers + metadata (the recipe and the result) |
| container | a process, isolated by namespaces, with one writable layer on top |
| registry | where images are stored and shared (Docker Hub, GHCR, ECR) |
| volume | storage that outlives the container |

### Not a virtual machine

A container shares the host **kernel**. Isolation comes from Linux namespaces (what a process can see: its own PID tree, network, mounts) and cgroups (how much CPU and memory it may use). Consequences:

- Startup is milliseconds, not a boot.
- The kernel version is the host's; a Linux container on macOS runs inside a small Linux VM provided by Docker Desktop.
- A container that needs a different kernel, or a kernel module, is not a container problem — it is a VM problem.

### The lifecycle you actually use

${sh(`docker run -d --name api -p 8000:8000 api:dev   # detached
docker ps                                            # running
docker logs -f api                                   # stdout/stderr
docker exec -it api sh                               # a shell inside
docker stop api && docker rm api                     # stop + delete`)}
**Treat a container as disposable.** Anything you would be sad to lose must live in a volume, a database or object storage. A container that only works because it has been running for a week is a container you cannot redeploy.`,
      exercises: [
        {
          type: "mcq",
          prompt: "What does a running container add on top of its image?",
          options: [
            "A writable layer and a process (inside namespaces and cgroups)",
            "A copy of the kernel and its own boot sequence",
            "Nothing — a container is the image",
          ],
          answer: 0,
          explanation:
            "The image stays read-only and shared; the container gets a thin writable layer and a process. The kernel is the host's, which is why startup is instant.",
        },
      ],
    },
    {
      id: "dt-2",
      title: "Your first Dockerfile (and the layer cache)",
      minutes: 10,
      md: `A Dockerfile is a list of instructions that produce an image, one layer per build step.

${Dockerfile(`FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`)}
### The four instructions that matter most

- **FROM** — the base. \`slim\` is Debian without compilers; \`alpine\` is smaller but uses musl, and wheels often are not built for it. Start with \`-slim\`.
- **WORKDIR** — creates and enters a directory. Never \`RUN cd\`; it does not persist.
- **COPY** — from the build context into the image.
- **CMD** — the default command, in **exec form** (\`["uvicorn", ...]\`) so the process is PID 1 and receives signals. Shell form runs \`sh -c\`, and \`SIGTERM\` hits the shell instead of your server.

\`ENTRYPOINT\` is the fixed part and \`CMD\` the defaults: \`ENTRYPOINT ["gunicorn"]\` + \`CMD ["app:app"]\` lets \`docker run api app.other:app\` override only the argument.

### Order is a performance decision

Docker caches a layer and reuses it only if every previous layer is identical. \`COPY requirements.txt .\` before \`COPY . .\` means editing a source file re-runs neither \`pip install\` nor anything above it. Copying everything first invalidates the dependency install on every code change — a rebuild that should take two seconds takes two minutes.

### Keep the context small

${txt(`# .dockerignore
.git
.venv
__pycache__
*.pyc
.env
node_modules
tests/fixtures/large`)}
Everything in the context is sent to the daemon before the build starts. A \`.venv\` or \`.git\` in the context doubles build times, and \`.env\` in a \`COPY . .\` bakes your secrets into a layer.

**One process per container.** Two servers in one image means one container with two failure modes and no way to scale them separately.`,
      exercises: [
        {
          type: "fill-blank",
          prompt: "Which instruction sets the command that runs when the container starts?",
          template: '___ ["uvicorn", "app.main:app", "--host", "0.0.0.0"]',
          blanks: [{ options: ["CMD", "RUN", "ENTRYPOINT app"] , answer: "CMD" }],
          explanation:
            "`CMD` sets the default command (overridable at `docker run`), and the exec form passes signals straight to the process. `RUN` executes at build time.",
        },
      ],
    },
    {
      id: "dt-3",
      title: "Running, inspecting and debugging containers",
      minutes: 9,
      md: `### The flags you will type a hundred times

${sh(`docker run --rm -it api:dev sh                # a throwaway shell
docker run --rm -p 8000:8000 api:dev           # publish a port
docker run --rm -e LOG_LEVEL=debug api:dev     # one env var
docker run --rm --env-file .env api:dev        # many
docker run --rm -v "$PWD":/app api:dev         # bind mount the source`)}
\`-p 8000:8000\` is \`host:container\`. A server bound to \`127.0.0.1\` **inside** the container is unreachable from the host — bind \`0.0.0.0\` inside, publish on the host.

### Look before you rebuild

${sh(`docker ps                       # running (add -a for stopped)
docker logs --tail 100 api      # what it printed
docker exec -it api sh          # poke around inside
docker inspect api              # JSON: env, mounts, exit code, IP
docker stats --no-stream        # CPU / memory right now`)}
The most useful habit: when something "works locally but not in the image", \`exec\` into it and run the failing command there. You are debugging a filesystem and an environment, not guessing.

### Exit codes and restarts

${sh(`docker run --rm api:dev; echo "exit=$?"`)}
An exit code of \`0\` is success, \`137\` is usually \`SIGKILL\` (out of memory or \`docker stop\` timeout), \`143\` is \`SIGTERM\`. A crash loop under a restart policy is the container telling you the process cannot start — read the logs, do not raise the restart count.

### Logs go to stdout

Write to stdout/stderr and let the platform collect it (\`docker logs\`, then Loki/CloudWatch). A log file inside the container disappears with the container and cannot be collected from a read-only filesystem.

**Debugging tip:** overtake the entrypoint with \`docker run --rm -it --entrypoint sh api:dev\`. It answers "is the binary there, are the env vars set, can it reach the database" in one command.`,
      exercises: [
        {
          type: "mcq",
          prompt: "A container exits with `137`. What does that usually mean?",
          options: [
            "It was killed — often OOM or a `docker stop` that hit its timeout",
            "Its `CMD` returned success",
            "The image failed to build",
          ],
          answer: 0,
          explanation:
            "128+9 is SIGKILL. Check `docker inspect` for OOMKilled and the logs for the last thing the process did; 143 would be SIGTERM.",
        },
      ],
    },
    {
      id: "dt-4",
      title: "Volumes: where data is allowed to live",
      minutes: 9,
      md: `A container's writable layer dies with it. Anything that must survive a \`docker rm\` — a database, uploads, a cache you care about — goes in a **volume**.

${sh(`docker volume create pgdata
docker run -d --name db \\\\
  -e POSTGRES_PASSWORD=app -e POSTGRES_USER=app -e POSTGRES_DB=app \\\\
  -v pgdata:/var/lib/postgresql/data \\\\
  postgres:16`)}
### Three kinds of mount

| Kind | Syntax | Use for |
|---|---|---|
| **named volume** | \`-v pgdata:/data\` | database files, uploads — Docker manages the location |
| **bind mount** | \`-v "$PWD/src":/app/src\` | live-reloading source in development, config files |
| **tmpfs** | \`--tmpfs /tmp\` | scratch data that should never touch disk |

Bind mounts are the dev tool: edit a file, the server reloads. They are also how a host \`.env\` or a \`.git\` directory accidentally appears inside a container.

### Rules that prevent the classic incident

- **Named volume, not a bind mount, for database data** in shared environments: the path is portable and Docker handles permissions.
- **Never \`docker compose down -v\`** casually — \`-v\` deletes the volumes, which is the data.
- **Back up the volume**, do not assume it is durable: \`docker run --rm -v pgdata:/data -v "$PWD":/backup alpine tar czf /backup/pg.tgz -C /data .\` (or, better, \`pg_dump\`).
- **Permissions are real.** Files created by root inside the container are root-owned on the host. Run the app as a non-root \`USER\` and give a bind mount matching ownership, or the next host process cannot write.
- **One writer per volume.** Two Postgres containers on the same data directory is corruption, not scaling.

**The test:** if \`docker rm -f\` the container and \`docker run\` it again, does everything still work? If not, state is hiding in the container.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Which mount keeps a Postgres data directory across `docker rm`?",
          options: [
            "A named volume, e.g. `-v pgdata:/var/lib/postgresql/data`",
            "The container's writable layer",
            "A `--tmpfs` mount",
          ],
          answer: 0,
          explanation:
            "The writable layer is deleted with the container. A named volume is a separate storage object and persists until you remove it explicitly.",
        },
      ],
    },
    {
      id: "dt-5",
      title: "Tags, registries and image size",
      minutes: 9,
      md: `A tag is a movable pointer to an image; a **digest** is the immutable content address.

${sh(`docker build -t ghcr.io/acme/api:1.4.2 .
docker push ghcr.io/acme/api:1.4.2
docker pull ghcr.io/acme/api@sha256:3f2a...`)}
### Tags are deployment instructions

- Tag with something traceable: a git SHA or a version (\`api:1.4.2\`, \`api:sha-3f2a91c\`). Then "what is running in production" has an answer.
- \`latest\` is not "newest" — it is just a tag that gets overwritten. Deploying \`latest\` means deploying "whatever was pushed last", and rolling back means pushing an old image again.
- A digest pins bytes. Registries and Kubernetes can deploy by digest, which is the only way to guarantee the same image everywhere.

### Size is a build decision

${sh(`docker images api:dev            # size per tag
docker history api:dev           # size per layer, worst offenders first`)}
- Prefer \`python:3.12-slim\` over the full image; add only the OS packages you need (\`apt-get install -y --no-install-recommends libpq5\`) and clean the lists in the same \`RUN\`.
- **Never ship compilers.** Build wheels in a builder stage (next lesson) so \`gcc\`, headers and pip caches stay out of the runtime image.
- \`--no-cache-dir\` for pip: the cache is dead weight in a layer.
- A smaller image pulls faster, starts faster, and has a smaller attack surface.

### Non-root, always

${Dockerfile(`RUN useradd --create-home --uid 10001 app
USER app`)}
Root in the container is not root on the host, but it is still the account that can write anywhere in the image and exploit a kernel escape. A \`USER\` line costs one instruction.

**Scan and pin:** \`docker scout cves api:dev\` (or Trivy) finds known CVEs in the base image, and rebuilding regularly is what actually fixes them. Pinning the base by digest makes rebuilds reproducible.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why is deploying the `:latest` tag a bad idea?",
          options: [
            "It is a movable pointer, so the same deploy command can run a different image with no record of which",
            "It always pulls the largest image",
            "Registries reject `latest` for private images",
          ],
          answer: 0,
          explanation:
            "Tags are overwritten. A version tag or digest makes the running artefact identifiable and rollback meaningful.",
        },
      ],
    },
    {
      id: "dt-6",
      title: "Multi-stage builds: build heavy, run light",
      minutes: 10,
      md: `Compiling dependencies needs compilers; running the app does not. Multi-stage builds keep the two apart.

${Dockerfile(`# ---- build ----
FROM python:3.12-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends gcc libpq-dev \\\\
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip wheel --no-cache-dir -r requirements.txt -w /wheels

# ---- runtime ----
FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libpq5 \\\\
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /wheels /wheels
RUN pip install --no-cache-dir --no-index --find-links=/wheels /wheels/*.whl \\\\
    && rm -rf /wheels
COPY . .
RUN useradd --create-home --uid 10001 app
USER app
EXPOSE 8000
CMD ["gunicorn", "app.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "4"]`)}
### How it works

- Each \`FROM\` starts a new stage; only the **final** stage becomes the image.
- \`COPY --from=build\` pulls an artefact from an earlier stage — here the wheels, which already contain the compiled extensions.
- The compiler, headers and apt lists live only in \`build\`, so they never reach the image you ship.

### What this buys

| Without multi-stage | With multi-stage |
|---|---|
| gcc, headers, pip cache in the final image | only the runtime library |
| 900 MB | 150–250 MB |
| slow pulls, more CVEs | fast pulls, fewer packages to patch |

### Alternatives worth knowing

- **Virtualenv copy:** build a venv in the builder and \`COPY --from=build /app/.venv /app/.venv\`, then \`ENV PATH="/app/.venv/bin:$PATH"\`. Smaller still, and no \`pip install\` at runtime.
- **\`uv\`/\`pip-tools\`:** compile a lock file in the builder so the runtime install is deterministic.
- **Distroless:** a runtime with no shell and no package manager. Smallest surface, but \`docker exec sh\` no longer works — a real trade-off when debugging.

**Cache ordering still rules:** copy \`requirements.txt\`/lock files and install **before** copying source. Otherwise every code change rebuilds the dependency layer, multi-stage or not.`,
      exercises: [
        {
          type: "fill-blank",
          prompt: "Complete the instruction that copies the wheels from the build stage",
          template: "COPY ___ /wheels /wheels",
          blanks: [{ options: ["--from=build", "--stage=build", "build:/wheels"] , answer: "--from=build" }],
          explanation:
            "`COPY --from=<stage>` reads from a previous stage's filesystem. Without it, the runtime stage can only see the build context.",
        },
      ],
    },
  ],
};

export const DOCKER_SHIP: SectionSeed = {
  id: "docker-ship",
  title: "Compose and shipping",
  lessons: [
    {
      id: "dt-7",
      title: "Compose with Postgres",
      minutes: 10,
      md: `Compose describes a set of services, a network and volumes in one file.

${yml(`# compose.yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql://app:app@db:5432/app
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:`)}
${sh(`docker compose up -d
docker compose logs -f api
docker compose ps
docker compose down          # keeps the volume`)}
### \`db\`, not \`localhost\`

Compose puts every service on one network, and each service name resolves to its container. Inside the \`api\` container, \`localhost\` is the api container itself. The host name is \`db\`.

### \`depends_on\` only starts; it does not wait

\`depends_on: db\` starts the database container, not a ready database. \`condition: service_healthy\` waits for the healthcheck to pass. Even then, the app should **retry** the connection on startup — a restart mid-migration is normal, and a process that dies on the first refused connection is not.

### Keep secrets out of the file

- \`env_file: .env\` for local values, with \`.env\` git-ignored.
- Compose \`secrets:\` (mounted files) for anything real.
- Never commit a \`POSTGRES_PASSWORD\`. The database is on a network the host can reach; it is not private because it is in a container.

**Ports are a contract:** publishing \`5432:5432\` exposes Postgres to your host machine. In CI and on a server, publish only the service that must be reachable.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Inside the `api` service, what hostname reaches the `db` service?",
          options: ["`db` — the Compose service name resolves on the shared network", "`localhost`", "`host.docker.internal`"],
          answer: 0,
          explanation:
            "Each service is a DNS name on the project network. `localhost` inside `api` is `api` itself; `host.docker.internal` points at the host machine.",
        },
      ],
    },
    {
      id: "dt-8",
      title: "One Compose file for dev, one for prod",
      minutes: 10,
      md: `The dev loop wants source mounted and reload enabled. Production wants a frozen image and no writable source.

${yml(`# compose.override.yaml — picked up automatically by \`docker compose up\`
services:
  api:
    volumes:
      - ./app:/app/app
    command: ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--reload"]
    environment:
      LOG_LEVEL: debug`)}
${sh(`docker compose up                     # dev: compose.yaml + compose.override.yaml
docker compose -f compose.yaml up -d   # prod: the base file only`)}
Compose merges \`compose.override.yaml\` over \`compose.yaml\` by default, so the production command is the one without the override. That is the whole pattern: **base file ships, override file develops.**

### Migrations run as their own service

${yml(`  migrate:
    build: .
    command: ["python", "manage.py", "migrate", "--noinput"]
    depends_on:
      db:
        condition: service_healthy
    restart: "no"

  api:
    depends_on:
      migrate:
        condition: service_completed_successfully`)}
A migration is a job, not a startup side effect. Running it inside every worker's entrypoint races when you scale to three replicas; a one-shot service with \`service_completed_successfully\` runs it once and blocks the app until it is done.

### Profiles for optional services

${yml(`  mailhog:
    image: mailhog/mailhog
    profiles: ["dev"]`)}
\`docker compose --profile dev up\` includes it; a plain \`up\` does not. Cheaper than deleting and re-adding services.

**Watch out for:** \`restart: always\` on a migration job (it retries a failed migration forever), bind mounts in production (the image's code is replaced by whatever is on the host), and \`--reload\` in a production command (a file watcher in a container that never changes files).`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why run migrations as a separate one-shot Compose service?",
          options: [
            "It runs once before the app and cannot race when several app replicas start",
            "Migrations cannot run inside an app container",
            "It makes migrations faster",
          ],
          answer: 0,
          explanation:
            "A job with `service_completed_successfully` runs exactly once and blocks dependants. In an entrypoint it runs per replica, and concurrent migrations corrupt state.",
        },
      ],
    },
    {
      id: "dt-9",
      title: "Shipping a Python service",
      minutes: 11,
      md: `Your Flask/Django/FastAPI app is ready; the image has to do four things: start the right server, read config from the environment, report health, and shut down cleanly.

${Dockerfile(`FROM python:3.12-slim AS build
WORKDIR /app
COPY requirements.txt .
RUN pip wheel --no-cache-dir -r requirements.txt -w /wheels

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 \\
    PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY --from=build /wheels /wheels
RUN pip install --no-cache-dir --no-index --find-links=/wheels /wheels/*.whl \\\\
    && rm -rf /wheels
COPY . .
RUN useradd --create-home --uid 10001 app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \\\\
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"
CMD ["gunicorn", "app.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "4", "--timeout", "30"]`)}
### Server choice is not cosmetic

- **Flask/Django** — gunicorn (or uvicorn workers behind it). \`--workers\` ≈ \`2 × cores + 1\` as a starting point, not a law.
- **FastAPI** — \`uvicorn\` with \`--workers\` (or \`gunicorn -k uvicorn.workers.UvicornWorker\`). One worker per container is also valid: let the platform scale containers, not processes, and keep the memory accounting simple.
- **Bind \`0.0.0.0\`** inside the container. \`127.0.0.1\` is unreachable through \`-p\`.

### Config comes from the environment

${py(`import os

DATABASE_URL = os.environ["DATABASE_URL"]        # fail fast if missing
DEBUG = os.environ.get("DEBUG", "false") == "true"
PORT = int(os.environ.get("PORT", "8000"))`)}
Same image, different environment variables per stage. Never bake a database URL into a layer, and never \`COPY .env .\`.

### Shut down like a service

Gunicorn and uvicorn handle \`SIGTERM\` by finishing in-flight requests and exiting. That only works if your process is PID 1 (**exec-form CMD**, not \`sh -c\`) and if the platform gives it time (\`docker stop -t 30\`, Kubernetes \`terminationGracePeriodSeconds\`). A server that gets \`SIGKILL\` drops requests on every deploy — the failure looks like random 502s.

### The release sequence

${sh(`docker build -t ghcr.io/acme/api:sha-3f2a91c .
docker push ghcr.io/acme/api:sha-3f2a91c
# on the host / platform: run migrations, then swap the running container`)}
Build once, promote the same digest through staging and production. Rebuilding per environment is how "staging passed, production has a different dependency" happens.`,
      exercises: [
        {
          type: "build",
          prompt:
            "Ship the FastAPI service from the previous tracks: a multi-stage image, Compose with Postgres, migrations, health checks and a documented release sequence.",
          requirements: [
            "Multi-stage Dockerfile: wheels built in one stage, runtime stage with no compilers, non-root user, exec-form CMD",
            "Runtime config read from environment variables with a fail-fast check for DATABASE_URL, and no .env copied into the image",
            "Compose with Postgres on a named volume, a healthcheck, a one-shot migrate service and the api waiting on it",
            ".dockerignore that excludes .git, .venv, __pycache__ and .env; a HEALTHCHECK hitting /healthz; a tag-by-SHA release command",
          ],
          starterCode: `# Dockerfile
FROM python:3.12-slim AS build
# TODO: wheels

FROM python:3.12-slim
# TODO: install wheels, copy app, non-root user, healthcheck, CMD

# compose.yaml
services:
  api:
    build: .
    # TODO: env, ports, depends_on
  db:
    image: postgres:16
    # TODO: volume + healthcheck
volumes:
  # TODO
`,
          hints: [
            "`pip wheel -r requirements.txt -w /wheels` in the builder, then `pip install --no-index --find-links=/wheels /wheels/*.whl` in the runtime stage.",
            "`depends_on: db: condition: service_healthy` plus a separate `migrate` service that api waits on with `service_completed_successfully`.",
            "`HEALTHCHECK CMD python -c \"import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')\"` avoids needing curl in the image.",
            "Tag with the git SHA (`api:sha-3f2a91c`) and promote the same digest; never deploy `latest`.",
          ],
          solution: `# Dockerfile
FROM python:3.12-slim AS build
WORKDIR /app
COPY requirements.txt .
RUN pip wheel --no-cache-dir -r requirements.txt -w /wheels

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY --from=build /wheels /wheels
RUN pip install --no-cache-dir --no-index --find-links=/wheels /wheels/*.whl && rm -rf /wheels
COPY . .
RUN useradd --create-home --uid 10001 app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \\
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]

# compose.yaml
services:
  migrate:
    build: .
    command: ["alembic", "upgrade", "head"]
    depends_on:
      db: { condition: service_healthy }
    restart: "no"

  api:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql://app:app@db:5432/app
    depends_on:
      migrate: { condition: service_completed_successfully }

  db:
    image: postgres:16
    environment: { POSTGRES_USER: app, POSTGRES_PASSWORD: app, POSTGRES_DB: app }
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      retries: 10

volumes:
  pgdata:
`,
        },
      ],
    },
    {
      id: "dt-10",
      title: "Operating the thing you shipped",
      minutes: 10,
      md: `### Where it runs

| Option | You manage |
|---|---|
| a VM + \`docker compose\` | everything above the kernel: TLS, restarts, backups, monitoring |
| a managed container host (Fly, Render, Cloud Run, ECS) | the image and its config; the platform does TLS, logs, restarts |
| Kubernetes | the platform, plus YAML and a cluster to keep alive |

Choose the smallest thing that meets the requirement. Compose on one server handles a surprising amount of real traffic; Kubernetes handles an organisation.

### The pieces every deployment needs

- **A reverse proxy / ingress** with TLS in front of the container (Caddy, nginx, or the platform's). Never terminate TLS in the app.
- **Health endpoints** — \`/healthz\` liveness (is the process alive) and readiness (can it serve: database reachable). A liveness probe that checks the database restarts healthy pods during a database blip.
- **Resource limits** — \`--memory 512m --cpus 1\` (or the platform equivalent). Without them one container can starve the host; with them the OOM kill is predictable.
- **Logs to stdout**, collected centrally, with a request id. \`docker logs\` is a debugging tool, not a log store.
- **Metrics and alerts** — request rate, error rate, latency, queue depth. Alert on symptoms users feel, not on CPU.
- **Backups that have been restored once.** A volume is not a backup; \`pg_dump\` to object storage on a schedule is.

### Rollout and rollback

${sh(`docker compose pull && docker compose up -d   # new image, old volume
docker compose up -d --no-deps api:1.4.1      # roll back that one service`)}
Because images are tagged by SHA and the database lives in a volume, rollback is swapping the tag back. That is only true if migrations are backward compatible for one release — add a column, deploy code that uses it, drop the old one later.

### Housekeeping

${sh(`docker system df              # what is using disk
docker image prune -f         # dangling images
docker compose down -v        # careful: deletes volumes`)}
CI runners and small servers fill up with old layers; prune on a schedule, and keep the volumes.

**The last check:** destroy the host, redeploy from the registry and the backup, and see if the service comes back. That is the only proof that the deployment is reproducible.`,
      exercises: [
        {
          type: "mcq",
          prompt: "Why should a liveness probe avoid checking the database?",
          options: [
            "A database blip would restart otherwise healthy containers, turning a dependency outage into a crash loop",
            "Databases reject health queries",
            "Liveness probes cannot make network calls",
          ],
          answer: 0,
          explanation:
            "Liveness answers \"is this process broken\". Dependency health belongs in readiness, which removes the instance from traffic without killing it.",
        },
      ],
    },
  ],
};
