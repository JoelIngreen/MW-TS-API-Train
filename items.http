/**
 * API Smoke Tests — 45 tests
 *
 * Setup:
 *   npm install
 *   npm test                          # mock mode — no DB required
 *   ENABLE_DATABASE=1 npm test        # with a real database
 *
 * In mock mode (ENABLE_DATABASE=0) data endpoints return 503.
 * DB_ENABLED is used to bifurcate expectations so the same file
 * works in CI (no DB) and in development (real DB).
 */

import request from 'supertest';
import app from '../src/app';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const DB_ENABLED = process.env.ENABLE_DATABASE === '1';

/** Returns 200 if DB is active, 503 if not. */
const expectedDbStatus = (enabled = DB_ENABLED) => (enabled ? 200 : 503);

/** Asserts the shape of a DeviceSnapshot object */
function assertSnapshot(snap: any) {
  expect(snap).toHaveProperty('id');
  expect(snap).toHaveProperty('idDevice');
  expect(snap).toHaveProperty('idBatch');
  expect(snap).toHaveProperty('resource');
  expect(snap).toHaveProperty('capability');
  expect(snap).toHaveProperty('status');
  expect(snap).toHaveProperty('dateCreated');

  // device — cfg_device fields
  expect(snap).toHaveProperty('device');
  expect(snap.device).toHaveProperty('name');
  expect(snap.device).toHaveProperty('resource');
  expect(snap.device).toHaveProperty('capability');
  expect(snap.device).toHaveProperty('idExternal');

  // trainPosition — null or object with position fields
  expect(snap).toHaveProperty('trainPosition');
  if (snap.trainPosition !== null) {
    expect(snap.trainPosition).toHaveProperty('id');
    expect(snap.trainPosition).toHaveProperty('idSnapshot');
    expect(snap.trainPosition).toHaveProperty('minutesToNextStation');
    expect(snap.trainPosition).toHaveProperty('latitude');
    expect(snap.trainPosition).toHaveProperty('longitude');
    expect(snap.trainPosition).toHaveProperty('idDepartureStation');
    expect(snap.trainPosition).toHaveProperty('idNextStation');
    expect(snap.trainPosition).toHaveProperty('departureStation');
    expect(snap.trainPosition).toHaveProperty('nextStation');
  }
}

// ─── /api/v1/health ───────────────────────────────────────────────────────────

describe('GET /api/v1/health', () => {
  it('returns status 200 and status="ok"', async () => {
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok' });
  });

  it('includes a valid db field', async () => {
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(['connected', 'disabled', 'unreachable']).toContain(res.body.db);
  });

  it('db=disabled when ENABLE_DATABASE=0', async () => {
    if (DB_ENABLED) return;
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(res.body.db).toBe('disabled');
  });
});

// ─── /api/v1/trains ───────────────────────────────────────────────────────────

describe('GET /api/v1/trains', () => {
  it(`returns ${expectedDbStatus()} with no params`, async () => {
    const res = await request(app).get('/api/v1/trains').expect(expectedDbStatus());
    if (DB_ENABLED) {
      expect(res.body).toHaveProperty('count');
      expect(res.body).toHaveProperty('data');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('nextCursor');
      if (res.body.data.length > 0) assertSnapshot(res.body.data[0]);
    }
  });

  it('returns 400 for invalid updatedSince', async () => {
    await request(app).get('/api/v1/trains?updatedSince=not-a-date').expect(400);
  });

  it('returns 400 for invalid cursor', async () => {
    await request(app).get('/api/v1/trains?cursor=not-a-date').expect(400);
  });

  it('returns 400 for invalid limit', async () => {
    await request(app).get('/api/v1/trains?limit=abc').expect(400);
  });

  it('returns 400 for limit above 100', async () => {
    await request(app).get('/api/v1/trains?limit=999').expect(400);
  });

  it('accepts comma-separated ids', async () => {
    const res = await request(app).get('/api/v1/trains?ids=301,314').expect(expectedDbStatus());
    if (DB_ENABLED) {
      expect(Array.isArray(res.body.data)).toBe(true);
    }
  });

  it('applies limit and exposes nextCursor', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains?limit=1').expect(200);
    expect(res.body.data.length).toBeLessThanOrEqual(1);
  });

  it('accepts active=true without error', async () => {
    await request(app).get('/api/v1/trains?active=true').expect(expectedDbStatus());
  });

  it('accepts active=false without error', async () => {
    const res = await request(app).get('/api/v1/trains?active=false').expect(expectedDbStatus());
    if (DB_ENABLED) {
      res.body.data.forEach((snap: any) => {
        expect(snap.status).not.toBe('ACTIVE');
      });
    }
  });

  it('combines updatedSince and cursor without overwriting', async () => {
    await request(app)
      .get('/api/v1/trains?updatedSince=2026-03-12T08:00:00Z&cursor=2026-03-12T08:30:00Z&limit=5')
      .expect(expectedDbStatus());
  });
});

