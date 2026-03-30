import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

// ─── Helpers ──────────────────────────────────────────────────────────────────

const isoDatetime = z.iso.datetime();

const cursorSchema = isoDatetime.optional().openapi({
  description: 'dateCreated of the last item seen (ISO 8601). Used for cursor pagination.',
  example: '2026-03-12T09:04:30.912Z',
});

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

/**
 * rail_station — devuelto dentro de TrainPosition como departureStation / nextStation
 */
const TrainStationSchema = z
  .object({
    id:   z.string().openapi({ example: 'ST007' }),
    name: z.string().openapi({ example: 'Armilla' }),
  })
  .nullable()
  .openapi('TrainStation');

/**
 * job_train_position — relación 1-a-1 con DeviceSnapshot.
 * null cuando el snapshot no es de tipo TRAIN/POSITION.
 */
const TrainPositionSchema = z
  .object({
    id:                    z.string().uuid(),
    idSnapshot:            z.string(),
    idDepartureStation:    z.string().nullable().openapi({ example: 'ST007' }),
    idNextStation:         z.string().nullable().openapi({ example: 'ST001' }),
    minutesToNextStation:  z.number().nullable().openapi({ example: 2.09 }),
    latitude:              z.number().nullable().openapi({ example: 37.214 }),
    longitude:             z.number().nullable().openapi({ example: -3.601 }),
    departureStation:      TrainStationSchema,
    nextStation:           TrainStationSchema,
  })
  .nullable()
  .openapi('TrainPosition');

/**
 * cfg_device — configuración del dispositivo.
 */
const DeviceSchema = z
  .object({
    name:       z.string().openapi({ example: 'Tren 420' }),
    resource:   z.enum(['TRAIN', 'ELEVATOR']).openapi({ example: 'TRAIN' }),
    capability: z.enum(['POSITION', 'ELECTRICAL']).openapi({ example: 'POSITION' }),
    idExternal: z.string().openapi({ example: 'CMP420' }),
  })
  .openapi('Device');

/**
 * job_device_snapshot — snapshot genérico.
 * Los datos de posición viven en trainPosition (relación 1-a-1).
 */
export const DeviceSnapshotSchema = z
  .object({
    id:           z.string().uuid(),
    idDevice:     z.string().openapi({ example: '420' }),
    idBatch:      z.string().uuid(),
    resource:     z.enum(['TRAIN', 'ELEVATOR']),
    capability:   z.enum(['POSITION', 'ELECTRICAL']),
    status:       z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']),
    dateCreated:  z.string(),
    device:       DeviceSchema,
    trainPosition: TrainPositionSchema,
  })
  .openapi('DeviceSnapshot');

export const BatchSchema = z
  .object({
    id:                   z.string().uuid(),
    dateStart:            z.string(),
    dateEnd:              z.string().nullable(),
    nmDevicesDetected:    z.number().int().nullable().openapi({ example: 5 }),
    nmDevicesDeactivated: z.number().int().nullable().openapi({ example: 1 }),
    deStatus:             z.enum(['PENDING', 'SUCCESS', 'PARTIAL', 'ERROR']),
    deError:              z.string().nullable(),
    dateCreated:          z.string(),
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
      description: 'Snapshots grouped by idDevice.',
      example: {
        '301': [{ idDevice: '301', trainPosition: { latitude: 37.214, longitude: -3.601 } }],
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