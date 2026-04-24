import { PrismaClient } from "@prisma/client";
import logger from "./logger";

const prisma = new PrismaClient({
    log: [
        {emit: 'event', level: 'error'},
    ],
});

prisma.$on('error', (e: {message: string}) => {
    logger.error('Database error: ' + e.message);
});

export default prisma;