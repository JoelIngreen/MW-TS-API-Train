import { envs } from './core/config';
import { getLogger } from './core/logger';
import { validateDatabaseConnection } from './core/database';
import app from './app';

const log = getLogger('index');

async function bootstrap() {
  try {
    await validateDatabaseConnection();
  } catch (err) {
    log.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  app.listen(envs.PORT, () => {
    log.info(`Server listening on port ${envs.PORT}`);
    log.info(`DB enabled: ${envs.ENABLE_DATABASE}`);
    log.info(`Swagger UI: http://localhost:${envs.PORT}/api/v1/docs`);
    log.info(`OpenAPI JSON: http://localhost:${envs.PORT}/api/v1/docs.json`);
  });

  // ─── Graceful shutdown ────────────────────────────────────────────────────
  const shutdown = () => {
    log.info('Shutting down gracefully.');
    process.exit(0);
  };

  process.on('SIGINT',  shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap();