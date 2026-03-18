import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './core/swagger';
import trainsRouter from './api/trains.router';

const app = express();

app.use(express.json());

// ─── Swagger UI ───────────────────────────────────────────────────────────────
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api/v1/docs.json', (_req, res) => res.json(swaggerSpec));

// ─── Routes ───────────────────────────────────────────────────────────────────
// Health, trains and batches all live under /api/v1
app.use('/api/v1', trainsRouter);

export default app;