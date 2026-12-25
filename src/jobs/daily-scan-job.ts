import cron from 'node-cron';
import prisma from '../config/database';
import logger from '../config/logger';
import { calculateFertilizerRecommendation } from '../services/fertilizer-calculator';
import { getForecast, applyTunnelAdjustments, saveWeatherLog } from '../services/weather';
import { evaluateDiseaseRisk } from '../services/disease-evaluator';

async function processCycle(cycle: any) {
    const cycleId = cycle.id;
    logger.info(`Processing cycle: ${cycleId} | crop: ${cycle.cropId} | plot: ${cycle.plotId}`);

    try {
        const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
        const nowPktDay = Math.floor((Date.now() + PKT_OFFSET_MS) / 86_400_000);
        const transplantDay = Math.floor(new Date(cycle.transplantDate).getTime() / 86_400_000);
        const daysSinceTransplant = nowPktDay - transplantDay;

        const currentStage = await prisma.growthStage.findFirst({
            where: {
                cropId: cycle.cropId,
                daysFromTransplantStart: { lte: daysSinceTransplant },
                daysFromTransplantEnd: { gte: daysSinceTransplant },
            },
        });

        if (!currentStage) {
            logger.warn(`No growth stage found for cycle ${cycleId} at day ${daysSinceTransplant}`);
            return;
        }

        const lastStageLog = await prisma.cycleStageLog.findFirst({
            where: { cycleId },
            orderBy: { enteredAt: 'desc' },
        });

        const stageChanged = !lastStageLog || lastStageLog.stageId !== currentStage.id;

        if (stageChanged) {
            // Record the stage transition
            await prisma.cycleStageLog.create({
                data: {
                    cycleId,
                    stageId: currentStage.id,
                    enteredAt: new Date(),
                    daysSinceTransplant,
                },
            });

            logger.info(`Stage transition: cycle ${cycleId} → Stage ${currentStage.stageNumber} (${currentStage.stageName})`);

            // Auto-generate fertilizer recommendation on stage change
            if (currentStage.stageNumber > 0) {
                await calculateFertilizerRecommendation(cycleId, currentStage.id);
                logger.info(`Fertilizer recommendation generated for cycle ${cycleId}`);
            }
        }

        const forecast = await getForecast(
            Number(cycle.plot.latitude),
            Number(cycle.plot.longitude)
        );

        // ── Step 5: Apply tunnel adjustments ─────────────────
        const adjustedForecast = applyTunnelAdjustments(forecast, cycle.plot.farmingType);

        // ── Step 6: Save today's weather log ─────────────────
        if (adjustedForecast.length > 0) {
            await saveWeatherLog(cycle.plotId, adjustedForecast[0]);
        }

        // ── Step 7: Evaluate disease risk ────────────────────
        await evaluateDiseaseRisk(
            cycleId,
            cycle.cropId,
            currentStage.stageNumber,
            adjustedForecast,
            cycle.plot.farmingTypeId
        );

        logger.info(`Cycle ${cycleId} processed successfully`);
    } catch (error) {
        logger.error(`Failed to process cycle ${cycleId}`, error);
    }
}

async function runDailyScan() {
    logger.info('Daily scan started');

    // Get all active cycles with full context
    const activeCycles = await prisma.cropCycle.findMany({
        where: { status: 'ACTIVE' },
        include: {
            plot: {
                include: {
                    farmingType: true,
                    irrigationSource: true,
                    soilData: { where: { isActive: true } },
                },
            },
        },
    });

    logger.info(`Found ${activeCycles.length} active cycle(s)`);

    // Process each cycle independently
    for (const cycle of activeCycles) {
        await processCycle(cycle);
    }

    logger.info('Daily scan complete');
}

export function startDailyScanJob() {
    cron.schedule('0 1 * * *', async () => {
        try {
            await runDailyScan();
        } catch (error) {
            logger.error('Daily scan failed', error);
        }
    }, {
        timezone: 'Asia/Karachi',
    });

    logger.info('Daily scan job scheduled — runs at 1:00 AM PKT');
}

//manual triggering from test routes
export { runDailyScan };