# mw-train-api

Node.js + TypeScript REST API that exposes real-time train snapshot data ingested by `mw-train-ingestor-job`. Built with Express, Prisma and Zod, with automatic OpenAPI documentation and cursor-based pagination on all list endpoints.

---

## Quick start
```bash
cp .env.example .env
npm install
npx prisma generate
npx prisma db seed
npm run dev
```

Open in your browser:

- `http://localhost:20000/api/v1/docs` — Swagger UI
- `http://localhost:20000/api/v1/health` — health check

> `ENABLE_DATABASE=0` by default. The API starts without a database — data endpoints return `503` and `/api/v1/health` reports `db: disabled`. Set `ENABLE_DATABASE=1` and provide `DATABASE_URL` to connect to PostgreSQL.

---

## Environment variables

Copy the example file and fill in the values:
```bash
cp .env.example .env
```

| Variable          | Required               | Description                                                                                                           |
|-------------------|------------------------|-----------------------------------------------------------------------------------------------------------------------|
| `NODE_ENV`        | No                     | `development` or `production`. Default: `development`                                                                 |
| `PORT`            | No                     | HTTP server port. Default: `20000`                                                                                    |
| `ENABLE_DATABASE` | No                     | `1` enables PostgreSQL, `0` runs in mock mode. Default: `0`                                                           |
| `DATABASE_URL`    | If `ENABLE_DATABASE=1` | Full Prisma/PostgreSQL connection string, e.g. `postgresql://user:pass@host:5432/dbname?schema=myschema`              |

**Mock mode** (`ENABLE_DATABASE=0`): the server starts and all validation logic runs normally, but data endpoints return `503` and `/api/v1/health` reports `db: disabled`. Useful for local development without a database and for running smoke tests in CI.

> **Note:** If your password contains special characters (e.g. `#`), URL-encode them in `DATABASE_URL` — `#` becomes `%23`. Example: `postgresql://user:p%23ss@host:5432/db?schema=myschema`.

---

## Project structure
```
src/
├── api/
│   └── trains.router.ts      Route handlers — validates input, calls service, returns response
├── core/
│   ├── config.ts             Environment variables via env-var
│   ├── database.ts           Prisma singleton + startup validation
│   ├── logger.ts             Winston logger with getLogger(name)
│   └── swagger.ts            OpenAPI spec generated with zod-to-openapi
├── models/
│   └── train.schemas.ts      Zod schemas for query params, responses and OpenAPI types
├── services/
│   └── trains.service.ts     All Prisma queries — router never touches the DB directly
├── app.ts                    Express app factory (no listen — imported by tests)
└── index.ts                  Bootstrap: validates DB connection, starts server
prisma/
├── schema.prisma             Source of truth for the DB schema
├── prisma.config.ts          Prisma 7 config with pg adapter
└── seed.ts                   Idempotent seed (route and stations — required after prisma db reset)
tests/
└── smoke.test.ts             45 smoke tests covering all endpoints
```

---

## Database

### Stack

PostgreSQL accessed via **Prisma 7** using the native `pg` driver through `@prisma/adapter-pg`. The client is initialised once as a module-level singleton in `src/core/database.ts`:
```typescript
const pool    = new Pool({ connectionString: DATABASE_URL });
const adapter = new PrismaPg(pool);
export const prisma = new PrismaClient({ adapter });
```

`prisma` is `null` when `ENABLE_DATABASE=0`. All routes check this with `requireDb()` before calling the service layer.

### Schema overview

The data model is split across four tables:

| Table | Prisma model | Purpose |
|---|---|---|
| `cfg_device` | `Device` | Device registry — one row per physical train |
| `job_execution_batch` | `JobExecutionBatch` | One row per ingestor run with status and timing |
| `job_device_snapshot` | `DeviceSnapshot` | Generic snapshot per device per batch |
| `job_train_position` | `TrainPosition` | Position detail — 1-to-1 with `DeviceSnapshot` |
| `rail_station` | `TrainStation` | Station catalog seeded once |
| `rail_route` | `TrainRoute` | Route geometry (GeoJSON LineString) |