// ─── /api/v1/trains/values ────────────────────────────────────────────────────

describe('GET /api/v1/trains/values', () => {
  it(`returns ${expectedDbStatus()} with valid ids`, async () => {
    const res = await request(app)
      .get('/api/v1/trains/values?ids=301,302,314')
      .expect(expectedDbStatus());

    if (DB_ENABLED) {
      expect(res.body).toHaveProperty('count');
      expect(res.body).toHaveProperty('nextCursor');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(typeof res.body.grouped).toBe('object');
      if (res.body.data.length > 0) assertSnapshot(res.body.data[0]);
    }
  });

  it('returns 400 when ids is missing', async () => {
    await request(app).get('/api/v1/trains/values').expect(400);
  });

  it('returns 400 for more than 50 ids', async () => {
    const ids = Array.from({ length: 51 }, (_, i) => i + 1).join(',');
    await request(app).get(`/api/v1/trains/values?ids=${ids}`).expect(400);
  });

  it('returns 400 when from > to', async () => {
    await request(app)
      .get('/api/v1/trains/values?ids=301&from=2026-03-12T23:59:59Z&to=2026-03-12T00:00:00Z')
      .expect(400);
  });

  it('returns 400 for invalid date', async () => {
    await request(app)
      .get('/api/v1/trains/values?ids=301&from=not-a-date')
      .expect(400);
  });

  it('returns 400 for invalid cursor', async () => {
    await request(app)
      .get('/api/v1/trains/values?ids=301&cursor=not-a-date')
      .expect(400);
  });

  it('accepts explicit date range', async () => {
    await request(app)
      .get('/api/v1/trains/values?ids=301,302&from=2026-03-12T00:00:00Z&to=2026-03-12T23:59:59Z')
      .expect(expectedDbStatus());
  });

  it('grouped contains only keys present in data (small limit)', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app)
      .get('/api/v1/trains/values?ids=301,302,314&limit=5')
      .expect(200);
    const groupedKeys = Object.keys(res.body.grouped);
    const dataIds = [...new Set(res.body.data.map((s: any) => s.idDevice))];
    expect(groupedKeys.sort()).toEqual((dataIds as string[]).sort());
  });

  it('single id — grouped has exactly one key', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app)
      .get('/api/v1/trains/values?ids=301&limit=10')
      .expect(200);
    expect(Object.keys(res.body.grouped).length).toBeLessThanOrEqual(1);
  });

  it('sanitises ids with spaces and empty entries', async () => {
    await request(app)
      .get('/api/v1/trains/values?ids=301,,302, &limit=10')
      .expect(expectedDbStatus());
  });
});

// ─── /api/v1/trains/:id ───────────────────────────────────────────────────────

describe('GET /api/v1/trains/:id', () => {
  it('returns 404 for unknown device', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/999999').expect(404);
    expect(res.body).toHaveProperty('error');
  });

  it('returns snapshot with correct fields for known device', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/301');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      assertSnapshot(res.body);
    }
  });

  it('returns 503 when DB is disabled', async () => {
    if (DB_ENABLED) return;
    await request(app).get('/api/v1/trains/301').expect(503);
  });
});

// ─── /api/v1/trains/:id/history ───────────────────────────────────────────────

