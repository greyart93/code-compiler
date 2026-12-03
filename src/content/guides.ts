import type { BuiltInGuide } from "@/lib/guide-types";

/**
 * Guides that ship with the app. They are content, not database rows: nobody
 * can edit or delete them, they exist on a fresh database, and every deploy
 * carries the current text.
 *
 * Writing rule for this file: plain markdown, real commands, and why the thing
 * is true — not a list of flags.
 */

const docker: BuiltInGuide = {
  slug: "docker",
  title: "Docker, from the kernel up",
  topic: "Containers",
  summary:
    "What a container really is, how a Dockerfile caches, why images get huge, and how to debug the process when it dies with 137.",
  sections: [
    {
      title: "A container is a process with walls",
      body: `A container is not a small virtual machine. There is no guest kernel and no boot sequence. \`docker ps\` shows you an ordinary Linux process that has been given a different view of the machine.

Two kernel features do all the work:

- **Namespaces** decide what a process can *see*: its own process tree, network interfaces, mount table and hostname. That is why \`ps aux\` inside a container shows two processes instead of the host's three hundred.
- **cgroups** decide what a process can *use*: CPU shares, a memory ceiling, block I/O. \`--memory 256m\` is a cgroup limit, and crossing it gets the process OOM-killed — exit code 137 — not swapped.

The image is the starting filesystem plus metadata: entrypoint, environment, exposed ports. It is a stack of read-only layers, each one a diff. A container adds a thin writable layer on top, which vanishes when the container is removed. The image is a tarball of an OS userland; the container is a process pointed at it.

This explains the awkward parts of Docker:

- Containers share the host kernel, so a Linux image cannot run on a Windows kernel and "the container is slow" almost always means the process inside is slow. There is no hypervisor in the way.
- "It works on my machine" is a statement about layers. If the image is the same, the userland is the same; if the image differs, nothing else matters.`,
    },
    {
      title: "The Dockerfile, line by line",
      body: `A Dockerfile is a build script with one unusual rule: **every instruction becomes a cached layer**, and the cache is invalidated from the first changed instruction onward.

\`\`\`dockerfile
FROM node:22-alpine
WORKDIR /app

# package.json first: editing source should not reinstall dependencies
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.js"]
\`\`\`

Read it in order and the ordering starts to explain itself:

- \`FROM\` pins the base. \`node:22-alpine\` is small; \`node:22\` is Debian and easier to debug with ordinary tools.
- \`COPY package.json\` before \`COPY . .\` is the most valuable line in most Dockerfiles. Change one component and the install layer is still cached.
- \`RUN\` executes at **build** time, \`CMD\` at **run** time. \`pnpm install\` belongs in \`RUN\`; in \`CMD\` it reinstalls on every start and the image never contains the result.
- \`COPY . .\` needs a \`.dockerignore\`, or \`node_modules\` and \`.env\` come along for the ride.
- \`CMD\` is the default command: \`docker run image sh\` overrides it. \`ENTRYPOINT\` is the fixed command: arguments get appended to it instead. You usually want both — an entrypoint script, a default \`CMD\`.

A layer is a filesystem diff, which has a consequence worth remembering: deleting a file in a later \`RUN\` does not shrink the image. The bytes are still in the layer that created them.`,
    },
    {
      title: "Multi-stage builds: ship less",
      body: `Every \`RUN rm -rf\` in a Dockerfile is a lie. The bytes stay in the layer that wrote them, so the only way to leave build leftovers behind is to never carry them into the final image. Multi-stage builds are how:

\`\`\`dockerfile
# ---- build stage: everything needed to compile ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod

# ---- runtime stage: only what runs ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/dist ./dist
USER app
EXPOSE 3000
CMD ["node", "dist/server.js"]
\`\`\`

The final image has no compilers, no dev dependencies, no source maps and nothing from the build cache. \`COPY --from=build\` is the only bridge between the two stages.

Three habits keep images small and boring:

1. **Ignore what you do not build from.** \`.dockerignore\` with \`node_modules\`, \`.git\`, \`.next\`, \`dist\`, \`*.log\`, \`.env*\`. The build context is uploaded to the daemon before the first instruction runs, so a fat context is slow even when the image is fine.
2. **Run as non-root.** A \`USER\` line costs nothing and removes the trivial escalation path. \`adduser -S\` on Alpine, \`useradd -r\` on Debian.
3. **One process per container.** Not a law, but a container running nginx *and* Node loses independent restarts, independent memory limits and clean logs.

Check the result with \`docker image ls\` and \`docker history <image>\`. If the image is 1.2 GB, \`docker history\` names the layer that ate it.`,
    },
    {
      title: "Ports, volumes, and where data survives",
      body: `A container's filesystem is disposable. Anything written inside it disappears with \`docker rm\`, so data has to live outside — in a volume or a bind mount.

\`\`\`bash
docker run -d --name api \\
  -p 3000:3000 \\
  -e DATABASE_URL=postgres://app:secret@db:5432/app \\
  -v app-uploads:/app/uploads \\
  --network app-net \\
  api:latest
\`\`\`

- \`-p 3000:3000\` is \`host:container\`. The app binds 3000 inside; the host exposes 3000. \`-p 8080:3000\` publishes it on 8080 instead. Ports only exist outside if published — containers on the same user-defined network reach each other by name without any ports.
- \`-v app-uploads:/app/uploads\` is a **named volume**. Docker owns the bytes under \`/var/lib/docker/volumes\`, they survive \`docker rm\`, and they are the right choice for databases and uploads.
- \`-v /host/src:/app/src\` is a **bind mount**. A host directory appears inside the container, so edits are live. Ideal while developing, wrong in production: the host owns the permissions and the image's copy is hidden.
- \`-e\` injects environment variables. Anything passed this way is readable in \`docker inspect\`, so secrets belong in a secrets manager or an env file that never reaches git.

Networks matter more than they look. The default bridge network gives containers IPs but no name resolution. A user-defined network gives you DNS, which is why \`postgres://app:secret@db:5432/app\` works when the database container is named \`db\`. That one sentence explains most "works locally, breaks under Compose" bugs.`,
    },
    {
      title: "Compose: your laptop as a small cluster",
      body: `Compose is a YAML file that remembers the five \`docker run\` flags you keep retyping, plus the dependency order.

\`\`\`yaml
services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:
\`\`\`

\`docker compose up --build\` builds the app, starts the database, waits for \`pg_isready\`, then starts the api. \`depends_on\` on its own only waits for the container to *start*; the healthcheck is what waits for it to be *ready*. Without it you get \`ECONNREFUSED 5432\` on a cold start, once, and then everything works — which is the worst kind of bug.

Day to day:

- \`docker compose logs -f api\` — one service, streamed.
- \`docker compose exec api sh\` — a shell in the running container.
- \`docker compose down\` keeps the named volume; \`docker compose down -v\` deletes it, database included.
- \`docker compose up --watch\` rebuilds or restarts on file change instead of recreating everything.

Keep Compose for local development and CI. It is not an orchestrator: no rolling deploys, no rescheduling, no scheduling across hosts. That is what ECS, Kubernetes or a managed platform is for.`,
    },
    {
      title: "When a container misbehaves",
      body: `Most Docker problems are ordinary process problems wearing a hat. Read the exit code first.

\`\`\`bash
docker ps -a                 # exit codes of everything, dead ones included
docker logs --tail 100 -f api
docker inspect api --format '{{.State.ExitCode}} {{.State.OOMKilled}}'
docker exec -it api sh       # a shell inside the running container
docker stats                 # live CPU, memory and network per container
\`\`\`

- **0** — the process finished. For a server that is a bug in \`CMD\`.
- **1** — the process failed. The logs usually say why; if they do not, the app wrote to a file instead of stderr.
- **127** — command not found. The binary is not in the image or not on \`PATH\`. \`docker run --rm -it image sh\` and look.
- **137** — SIGKILL, almost always the OOM killer. \`docker inspect\` shows \`"OOMKilled": true\`. Raise the limit or make the process use less; a container cannot give memory back once it has taken it.
- **143** — SIGTERM. Normal, and the signal to handle: trap it, stop accepting work, drain, exit. Otherwise in-flight requests die on every deploy.

The next most common failure is networking. \`curl\` the service from *inside* the container that cannot reach it. Fails there too? Not a browser problem. \`docker exec api getent hosts db\` proves DNS resolves. A port that answers on the host but not from another machine is a firewall, or \`-p 127.0.0.1:3000:3000\` doing exactly what it says.

Then clean up: \`docker system df\` shows what images and volumes cost. \`docker system prune\` is roughly safe; \`docker system prune --volumes\` deletes named volumes and is not.`,
    },
  ],
};

