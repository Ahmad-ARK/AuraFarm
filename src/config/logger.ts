import winston from "winston";
import { env } from "./env";
import { level } from "winston";

const logger = winston.createLogger({
    level: env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: winston.format.combine(
        winston.format.timestamp({format: 'YYYY-MM-DD HH:mm:ss'}),
        winston.format.errors({stack: true}),
        winston.format.printf(({timestamp, level, message, stack}) => {
            if(stack) return `[${timestamp} ${level.toUpperCase()}]:${message}\n${stack}`;
            return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
        })
    ),
    transports: [
        new winston.transports.Console(),
        new winston.transports.File({filename: 'logs/error.log', level: 'error'}),
        new winston.transports.File({filename: 'logs/app.log'}),
    ],
});

export default logger;