`DeviceSnapshot` stores the generic fields (`status`, `resource`, `capability`). `TrainPosition` stores all position-specific data (`latitude`, `longitude`, `minutesToNextStation`, `idDepartureStation`, `idNextStation`). This separation allows future device types (e.g. elevators) to attach their own detail table without touching the snapshot model.

### External database

The API connects to an external PostgreSQL instance — no database container is bundled with this service. Set `DATABASE_URL` in your `.env` to point at the remote host before starting the server or deploying via Docker. Ensure the remote host's firewall allows inbound connections on port `5432` from your server's IP.

### Migrations
```bash
# Generate client after schema changes
npx prisma generate

# Apply migrations in development
npx prisma migrate dev

# Apply migrations in production
npx prisma migrate deploy

# Seed route and stations (idempotent — must run after prisma db reset)
npx prisma db seed
```

The schema source of truth is `prisma/schema.prisma`. To generate the equivalent SQL for review:
```bash
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script > docs/schema.sql
```

> **Important:** Always run `npx prisma db seed` after a `prisma db reset`. The seed populates `rail_station` and `rail_route`, which are required for `TrainPosition` to resolve station relations correctly.

---

## Running the API

### Development
```bash
npm run dev
```

Starts the server with `tsx watch` — restarts automatically on file changes.

### Production
```bash
npm run build
npm start
```

### Docker

The Docker setup connects directly to an external PostgreSQL instance. No database service is included in the compose file.

`.env` for Docker:
```dotenv
NODE_ENV=production
PORT=20000
ENABLE_DATABASE=1
DATABASE_URL=postgresql://user:p%23ssword@10.x.x.x:5432/mydb?schema=myschema
```

Build and run manually:
```bash
docker build -t mw-train-api .
docker run --rm --env-file .env -p 20000:20000 mw-train-api
```

Or with Docker Compose:
```bash
docker compose up -d
```

`docker-compose.yml`:
```yaml
version: '3.8'

services:
  app:
    image: ghcr.io/joelingreen/mw-train-api:latest
    container_name: mw_train_api_app
    restart: unless-stopped
    ports:
      - "${PORT}:20000"
    environment:
      NODE_ENV:        ${NODE_ENV}
      PORT:            20000
      ENABLE_DATABASE: ${ENABLE_DATABASE}
      DATABASE_URL:    ${DATABASE_URL}
```

On startup, if `ENABLE_DATABASE=1` the container automatically runs `prisma migrate deploy` against the external database before starting the server.

---

## API reference

All endpoints are prefixed with `/api/v1`. Full interactive docs at `/api/v1/docs`.

### Response shape — DeviceSnapshot

All data endpoints return `DeviceSnapshot` objects with the following structure:

```jsonc
{
  "id": "uuid",
  "idDevice": "301",
  "idBatch": "uuid",
  "resource": "TRAIN",
  "capability": "POSITION",
  "status": "ACTIVE",
  "dateCreated": "2026-03-30T11:25:58.625Z",
  "device": {
    "name": "TREN # 301",
    "resource": "TRAIN",
    "capability": "POSITION",
    "idExternal": "301"
  },
  "trainPosition": {          // null if not a TRAIN/POSITION snapshot
    "id": "uuid",
    "idSnapshot": "uuid",
    "idDepartureStation": "ST026",
    "idNextStation": "ST007",
    "minutesToNextStation": 4.988,
    "latitude": 37.196,
    "longitude": -3.615,
    "departureStation": { "id": "ST026", "name": "Juncaril" },
    "nextStation":      { "id": "ST007", "name": "Armilla"  }
  }
}
```

---

### GET /api/v1/health

Readiness check for the API and database layer.

| `db` value    | Meaning                                             |
|---------------|-----------------------------------------------------|
| `connected`   | DB reachable — `SELECT 1` succeeded                 |
| `disabled`    | `ENABLE_DATABASE=0` — mock mode, intentionally off  |
| `unreachable` | DB configured but connection failed                 |

`200` with DB disabled:
```json
{ "status": "ok", "db": "disabled" }
```

`200` with DB connected:
```json
{ "status": "ok", "db": "connected" }
```

`503` with DB unreachable:
```json
{ "status": "error", "db": "unreachable" }
```