const aws: BuiltInGuide = {
  slug: "aws",
  title: "AWS without the panic",
  topic: "Cloud",
  summary:
    "The map of accounts, regions and IAM, the four services that carry most workloads, and the parts of the bill nobody warns you about.",
  sections: [
    {
      title: "The map: accounts, regions, availability zones",
      body: `AWS is a few hundred services, but the geography underneath them is simple.

- An **account** is the billing and security boundary. Resources in different accounts are invisible to each other by default; that isolation is the reason real setups use separate accounts for production, staging and sandboxes instead of folders.
- A **region** (\`eu-central-1\`, \`us-east-1\`) is an isolated cluster of data centres with its own services and its own prices. Nothing replicates across regions unless you build it. Pick the region your users are near and stay there — cross-region traffic is billed and slow.
- An **availability zone** is one or more data centres inside a region with independent power and networking. Multi-AZ means "survives one building". \`eu-central-1a\`, \`1b\`, \`1c\`. If your database is single-AZ, a power event takes it down; that is what the Multi-AZ checkbox buys.

Every service is regional unless it says otherwise: S3 buckets have a region, IAM is global, Route 53 is global, CloudFront is global. When a console page insists a resource does not exist, check the region selector before you check your sanity.

Two identity concepts explain most of the confusion later:

- **IAM users** are long-lived credentials. Avoid them.
- **IAM roles** are temporary credentials that something assumes — a Lambda, an EC2 instance, a CI job — and they are the only safe default.

\`\`\`bash
aws sts get-caller-identity   # who am I, in this account, right now
aws configure list            # which profile and region is active
\`\`\`

When something behaves oddly, \`get-caller-identity\` answers "am I even in the account I think I am" before any other debugging.`,
    },
    {
      title: "S3 is the default building block",
      body: `S3 is object storage: buckets of keys, no directories, no POSIX permissions, no partial writes. It is the cheapest durable place to put bytes and the substrate under a surprising number of other services.

\`\`\`bash
aws s3 mb s3://my-app-uploads --region eu-central-1
aws s3 cp ./report.pdf s3://my-app-uploads/reports/2026/report.pdf
aws s3 ls s3://my-app-uploads/reports/ --recursive --human-readable
\`\`\`

- **Bucket names are globally unique** across every AWS account, and the name is part of the URL.
- **Keys are strings.** \`reports/2026/report.pdf\` only looks like a path. There are no folders; the console fakes them by splitting on \`/\`. That is why \`aws s3 rm --recursive\` is a loop, not a directory delete.
- **Objects are immutable.** Updating a key writes a new version. Enable versioning before the day you need it: it is the closest thing S3 has to undo.
- **Storage classes** trade retrieval speed for price: Standard, Standard-IA (infrequent), Glacier Instant/Deep Archive. A lifecycle rule that moves objects to IA after 30 days and Glacier after 90 is a one-line saving on most buckets.

For private buckets — which is the default and the correct one — never hand out objects by making the bucket public. Hand out a **presigned URL**: a time-limited, signed link to one object.

\`\`\`ts
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({ region: "eu-central-1" });
const url = await getSignedUrl(
  s3,
  new GetObjectCommand({ Bucket: "my-app-uploads", Key: "reports/2026/report.pdf" }),
  { expiresIn: 300 } // five minutes
);
\`\`\`

The URL is signed with the role's temporary credentials, so it stops working when the policy does. That is the whole access model: keep the bucket private, sign per request, keep the TTL short.`,
    },
    {
      title: "Compute: choosing between EC2, ECS and Lambda",
      body: `Three compute services cover almost everything, and the choice is about the shape of the work, not about which one is fashionable.

**Lambda** — a function per request, zero servers to patch, billed per millisecond.

- Good: event handlers, webhooks, cron jobs, spiky traffic, glue between services.
- Bad: long-running work (15-minute cap), steady high traffic (price climbs fast), anything needing a persistent connection or a big local cache, anything with a heavy native dependency.
- The cold start is real: 100 ms for Node, seconds for a JVM or a fat container image. Keep the handler small and initialise clients outside it.

**ECS (Fargate)** — containers, scheduled for you, no instances to manage.

- Good: a normal web service that needs to stay warm, long-lived database connections, background workers, a Docker image you already have.
- Bad: you now own task definitions, services, load balancer wiring and deployment configuration.

**EC2** — a virtual machine you own completely.

- Good: specialised hardware (GPU), licensing that requires an OS, very steady heavy load where reserved pricing wins, or a migration you have not finished.
- Bad: you patch it, you scale it, you monitor it. Cheap per hour, expensive per engineer.

A rule that survives contact with real bills: start with the simplest thing that matches the traffic shape. A cron job on Lambda costs cents; the same cron job on ECS costs a task running 24/7. A public API on Lambda at constant load costs more than a small Fargate service. Move when a measurement says to, not preemptively.`,
    },
    {
      title: "RDS: the database you no longer operate",
      body: `RDS runs Postgres, MySQL, MariaDB, SQL Server and Oracle for you: patching, backups, failover and monitoring are the product. You still own schema, queries and indexes — the parts that actually cause outages.

\`\`\`bash
aws rds create-db-instance \\
  --db-instance-identifier app-prod \\
  --engine postgres \\
  --db-instance-class db.t4g.small \\
  --allocated-storage 50 \\
  --multi-az \\
  --backup-retention-period 7 \\
  --no-publicly-accessible
\`\`\`

- **Multi-AZ** keeps a synchronous standby in another AZ and fails over automatically. It is for availability, not for read scaling — the standby serves no traffic. Read replicas are the read-scaling tool, asynchronous and slightly stale.
- **Backups**: automated daily snapshots plus point-in-time recovery inside the retention window. A snapshot is restorable to a *new* instance, which is the drill worth having run once.
- **\`--no-publicly-accessible\`** is not optional. The database belongs in a private subnet; the app reaches it through the VPC, and you reach it through a bastion or SSM session.
- **Connections are the classic production failure.** Postgres allows a few hundred connections and each one costs server memory. A Lambda fleet or a container autoscale group will exhaust that in minutes. Put RDS Proxy (or PgBouncer) in front, and keep pool sizes small per instance.

The parameter group is where the boring tuning lives: \`max_connections\`, \`work_mem\`, slow-query logging. Change it in the group, not over a live session, or the next failover silently reverts your change.`,
    },
    {
      title: "IAM without shooting yourself",
      body: `IAM is the part of AWS that decides whether a mistake is a bug or an incident. Four sentences carry most of it.

1. **Roles, not users.** A Lambda, an EC2 instance, an ECS task and a GitHub Actions job can all assume a role and receive temporary credentials. Long-lived access keys in a repository are the most common cause of surprise bills.
2. **Least privilege, scoped to resources.** \`s3:*\` on \`*\` is not "easier"; it is the permission an attacker wants. \`s3:GetObject\` on \`arn:aws:s3:::my-app-uploads/reports/*\` is the same amount of YAML.
3. **A policy has two halves.** The *trust policy* says who may assume the role; the *permission policy* says what the role may do. Copying only one of them produces the \`AccessDenied\` that sends people to \`AdministratorAccess\`.
4. **Deny wins.** An explicit \`Deny\` in any policy overrides every \`Allow\`. SCPs and permission boundaries use this to cap what a role can ever do, which is how you make "no production access from sandbox" true instead of a convention.

The trust policy for CI without any stored secret:

\`\`\`json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
      "StringLike": { "token.actions.githubusercontent.com:sub": "repo:my-org/my-repo:ref:refs/heads/main" }
    }
  }]
}
\`\`\`

That condition is the security: only a workflow on \`main\` in that repository can assume the role. A fork or a pull request gets nothing.

When you get \`AccessDenied\`, read the message: it names the action and often the missing condition. Then use the IAM Policy Simulator instead of adding another wildcard.`,
    },
    {
      title: "The part nobody reads: the bill",
      body: `AWS bills by the second but charges for the design. A handful of line items explain almost every surprising invoice.

- **NAT Gateway.** Billed per hour (~\$32/month) *and* per gigabyte processed. A serverless app in a private subnet that talks to the internet through a NAT can cost more in data processing than in compute. Put S3 and DynamoDB gateway endpoints on the route table; those bytes then stay inside AWS and are free.
- **Data transfer out.** Inbound is free, outbound is not. Serving a 10 MB video a million times is a five-figure conversation; CloudFront is cheaper per byte and absorbs the spikes.
- **Idle resources.** Stopped EC2 instances still bill their EBS volumes. Old snapshots, unattached elastic IPs, idle load balancers and forgotten dev RDS instances add up quietly. \`aws ce get-cost-and-usage\` is the ground truth.
- **Logs.** CloudWatch Logs charges for ingestion *and* storage forever. A debug log left on in production is a subscription. Set retention on every log group; seven days is usually enough.
- **Requests and scans.** DynamoDB scans, S3 GETs, Lambda invocations and API Gateway requests are all per-request pricing. A retry storm is a money storm.

The practical defence is not frugality, it is visibility:

\`\`\`bash
aws budgets create-budget --account-id 123456789012 \\
  --budget '{"BudgetName":"monthly","BudgetLimit":{"Amount":"100","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}'
\`\`\`

Two alarms — an absolute budget and a forecast that exceeds it — turn a billing incident into an email you can act on the same day. Tag everything with the project and environment from the first deploy; retrofitting tags across untagged resources is the chore nobody finishes.`,
    },
  ],
};

