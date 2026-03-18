import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { envs } from './config';
import { getLogger } from './logger';

const log = getLogger('database');

// ─── Singleton factory ────────────────────────────────────────────────────────

function createPrismaClient(): PrismaClient {
  if (!envs.DATABASE_URL) {
    throw new Error('DATABASE_URL is required when ENABLE_DATABASE=1');
  }
  const pool    = new Pool({ connectionString: envs.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter } as any);
}

// ─── Exported singleton ───────────────────────────────────────────────────────
//
// `prisma` is `null` when ENABLE_DATABASE=0 (mock mode).
// All routes guard with `requireDb()` before using it.

export const prisma: PrismaClient | null = envs.ENABLE_DATABASE
  ? createPrismaClient()
  : null;

if (!envs.ENABLE_DATABASE) {
  log.warn('ENABLE_DATABASE=0 — running without PostgreSQL.');
}

// ─── Startup validation ───────────────────────────────────────────────────────

/**
 * Verifies the database connection is reachable.
 * Called once during bootstrap — exits the process if it fails.
 */
export async function validateDatabaseConnection(): Promise<void> {
  if (!prisma) {
    log.warn('ENABLE_DATABASE=0 — skipping DB connection check.');
    return;
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    log.info('DB connection verified.');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Cannot connect to database. Check DATABASE_URL.\nDetail: ${msg}`);
  }
}