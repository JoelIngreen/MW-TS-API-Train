import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { envs } from './config';
import {
  BatchesQuerySchema,
  BatchListResponseSchema,
  DeviceIdParamSchema,
  DeviceSnapshotSchema,
  ErrorResponseSchema,
  HealthResponseSchema,
  HistoryQuerySchema,
  SnapshotHistoryResponseSchema,
  SnapshotListResponseSchema,
  TrainsQuerySchema,
  ValuesQuerySchema,
  ValuesHistoryResponseSchema,
} from '../models/train.schemas';

const registry = new OpenAPIRegistry();

// ─── Health ───────────────────────────────────────────────────────────────────

registry.registerPath({
  method:      'get',
  path:        '/api/v1/health',
  tags:        ['System'],
  summary:     'Health / readiness check',
  description: [
    'Verifica que el servicio está operativo y que la conexión a la base de datos es válida.',
    '',
    '| `db` value    | Meaning                                              |',
    '|---------------|------------------------------------------------------|',
    '| `connected`   | DB reachable — `SELECT 1` succeeded                  |',
    '| `disabled`    | `ENABLE_DATABASE=0` — mock mode, intentionally off   |',
    '| `unreachable` | DB configured but connection failed                  |',
    '',
    'Portainer / Docker health checks should treat **`503`** as unhealthy.',
    'A `200` with `db: disabled` is a valid state when running in mock mode.',
  ].join('\n'),
  responses: {
    200: {
      description: 'Servicio operativo (DB conectada o deshabilitada intencionalmente)',
      content: { 'application/json': { schema: HealthResponseSchema } },
    },
    503: {
      description: 'DB configurada pero no alcanzable',
      content: { 'application/json': { schema: HealthResponseSchema } },
    },
  },
});

// ─── GET /api/v1/trains ───────────────────────────────────────────────────────

registry.registerPath({
  method:      'get',
  path:        '/api/v1/trains',
  tags:        ['Trains'],
  summary:     'Último snapshot activo por dispositivo',
  description: 'Devuelve el snapshot más reciente de cada dispositivo activo. Soporta filtros por ids, active, updatedSince y paginación por cursor.',
  request: { query: TrainsQuerySchema },
  responses: {
    200: {
      description: 'Lista de snapshots activos',
      content: { 'application/json': { schema: SnapshotListResponseSchema } },
    },
    503: {
      description: 'Base de datos deshabilitada',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    500: {
      description: 'Error interno del servidor',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
  },
});

// ─── GET /api/v1/trains/values ────────────────────────────────────────────────

registry.registerPath({
  method:      'get',
  path:        '/api/v1/trains/values',
  tags:        ['Trains'],
  summary:     'Histórico filtrado por múltiples IDs — respuesta dual (flat + grouped)',
  description: [
    'Devuelve snapshots históricos de múltiples dispositivos en un rango de fechas.',
    '',
    '### Forma de la respuesta',
    '',
    '- **`data`** — array plano ordenado por `dateCreated asc`.',
    '- **`grouped`** — mapa `Record<idDevice, DeviceSnapshot[]>` con acceso O(1) por dispositivo.',
    '',
    '### Paginación',
    '',
    '`cursor` y `limit` se aplican globalmente sobre todos los dispositivos solicitados.',
    'Para paginación estricta por dispositivo, usa `GET /api/v1/trains/:id/history`.',
  ].join('\n'),
  request: { query: ValuesQuerySchema },
  responses: {
    200: {
      description: 'Histórico dual (flat + grouped)',
      content: { 'application/json': { schema: ValuesHistoryResponseSchema } },
    },
    400: {
      description: 'Parámetro inválido',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    503: {
      description: 'Base de datos deshabilitada',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    500: {
      description: 'Error interno del servidor',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
  },
});

// ─── GET /api/v1/trains/:id ───────────────────────────────────────────────────

registry.registerPath({
  method:      'get',
  path:        '/api/v1/trains/{id}',
  tags:        ['Trains'],
  summary:     'Detalle de un tren por ID',
  description: 'Devuelve el snapshot activo más reciente de un dispositivo específico.',
  request: { params: DeviceIdParamSchema },
  responses: {
    200: {
      description: 'Snapshot activo del dispositivo',
      content: { 'application/json': { schema: DeviceSnapshotSchema } },
    },
    404: {
      description: 'Dispositivo no encontrado',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    503: {
      description: 'Base de datos deshabilitada',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    500: {
      description: 'Error interno del servidor',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
  },
});

// ─── GET /api/v1/trains/:id/values ───────────────────────────────────────────

registry.registerPath({
  method:      'get',
  path:        '/api/v1/trains/{id}/values',
  tags:        ['Trains'],
  summary:     'Histórico de snapshots de un dispositivo (alias de /history)',
  description: 'Devuelve snapshots de un dispositivo en un rango de fechas. Por defecto las últimas 24 horas. Equivalente semántico de `/trains/:id/history`.',
  request: {
    params: DeviceIdParamSchema,
    query:  HistoryQuerySchema,
  },
  responses: {
    200: {
      description: 'Historial de snapshots',
      content: { 'application/json': { schema: SnapshotHistoryResponseSchema } },
    },
    404: {
      description: 'Dispositivo no encontrado',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    503: {
      description: 'Base de datos deshabilitada',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    500: {
      description: 'Error interno del servidor',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
  },
});

// ─── GET /api/v1/trains/:id/history ──────────────────────────────────────────

registry.registerPath({
  method:      'get',
  path:        '/api/v1/trains/{id}/history',
  tags:        ['Trains'],
  summary:     'Historial de snapshots de un dispositivo',
  description: 'Devuelve todos los snapshots de un dispositivo en un rango de fechas. Por defecto las últimas 24 horas.',
  request: {
    params: DeviceIdParamSchema,
    query:  HistoryQuerySchema,
  },
  responses: {
    200: {
      description: 'Historial de snapshots',
      content: { 'application/json': { schema: SnapshotHistoryResponseSchema } },
    },
    404: {
      description: 'Dispositivo no encontrado',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    503: {
      description: 'Base de datos deshabilitada',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    500: {
      description: 'Error interno del servidor',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
  },
});

// ─── GET /api/v1/batches ──────────────────────────────────────────────────────

registry.registerPath({
  method:  'get',
  path:    '/api/v1/batches',
  tags:    ['Batches'],
  summary: 'Historial de ejecuciones del job',
  request: { query: BatchesQuerySchema },
  responses: {
    200: {
      description: 'Lista de batches',
      content: { 'application/json': { schema: BatchListResponseSchema } },
    },
    503: {
      description: 'Base de datos deshabilitada',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
  },
});

// ─── Generate spec ────────────────────────────────────────────────────────────

const generator = new OpenApiGeneratorV3(registry.definitions);

export const swaggerSpec = generator.generateDocument({
  openapi: '3.0.0',
  info: {
    title:       'Train Data API',
    version:     '1.0.0',
    description: 'API para consultar snapshots y batches de ejecución del job de trenes.',
  },
  servers: [
    {
      url:         `http://localhost:${envs.PORT}`,
      description: 'Local development server',
    },
  ],
});