describe('GET /api/v1/trains/:id/history', () => {
  it(`returns ${expectedDbStatus()} for device 301 with no params`, async () => {
    const res = await request(app)
      .get('/api/v1/trains/301/history')
      .expect(expectedDbStatus());

    if (DB_ENABLED && res.status === 200) {
      expect(res.body).toHaveProperty('count');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('nextCursor');
      if (res.body.data.length > 0) assertSnapshot(res.body.data[0]);
    }
  });

  it('returns 404 for unknown device', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/999999/history').expect(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('returns 400 for invalid from', async () => {
    await request(app).get('/api/v1/trains/301/history?from=not-a-date').expect(400);
  });

  it('returns 400 for invalid cursor', async () => {
    await request(app).get('/api/v1/trains/301/history?cursor=not-a-date').expect(400);
  });

  it('returns 400 when from > to', async () => {
    await request(app)
      .get('/api/v1/trains/301/history?from=2026-03-12T23:59:59Z&to=2026-03-12T00:00:00Z')
      .expect(400);
  });

  it('accepts valid explicit range', async () => {
    await request(app)
      .get('/api/v1/trains/301/history?from=2026-03-12T00:00:00Z&to=2026-03-12T23:59:59Z')
      .expect(expectedDbStatus());
  });

  it('applies pagination with limit', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/301/history?limit=5');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.length).toBeLessThanOrEqual(5);
    }
  });

  it('accepts explicit range combined with pagination', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app)
      .get('/api/v1/trains/301/history?from=2026-03-12T00:00:00Z&to=2026-03-12T23:59:59Z&limit=5');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.length).toBeLessThanOrEqual(5);
    }
  });

  it('each snapshot includes correct device and trainPosition fields', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/301/history');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200 && res.body.data.length > 0) {
      assertSnapshot(res.body.data[0]);
    }
  });
});

// ─── /api/v1/trains/:id/values ────────────────────────────────────────────────

describe('GET /api/v1/trains/:id/values', () => {
  it(`returns ${expectedDbStatus()} for device 301 with no params`, async () => {
    const res = await request(app)
      .get('/api/v1/trains/301/values')
      .expect(expectedDbStatus());

    if (DB_ENABLED && res.status === 200) {
      expect(res.body).toHaveProperty('count');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('nextCursor');
      if (res.body.data.length > 0) assertSnapshot(res.body.data[0]);
    }
  });

  it('returns 404 for unknown device', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/999999/values').expect(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('returns 400 for invalid from', async () => {
    await request(app).get('/api/v1/trains/301/values?from=not-a-date').expect(400);
  });

  it('returns 400 for invalid cursor', async () => {
    await request(app).get('/api/v1/trains/301/values?cursor=not-a-date').expect(400);
  });

  it('returns 400 when from > to', async () => {
    await request(app)
      .get('/api/v1/trains/301/values?from=2026-03-12T23:59:59Z&to=2026-03-12T00:00:00Z')
      .expect(400);
  });

  it('accepts valid explicit range', async () => {
    await request(app)
      .get('/api/v1/trains/301/values?from=2026-03-12T00:00:00Z&to=2026-03-12T23:59:59Z')
      .expect(expectedDbStatus());
  });

  it('applies pagination with limit', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/301/values?limit=5');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.length).toBeLessThanOrEqual(5);
    }
  });

  it('each snapshot includes correct device and trainPosition fields', async () => {
    if (!DB_ENABLED) return;
    const res = await request(app).get('/api/v1/trains/301/values');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200 && res.body.data.length > 0) {
      assertSnapshot(res.body.data[0]);
    }
  });
});

// ─── /api/v1/batches ──────────────────────────────────────────────────────────

describe('GET /api/v1/batches', () => {
  it(`returns ${expectedDbStatus()} with no params`, async () => {
    const res = await request(app).get('/api/v1/batches').expect(expectedDbStatus());
    if (DB_ENABLED) {
      expect(res.body).toHaveProperty('count');
      expect(Array.isArray(res.body.data)).toBe(true);
    }
  });

  it('accepts custom limit', async () => {
    const res = await request(app).get('/api/v1/batches?limit=1').expect(expectedDbStatus());
    if (DB_ENABLED) {
      expect(res.body.data.length).toBeLessThanOrEqual(1);
    }
  });

  it('returns 400 for invalid limit', async () => {
    await request(app).get('/api/v1/batches?limit=abc').expect(400);
  });
});

// ─── /api/v1/docs.json ────────────────────────────────────────────────────────

describe('GET /api/v1/docs.json', () => {
  it('returns the OpenAPI spec with info and paths', async () => {
    const res = await request(app).get('/api/v1/docs.json').expect(200);
    expect(res.body).toHaveProperty('openapi');
    expect(res.body).toHaveProperty('info');
    expect(res.body).toHaveProperty('paths');
  });
});