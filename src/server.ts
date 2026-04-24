import app from "./app";
import { env } from "./config/env";
import logger from "./config/logger";
import prisma from "./config/database";
import { startDailyScanJob } from "./jobs/daily-scan-job";

async function start() {
    try {
        await prisma.$connect();
        logger.info('Database connected');

        app.listen(env.PORT, () => {
            logger.info(`Server running on port ${env.PORT}`);
        });
        startDailyScanJob();
    } catch (error) {
        logger.error('Failed to start server', error);
        process.exit(1);
    }
}

start();