const kafka: BuiltInGuide = {
  slug: "kafka",
  title: "Kafka, understood from the log up",
  topic: "Streaming",
  summary:
    "Partitions, offsets, consumer groups and delivery guarantees — the mechanics behind the buzzwords, plus the cases where Kafka is the wrong tool.",
  sections: [
    {
      title: "A topic is an append-only log",
      body: `Forget "distributed message queue" for a minute. A Kafka topic is an append-only file per **partition**, and a partition is the unit of everything: ordering, parallelism, replication and retention.

\`\`\`bash
kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic orders --partitions 6 --replication-factor 3

kafka-topics.sh --bootstrap-server localhost:9092 --describe --topic orders
\`\`\`

That \`orders\` topic is six independent logs. A producer picks a partition per message (by key or round-robin) and appends. Each message gets a monotonically increasing **offset** within its partition. Readers never delete; they track a position and the log keeps the last N bytes or N days.

What follows from this one fact:

- **Ordering is per partition, never per topic.** Six partitions means six interleavings. If order matters for a customer, every event for that customer has to land in the same partition.
- **Parallelism is bounded by partitions.** One partition is read by one consumer in a group at a time, so a 6-partition topic supports at most 6 consuming members doing work in parallel. Adding a seventh member leaves it idle.
- **Retention is time or bytes, not acknowledgement.** Messages are not deleted when consumed; they expire according to \`retention.ms\`. That is why replay is a supported operation and not a heroic recovery.
- **Brokers just hold partitions.** A topic with replication factor 3 keeps three copies of each partition across brokers, with one leader serving reads and writes.

Once the log clicks, the rest of Kafka is bookkeeping: who is reading where, and how they agree on it.`,
    },
    {
      title: "Choosing keys (and living with the result)",
      body: `The producer decides the partition, and the default rule is simple:

\`\`\`java
// keyed: same key → same partition, in order
producer.send(new ProducerRecord<>("orders", customerId, payload));
\`\`\`

- **With a key**, Kafka hashes it modulo the partition count. Every order for \`customer:42\` lands in one partition, so a consumer sees them in the order they were produced.
- **Without a key**, the producer distributes across partitions. Maximum throughput, zero ordering.

Two traps hide in that hash:

1. **Skew.** Hash distributions are not balanced. One very hot key — a celebrity account, a default tenant, a \`null\`-ish sentinel — can put most traffic in one partition and cap you at one consumer while five others idle. Detect it by comparing the partition-level lag: one partition climbing while siblings stay flat is skew, not load.
2. **Changing the partition count rehashes every key.** Increase \`orders\` from 6 to 12 partitions and \`customer:42\` is now in a different partition. Ordering across the change is not guaranteed. That is why teams over-provision partitions up front (12 or 24 for a busy topic costs little) rather than resizing later.

A pattern that keeps both: key by the entity you need ordered (\`customerId\`, \`orderId\`) and make the consumer idempotent anyway. Ordering is a convenience; idempotence is the guarantee you can actually keep.`,
    },
    {
      title: "Producers that do not lose data",
      body: `Default producer settings are tuned for throughput and will happily drop a message when a leader moves. The three settings that change that:

\`\`\`properties
acks=all
enable.idempotence=true
max.in.flight.requests.per.connection=5
\`\`\`

- **\`acks=all\`** waits for every in-sync replica, not just the leader. A leader that acknowledges and then dies has not lost the message, because the replicas have it.
- **\`enable.idempotence=true\`** makes retries safe. The broker deduplicates by producer id and sequence number, so a network retry does not create the message twice. Without it, retries plus \`acks\` are exactly how duplicates happen.
- **\`max.in.flight\`** can stay at 5 with idempotence on: the broker reorders by sequence, so batching is preserved without breaking ordering.

Then the delivery itself. \`send()\` returns a future; a failed send is an error you have to handle, not a log line:

\`\`\`ts
await producer.send({
  topic: "orders",
  messages: [{ key: customerId, value: JSON.stringify(order) }],
  acks: -1,          // "all"
});
\`\`\`

If the send throws, the message was *not* durably written. Retry with backoff; if the retry budget is gone, write it somewhere — an outbox table, a dead-letter topic — rather than swallowing it. A \`catch {}\` around a Kafka send is data loss with extra steps.

Batching matters for throughput: \`linger.ms\` (5–20 ms) lets the producer collect messages into fewer requests, and \`batch.size\` caps each one. Small latency cost, large bandwidth win.`,
    },
    {
      title: "Consumer groups, offsets and rebalances",
      body: `A consumer group is a set of processes that share the partitions of a topic. Kafka assigns each partition to exactly one member at a time, so group size and partition count define your ceiling.

\`\`\`properties
group.id=order-workers
enable.auto.commit=false
max.poll.records=200
max.poll.interval.ms=300000
\`\`\`

- **\`enable.auto.commit=false\`** is the setting that turns at-least-once into something you control. Commit *after* the work is done:

\`\`\`ts
const batch = await consumer.consume(200);
for (const message of batch) await handle(message);
await consumer.commitOffsets(batch);   // only after processing
\`\`\`

If the process dies mid-batch, the offsets were not committed, so the batch is redelivered. Some messages are processed twice. That is the deal: at-least-once means duplicates are normal and your handler must tolerate them.

- **\`max.poll.interval.ms\`** is the leash. If your loop takes longer than this between polls, the group decides the consumer is dead, rebalances, and hands its partitions to someone else. A slow batch then gets reprocessed by the next member — the classic "why is everything duplicated" incident. Either process faster, poll smaller batches, or move the slow work off the poll thread.
- **Rebalances** are the cost of elasticity: while partitions move, nobody consumes. Cooperative-sticky assignment (the default in modern clients) moves only the partitions that need to move, instead of stopping the world. Long processing plus frequent rebalances is a recipe for visible lag spikes.

Watch **consumer lag** — the gap between the newest offset and the group's committed offset. Flat lag is health. Lag that grows linearly is capacity. Lag that jumps and returns is usually rebalancing.`,
    },
    {
      title: "Exactly-once is a claim, idempotence is a design",
      body: `Kafka can give you exactly-once *within Kafka*: transactional writes that atomically commit produced messages and consumed offsets, so a consume-transform-produce pipeline does not double-write.

\`\`\`properties
transactional.id=order-enricher-1
isolation.level=read_committed
\`\`\`

That guarantee stops at the system boundary. Writing to Postgres, calling a payment API, sending an email — none of them participate in the Kafka transaction, so a crash between "commit the database write" and "commit the offset" leaves you with a duplicate on the next delivery.

The two patterns that survive that gap:

1. **Idempotent consumer.** Give every event an id, and record ids you have applied in the same transaction as the side effect. A redelivery hits the unique constraint and is dropped.

\`\`\`sql
CREATE TABLE processed_events (
  event_id text PRIMARY KEY,
  processed_at timestamptz NOT NULL DEFAULT now()
);
-- inside the same transaction as the business write:
INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING;
\`\`\`

2. **Transactional outbox.** When a service must both change its own data and publish an event, write the event to an \`outbox\` table in the same database transaction, then have a separate relay read the outbox and produce to Kafka. The database is the source of truth; Kafka delivery can be retried freely.

Both patterns share a property: the *effect* is idempotent, so delivery semantics stop mattering. That is a stronger position than configuring your way to exactly-once and hoping every consumer library agrees.`,
    },
    {
      title: "Replay, compaction, and when not to use Kafka",
      body: `Because consumers only hold a position, "reprocess everything" is a configuration, not a migration.

\`\`\`bash
# replay a group from the beginning (stop the consumers first)
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --group order-workers --topic orders --reset-offsets --to-earliest --execute
\`\`\`

That is how a projection gets rebuilt after a bug, how a new service backfills, and how you test a handler against real history. The limits are retention (messages older than \`retention.ms\` are gone) and volume (replaying a month of events costs real time and money).

**Log compaction** is the other retention mode: instead of expiring by age, Kafka keeps the last value per key forever. It turns a topic into a changelog — a durable, replayable snapshot of "current state", which is exactly what a cache warm-up or a stream-table join needs.

\`\`\`bash
kafka-configs.sh --bootstrap-server localhost:9092 --alter \\
  --entity-type topics --entity-name customer-profiles \\
  --add-config cleanup.policy=compact
\`\`\`

Now the honest part. Kafka is not a default. It is the right tool when you have:

- multiple independent consumers of the same events,
- a need to replay or backfill from history,
- ordering per key at volume,
- a team willing to operate brokers (or pay a managed service).

It is the wrong tool for a job queue with a few workers and a retry button (that is SQS, RabbitMQ or a Postgres table), for request/response (that is HTTP or gRPC), and for a small app that would otherwise just have a database. A topic you cannot name three consumers for is a topic you did not need.`,
    },
  ],
};

