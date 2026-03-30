import { prisma } from '../core/database';
import { getLogger } from '../core/logger';

const log = getLogger('trains.service');

// ─── Types ────────────────────────────────────────────────────────────────────

const SNAPSHOT_INCLUDE = {
  device: {
    select: { name: true, resource: true, capability: true, idExternal: true },
  },
  trainPosition: {
    include: {
      departureStation: { select: { id: true, name: true } },
      nextStation:      { select: { id: true, name: true } },
    },
  },
} as const;

export interface TrainsQuery {
  ids?:          string[];
  active?:       'true' | 'false';
  updatedSince?: string;
  limit:         number;
  cursor?:       string;
}

export interface RangeQuery {
  from?:   string;
  to?:     string;
  limit:   number;
  cursor?: string;
}

export interface ValuesQuery extends RangeQuery {
  ids: string[];
}

// ─── Health ───────────────────────────────────────────────────────────────────

export async function checkDbConnection(): Promise<'connected' | 'disabled' | 'unreachable'> {
  if (!prisma) return 'disabled';

  try {
    await prisma.$queryRaw`SELECT 1`;
    return 'connected';
  } catch (err: any) {
    log.error(`DB health check failed: ${err.message}`);
    return 'unreachable';
  }
}

// ─── GET /trains ──────────────────────────────────────────────────────────────

export async function getActiveSnapshots(query: TrainsQuery) {
  const { ids, active, updatedSince, limit, cursor } = query;

  const lastBatch = await prisma!.jobExecutionBatch.findFirst({
    where:   { deStatus: 'SUCCESS' },
    orderBy: { dateStart: 'desc' },
  });

  if (!lastBatch) {
    return { count: 0, data: [], nextCursor: null };
  }

  const dateCreatedFilter: Record<string, Date> = {};
  if (updatedSince) dateCreatedFilter.gte = new Date(updatedSince);
  if (cursor)       dateCreatedFilter.gt  = new Date(cursor);

  const where: any = {
    idBatch: lastBatch.id,
    ...(ids                                   && { idDevice:    { in: ids } }),
    ...(active !== undefined                  && { status:      active === 'true' ? 'ACTIVE' : { not: 'ACTIVE' } }),
    ...(Object.keys(dateCreatedFilter).length && { dateCreated: dateCreatedFilter }),
  };

  const snapshots = await prisma!.deviceSnapshot.findMany({
    where,
    include: SNAPSHOT_INCLUDE,
    orderBy: { dateCreated: 'asc' },
    take:    limit + 1,
  });

  const hasMore    = snapshots.length > limit;
  const data       = hasMore ? snapshots.slice(0, limit) : snapshots;
  const nextCursor = hasMore ? data.at(-1)!.dateCreated.toISOString() : null;

  return { count: data.length, data, nextCursor };
}

// ─── GET /trains/values ───────────────────────────────────────────────────────

export async function getSnapshotsByIds(query: ValuesQuery) {
  const { ids, from, to, limit, cursor } = query;

  const dateInit = from ? new Date(from) : new Date(Date.now() - 86_400_000);
  const dateEnd  = to   ? new Date(to)   : new Date();

  const dateCreatedFilter: Record<string, Date> = {
    gte: dateInit,
    lte: dateEnd,
  };
  if (cursor) dateCreatedFilter.gt = new Date(cursor);

  const rows = await prisma!.deviceSnapshot.findMany({
    where: {
      idDevice:    { in: ids },
      dateCreated: dateCreatedFilter,
    },
    include: SNAPSHOT_INCLUDE,
    orderBy: { dateCreated: 'asc' },
    take:    limit + 1,
  });

  const hasMore    = rows.length > limit;
  const data       = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? data.at(-1)!.dateCreated.toISOString() : null;

  const grouped = data.reduce<Record<string, typeof data>>((acc, snapshot) => {
    const key = snapshot.idDevice;
    if (!acc[key]) acc[key] = [];
    acc[key].push(snapshot);
    return acc;
  }, {});

  return { count: data.length, nextCursor, data, grouped };
}

// ─── GET /trains/:id ──────────────────────────────────────────────────────────

export async function getSnapshotById(idDevice: string) {
  const lastBatch = await prisma!.jobExecutionBatch.findFirst({
    where:   { deStatus: 'SUCCESS' },
    orderBy: { dateStart: 'desc' },
  });

  if (!lastBatch) return null;

  // Busca en el último batch con status ACTIVE
  const snapshot = await prisma!.deviceSnapshot.findFirst({
    where:   { idDevice, idBatch: lastBatch.id, status: 'ACTIVE' },
    include: SNAPSHOT_INCLUDE,
  });

  if (snapshot) return { ...snapshot, _source: 'live' };

  // Si no está en el último batch, busca el más reciente conocido
  const lastKnown = await prisma!.deviceSnapshot.findFirst({
    where:   { idDevice, status: 'ACTIVE' },
    include: SNAPSHOT_INCLUDE,
    orderBy: { dateCreated: 'desc' },
  });

  if (!lastKnown) return null;

  return { ...lastKnown, _source: 'last_known' };
}

// ─── GET /trains/:id/history ──────────────────────────────────────────────────

export async function deviceExists(idDevice: string): Promise<boolean> {
  const row = await prisma!.device.findUnique({
    where:  { id: idDevice },
    select: { id: true },
  });
  return row !== null;
}

export async function getSnapshotHistory(idDevice: string, query: RangeQuery) {
  const { from, to, limit, cursor } = query;

  const dateInit = from ? new Date(from) : new Date(Date.now() - 86_400_000);
  const dateEnd  = to   ? new Date(to)   : new Date();

  const dateCreatedFilter: Record<string, Date> = {
    gte: dateInit,
    lte: dateEnd,
  };
  if (cursor) dateCreatedFilter.gt = new Date(cursor);

  const rows = await prisma!.deviceSnapshot.findMany({
    where:   { idDevice, dateCreated: dateCreatedFilter },
    include: SNAPSHOT_INCLUDE,
    orderBy: { dateCreated: 'asc' },
    take:    limit + 1,
  });

  const hasMore    = rows.length > limit;
  const data       = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? data.at(-1)!.dateCreated.toISOString() : null;

  return { count: data.length, data, nextCursor };
}

// ─── GET /batches ─────────────────────────────────────────────────────────────

export async function getBatches(limit: number) {
  const batches = await prisma!.jobExecutionBatch.findMany({
    orderBy: { dateStart: 'desc' },
    take:    limit,
  });
  return { count: batches.length, data: batches };
}