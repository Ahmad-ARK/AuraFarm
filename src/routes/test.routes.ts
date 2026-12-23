import { Router } from 'express';
import { calculateFertilizerRecommendation } from '../services/fertilizer-calculator';
import cropCyclesService from '../modules/crop-cycles/crop-cycles.service';
import { evaluateDiseaseRisk } from '../services/disease-evaluator';
import { getForecast, applyTunnelAdjustments } from '../services/weather';
import prisma from '../config/database';
import { runDailyScan } from '../jobs/daily-scan-job';


const router = Router();

// Manually trigger fertilizer calculation for a cycle
router.post('/fertilizer/:cycleId', async (req, res, next) => {
    try {
        const { cycleId } = req.params;

        // Get current stage
        const { stage } = await cropCyclesService.getCurrentStage(cycleId);

        if (!stage) {
            res.status(400).json({ error: 'Could not determine current growth stage' });
            return;
        }

        const recommendation = await calculateFertilizerRecommendation(cycleId, stage.id);
        res.json(recommendation);
    } catch (error: any) {
        if (error.message === 'CYCLE_NOT_FOUND') {
            res.status(404).json({ error: 'Cycle not found' });
            return;
        }
        if (error.message === 'NO_SOIL_DATA') {
            res.status(400).json({ error: 'No soil data found for this plot' });
            return;
        }
        if (error.message === 'NO_NPK_REQUIREMENTS') {
            res.status(400).json({ error: 'No NPK requirements found for this crop/stage/tier combination' });
            return;
        }
        next(error);
    }
});


// Manually trigger disease evaluation for a cycle
router.post('/disease/:cycleId', async (req, res, next) => {
    try {
        const { cycleId } = req.params;

        const cycle = await prisma.cropCycle.findUnique({
            where: { id: cycleId },
            include: {
                plot: {
                    include: { farmingType: true },
                },
                crop: true,
            },
        });

        if (!cycle) {
            res.status(404).json({ error: 'Cycle not found' });
            return;
        }

        // Get current stage
        const cropCyclesService = (await import('../modules/crop-cycles/crop-cycles.service')).default;
        const { stage, daysSinceTransplant } = await cropCyclesService.getCurrentStage(cycleId);

        if (!stage) {
            res.status(400).json({ error: 'Could not determine growth stage' });
            return;
        }

        // Fetch forecast
        const forecast = await getForecast(
            Number(cycle.plot.latitude),
            Number(cycle.plot.longitude)
        );

        // Apply tunnel adjustments
        const adjustedForecast = applyTunnelAdjustments(forecast, cycle.plot.farmingType);

        // Run disease evaluation
        const alerts = await evaluateDiseaseRisk(
            cycleId,
            cycle.cropId,
            stage.stageNumber,
            adjustedForecast,
            cycle.plot.farmingTypeId
        );

        res.json({
            daysSinceTransplant,
            currentStage: stage.stageName,
            forecastDays: adjustedForecast.length,
            alertsCreated: alerts.length,
            alerts,
        });
    } catch (error) {
        next(error);
    }
});

// Force a Late Blight alert to verify evaluator logic
router.post('/disease/:cycleId/force-late-blight', async (req, res, next) => {
    try {
        const { cycleId } = req.params;

        const cycle = await prisma.cropCycle.findUnique({
            where: { id: cycleId },
            include: { crop: true, plot: { include: { farmingType: true } } },
        });

        if (!cycle) {
            res.status(404).json({ error: 'Cycle not found' });
            return;
        }

        // Manually craft a forecast that triggers Late Blight
        const forcedForecast = Array.from({ length: 7 }, (_, i) => ({
            date: new Date(Date.now() + i * 86400000).toISOString().split('T')[0],
            tempMaxC: 22,
            tempMinC: 12,
            tempAvgC: 17,   // within 10-24°C trigger
            humidityPct: 90,   // above 85% trigger
            rainfallMm: 2.5,  // above 1.0mm trigger
            windSpeedKmh: 8,
            adjTempMaxC: 22,
            adjTempMinC: 12,
            adjTempAvgC: 17,
            adjHumidityPct: 90,
            leafWetnessHours: 8,
        }));

        const alerts = await evaluateDiseaseRisk(
            cycleId,
            cycle.cropId,
            2,  // Flowering stage
            forcedForecast,
            cycle.plot.farmingTypeId
        );

        res.json({ alertsCreated: alerts.length, alerts });
    } catch (error) {
        next(error);
    }
});

router.post('/scan', async (req, res, next) => {
    try {
        await runDailyScan();
        res.json({ message: 'Daily scan completed' });
    } catch (error) {
        next(error);
    }
});



export default router;