const redis: BuiltInGuide = {
  slug: "redis",
  title: "Redis: one thread, many tricks",
  topic: "Caching",
  summary:
    "The single-threaded command loop, cache-aside with sane TTLs, the data structures worth knowing, and how to run it without losing data.",
  sections: [
    {
      title: "What Redis actually runs",
      body: `Redis is an in-memory data-structure server with a single-threaded command loop. Every command runs to completion, one at a time, in the order received. That one fact explains nearly all of its behaviour.

- **Commands are atomic for free.** \`INCR\` cannot interleave with another \`INCR\`. No locks, no compare-and-swap, no lost updates.
- **A slow command blocks everything.** \`KEYS *\` on a million keys stops every other client for seconds. \`SMEMBERS\` on a big set, a Lua script with a loop, a \`SORT\` over a large list — same story. The rule is O(1) or O(log n) on hot paths, and never run unbounded commands on a shared instance.
- **Network round trips dominate latency.** The work is microseconds; the trip is milliseconds. \`MGET\` for ten keys is one round trip instead of ten, and pipelining makes a batch of writes a single trip. That is where the performance comes from.
- **Memory is the database.** No eviction unless you configure it, no disk on the read path. If the working set does not fit in RAM, you are not using Redis, you are fighting it.

\`\`\`bash
redis-cli PING
redis-cli --latency          # watch for pauses
redis-cli INFO memory | grep used_memory_human
redis-cli --bigkeys          # what will hurt during a resize
\`\`\`

Newer versions added threads for I/O and for some background work, but the command execution model has not changed: one key space, one order. Treat every command as if it runs with the world stopped, because it does.`,
    },
    {
      title: "Cache-aside, TTLs and the stampede",
      body: `The pattern almost everyone means by "we use Redis":

\`\`\`ts
async function getUser(id: string) {
  const key = \`user:\${id}\`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const user = await db.user.findUnique({ where: { id } });
  if (user) await redis.set(key, JSON.stringify(user), "EX", 300);
  return user;
}
\`\`\`

Four decisions hide in those five lines.

1. **TTL or not.** Always set one. A key without a TTL is a memory leak that only surfaces months later, when the instance is full and eviction starts removing things you assumed were permanent. Five minutes for a profile, an hour for a catalogue, a day for reference data — pick a number and justify it.
2. **Invalidate on write.** A cache is a second copy of the truth. On update: write the database first, then \`DEL\` the key. Deleting is safer than setting the new value, because two concurrent writers can otherwise leave the older value in place.
3. **Don't cache \`null\` as if it were a miss.** If a missing user is queried constantly, you hit the database every time. Cache a short-lived sentinel (\`EX 30\`) so misses are cheap too.
4. **Jitter the TTL.** If a thousand keys were warmed at the same moment with the same TTL, they all expire at the same moment, and the database gets the whole load at once. \`300 + random(0, 60)\` flattens the spike.

The stampede is the failure mode that follows: a hot key expires, N requests miss simultaneously, all N hit the database. A short lock — \`SET key:lock 1 NX PX 5000\` — lets one request refill while the others wait a few milliseconds and retry. Serve slightly stale data instead: it is almost always better than an outage.`,
    },
    {
      title: "Use the right structure",
      body: `Storing JSON blobs under string keys works, but it throws away everything Redis is good at. The structure decides which operations are O(1) and which are "fetch everything and filter in the app".

- **String** — a blob, a counter, a serialized object. \`SET\`, \`GET\`, \`INCR\`, \`SETEX\`.
- **Hash** — a record with fields you update independently. \`HSET user:42 name "Ada" plan "pro"\`, \`HGET user:42 plan\`. A hash avoids reading and rewriting the whole object to change one field, and \`HINCRBY\` gives you per-field counters.
- **Set** — membership and set algebra. \`SADD post:9:likes user:42\`, \`SCARD post:9:likes\`, \`SINTER seen:a seen:b\`. Uniqueness for free.
- **Sorted set** — a leaderboard, a rate limiter, a time-ordered index. \`ZADD leaderboard 1200 ada\`, \`ZREVRANGE leaderboard 0 9 WITHSCORES\`, \`ZRANGEBYSCORE events 1690000000 1690003600\`. O(log n) insert, O(log n + k) range.
- **List** — a queue or a stack. \`LPUSH jobs a\`, \`BRPOP jobs 5\`. Blocking pop makes a simple work queue with no polling.
- **Stream** — an append-only log with consumer groups, closer to Kafka than to a queue. \`XADD events * type signup\`, \`XREADGROUP GROUP workers c1 COUNT 10 STREAMS events >\`.
- **Bitmap / HyperLogLog** — presence and cardinality at absurd density. \`SETBIT daily:2026-11-26 4211 1\`, \`PFADD visitors u:42\`, \`PFCOUNT visitors\` (0.81% error, kilobytes of memory).

A rate limiter in three commands, for example: \`INCR ratelimit:user:42\` then \`EXPIRE ratelimit:user:42 60\` on the first increment, reject when the count exceeds the limit. Two round trips, no locks.`,
    },
    {
      title: "Atomicity: INCR, SET NX and Lua",
      body: `Because the loop is single-threaded, the primitives are stronger than they look — but only if you use the atomic form instead of read-then-write.

\`\`\`bash
# atomic counter, safe with any number of clients
INCR pageviews:home

# atomic "acquire if free", with an expiry so a crash cannot leak the lock
SET lock:report 1 NX PX 30000
\`\`\`

\`SET key value NX PX 30000\` returns OK only if the key did not exist — one round trip that both checks and writes. The dangerous alternative, \`GET\` then \`SET\`, is a race: two clients can both see "free" and both take the lock.

Releasing a lock has the same trap. Never \`DEL\` blindly: if your work overran the TTL, the lock may now belong to someone else. Compare the token, atomically, with Lua:

\`\`\`lua
-- release.lua
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
\`\`\`

\`\`\`bash
redis-cli --eval release.lua lock:report , my-unique-token
\`\`\`

Lua scripts run atomically, so a script is the escape hatch for any multi-step operation: check-and-set, claim-a-job, rate-limit windows, per-key budgets. Keep them short and free of loops over unbounded collections — the whole server is waiting.

And the caveat: Redis locks are for efficiency, not for correctness. A lock can expire mid-work, a node can fail over, clocks drift. If the operation must not happen twice, enforce that in the database (a unique constraint, a transaction). Redis is the fast path, not the source of truth.`,
    },
    {
      title: "Running it in production",
      body: `A default Redis install will happily fill the machine's memory and be killed by the kernel. Four settings decide whether it behaves.

\`\`\`conf
maxmemory 4gb
maxmemory-policy allkeys-lru
appendonly yes
appendfsync everysec
\`\`\`

- **\`maxmemory\`** is a ceiling, not a suggestion. Set it below the instance memory and leave headroom for replication buffers and fragmentation.
- **\`maxmemory-policy\`** chooses what happens at the ceiling. \`allkeys-lru\` for a pure cache (evict anything), \`volatile-lru\` to evict only keys with a TTL, \`noeviction\` when writes must fail loudly instead of silently disappearing. Mixing cache and durable data in one instance is how a cache eviction becomes data loss.
- **Persistence**: RDB snapshots are compact and fast to load but lose the last minutes. AOF with \`everysec\` loses about a second. Run both — AOF for recovery, RDB for fast restarts — and remember that persistence protects against a restart, not against you typing \`FLUSHALL\`.
- **Replication** is asynchronous: a replica can lag, and failover can lose recent writes. Managed Redis (ElastiCache, Upstash, Redis Cloud) handles promotion and backups for you; self-hosting HA is a real project.

Two operational truths:

1. **Redis is a cache unless you treat it otherwise.** If losing the data is an outage, it needs replication, persistence and a restore drill — the same standard as any primary store.
2. **Cluster mode shards by key hash into 16,384 slots.** Keys you want to operate on together need a hash tag (\`user:{42}:name\`, \`user:{42}:sessions\`) so they land in the same slot. Multi-key operations across slots are errors, not slow.

Monitor \`evicted_keys\`, \`keyspace_hits\`, \`keyspace_misses\` and \`connected_clients\`. A hit ratio that falls while evictions rise means the working set no longer fits — add memory or cache less, before the database notices for you.`,
    },
  ],
};