---

### GET /api/v1/trains

Returns the most recent snapshot per device from the last successful batch.

| Param          | Type            | Description                                                           |
|----------------|-----------------|-----------------------------------------------------------------------|
| `ids`          | `string`        | Comma-separated device IDs, e.g. `301,314`. Empty entries are ignored |
| `active`       | `true\|false`   | Filter by active status (`status = ACTIVE` or `status != ACTIVE`)     |
| `updatedSince` | ISO 8601        | Return only snapshots created after this datetime                     |
| `limit`        | integer (1–100) | Page size. Default: `50`                                              |
| `cursor`       | ISO 8601        | `dateCreated` of the last item seen — cursor pagination               |

`updatedSince` and `cursor` are merged: both filters apply at the same time without overwriting each other. Returns an empty list if there is no successful batch yet.

---

### GET /api/v1/trains/values

Fetches historical snapshots for multiple devices in a single request, avoiding N separate calls to `/trains/:id/history`.

| Param    | Type            | Description                                       |
|----------|-----------------|---------------------------------------------------|
| `ids`    | `string`        | **Required.** Comma-separated device IDs (max 50) |
| `from`   | ISO 8601        | Start of date range. Default: last 24 hours       |
| `to`     | ISO 8601        | End of date range. Default: now                   |
| `limit`  | integer (1–100) | Page size. Default: `50`                          |
| `cursor` | ISO 8601        | `dateCreated` of the last item seen               |

`from` must be before or equal to `to`, otherwise `400`.

**Response shape:**
```jsonc
{
  "count": 50,
  "nextCursor": "2026-03-12T10:42:03.357Z",
  "data": [],       // flat array ordered by dateCreated asc
  "grouped": {      // same page keyed by idDevice — O(1) access per device
    "301": [],
    "302": [],
    "314": []
  }
}
```

Both `data` and `grouped` represent the same page. `grouped` is built in memory from `data` with no extra DB query. Pagination is global across all requested devices — for strict per-device pagination use `GET /trains/:id/history`.

---

### GET /api/v1/trains/:id

Returns the active snapshot for a single device from the last successful batch. If the device is not present in the last batch, falls back to the most recent known active snapshot across all batches and includes `"_source": "last_known"` in the response.

Returns `404` if the device does not exist or has no active snapshot in any batch.

---

### GET /api/v1/trains/:id/history

Returns snapshots for a single device in a date range.

| Param    | Type            | Description                                 |
|----------|-----------------|---------------------------------------------|
| `from`   | ISO 8601        | Start of date range. Default: last 24 hours |
| `to`     | ISO 8601        | End of date range. Default: now             |
| `limit`  | integer (1–100) | Page size. Default: `50`                    |
| `cursor` | ISO 8601        | `dateCreated` of the last item seen         |

`from` must be before or equal to `to`, otherwise `400`.

Returns `404` only if the device ID does not exist in `cfg_device`. If the device exists but has no snapshots in the requested window, the response is `200` with `count: 0` and `data: []`.

---

### GET /api/v1/trains/:id/values

Alias of `GET /api/v1/trains/:id/history`. Identical params and response shape.

---

### GET /api/v1/batches

Returns job execution history ordered by `dateStart` descending.

| Param   | Type            | Description              |
|---------|-----------------|--------------------------|
| `limit` | integer (1–100) | Page size. Default: `20` |

---

## Error reference

| Status | Condition                                                                                                                        |
|--------|----------------------------------------------------------------------------------------------------------------------------------|
| `400`  | Invalid query param, invalid date, non-numeric limit, `from > to`, empty `ids`, or more than 50 IDs in `/trains/values`         |
| `404`  | Device not found in `/trains/:id`, or nonexistent device in `/trains/:id/history` or `/trains/:id/values`                       |
| `503`  | Database disabled for data endpoints, or DB unreachable in `/api/v1/health`                                                     |
| `500`  | Unexpected server error                                                                                                          |

---

## Testing

Smoke tests covering all endpoints via Supertest — no server port opened, no scheduler started.
```bash
# Mock mode — no database required (data endpoints assert 503)
npm test

# With a real database (data endpoints assert 200 and validate response body)
ENABLE_DATABASE=1 npm test
```

