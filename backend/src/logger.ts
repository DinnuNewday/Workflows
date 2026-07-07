/**
 * logger.ts — Structured logging with Pino (MEDIUM #22)
 *
 * Usage:
 *   import logger from './logger';
 *   logger.info({ userId, route: req.path }, 'User action');
 *   logger.error({ err, correlationId }, 'Request failed');
 *
 * In production, output is newline-delimited JSON (piped to log aggregator).
 * In development, pino-pretty formats output for readability.
 */
import pino from 'pino';

const isDev = process.env.NODE_ENV !== 'production';

const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
  ...(isDev
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            ignore: 'pid,hostname',
          },
        },
      }
    : {
        // Production: structured JSON — pipe to Splunk/ELK/CloudWatch
        formatters: {
          level: (label: string) => ({ level: label }),
        },
        timestamp: pino.stdTimeFunctions.isoTime,
      }),
});

export default logger;