/**
 * A short, complete example of the guide format: prose, then a sample the reader
 * can open in the playground, then practice. It is also registered as a version
 * of the React track, so the Learn page can offer it beside the full course.
 */
const reactKickstart: BuiltInGuide = {
  slug: "react-kickstart",
  title: "React, in three ideas",
  topic: "React",
  summary:
    "The shortest honest route into React: a component is a function, state is a snapshot, and effects run after the paint. With code you can run and questions you can answer.",
  courseSlug: "react",
  sections: [
    {
      title: "A component is a function that returns UI",
      body: `React does not invent a template language. A component is a plain function whose return value describes the screen, and JSX is the syntax sugar that makes that description readable.

That call site compiles to a function call with one argument — the props object. Everything else follows from this: props are read-only because function arguments are, and a component can be rendered anywhere because a function can be called anywhere.

When React renders, it compares the new description against the previous one and updates only the DOM nodes that actually changed. You never touch \`document.querySelector\` yourself.`,
      videoUrl: "https://www.youtube.com/watch?v=Tn6-PIqc4UM",
      code: {
        language: "react",
        source: `function Badge({ label, tone = "ink" }) {
  return (
    <span style={{ padding: "2px 8px", borderRadius: 999, background: tone === "ink" ? "#111" : "#eee", color: tone === "ink" ? "#fff" : "#111", fontSize: 12 }}>
      {label}
    </span>
  );
}

export default function App() {
  return (
    <div style={{ display: "grid", gap: 8, fontFamily: "system-ui" }}>
      <Badge label="component" />
      <Badge label="props" tone="light" />
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "What does `<Badge label=\"props\" />` actually call?",
          options: [
            "A class constructor named Badge",
            "The function Badge with { label: \"props\" }",
            "A DOM element called badge",
          ],
          answer: 1,
          explanation:
            "JSX is a function call with a props object. There is no class and no registry involved.",
        },
      ],
    },
    {
      title: "State is a snapshot, not a variable",
      body: `\`useState\` does not give you a variable that React watches. It gives you the value **for this render**, and a setter that asks for another render — \`const [count, setCount] = useState(0);\`.

So calling \`setCount(count + 1)\` twice in one click still only adds one: both calls read the same \`count\` from the same render. When the next value depends on the previous one, pass a function instead:

\`\`\`jsx
setCount((c) => c + 1);
setCount((c) => c + 1);   // now it adds two
\`\`\`

Never mutate state in place. \`items.push(x)\` changes the array React is still holding; \`setItems([...items, x])\` hands it a new one, which is what a re-render is for.`,
      code: {
        language: "react",
        source: `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div style={{ display: "grid", gap: 8, fontFamily: "system-ui" }}>
      <p>Clicked {count} times</p>
      <button onClick={() => setCount(count + 1)}>+1 (stale)</button>
      <button onClick={() => { setCount((c) => c + 1); setCount((c) => c + 1); }}>
        +2 (updater)
      </button>
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt:
            "Inside one click handler you call `setCount(count + 1)` twice. The count started at 0. What renders next?",
          options: ["2", "1", "0"],
          answer: 1,
          explanation:
            "Both calls use the count from the same render (0), so both schedule 0 + 1. The updater form is what stacks.",
        },
      ],
    },
    {
      title: "Effects run after the paint",
      body: `An effect is for work that must happen **outside** React: talking to the network, starting a timer, subscribing to something, measuring the DOM. It runs after the browser has painted, and its cleanup runs before the next effect and on unmount.

\`\`\`jsx
useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);   // or the timer survives every re-render
}, []);
\`\`\`

The dependency array is the whole contract: \`[]\` means once, \`[a, b]\` means whenever a or b changes. Anything you use inside and leave out of the array is a stale value waiting to happen.

And the part people skip: most \`useEffect\` calls are unnecessary. If you are computing a value from props or state, compute it during render. You only need an effect to synchronise with something that is not React.`,
      code: {
        language: "react",
        source: `import { useEffect, useState } from "react";

export default function App() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return <p style={{ fontFamily: "system-ui" }}>On screen for {seconds}s</p>;
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "When does the cleanup function returned by `useEffect` run?",
          options: [
            "Only when the component unmounts",
            "Before the next run of the same effect, and on unmount",
            "Immediately after the effect body finishes",
          ],
          answer: 1,
          explanation:
            "Cleanup runs before the effect runs again (when a dependency changed) and once more on unmount, which is what keeps timers from piling up.",
        },
        {
          type: "challenge",
          problem:
            "A counter's state starts at `start` and receives `clicks` updater calls. Read both numbers (one per line) and print the final count.",
          language: "javascript",
          starterCode: `const [start, clicks] = require("fs")
  .readFileSync(0, "utf8")
  .trim()
  .split(/ +/)
  .map(Number);

// print the count after \`clicks\` updater calls
`,
          hint: "Each updater call adds one to whatever the previous call produced.",
          tests: [
            { input: "0 1", expected: "1", label: "start 0, one click" },
            { input: "5 3", expected: "8", label: "start 5, three clicks" },
            { input: "0 0", expected: "0", label: "no clicks" },
          ],
        },
      ],
    },
  ],
};

export const BUILT_IN_GUIDES: BuiltInGuide[] = [docker, aws, kafka, redis, reactKickstart];
