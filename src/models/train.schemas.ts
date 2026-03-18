import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** ISO 8601 datetime — rejects invalid strings before Prisma sees them */
const isoDatetime = z.iso.datetime();

/** Cursor must be a valid ISO datetime string */
const cursorSchema = isoDatetime.optional().openapi({
  description: 'dateCreated of the last item seen (ISO 8601). Used for cursor pagination.',
  example: '2026-03-12T09:04:30.912Z',
});

/** Sanitise a comma-separated IDs string: trim + remove empty entries */
const sanitiseIds = (val: string): string[] =>
  val.split(',').map((s) => s.trim()).filter(Boolean);

// ─── Params ───────────────────────────────────────────────────────────────────

export const DeviceIdParamSchema = z.object({
  id: z.string().min(1).openapi({ example: '420', description: 'Device ID' }),
});

// ─── Query schemas ────────────────────────────────────────────────────────────

export const TrainsQuerySchema = z
  .object({
    ids: z
      .string()
      .optional()
      .transform((val) => (val ? sanitiseIds(val) : undefined))
      .openapi({ example: '301,302,314', description: 'Comma-separated device IDs' }),
    active:       z.enum(['true', 'false']).optional().openapi({ example: 'true' }),
    updatedSince: isoDatetime.optional().openapi({ example: '2026-03-12T00:00:00Z' }),
    limit:        z.coerce.number().int().min(1).max(100).default(50).openapi({ example: 50 }),
    cursor:       cursorSchema,
  })
  .openapi('TrainsQuery');

export const HistoryQuerySchema = z
  .object({
    from:   isoDatetime.optional().openapi({ example: '2026-03-02T00:00:00Z' }),
    to:     isoDatetime.optional().openapi({ example: '2026-03-02T23:59:59Z' }),
    limit:  z.coerce.number().int().min(1).max(100).default(50).openapi({ example: 50 }),
    cursor: cursorSchema,
  })
  .refine(
    ({ from, to }) => !(from && to) || new Date(from) <= new Date(to),
    { message: '`from` must be before or equal to `to`', path: ['from'] },
  );

export const BatchesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20).openapi({ example: 20 }),
});

export const ValuesQuerySchema = z
  .object({
    ids: z
      .string()
      .transform(sanitiseIds)
      .refine((arr) => arr.length > 0,   { message: 'ids must not be empty' })
      .refine((arr) => arr.length <= 50, { message: 'ids must not exceed 50 devices' })
      .openapi({
        example: '301,302,314',
        description: 'Comma-separated device IDs (required, max 50)',
      }),
    from:   isoDatetime.optional().openapi({ example: '2026-03-12T00:00:00Z' }),
    to:     isoDatetime.optional().openapi({ example: '2026-03-12T23:59:59Z' }),
    limit:  z.coerce.number().int().min(1).max(100).default(50).openapi({ example: 50 }),
    cursor: cursorSchema,
  })
  .refine(
    ({ from, to }) => !(from && to) || new Date(from) <= new Date(to),
    { message: '`from` must be before or equal to `to`', path: ['from'] },
  )
  .openapi('ValuesQuery');

// ─── Shared ───────────────────────────────────────────────────────────────────

const StationSchema = z
  .object({ deName: z.string().openapi({ example: 'Juncaril' }) })
  .nullable()
  .openapi('Station');

const DeviceSchema = z
  .object({
    deName:       z.string().nullable().openapi({ example: 'Tren 420' }),
    deType:       z.enum(['TRAIN', 'BUS', 'SENSOR']).openapi({ example: 'TRAIN' }),
    deStatus:     z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']),
    deExternalId: z.string().openapi({ example: 'CMP420' }),
  })
  .openapi('Device');

export const DeviceSnapshotSchema = z
  .object({
    id:                     z.string().uuid(),
    idDevice:               z.string().openapi({ example: '420' }),
    idBatch:                z.string().uuid(),
    idDepartureStation:     z.string().nullable().openapi({ example: 'STN0001' }),
    idNextStation:          z.string().nullable().openapi({ example: 'STN0002' }),
    deStatus:               z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']),
    nmMinutesToNextStation: z.number().nullable().openapi({ example: 2.09 }),
    nmLat:                  z.number().nullable().openapi({ example: 37.214 }),
    nmLng:                  z.number().nullable().openapi({ example: -3.601 }),
    flActive:               z.boolean(),
    dateCreated:            z.string(),
    device:                 DeviceSchema,
    departureStation:       StationSchema,
    nextStation:            StationSchema,
  })
  .openapi('DeviceSnapshot');

export const BatchSchema = z
  .object({
    id:                z.string().uuid(),
    dateStart:         z.string(),
    dateEnd:           z.string().nullable(),
    nmDevicesDetected: z.number().int().nullable().openapi({ example: 5 }),
    deStatus:          z.enum(['PENDING', 'SUCCESS', 'PARTIAL', 'ERROR']),
    deError:           z.string().nullable(),
    dateCreated:       z.string(),
  })
  .openapi('Batch');

// ─── Responses ────────────────────────────────────────────────────────────────

export const HealthResponseSchema = z
  .object({
    status: z.enum(['ok', 'error']).openapi({ example: 'ok' }),
    db:     z.enum(['connected', 'disabled', 'unreachable']).openapi({ example: 'connected' }),
    error:  z.string().optional().openapi({ example: 'connect ECONNREFUSED 127.0.0.1:5432' }),
  })
  .openapi('HealthResponse');

export const ErrorResponseSchema = z
  .object({ error: z.string().openapi({ example: 'Internal server error.' }) })
  .openapi('ErrorResponse');

export const SnapshotListResponseSchema = z
  .object({
    count:      z.number().int().openapi({ example: 5 }),
    data:       z.array(DeviceSnapshotSchema),
    nextCursor: z.string().nullable().openapi({ example: '2026-03-12T09:04:30.912Z' }),
  })
  .openapi('SnapshotListResponse');

export const SnapshotHistoryResponseSchema = z
  .object({
    count:      z.number().int().openapi({ example: 48 }),
    data:       z.array(DeviceSnapshotSchema),
    nextCursor: z.string().nullable().openapi({ example: '2026-03-12T09:04:30.912Z' }),
  })
  .openapi('SnapshotHistoryResponse');

export const ValuesHistoryResponseSchema = z
  .object({
    count: z.number().int().openapi({
      example: 30,
      description: 'Number of snapshots in the current page.',
    }),
    nextCursor: z.string().nullable().openapi({
      example: '2026-03-12T09:04:30.912Z',
      description: 'Cursor for the next page. null if no more results.',
    }),
    data: z.array(DeviceSnapshotSchema).openapi({
      description: 'Flat array of snapshots ordered by dateCreated asc.',
    }),
    grouped: z.record(z.string(), z.array(DeviceSnapshotSchema)).openapi({
      description:
        'Snapshots grouped by idDevice. Each key is an idDevice; value is its ordered snapshot array.',
      example: {
        '301': [{ idDevice: '301', nmLat: 37.214, nmLng: -3.601 }],
        '302': [{ idDevice: '302', nmLat: 37.220, nmLng: -3.598 }],
      },
    }),
  })
  .openapi('ValuesHistoryResponse');

export const BatchListResponseSchema = z
  .object({
    count: z.number().int().openapi({ example: 20 }),
    data:  z.array(BatchSchema),
  })
  .openapi('BatchListResponse');