import winston from 'winston';
import path from 'node:path';
import fs from 'node:fs';

const uniqueMessageFilter = winston.format((info) => {
  const msg = `${info.level}:${info.message}`;
  if ((uniqueMessageFilter as any)._last === msg) return false;
  (uniqueMessageFilter as any)._last = msg;
  return info;
})();

const colorize = winston.format.colorize({ all: true });

const fmt = winston.format.combine(
  uniqueMessageFilter,
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf((info) => {
    const timestamp = (info as any).timestamp ?? '';
    const level     = String(info.level ?? '').padEnd(5);
    const message   = String(info.message ?? '');
    const service   = typeof (info as any).service === 'string'
      ? (info as any).service
      : 'app';
    return `${timestamp} | ${level} | ${service} | ${message}`;
  }),
);

const logDir = path.resolve(__dirname, '../../log');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

export const logger = winston.createLogger({
  level: 'info',
  defaultMeta: { service: 'app' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(colorize, fmt),
    }),
    new winston.transports.File({
      filename: path.join(logDir, 'app.log'),
      format: fmt,
      maxFiles: 5,
    }),
  ],
});

export const getLogger = (name: string) => logger.child({ service: name });