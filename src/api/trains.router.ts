import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../core/database';
import { getLogger } from '../core/logger';
import {
  DeviceIdParamSchema,
  HistoryQuerySchema,
  BatchesQuerySchema,
  TrainsQuerySchema,
  ValuesQuerySchema,
} from '../models/train.schemas';
import {
  checkDbConnection,
  getActiveSnapshots,
  getSnapshotsByIds,
  getSnapshotById,
  deviceExists,
  getSnapshotHistory,
  getBatches,
} from '../services/trains.service';

const router = Router();
const log    = getLogger('trains.router');

// ─── Validation middleware ────────────────────────────────────────────────────

const validate = (
  schema: z.ZodTypeAny,
  target: 'params' | 'query',
) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      res.status(400).json({ error: result.error.issues[0].message });
      return;
    }
    (req as any)[target] = result.data;
    next();
  };

// ─── DB guard ─────────────────────────────────────────────────────────────────

const requireDb = (res: Response): boolean => {
  if (!prisma) {
    res.status(503).json({ error: 'Database is disabled (ENABLE_DATABASE=0).' });
    return false;
  }
  return true;
};

// ─── GET /health ──────────────────────────────────────────────────────────────

router.get('/health', async (_req: Request, res: Response) => {
  const status = await checkDbConnection();

  if (status === 'connected' || status === 'disabled') {
    res.json({ status: 'ok', db: status });
  } else {
    res.status(503).json({ status: 'error', db: 'unreachable' });
  }
});

// ─── GET /trains ──────────────────────────────────────────────────────────────

router.get(
  '/trains',
  validate(TrainsQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    if (!requireDb(res)) return;

    try {
      const result = await getActiveSnapshots(req.query as any);
      res.json(result);
    } catch (err: any) {
      log.error(`GET /trains failed: ${err.message}`);
      res.status(500).json({ error: 'Internal server error.' });
    }
  },
);

// ─── GET /trains/values ───────────────────────────────────────────────────────
// NOTE: must be registered BEFORE /trains/:id

router.get(
  '/trains/values',
  validate(ValuesQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    if (!requireDb(res)) return;

    try {
      const result = await getSnapshotsByIds(req.query as any);
      res.json(result);
    } catch (err: any) {
      log.error(`GET /trains/values failed: ${err.message}`);
      res.status(500).json({ error: 'Internal server error.' });
    }
  },
);

// ─── GET /trains/:id ──────────────────────────────────────────────────────────

router.get(
  '/trains/:id',
  validate(DeviceIdParamSchema, 'params'),
  async (req: Request, res: Response) => {
    if (!requireDb(res)) return;

    const idDevice = req.params.id as string;

    try {
      const snapshot = await getSnapshotById(idDevice);

      if (!snapshot) {
        res.status(404).json({ error: `Device ${idDevice} not found in last batch.` });
        return;
      }

      res.json(snapshot);
    } catch (err: any) {
      log.error(`GET /trains/:id failed: ${err.message}`);
      res.status(500).json({ error: 'Internal server error.' });
    }
  },
);

// ─── GET /trains/:id/values ───────────────────────────────────────────────────

router.get(
  '/trains/:id/values',
  validate(DeviceIdParamSchema, 'params'),
  validate(HistoryQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    if (!requireDb(res)) return;

    const idDevice = req.params.id as string;

    try {
      const exists = await deviceExists(idDevice);
      if (!exists) {
        res.status(404).json({ error: `Device ${idDevice} not found.` });
        return;
      }

      const result = await getSnapshotHistory(idDevice, req.query as any);
      res.json(result);
    } catch (err: any) {
      log.error(`GET /trains/:id/values failed: ${err.message}`);
      res.status(500).json({ error: 'Internal server error.' });
    }
  },
);

// ─── GET /trains/:id/history ──────────────────────────────────────────────────

router.get(
  '/trains/:id/history',
  validate(DeviceIdParamSchema, 'params'),
  validate(HistoryQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    if (!requireDb(res)) return;

    const idDevice = req.params.id as string;

    try {
      const exists = await deviceExists(idDevice);
      if (!exists) {
        res.status(404).json({ error: `Device ${idDevice} not found.` });
        return;
      }

      const result = await getSnapshotHistory(idDevice, req.query as any);
      res.json(result);
    } catch (err: any) {
      log.error(`GET /trains/:id/history failed: ${err.message}`);
      res.status(500).json({ error: 'Internal server error.' });
    }
  },
);

// ─── GET /batches ─────────────────────────────────────────────────────────────

router.get(
  '/batches',
  validate(BatchesQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    if (!requireDb(res)) return;

    try {
      const result = await getBatches(req.query.limit as unknown as number);
      res.json(result);
    } catch (err: any) {
      log.error(`GET /batches failed: ${err.message}`);
      res.status(500).json({ error: 'Internal server error.' });
    }
  },
);

export default router;