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

const jwt: BuiltInGuide = {
  slug: "jwt",
  title: "JWT and sessions, without the hand-waving",
  topic: "Auth",
  summary:
    "What the three parts actually are, why the signature is the whole security model, which claims you must validate, and why expiry is not revocation.",
  sections: [
    {
      title: "A JWT is three strings, and none of them are secret",
      body: `A JWT is three base64url segments joined by dots: **header**, **payload**, **signature**. The header is JSON naming the algorithm (\`{"alg":"HS256","typ":"JWT"}\`), the payload is a JSON object of claims, and the signature covers \`base64url(header) + "." + base64url(payload)\`.\n\nBase64url is an encoding, not encryption. Anyone holding the token — the browser, a proxy, an error tracker, whoever is looking at devtools in a screenshot — can read every claim. Decode one without any key at all:\n\n\`\`\`bash
TOKEN='eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzQyIn0.abc123'
node -e 'const p = process.argv[1].split(".")[1]; console.log(JSON.parse(Buffer.from(p, "base64url")))' "$TOKEN"
\`\`\`

That prints the claim set. No secret involved, because there is nothing to decrypt.\n\nThree consequences follow immediately:\n\n- **Claims are public.** Put an id, a role, an expiry — never a password, an API key, or anything you would refuse to print in a log. If a value must stay secret, keep it in the database and put a reference in the token.\n- **The token is bigger than it looks.** Base64 inflates by a third; a claim set carrying a name, an email, an avatar URL and three roles crosses a kilobyte, and a cookie or an HTTP header has a ~4 KB practical ceiling. That payload is sent on every request.\n- **It is a statement, not a pointer.** An opaque session id means nothing until the server looks it up; a JWT carries its own claims, so the server can act with no I/O at all. That is the whole trade, and every other property — revocation, staleness, size — falls out of it.\n\nThe signature is what turns those readable claims into something a server is willing to believe.`, 
    },
    {
      title: "The signature is the only thing between a claim and a fact",
      body: `Signing proves the claim set was produced by someone holding a key. Two families do it, and picking the wrong one is a security decision, not a style one.\n\n- **HMAC (\`HS256\`)** — one shared secret both signs and verifies. Compact and fast, which is why it is the default everywhere. The catch: **anyone who can verify can also forge.** Fine inside one service that already holds the secret; wrong the moment a second party — a mobile client, a partner service, a browser extension — needs to check tokens.\n- **Asymmetric (\`RS256\`, \`ES256\`, \`EdDSA\`)** — a private key signs, a public key verifies. Publish the public key; keep the private key on the issuer only. Every verifier can check a token and none of them can mint one.\n\nA \`HS256\` secret is a raw key, not a passphrase: at least 32 random bytes (256 bits), generated with \`openssl rand -base64 32\`, stored in the environment and never in git. \`kid\` in the header names which key signed the token, which is what makes rotation possible later.\n\nHere is the whole thing, in the same library this app uses:\n\n\`\`\`ts
import { SignJWT, jwtVerify } from "jose";

const key = new TextEncoder().encode(process.env.AUTH_SECRET); // >= 32 bytes

const token = await new SignJWT({ role: "learner" })
  .setProtectedHeader({ alg: "HS256", kid: "2026-12" })
  .setSubject(user.id)
  .setIssuer("codevit")
  .setAudience("codevit-web")
  .setIssuedAt()
  .setExpirationTime("15m")
  .sign(key);
\`\`\`

And the footgun that eats a deployment: a fallback secret. \`process.env.AUTH_SECRET ?? "dev-secret-change-me"\` looks harmless in development and is a public master key in production, because the fallback string is in the source that ships. A deploy that forgets the variable does not fail — it starts up, signs happy tokens, and accepts any token a reader of the repository wants to mint. Fail at boot instead: if the process is not in development and the secret is missing or shorter than 32 bytes, refuse to start.\n\nWhat that means in practice, and why this section is not theoretical: **whoever holds the signing key is every user.** In this project the session cookie is a signed JWT, so reading \`AUTH_SECRET\` off the filesystem was enough to mint a session for an account whose password nobody knew. On a developer's own machine that is a debugging tool; on a server it is a total compromise of every account at once.`, 
      questions: [
        {
          type: "mcq",
          prompt:
            "A verifier reads `alg` from the token header and accepts whatever it names. What does an attacker gain?",
          options: [
            "They can re-sign a payload with HS256, using the service's public RSA key as the HMAC secret, and the verifier accepts it",
            "Nothing, since the signature still has to verify",
            "They can read the claims, which were secret until now",
          ],
          answer: 0,
          explanation:
            "This is algorithm confusion: the public key is public, so it makes a usable HMAC secret. Pin the expected algorithm in the verifier (`algorithms: [\"RS256\"]`) instead of trusting the header to describe itself.",
        },
      ],
    },
    {
      title: "Claims mean nothing until you validate them",
      body: `The registered claims are a small contract, and every one of them is optional — which is exactly why a verifier has to be explicit about which it requires.\n\n- \`sub\` — the subject, the user id. The only claim you usually authorize against.\n- \`iss\` — who minted it. Check it, or a token from a different system that happens to share a key is accepted.\n- \`aud\` — who it is for. Check it, or a token minted for one service works against another.\n- \`exp\` / \`nbf\` — expiry and not-before, **seconds** since the Unix epoch, integers. \`iat\` is when it was issued.\n- \`jti\` — a unique id for this token. The handle you need if a token ever has to be revoked individually.\n\nValidation is a fixed order, and it stops at the first failure:\n\n1. **Structure.** Three parts, decodable JSON, and a bounded size — reject early, before you spend a RSA verify on garbage.\n2. **Algorithm.** An allowlist you wrote, not the header's \`alg\`. This is the one line that stops \`alg: none\` and algorithm confusion.\n3. **Signature.** Constant-time verification, with the key named by \`kid\` when you are rotating.\n4. **Time.** \`exp\` in the future, \`nbf\` in the past, with a small leeway (30–60 s) for clock skew between machines.\n5. **Issuer and audience.** Equality against your configured values.\n6. **Then authorize.** A claim is a snapshot taken when the token was minted: \`role: \"pro\"\` stays \`pro\` until it expires, even if the account was downgraded a second later. Anything that must be true *now* — is this user still allowed in this room, was the account deleted — needs a row fetched on the request. Checking that the subject still exists costs one indexed lookup and closes the worst version of this.\n\nA working verifier looks like the check above, written once, in one place, and used by every route. Hand-rolled parsing of \`exp\` in each handler is how the one route that forgot ends up accepting a token from last year.`, 
    },
    {
      title: "Expiry limits the damage; it does not revoke anything",
      body: `\`exp\` bounds how long a stolen token is useful. It does not let you take one back. The token is a signed statement and the server keeps no record of it, so nothing on the server can say "this one is cancelled" unless you add something that keeps a record.\n\nThis is where most session bugs live: **sign-out deletes the cookie and nothing else.** The token itself remains valid until it expires, for anyone who copied it — an ex-employee's laptop, a support bundle, a screenshot of a \`curl\` command.\n\nFour ways to get revocation back, in order of how often they are the right answer:\n\n- **Do not use a stateless token for the session.** Store a random id in the database (or Redis) and look it up. Deleting the row is instant revocation, and the cost is one fast query per request. For a web app with a normal number of users this is usually the honest choice; it is what "session" meant before JWTs.\n- **Short access tokens plus a denylist.** Keep \`exp\` at 5–15 minutes and record \`jti\` for the tokens you cancel, expiring the denial entry when the token would have died anyway. The list stays small and a revocation takes effect within one token lifetime.\n- **A token version per user.** Put \`ver: 7\` in the claims and a \`tokenVersion\` column in the row; bumping the column invalidates every token that user holds. Coarse — "sign out everywhere" — and cheap.\n- **Rotate the signing key.** Kills every session for every user at once. Correct after a leak, wrong as a routine action.\n\nTwo smaller truths: \`exp\` is in seconds, so \`Date.now() + 3600\` is a token that expired in 1970, and a client's clock is not a security boundary — validate on the server, and let the client treat \`exp\` as a hint for refreshing, not a gate.`, 
      questions: [
        {
          type: "mcq",
          prompt:
            "A user signs out and the browser drops the cookie. A copy of the token taken ten minutes earlier is still accepted. What actually fixes this?",
          options: [
            "Short expiry plus a server-side record (a session row, a `jti` denylist, or a per-user version) that sign-out updates",
            "Setting `SameSite=Strict` on the cookie",
            "Rotating the signing key on every sign-out",
          ],
          answer: 0,
          explanation:
            "A stateless token cannot be un-issued, so revocation needs state: either the session is a row you delete, or the token names itself (`jti`/version) so a short-lived record can refuse it. SameSite only limits cross-site sending; rotating the key signs out everyone.",
        },
      ],
    },
    {
      title: "Refresh tokens: rotate them, and notice reuse",
      body: `The standard shape for a long-lived login is two tokens with different jobs. The **access token** is short-lived (5–15 minutes), travels on every request, and is the one a compromised client leaks. The **refresh token** is long-lived (days to weeks), is sent only to the refresh endpoint, and exists to mint new access tokens.\n\nRotation is what makes the long one safe: every refresh returns a **new** refresh token and invalidates the old one. Keep the chain together as a family, and when a refresh token that was already used is presented again, two things are possible — a race in the client, or a stolen token being replayed. Treat it as theft: revoke the whole family and force a fresh sign-in.\n\n\`\`\`ts
// refresh: one valid token in, one new pair out
const session = await db.session.findUnique({ where: { id: presented.id } });
if (!session || session.usedAt) {
  await db.session.deleteMany({ where: { familyId: presented.familyId } });
  return unauthorized("refresh token reuse");
}
await db.session.update({ where: { id: session.id }, data: { usedAt: new Date() } });
return issuePair({ familyId: session.familyId, userId: session.userId });
\`\`\`

Details that bite: store refresh tokens **hashed**, the way you store passwords — the database is a place tokens leak from. Bind the refresh token to something stable (a device id, or at least a rotating family) so a token lifted from one client is not silently useful in another. Give refresh tokens a hard absolute lifetime as well as an idle timeout, or a session can be renewed forever. And keep them out of JavaScript reach: a refresh token in \`localStorage\` is a year-long key to the account the moment any script on the page is compromised.`,
    },
    {
      title: "Where the token lives decides what can steal it",
      body: `The same signed token is safe or unsafe depending on where the browser keeps it, because the two attacks are different: **XSS** runs your code inside the page, and **CSRF** makes the browser send a request you did not intend.\n\n- **\`localStorage\` / \`sessionStorage\`.** Readable by any script on the origin, so any XSS — including one in a third-party script you added — walks away with the token. Convenient for SPAs, and the reason token theft is the classic SPA incident.\n- **An \`HttpOnly\` cookie.** Not readable from JavaScript at all, so XSS can make requests but cannot exfiltrate the credential. The cost: the browser attaches it automatically, which is CSRF. \`SameSite=Lax\` (or \`Strict\`) stops the cross-site form post; keep an origin check on state-changing endpoints as well, since \`SameSite\` is a browser default, not a guarantee you configured.\n- **An \`Authorization: Bearer\` header.** Right for APIs, mobile clients and service-to-service calls, and it cannot be sent cross-site by accident. It also means the client holds the token in memory or storage — which is fine for a native app and back to the \`localStorage\` problem in a browser.\n- **A URL, a query string, a log line.** Never. URLs land in access logs, \`Referer\` headers, analytics and browser history.\n\nThe cookie flags are part of the credential, not decoration:\n\n\`\`\`ts
response.cookies.set("codevit_session", token, {
  httpOnly: true,          // no JavaScript access
  secure: true,            // https only — never on http://localhost, or the browser silently drops it
  sameSite: "lax",         // no cross-site POST
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
});
\`\`\`

That \`secure\` line has a specific failure mode worth remembering: a \`Secure\` cookie set over plain http is discarded without an error, so sign-in "succeeds" and the very next request is signed out. Decide the flag from the origin the browser is actually on — loopback development is http — rather than assuming https everywhere.`, 
      questions: [
        {
          type: "mcq",
          prompt:
            "Why does a browser session token belong in an `HttpOnly` cookie rather than `localStorage`?",
          options: [
            "Script injected into the page cannot read it, so XSS can act as the user but cannot steal a token that outlives the tab",
            "Cookies are encrypted by the browser",
            "It makes the token unhackable",
          ],
          answer: 0,
          explanation:
            "`HttpOnly` removes the token from JavaScript's reach, which changes the blast radius of XSS. It does not make XSS harmless, and cookies are not encrypted — which is why the CSRF side (`SameSite` plus an origin check) still has to be handled.",
        },
      ],
    },
    {
      title: "Shipping it: clocks, sizes, keys and logs",
      body: `The failures that survive review are operational, not cryptographic.\n\n- **Time.** \`exp\`, \`nbf\` and \`iat\` are integer seconds. A value computed in milliseconds is a token valid for 50,000 years, and \`Date.now() + 3600\` is one that expired before it was issued. Allow 30–60 seconds of skew when comparing, and keep servers on NTP — a verifier whose clock is minutes ahead rejects every fresh token, which looks like a broken login rather than a clock.\n- **Size.** Cookies are capped around 4 KB and some proxies cap header sizes harder. Do not put the whole user object in the claims; put \`sub\` and fetch the rest. If a token has to carry more, it is a sign the design wants a session row instead.\n- **Key rotation.** With \`kid\` in the header you can publish a new key, sign with it, and still verify tokens signed by the old one until the longest \`exp\` passes — then drop it. Rotating without \`kid\` signs out everybody at once. Rotate on a schedule, and immediately, with no ceremony, if the key was ever in a log, a screenshot or a repository. Changing \`AUTH_SECRET\` is a global sign-out: expected, not a bug report.\n- **Logs.** Log \`sub\`, \`jti\`, the decision and the reason — never the token, never the \`Authorization\` header, never the cookie. A token in a log aggregator is a credential in a log aggregator, and log access is usually much wider than production database access.\n- **Status codes.** A missing or invalid credential is \`401\`; a valid credential without permission is \`403\`. Clients treat these differently — this app backs off harder on \`401\` from its live-room long-poll, because a \`401\` loop is a session problem, not a retry problem — so returning the wrong one turns a sign-in bug into a request storm.\n\nFinally, the honest comparison. A JWT buys you stateless verification: any service holding the key (or the public key) can check a token with no database, no shared session store and no round trip. You pay for it with revocation you have to build, a payload that grows, and a key that is worth more than any single password. A database session row buys instant revocation and small cookies, and costs one lookup per request — which, on a primary key and a warm connection pool, is cheap. Neither is the "modern" answer; pick by which cost you can actually afford to operate.`, 
      questions: [
        {
          type: "mcq",
          prompt:
            "A new deploy sets `exp` from `Date.now() + 15 * 60` instead of seconds. What happens?",
          options: [
            "Tokens are effectively valid for tens of thousands of years, so expiry silently stops protecting anything",
            "Verification throws, so every request fails loudly",
            "The token is rejected because the claim is not an integer",
          ],
          answer: 0,
          explanation:
            "`exp` and friends are integer seconds since the epoch. A millisecond value is still an integer, so it validates — it just points at a date far in the future. That is why the units deserve a test and a comment, not a memory.",
        },
      ],
    },
  ],
};

