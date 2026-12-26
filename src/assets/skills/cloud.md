---
name: cloud
description: Container and cloud infrastructure standards. Load in Phase CODE when touching a Dockerfile, compose or Kubernetes manifests, IAM, or cloud config.
---

# Cloud & Containers: Infrastructure Standards

<ruleset name="Cloud & Container Standards">

## Cloud Architecture

### Managed Services

- Prefer PaaS/SaaS (AWS RDS, Vercel, Azure SQL) over self-hosted VMs
- Leverage platform auto-scaling; use serverless and managed DBs to reduce ops overhead

### Least Privilege (IAM)

- Restrict service accounts/roles to minimum required permissions
- Separate accounts and IAM roles per environment (Prod/Staging/Dev); never share credentials across envs
- Secrets live in AWS Secrets Manager, GCP Secret Manager, or Vault, which hands them to the process at runtime. No file holds a value in plain text, committed or not (a manifest, a compose file, a systemd unit); `.env` in local development is the one exception

### Config Fail-Fast

- Config schema + abstract naming + an optional `.env.example` with no value: see `security.md`, **Abstract Env Naming** and **Env Template** (SSOT).
- Ship logs to central sink (CloudWatch, Datadog, GCP Logging); never rely on local disk in cloud.
- Health + RED + structured logging rules: see `observability.md`.

## Container Standards

### Multi-Stage Builds

- Slim base images (Alpine/Distroless) for final runtime
- `npm install`/`dotnet build` in separate build stage

```dockerfile
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine AS runner
WORKDIR /app
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
USER node
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/index.js"]
```

- A `.dockerignore` keeps `node_modules`, `.git` and `.env` out of the build
- An app bundled into one file needs no `node_modules` in the last stage

### Security & Privileges

- Never run containers as root; `USER node` (or `USER app`) before CMD
- Mount volumes read-only when possible

### Health Checks

- Every container declares a `HEALTHCHECK`; orchestrators use it for routing/restart. The Dockerfile above carries one; it calls a route that checks the app itself

### Env Var Injection

- Never bake secrets into images; images must be env-agnostic
- `ARG` for build-time; runtime env vars for config, and for a secret only when the secret manager injects it; never `ENV` for secrets
- No defaults for secret values in Dockerfile; `.env` for local dev only

### Resource Limits

- Always set memory/CPU limits in production (compose, K8s, ECS)
- Start conservative; tune upward with data
- OOMKilled = investigate, don't silently restart

```yaml
services:
  api:
    deploy:
      resources:
        limits: { memory: 512m, cpus: "0.5" }
        reservations: { memory: 256m, cpus: "0.25" }
```

</ruleset>