| Suite                             | Tests  | What is verified                                                                                    |
|-----------------------------------|--------|-----------------------------------------------------------------------------------------------------|
| `GET /api/v1/health`              | 3      | `status: ok`, valid `db` field, `db: disabled` in mock mode                                         |
| `GET /api/v1/trains`              | 8      | Happy path, `400` on invalid params, `ids` filter, `active` filter, pagination, combined cursor      |
| `GET /api/v1/trains/values`       | 10     | Happy path, dual `data`/`grouped` shape, all `400` cases, date range, single id, id sanitisation    |
| `GET /api/v1/trains/:id`          | 3      | `404` for unknown device, required snapshot fields, `503` in mock mode                               |
| `GET /api/v1/trains/:id/history`  | 9      | Happy path, `404` for unknown device, all `400` cases, pagination, range + pagination, device fields |
| `GET /api/v1/trains/:id/values`   | 8      | Same coverage as `/history` — alias endpoint                                                        |
| `GET /api/v1/batches`             | 3      | Happy path, custom `limit`, `400` on invalid `limit`                                                |
| `GET /api/v1/docs.json`           | 1      | OpenAPI spec has `openapi`, `info`, `paths`                                                         |
| **Total**                         | **45** |                                                                                                     |

The same test file works in CI without a database and in development with a real one — the `DB_ENABLED` flag bifurcates expectations automatically.

---

## Quick curl tests
```bash
curl http://localhost:20000/api/v1/health
curl http://localhost:20000/api/v1/trains
curl "http://localhost:20000/api/v1/trains?ids=301,314&active=true"
curl "http://localhost:20000/api/v1/trains?active=false"
curl "http://localhost:20000/api/v1/trains?limit=1"
curl http://localhost:20000/api/v1/trains/301
curl "http://localhost:20000/api/v1/trains/301/history?from=2026-03-30T00:00:00Z&to=2026-03-30T23:59:59Z"
curl "http://localhost:20000/api/v1/trains/301/history?limit=5"
curl "http://localhost:20000/api/v1/trains/301/values?from=2026-03-30T00:00:00Z&to=2026-03-30T23:59:59Z"
curl "http://localhost:20000/api/v1/trains/values?ids=301,308,314&from=2026-03-30T00:00:00Z&to=2026-03-30T23:59:59Z"
curl "http://localhost:20000/api/v1/batches?limit=5"
```

---

## Troubleshooting

**`Cannot find module '@prisma/client'` or Prisma type errors**
Run `npx prisma generate` after every schema change or fresh `npm install`.

**`ENABLE_DATABASE=1` but the server exits immediately with a DB error**
Check that `DATABASE_URL` is reachable. Verify credentials, host, and port. If the password contains special characters like `#`, URL-encode them (e.g. `#` → `%23`). Use `ENABLE_DATABASE=0` to start without a database.

**`npm run dev` exits before serving the API**
With `ENABLE_DATABASE=1`, startup validates the DB connection. If unreachable, the process exits before opening the port. Fix connectivity first or switch to mock mode.

**Docker container cannot reach the external database**
Ensure the remote PostgreSQL host allows inbound connections on port `5432` from the Docker host's IP. Check firewall rules (ufw, iptables, cloud security groups) on the database VPS.

**Jest hangs after tests finish**
Add `forceExit: true` to `jest.config.js` — caused by the Prisma connection pool staying open after the suite completes.

**Stations or routes missing after `prisma db reset`**
Run `npx prisma db seed` — the reset wipes all data including the station and route catalog. Without the seed, `TrainPosition` relations to `TrainStation` will be `null`.

---

## Relation to mw-train-ingestor-job

This repo contains only the **read API**. It shares the same PostgreSQL database and Prisma schema as `mw-train-ingestor-job`, which is responsible for fetching data from the external train API, calculating positions with Turf.js and writing snapshots to the database following the flow: upsert `Device` → create `JobExecutionBatch` → store `JobRawData` → create `DeviceSnapshot` → persist `TrainPosition` linked to the snapshot. Neither repo depends on the other at runtime — they communicate only through the shared database.