const pnpm: BuiltInGuide = {
  slug: "pnpm",
  title: "pnpm: one store, symlinks, and a lockfile you can trust",
  topic: "Tooling",
  summary:
    "What the content-addressable store really buys you, why node_modules became a symlink farm, how workspaces share one lockfile, and the five errors everyone hits in CI.",
  sections: [
    {
      title: "Three jobs, and a store instead of a copy",
      body: `Every package manager does the same three things: **resolve** version ranges into exact versions, **fetch** those tarballs, and **link** them where the runtime can find them. npm, Yarn and pnpm differ almost entirely in the third step.\n\n- npm installs a copy of every package into every project. Ten projects on the same lodash version hold ten copies.\n- pnpm keeps one **content-addressable store** per machine (\`pnpm store path\`, usually \`~/.local/share/pnpm/store\`). Each file is named by a hash of its contents, so identical files exist once. A project's \`node_modules\` is then built out of **hard links** pointing at that store.\n\nThat is the whole trick. It is not compression and it is not a cache in the "maybe stale" sense — the bytes on disk are the same inode, so editing a file through one link would edit it everywhere, which is why the store is treated as read-only.\n\nThe layout that makes it work is \`node_modules/.pnpm\`:\n\n\`\`\`text
node_modules/
  .pnpm/
    lodash@4.17.21/node_modules/lodash/   ← real files, hard-linked from the store
    react@19.3.0/node_modules/react/
  lodash -> .pnpm/lodash@4.17.21/node_modules/lodash
  react  -> .pnpm/react@19.3.0/node_modules/react
\`\`\`\n\nA top-level entry is a **symlink** into the virtual store, and the virtual store is where each package's own dependencies are linked next to it. \`ls -la node_modules\` is the fastest way to understand pnpm; nothing about it is hidden.\n\nTwo consequences follow directly, and both show up as confusing errors later:\n\n- **Hard links cannot cross filesystems.** If the store is on your C: drive and the project on a network share (or a bind-mounted volume in Docker), the link fails and pnpm falls back to copying — or errors, depending on the import method.\n- **Symlinks need permission on Windows.** Creating them requires Developer Mode or an elevated shell; without it you get \`EPERM\` during install.`,
      questions: [
        {
          type: "mcq",
          prompt: "Two projects depend on the exact same lodash version. What does pnpm's store guarantee?",
          options: [
            "Each distinct file exists once on disk and every project links to that same copy",
            "Each project gets a compressed copy, unpacked on first run",
            "lodash is downloaded again per project but cached in memory",
          ],
          answer: 0,
          explanation:
            "The store is content-addressed: a file is stored under a hash of its contents and projects are hard-linked to it. That is why ten projects cost roughly one project's disk space for shared dependencies.",
        },
      ],
    },
    {
      title: "The lockfile is the contract, not a cache",
      body: `\`pnpm-lock.yaml\` is the resolved dependency graph: an exact version for every package, the tarball it came from, an **integrity hash** of that tarball, and the shape of the tree including how peer dependencies were satisfied. \`package.json\` states intent (\`^19.0.0\`); the lockfile states fact (\`19.3.0\`).\n\nThat distinction is the whole reason it is committed:\n\n- **Reproducibility.** Every machine and every CI run installs the same bytes, not "whatever satisfied the range this morning".\n- **Integrity.** The hash is checked on download and on link. A tampered or truncated tarball fails the install instead of running.\n- **Review.** A dependency bump is a diff you can read: which transitive packages moved, which peer sets changed.\n\nThe command that turns the lockfile into a guarantee is:\n\n\`\`\`bash
pnpm install --frozen-lockfile
\`\`\`\n\nIt refuses to modify the lockfile and fails if \`package.json\` and the lockfile disagree. It is the default in CI (pnpm detects CI and freezes), which is why the failure everyone meets is:\n\n\`\`\`text
ERR_PNPM_OUTDATED_LOCKFILE  Cannot install with \"frozen-lockfile\" because pnpm-lock.yaml is not up to date with package.json
\`\`\`\n\nThat error is not a CI problem. Someone added a dependency and committed \`package.json\` without the lockfile — the fix is to run \`pnpm install\` locally and commit the lockfile, never to pass \`--no-frozen-lockfile\` in CI. Doing the latter gives you a build that installs versions nobody reviewed.\n\nTwo habits worth keeping:\n\n- **Never hand-merge a lockfile.** Resolve the conflict by taking either side, running \`pnpm install\`, and committing the regenerated file. Hand-editing YAML here is how a lockfile ends up describing a graph that cannot exist.\n- **Read \`pnpm why <name>\` before removing anything.** It prints the dependency path — which package asked for it, and therefore what breaks if it goes.\n\nOne subtlety: the lockfile records **peer resolutions**, so \`react-dom\` locked against React 19 is part of it. Changing a peer can therefore rewrite large sections even when no version number in \`package.json\` changed.`,
      questions: [
        {
          type: "mcq",
          prompt: "CI fails with `ERR_PNPM_OUTDATED_LOCKFILE` right after a dependency was added. What is the correct fix?",
          options: [
            "Run `pnpm install` locally, commit the updated lockfile, and let CI install frozen again",
            "Add `--no-frozen-lockfile` to the CI install command",
            "Delete the lockfile so CI resolves fresh versions",
          ],
          answer: 0,
          explanation:
            "The lockfile is behind `package.json`; regenerating it locally and committing it keeps the guarantee that CI installs reviewed, exact versions. The other two options make CI non-reproducible.",
        },
      ],
    },
    {
      title: "Strict node_modules: phantom dependencies become errors",
      body: `npm hoists as much as it can to the top of \`node_modules\` to keep the tree shallow. The side effect is that a package you never declared is often still importable — because some *other* package pulled it in. That is a **phantom dependency**, and it is a bug waiting for an unrelated upgrade: the day the other package drops it, your code breaks with \`Cannot find module\` and nothing in your \`package.json\` changed.\n\npnpm's default \`isolated\` linker does the opposite. Only your **declared** dependencies appear at the top level; everything else lives inside \`.pnpm\` and is reachable only by the package that declared it. So:\n\n\`\`\`ts
// package.json declares express, not body-parser
import bodyParser from "body-parser"; // ✗ fails under pnpm — it is a phantom dependency
\`\`\`\n\nThis is a feature. The error appears on your machine, at install time, instead of in production six months later.\n\nThe cost is real, though: some tools assume a flat layout. ESLint plugins, CLIs that resolve from the current working directory, React Native's Metro, and a few bundlers have all hit it. The fixes, in order of preference:\n\n1. **Declare what you import.** Most "pnpm broke it" reports are a missing entry in \`package.json\`.\n2. **Hoist one pattern**, narrowly:\n\n\`\`\`ini
# .npmrc
public-hoist-pattern[]=*eslint*
public-hoist-pattern[]=*prettier*
\`\`\`\n\n3. **Give up on strictness for the whole repo** — \`node-linker=hoisted\` in \`.npmrc\`. It reproduces a flat npm-style tree. Use it when a tool genuinely cannot cope, and know what you lost: phantom dependencies are now silent again.\n\nThere is a fourth, quieter option for monorepos: keep the isolated layout and make sure workspace packages resolve each other through the workspace protocol rather than through hoisting. That is what keeps a broken internal import from hiding behind a coincidental version match.`,
    },
    {
      title: "Workspaces: one lockfile, many packages",
      body: `A pnpm workspace is a folder list, not a tool:\n\n\`\`\`yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
\`\`\`\n\nOne install at the root produces **one lockfile and one \`node_modules\`** for every package. Dependencies shared by five apps are stored once. Commands are addressed with filters rather than by \`cd\`-ing around:\n\n\`\`\`bash
pnpm add zod --filter web                 # a dependency of one package
pnpm add -D vitest --filter ./packages/*  # every package, dev-only
pnpm -r run build                         # recursive, in dependency order
pnpm --filter web... run build            # web and everything it depends on
pnpm --filter ...web run build            # everything that depends on web
\`\`\`\n\n\`-r run\` is topological by default: a package's dependencies build first. \`--parallel\` throws that ordering away, which is right for independent apps and wrong for a package graph.\n\nInternal dependencies use the workspace protocol:\n\n\`\`\`json
{ "dependencies": { "@acme/ui": "workspace:*" } }
\`\`\`\n\n\`workspace:*\` always links the local copy, so editing \`packages/ui\` is visible to \`apps/web\` immediately (no publish, no \`file:\` path games). On publish, pnpm rewrites it to the real version — which is exactly why publishing a workspace package needs a version strategy and not just \`workspace:*\`.\n\nTwo costs of the shared tree:\n\n- **One lockfile is one blast radius.** A bad peer resolution affects every package, and upgrading React means upgrading it for all of them at once.\n- **Compiled packages still need a build.** Linking to source does not compile TypeScript or bundle CSS; \`-r run build\` (or a watch task) is still required.\n\nFor shipping a single app out of a workspace, \`pnpm deploy --filter web --prod /out\` produces a pruned, self-contained directory with the app plus only its production dependencies resolved through real paths. That is the clean way to put a monorepo package into a runtime image.`,
      questions: [
        {
          type: "mcq",
          prompt: "What does `\"@acme/ui\": \"workspace:*\"` do during local development?",
          options: [
            "Links the local packages/ui instead of downloading a published version",
            "Downloads the latest published @acme/ui and pins it",
            "Copies packages/ui into node_modules once, at install time",
          ],
          answer: 0,
          explanation:
            "The workspace protocol resolves to the local package and symlinks it, so edits are picked up without publishing. On publish, pnpm rewrites the range to a real version.",
        },
      ],
    },
    {
      title: "The commands, including the ones that surprise people",
      body: `The daily set is small:\n\n\`\`\`bash
pnpm add zod                # dependency
pnpm add -D typescript      # devDependency
pnpm remove zod
pnpm up                     # update within the ranges in package.json
pnpm up --latest            # rewrite ranges to newest — a breaking change, read the diff
pnpm outdated
pnpm why react              # who asked for it, and through what
pnpm dedupe                 # collapse duplicate versions where a range allows
pnpm store prune            # drop unreferenced files from the store
\`\`\`\n\nThen the two execution commands that get confused with each other:\n\n- \`pnpm exec eslint .\` runs a binary **from this project's** \`node_modules/.bin\`. It is the script-free way to use a tool you already installed.\n- \`pnpm dlx create-vite\` downloads a package into a temporary store and runs it **without** adding it to the project. It is pnpm's \`npx\`, and the right way to run a scaffolder once.\n\nScripts behave slightly differently from npm, and it is worth knowing before a flag silently disappears:\n\n\`\`\`bash
pnpm test --watch       # args go to the script — no "--" needed
pnpm run build -- --x   # the "--" is passed through too, so don't add it by habit
\`\`\`\n\nThe bigger behavioural difference is **lifecycle scripts**. pnpm 10 blocks dependency \`postinstall\` scripts by default, because a transitive package running arbitrary code at install time is a supply-chain hole, not a convenience. Packages that legitimately need one (native builds, Prisma's engine download, image codecs) then look broken until you approve them:\n\n\`\`\`bash
pnpm approve-builds          # choose which packages may run scripts
\`\`\`\n\nThe approved list lives in config (\`onlyBuiltDependencies\` in \`pnpm-workspace.yaml\`, or the \`pnpm\` field of \`package.json\`), so it is reviewable and travels with the repo. On pnpm 9 the scripts run unless you opt out — check the version before blaming the package.\n\nFinally, pin the manager itself:\n\n\`\`\`json
{ "packageManager": "pnpm@9.15.0" }
\`\`\`\n\nWith Corepack enabled (\`corepack enable\`), that field is the version every contributor and every CI job uses. Without it, "works on my machine" starts at the package manager.`,
      questions: [
        {
          type: "mcq",
          prompt: "You need to run `create-vite` once, without adding it to the project. Which command?",
          options: [
            "`pnpm dlx create-vite`",
            "`pnpm exec create-vite`",
            "`pnpm add create-vite && pnpm run create-vite`",
          ],
          answer: 0,
          explanation:
            "`dlx` fetches the package temporarily and runs it; `exec` only runs binaries already installed in the project, so it would fail for a tool you never added.",
        },
      ],
    },
    {
      title: "CI and Docker: make the install boring",
      body: `The goal in CI is not a fast install, it is an **identical** one. Two ideas get you there.\n\n**Freeze the lockfile.** pnpm already does this when it detects CI, but state it so nobody has to know that:\n\n\`\`\`bash
pnpm install --frozen-lockfile
\`\`\`\n\n**Cache the store, keyed by the lockfile.** The store is content-addressed, so a cache restored from any earlier run is safe to reuse; the lockfile hash decides whether it is useful:\n\n\`\`\`yaml
# GitHub Actions, abbreviated
- uses: pnpm/action-setup@v4
- uses: actions/setup-node@v4
  with:
    node-version: 24
    cache: pnpm
- run: pnpm install --frozen-lockfile
\`\`\`\n\nFor an image build, the same ordering rule as any Dockerfile applies — install before copying source, so the layer survives a code change:\n\n\`\`\`dockerfile
FROM node:24-alpine
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
\`\`\`\n\nIf the runner must install with no network, split fetching from linking:\n\n\`\`\`bash
pnpm fetch --frozen-lockfile     # populate the store from the lockfile only
pnpm install --offline --frozen-lockfile
\`\`\`\n\nTwo container-specific traps:\n\n- **Symlinks and bundlers.** A bundler that resolves real paths can be confused by the virtual store; if a build works locally and fails in the image, try \`node-linker=hoisted\` for the image only, and record why in the Dockerfile.\n- **Hard links across mounts.** A store on one volume and the project on another makes pnpm copy instead of link (or fail). Keep \`PNPM_HOME\` and the project on the same filesystem, or set \`package-import-method=copy\` deliberately.\n\nAnd commit \`.npmrc\`. Settings like \`strict-peer-dependencies\`, \`auto-install-peers\`, \`node-linker\` and \`resolution-mode\` change what gets installed; leaving them on one machine's home directory makes CI a different environment that happens to share a lockfile.`,
    },
    {
      title: "When pnpm bites: a short diagnostic table",
      body: `Almost every pnpm failure is one of six, and each has one cause:\n\n| Symptom | Cause | Fix |\n| --- | --- | --- |\n| \`ERR_PNPM_OUTDATED_LOCKFILE\` | \`package.json\` changed, lockfile not regenerated | \`pnpm install\`, commit the lockfile |\n| \`EPERM\` / \`EACCES\` creating symlinks (Windows) | No symlink privilege | Enable Developer Mode, or run the shell as admin |\n| \`Cannot find module 'x'\` at runtime, only under pnpm | \`x\` is a phantom dependency | Declare it, or hoist that one pattern |\n| Install fails across drives or in Docker | Hard links cannot cross filesystems | Same volume, or \`package-import-method=copy\` |\n| Native package silently unbuilt (pnpm 10) | Dependency build scripts blocked | \`pnpm approve-builds\`, commit the allowlist |\n| Weird state after a branch switch | Stale virtual store | \`pnpm install --force\`, then \`pnpm store prune\` |\n\nThe peer-dependency warnings deserve their own note. They are warnings because a peer range is the package author saying "I was tested against these versions"; a mismatch usually works and occasionally does not. pnpm 8+ installs missing peers automatically, which turns a hard error into a warning — useful, and a reason not to ignore the warning forever.\n\nLast thing: **the store is not a backup and the lockfile is not a build artifact.** Deleting \`node_modules\` is always safe (\`pnpm install\` rebuilds it in seconds from the store); deleting the lockfile is a dependency upgrade you did not review.`,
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

/**
 * The roadmap.sh React path, in CodeVit order. Registered as a second version
 * of the React track, so /learn/react offers it beside the CodeVit syllabus and
 * the three-idea kickstart.
 *
 * Topic order follows the roadmap: JSX and the render model, props/state, events
 * and forms, the hook shelf, composition, styling, state management, data
 * fetching, routing, rendering and performance, TypeScript and tests, then the
 * meta-frameworks that put it in production.
 */
const reactRoadmap: BuiltInGuide = {
  slug: "react-roadmap",
  title: "React, the whole map",
  topic: "React",
  summary:
    "The roadmap.sh React path, section by section: JSX and reconciliation, props vs state, hooks, composition, styling, state management, data fetching, routing, rendering, TypeScript and tests, then a framework. With runnable samples.",
  courseSlug: "react",
  sections: [
    {
      title: "JSX is a function call, and render is a diff",
      body: `Every React tutorial opens with JSX, but the useful part is what it compiles to: a call to \`createElement\` (or its \`jsx\` shorthand) that returns a plain object — a *React element*, not a DOM node.

\`\`\`jsx
<h1 className="title">Hello</h1>
// becomes roughly
{ type: "h1", props: { className: "title", children: "Hello" } }
\`\`\`

A component is a function that returns that object. React calls your function, gets a new tree, and compares it with the tree from the previous render. Whatever differs becomes the smallest set of DOM operations, applied in one batch. That comparison is the *reconciliation* step, and it is why you describe the screen instead of editing it.

Lists are where reconciliation needs help. React matches children by position by default, so inserting at the top of an unkeyed list shifts every row's identity: the input in row 1 keeps the DOM node that now belongs to row 2. A \`key\` — stable, unique, from the data, never the array index for a list that reorders — tells React which element is which across renders.`,
      code: {
        language: "react",
        source: `const tasks = [
  { id: "t1", title: "Read the JSX section" },
  { id: "t2", title: "Break the key on purpose" },
];

export default function App() {
  return (
    <ul style={{ fontFamily: "system-ui", lineHeight: 1.7 }}>
      {tasks.map((task) => (
        <li key={task.id}>{task.title}</li>
      ))}
    </ul>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "What does React compare to decide which DOM nodes to update?",
          options: [
            "The previous element tree with the new one",
            "The real DOM with a second copy of the real DOM",
            "The component source code before and after the edit",
          ],
          answer: 0,
          explanation:
            "React keeps the last element tree it rendered and diffs the new tree against it; the DOM write is the output of that diff, not the input.",
        },
      ],
    },
    {
      title: "Props, state, and who owns the truth",
      body: `Props are arguments: they come from the parent and the child must not write to them. State is memory the component owns, created with \`useState\` and changed only through its setter.

The design question is not \"props or state?\" but **which component should own this value**. Put it in the closest component that both reads it and changes it. When two siblings need it, lift it to their parent and pass it down — that is the whole of \"lifting state up\".

Anything you can compute from props or state is *not* state. Copying a prop into state at mount creates a second source of truth that silently drifts:

\`\`\`jsx
// the bug: price changes, total does not
const [total, setTotal] = useState(price * qty);

// the fix: derive it during render
const total = price * qty;
\`\`\`

Conditional rendering is just JavaScript in the return value: a ternary for either-or, \`&&\` for optional. Watch the \`&&\` trap — \`count && <p>\` renders the literal \`0\` when the count is zero, so compare explicitly: \`count > 0 && <p>\`.`,
      code: {
        language: "react",
        source: `import { useState } from "react";

export default function App() {
  const [price, setPrice] = useState(12);
  const [qty, setQty] = useState(2);
  // derived during render: one source of truth
  const total = price * qty;

  return (
    <div style={{ fontFamily: "system-ui", display: "grid", gap: 8, maxWidth: 260 }}>
      <label>
        Quantity
        <input
          type="number"
          min={0}
          value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
          style={{ marginLeft: 8, width: 64 }}
        />
      </label>
      <button onClick={() => setPrice((p) => p + 1)}>Price +1 (now {price})</button>
      <strong>Total: {total}</strong>
      {qty === 0 && <p style={{ color: "#b45309", margin: 0 }}>Nothing to buy yet.</p>}
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt:
            "A component receives `price` as a prop and copies it into state at mount. The parent later sends a new price. What happens?",
          options: [
            "The state keeps the old price and the UI drifts from the prop",
            "React automatically updates the state to match the prop",
            "The component remounts with the new value",
          ],
          answer: 0,
          explanation:
            "State is initialised once. Unless you synchronise it (which is usually a smell), the copied value never updates — derive it instead.",
        },
      ],
    },
    {
      title: "Events, forms, and refs",
      body: `React handlers are props whose names are camelCase and whose values are functions: \`onClick\`, \`onChange\`, \`onSubmit\`. They receive a *synthetic* event that normalises browser differences and is pooled-free since React 17.

A form is the case where React's model and the DOM disagree most visibly. In a **controlled** input, the value comes from state and every keystroke goes through \`onChange\` — the fastest way to validate, mask or transform typing. In an **uncontrolled** input, the DOM keeps the value and \`useRef\` reads it when you need it; less code, less control.

\`\`\`jsx
<form onSubmit={(e) => { e.preventDefault(); send(new FormData(e.currentTarget)); }}>
\`\`\`

Always \`preventDefault\` on submit unless you genuinely want a full page navigation. Refs are also how you reach the DOM for things JSX cannot express: focus, scroll position, measuring an element, playing media. They are escape hatches — if a value affects the rendered output, it belongs in state, not a ref.`,
      code: {
        language: "react",
        source: `import { useRef, useState } from "react";

export default function App() {
  const [name, setName] = useState("");
  const [sent, setSent] = useState(null);
  const emailRef = useRef(null);

  return (
    <form
      style={{ fontFamily: "system-ui", display: "grid", gap: 8, maxWidth: 280 }}
      onSubmit={(e) => {
        e.preventDefault();
        // uncontrolled read: the DOM owns the email field
        setSent({ name, email: emailRef.current.value });
      }}
    >
      <input
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input ref={emailRef} placeholder="Email" type="email" />
      <button type="submit" disabled={!name.trim()}>
        Send
      </button>
      {sent && (
        <p style={{ margin: 0 }}>
          Queued for {sent.name || "—"} at {sent.email || "—"}
        </p>
      )}
    </form>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "Why call `e.preventDefault()` in a form's `onSubmit`?",
          options: [
            "To stop the browser from navigating and reloading the page",
            "To stop the handler from running more than once",
            "To clear the form fields automatically",
          ],
          answer: 0,
          explanation:
            "The default action of a submitted form is a GET request to the current URL, which throws away your single-page app state.",
        },
      ],
    },
    {
      title: "The hook shelf: state, effects, and memo",
      body: `Hooks are functions that let a component use React features. Two rules make them work: call them **only at the top level** of a component or another hook (never in a loop, condition or callback), and only from React functions. React matches hook calls by order, so a conditional hook changes the order and breaks every hook after it.

- \`useState\` — a value plus a setter. Pass an updater when the next value depends on the previous one.
- \`useEffect\` — synchronise with something outside React: a subscription, a timer, the document title. It runs after paint; the cleanup runs before the next run and on unmount.
- \`useRef\` — a mutable box that survives renders without causing one. Timers, previous values, DOM nodes.
- \`useMemo\` / \`useCallback\` — cached values and stable function identities, for expensive work or memoised children. Not for every variable.

The dependency array is the contract. \`[]\` means once; \`[a, b]\` means whenever either changes. Every reactive value used inside must be listed, or you are reading a stale snapshot.

And the habit worth building: you often do not need an effect. Values computed from props or state belong in the render body; effects are for the outside world.`,
      code: {
        language: "react",
        source: `import { useEffect, useMemo, useRef, useState } from "react";

const people = ["Ada", "Grace", "Alan", "Barbara", "Linus", "Margaret"];

export default function App() {
  const [query, setQuery] = useState("");
  const renders = useRef(0);
  renders.current += 1;

  const matches = useMemo(
    () => people.filter((p) => p.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  useEffect(() => {
    document.title = query ? "Search: " + query : "Search";
    return () => {
      document.title = "React, the whole map";
    };
  }, [query]);

  return (
    <div style={{ fontFamily: "system-ui", display: "grid", gap: 8, maxWidth: 300 }}>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter names" />
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        {matches.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <p style={{ margin: 0, fontSize: 12, color: "#666" }}>
        {matches.length} match(es) · this component has rendered {renders.current} time(s)
      </p>
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt:
            "An effect starts an interval and returns `() => clearInterval(id)`. When does that cleanup run?",
          options: [
            "Before the effect runs again, and on unmount",
            "Only on unmount",
            "Immediately after the effect body finishes",
          ],
          answer: 0,
          explanation:
            "React cleans up the previous run before starting the next one, and once more when the component goes away. Without it a timer would multiply on every dependency change.",
        },
        {
          type: "challenge",
          problem:
            "A cart is given on the first line as prices separated by spaces, and a discount percentage on the second line. Print the discounted total, rounded to the nearest whole number.",
          language: "javascript",
          starterCode: `const [cart, discount] = require("fs")
  .readFileSync(0, "utf8")
  .trim()
  .split("\\n");

const total = cart.split(/ +/).map(Number).reduce((sum, n) => sum + n, 0);

// print the total after the discount
`,
          hint: "total * (1 - discount / 100), then Math.round.",
          tests: [
            { input: "10 20 30\n10", expected: "54", label: "60 minus 10%" },
            { input: "5 5\n0", expected: "10", label: "no discount" },
            { input: "100\n50", expected: "50", label: "one item, half off" },
          ],
        },
      ],
    },
    {
      title: "Custom hooks, context, and reducers",
      body: `Once two components need the same stateful logic, extract it into a **custom hook**: a function starting with \`use\` that calls other hooks and returns what the caller needs. It shares logic, not state — two callers get two independent copies.

\`\`\`jsx
function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  return [on, useCallback(() => setOn((v) => !v), [])];
}
\`\`\`

**Context** solves threading a value through many levels. It is a transport, not a state manager: the value still lives in \`useState\`, and every consumer re-renders when that value changes. Split contexts by change frequency (theme vs. user vs. cart) so a theme flip does not re-render the cart.

**\`useReducer\`** moves transitions into one pure function: \`(state, action) => nextState\`. Reach for it when several fields change together, when the same update happens from many places, or when an update deserves a name. Testing the reducer needs no React at all — that is the real win.`,
      code: {
        language: "react",
        source: `import { createContext, useContext, useReducer } from "react";

const CartContext = createContext(null);

function cartReducer(state, action) {
  switch (action.type) {
    case "add":
      return { ...state, items: [...state.items, action.name] };
    case "clear":
      return { ...state, items: [] };
    default:
      return state;
  }
}

function CartButton() {
  const { state, dispatch } = useContext(CartContext);
  return (
    <button onClick={() => dispatch({ type: "add", name: "Essay #" + (state.items.length + 1) })}>
      Add to cart ({state.items.length})
    </button>
  );
}

function CartList() {
  const { state, dispatch } = useContext(CartContext);
  return (
    <div>
      <ul style={{ margin: 0 }}>
        {state.items.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      {state.items.length > 0 && <button onClick={() => dispatch({ type: "clear" })}>Clear</button>}
    </div>
  );
}

export default function App() {
  const cart = useReducer(cartReducer, { items: [] });
  return (
    <CartContext.Provider value={{ state: cart[0], dispatch: cart[1] }}>
      <div style={{ fontFamily: "system-ui", display: "grid", gap: 8 }}>
        <CartButton />
        <CartList />
      </div>
    </CartContext.Provider>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "Two components call the same custom hook. What do they share?",
          options: [
            "The logic, but each call gets its own state",
            "Both the logic and one shared piece of state",
            "Nothing — each call is a separate copy of the file",
          ],
          answer: 0,
          explanation:
            "A custom hook is a function that calls hooks. Each call site gets its own hook state; only extracted logic is shared, not values.",
        },
      ],
    },
    {
      title: "Composition: children, HOCs, render props, headless UI",
      body: `React has no inheritance story worth using. Components compose: a parent passes elements as \`children\` or as props, and the child decides where they land. That single pattern — the *slot* — covers most layout and wrapper components.

Older patterns still appear in codebases you will read:

- **Higher-order components** (\`withAuth(Page)\`): a function that returns a component. Great for cross-cutting concerns, awkward with props and types; hooks replaced most uses.
- **Render props** (\`<List render={(item) => ...} />\`): pass a function to control rendering. Still the right shape for virtualised lists.
- **Headless components** (Radix UI, React Aria, Ark UI, Headless UI): behaviour and accessibility without styling, so you own the CSS.

Two escape hatches belong here too. **Portals** render into another DOM node — modals, tooltips, toasts that must escape an \`overflow: hidden\` ancestor. **Error boundaries** catch render errors below them and show a fallback; they must be class components, and they do not catch errors in event handlers or async code, so those need try/catch and a toast.`,
      code: {
        language: "react",
        source: `function Card({ title, children }) {
  return (
    <section
      style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12, fontFamily: "system-ui" }}
    >
      <h3 style={{ margin: "0 0 8px", fontSize: 14 }}>{title}</h3>
      {children}
    </section>
  );
}

function List({ items, render }) {
  return <ul style={{ margin: 0, paddingLeft: 18 }}>{items.map(render)}</ul>;
}

export default function App() {
  const readings = ["jsx", "hooks", "composition"];
  return (
    <div style={{ display: "grid", gap: 10, maxWidth: 320 }}>
      <Card title="Slots">
        <p style={{ margin: 0, fontSize: 13 }}>Anything passed between the tags lands here.</p>
      </Card>
      <Card title="Render prop">
        <List items={readings} render={(item) => <li key={item}>{item}</li>} />
      </Card>
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "Which error does an error boundary NOT catch?",
          options: [
            "A throw inside an onClick handler",
            "A throw while rendering a child component",
            "A throw inside a child's componentDidMount",
          ],
          answer: 0,
          explanation:
            "Event handlers run outside the render phase, so the boundary never sees them. Handle those with try/catch and surface a message.",
        },
      ],
    },
    {
      title: "Styling: CSS, modules, Tailwind, and component kits",
      body: `React ships no styling system, so teams pick one of four shapes:

1. **Plain CSS** imported once. Global, simple, and the source of most accidental overrides.
2. **CSS Modules** (\`styles.card\`): the bundler hashes class names per file, so a class cannot leak. The cheapest way to get real scoping.
3. **Utility CSS** (Tailwind): styles live in the markup, and the build only ships the classes you used. Fast to read once the vocabulary is in your head; class strings get long.
4. **Component kits**: MUI, Chakra and Ant Design give styled components; Radix Themes, React Aria and Ark give behaviour with tokens. The styled kits are faster to start and harder to redesign; headless ones are the reverse.

Inline \`style\` objects are fine for demos and for values that genuinely come from data (a progress width, a colour from the API). They cannot express pseudo-classes, media queries or keyframes, which is the point at which a stylesheet should own it.

Whatever the choice, one rule holds: a component's styles should not depend on where it is rendered. Prefer class composition (\`clsx\`, \`tailwind-merge\`) over descendant selectors reaching into children.`,
      code: {
        language: "react",
        source: `const tones = {
  calm: { background: "#eef2ff", border: "#c7d2fe", text: "#3730a3" },
  warn: { background: "#fef3c7", border: "#fcd34d", text: "#92400e" },
};

function Banner({ tone = "calm", children }) {
  const palette = tones[tone] ?? tones.calm;
  return (
    <div
      style={{
        background: palette.background,
        border: "1px solid " + palette.border,
        color: palette.text,
        borderRadius: 10,
        padding: "8px 12px",
        fontSize: 13,
        fontFamily: "system-ui",
      }}
    >
      {children}
    </div>
  );
}

export default function App() {
  return (
    <div style={{ display: "grid", gap: 8, maxWidth: 320 }}>
      <Banner>Styles that come from data stay inline.</Banner>
      <Banner tone="warn">A tone prop picks the palette.</Banner>
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "What does a CSS Module give you that a global stylesheet does not?",
          options: [
            "Class names scoped to the file that defines them",
            "Faster runtime style recalculation",
            "Automatic dark mode",
          ],
          answer: 0,
          explanation:
            "The bundler hashes each class name per module, so \"card\" in two files cannot collide.",
        },
      ],
    },
    {
      title: "State management beyond useState",
      body: `Before choosing a library, name the kind of state:

- **Local UI state** — a dropdown, a draft. \`useState\` in the component that owns it.
- **Shared client state** — cart, session, theme. Context plus a reducer, or a store.
- **Server state** — anything fetched. It has its own cache lifetime and belongs in a query library (next section), not a global store.
- **URL state** — filters, page, tab, search. It belongs in the URL so a link reproduces the view and Back works.

With that split, the libraries stop competing:

- **Redux Toolkit** — one store, explicit slices, excellent devtools, and RTK Query for server state. The most ceremony, the most predictability, still the default in large teams.
- **Zustand** — a hook around a store with selector subscriptions, so a component re-renders only for the slice it reads. Small and unopinionated.
- **Jotai** — bottom-up atoms composed into derived atoms; a good fit for many independent pieces of state.
- **MobX** — observables and automatic tracking. Elegant for deeply interrelated models, harder to reason about when it goes wrong.

The failure mode is the same in all of them: putting server data in the client store, then hand-writing invalidation. Keep the cache in the query layer.`,
      code: {
        language: "react",
        source: `import { createContext, useContext, useReducer } from "react";

const Store = createContext(null);

function reducer(state, action) {
  if (action.type === "inc") return { ...state, count: state.count + 1 };
  if (action.type === "rename") return { ...state, name: action.name };
  return state;
}

function useStore(select) {
  const { state } = useContext(Store);
  return select(state);
}

function Count() {
  // subscribes to count only
  const count = useStore((s) => s.count);
  return <strong style={{ fontSize: 22 }}>{count}</strong>;
}

function Toolbar() {
  const { dispatch } = useContext(Store);
  return <button onClick={() => dispatch({ type: "inc" })}>Increment</button>;
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, { count: 0, name: "cart" });
  return (
    <Store.Provider value={{ state, dispatch }}>
      <div style={{ fontFamily: "system-ui", display: "flex", gap: 10, alignItems: "center" }}>
        <Toolbar />
        <Count />
        <span style={{ fontSize: 12, color: "#666" }}>{state.name}</span>
      </div>
    </Store.Provider>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "A list of essays is filtered by topic and page number. Where should that filter state live?",
          options: [
            "In the URL's search params",
            "In a global Redux store",
            "In a useRef so it survives re-renders",
          ],
          answer: 0,
          explanation:
            "Filters are view identity: putting them in the URL makes the page shareable, bookmarkable and Back-friendly. A store would not survive a paste.",
        },
        {
          type: "challenge",
          problem:
            "A reducer starts at 0. The first line holds the number of commands; each following line is `add n`, `sub n` or `reset`. Print the final value.",
          language: "javascript",
          starterCode: `const lines = require("fs").readFileSync(0, "utf8").trim().split("\\n");
let value = 0;

for (const line of lines.slice(1)) {
  // apply each command
}

console.log(value);
`,
          hint: "Split each command on a space; reset ignores the number.",
          tests: [
            { input: "3\nadd 5\nadd 2\nsub 1", expected: "6", label: "add, add, sub" },
            { input: "2\nadd 9\nreset 0", expected: "0", label: "reset wins" },
            { input: "1\nsub 4", expected: "-4", label: "negative total" },
          ],
        },
      ],
    },
    {
      title: "Talking to an API: fetching, caching, suspense",
      body: `Fetching in an effect works, and every hand-written version eventually grows the same four fixes: a loading flag, an error flag, an \`AbortController\` so a slow response cannot overwrite a newer one, and a cache so navigating back does not refetch.

\`\`\`jsx
useEffect(() => {
  const controller = new AbortController();
  setStatus("loading");
  fetch(url, { signal: controller.signal })
    .then((r) => { if (!r.ok) throw new Error(r.statusText); return r.json(); })
    .then((data) => setStatus({ kind: "ready", data }))
    .catch((e) => { if (e.name !== "AbortError") setStatus({ kind: "error", error: e }); });
  return () => controller.abort();
}, [url]);
\`\`\`

Once you have written that twice, use a query library and get the rest for free:

- **TanStack Query** — caching keyed by query, deduplication, background refetch, retries, pagination, mutations with optimistic updates and invalidation. The default choice for REST.
- **SWR** — the same idea with a smaller API and stale-while-revalidate semantics.
- **RTK Query** — the query layer inside Redux Toolkit; generates hooks from endpoint definitions.
- **Apollo / urql / Relay** — GraphQL clients with normalised caches. Relay rewards a schema-first team; urql is the light one.

\`use()\` and Suspense (React 19) let a component read a promise and suspend; Server Components move the read to the server entirely, which is where most read paths should end up.`,
      code: {
        language: "react",
        source: `import { useEffect, useState } from "react";

function fakeFetch(signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(["jsx", "hooks", "routing"]), 900);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("aborted", "AbortError"));
    });
  });
}

export default function App() {
  const [status, setStatus] = useState({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setStatus({ kind: "loading" });
    fakeFetch(controller.signal)
      .then((data) => setStatus({ kind: "ready", data }))
      .catch((error) => {
        if (error.name !== "AbortError") setStatus({ kind: "error", error });
      });
    return () => controller.abort();
  }, []);

  return (
    <div style={{ fontFamily: "system-ui", fontSize: 14 }}>
      {status.kind === "loading" && <p>Loading…</p>}
      {status.kind === "error" && <p>That request failed.</p>}
      {status.kind === "ready" && (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {status.data.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
      )}
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "What does TanStack Query add on top of `fetch`?",
          options: [
            "A cache keyed by query, deduplication, retries and invalidation",
            "A faster HTTP transport",
            "Automatic database access from the browser",
          ],
          answer: 0,
          explanation:
            "It is a client-side cache and lifecycle manager around whatever fetcher you give it — not a new transport.",
        },
      ],
    },
    {
      title: "Routing: the URL is state",
      body: `A React app has no router until you add one. Every router answers the same three questions: which component matches this URL, how do params get in, and how does navigation happen without a reload.

**React Router** is the long-standing answer: \`<BrowserRouter>\`, nested routes with \`<Outlet>\`, \`useParams\` and \`useSearchParams\`, plus data APIs (loaders and actions) in its framework mode.

**TanStack Router** makes routes fully typed: params and search params are validated at the route definition, so a link with a wrong id is a compile error.

**File-based routers** (Next.js App Router, React Router framework mode, Remix) derive the route table from the folder structure. Less wiring, and routing decisions become file moves.

Whichever you choose, keep the list state in the URL — page, filter, sort, selected tab. That is what makes a link mean something and Back behave.

\`\`\`jsx
<Routes>
  <Route path="/blog" element={<Blog />}>
    <Route index element={<Index />} />
    <Route path=":id" element={<Essay />} />
  </Route>
</Routes>

function Essay() {
  const { id } = useParams();
  return <Article id={id} />;
}
\`\`\``,
      questions: [
        {
          type: "mcq",
          prompt: "Why keep a list's page and filters in the URL?",
          options: [
            "A link then reproduces the exact view, and the Back button works",
            "It makes the request to the server smaller",
            "React cannot store filters in useState",
          ],
          answer: 0,
          explanation:
            "The URL is the only piece of state a browser persists, shares and navigates. View state that matters belongs there.",
        },
      ],
    },
    {
      title: "Rendering strategies and performance",
      body: `React can produce HTML in several places, and the roadmap lists them because the choice changes everything downstream:

- **Client-side rendering** — the server sends an empty shell; the browser downloads, parses and runs the bundle before anything paints.
- **Server-side rendering** — HTML per request, then *hydration* to attach handlers. Fast first paint, and a hydration mismatch if the server and client render different output (a timestamp, \`Math.random()\`, \`localStorage\` read during render).
- **Static generation / ISR** — HTML built once, optionally revalidated on a schedule or on demand. The cheapest option for content that does not change per user.
- **Streaming and Server Components** — the server streams HTML as data resolves, and components that only read data never ship to the browser at all.

Performance work has an order. Measure first with the React DevTools Profiler and the browser's performance panel. Then: move state down so fewer components re-render, split bundles with \`lazy\` and \`Suspense\`, virtualise long lists, and use \`useTransition\` to keep typing responsive while a heavy list re-renders. \`memo\`, \`useMemo\` and \`useCallback\` are the last step, not the first — each one costs a comparison and a dependency array you must maintain.`,
      code: {
        language: "react",
        source: `import { memo, useState, useTransition } from "react";

const Row = memo(function Row({ label }) {
  // pretend this is expensive
  return <li style={{ padding: "2px 0" }}>{label}</li>;
});

const ALL = Array.from({ length: 300 }, (_, i) => "Topic " + (i + 1));

export default function App() {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(ALL);
  const [pending, startTransition] = useTransition();

  return (
    <div style={{ fontFamily: "system-ui", display: "grid", gap: 6 }}>
      <input
        value={query}
        placeholder="Type to filter 300 rows"
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          // the input stays responsive; the list catches up
          startTransition(() => {
            setShown(ALL.filter((t) => t.toLowerCase().includes(next.toLowerCase())));
          });
        }}
      />
      <p style={{ margin: 0, fontSize: 12, color: "#666" }}>
        {shown.length} rows {pending ? "· updating…" : ""}
      </p>
      <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 160, overflow: "auto" }}>
        {shown.slice(0, 40).map((label) => (
          <Row key={label} label={label} />
        ))}
      </ul>
    </div>
  );
}`,
      },
      questions: [
        {
          type: "mcq",
          prompt: "A server-rendered page shows one price, then briefly another after hydration. What is the likely cause?",
          options: [
            "The component renders a value that differs on server and client",
            "React re-fetched the HTML after hydrating",
            "The bundle is too large",
          ],
          answer: 0,
          explanation:
            "A hydration mismatch: \`Date.now()\`, \`Math.random()\` or a \`localStorage\` read during render produce different output on the two sides, so React discards the server markup.",
        },
      ],
    },
    {
      title: "TypeScript, validation, and tests",
      body: `TypeScript earns its keep in React at the boundaries: props, hook returns, and anything coming from the network.

\`\`\`tsx
type Status =
  | { kind: "loading" }
  | { kind: "ready"; data: Essay[] }
  | { kind: "error"; message: string };

function useEssays(): Status { /* ... */ }
\`\`\`

A discriminated union like \`Status\` makes impossible states unrepresentable: \`data\` exists only in the \`ready\` branch, so the compiler forces you to handle loading and error. Type the props of a component with a plain object type; type children as \`React.ReactNode\`.

Types do not validate JSON. The server can send anything, so validate at the edge with a schema — Zod, Valibot, or a hand-written parser — and let the parsed, typed value flow inward. \`as Essay[]\` is a promise, not a check.

For tests, aim at behaviour and keep the pyramid narrow at the top:

- **Vitest or Jest** for pure logic — reducers, formatters, hooks via \`renderHook\`.
- **React Testing Library** for components: render, then query the way a user would (by role, label, text) and assert on the result. If a test needs a DOM structure to pass, the component is coupled to its markup.
- **Playwright or Cypress** for the few flows that must work end to end: sign in, publish, pay.
- **MSW** to fake the network at the fetch level, so no component needs mocking.`,
      questions: [
        {
          type: "mcq",
          prompt: "A response is typed `as Essay[]`. What has actually been verified?",
          options: [
            "Nothing at runtime — the annotation only silences the compiler",
            "Every field is present and the right type",
            "The server validated the shape",
          ],
          answer: 0,
          explanation:
            "A type assertion is erased at build time. Only a runtime schema parse (Zod and friends) can catch a malformed response.",
        },
      ],
    },
    {
      title: "Pick a framework and ship",
      body: `Plain React is a view library: you still need routing, data loading, bundling and a server. The meta-frameworks exist to answer those, and the roadmap ends with them because that is where real apps live.

- **Next.js** — App Router with React Server Components, file-based routing, server actions, and per-route rendering (static, ISR, dynamic) in one project. The widest ecosystem and the default for full-stack React.
- **React Router framework mode / Remix** — loaders and actions per route, forms that work before JavaScript loads, and a strong story for progressive enhancement.
- **Astro** — HTML first, React only as interactive islands. The right pick when the site is mostly content.
- **Vite + React Router** — a pure SPA. Cheapest to host, worst first paint, and perfectly fine behind a login.

What changes when you adopt one: routes come from files, data loading moves out of effects into loaders or server components, and bundling becomes the framework's job. What does not change is everything in this guide — components, props, state, hooks, composition. Frameworks move *where* code runs; they do not replace the model.

Ship check: a production build passes, the first meaningful paint does not wait on JavaScript you do not need, and every route renders its loading and error states.`,
      questions: [
        {
          type: "mcq",
          prompt: "A mostly-static marketing site with one interactive pricing calculator is best served by:",
          options: [
            "Astro with a React island for the calculator",
            "A client-rendered Vite SPA for the whole site",
            "React Server Components for the calculator only, with everything else client-rendered",
          ],
          answer: 0,
          explanation:
            "Islands ship JavaScript only where interaction exists, so the content pages stay HTML and still hydrate the one widget that needs React.",
        },
      ],
    },
  ],
};

export const BUILT_IN_GUIDES: BuiltInGuide[] = [
  docker,
  aws,
  kafka,
  redis,
  jwt,
  pnpm,
  reactKickstart,
  reactRoadmap,
];
