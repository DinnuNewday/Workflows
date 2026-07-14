"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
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
const pino_1 = __importDefault(require("pino"));
const isDev = process.env.NODE_ENV !== 'production';
const logger = (0, pino_1.default)({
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
                level: (label) => ({ level: label }),
            },
            timestamp: pino_1.default.stdTimeFunctions.isoTime,
        }),
});
exports.default = logger;
