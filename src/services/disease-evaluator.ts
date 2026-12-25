import prisma from '../config/database';
import logger from '../config/logger';

// ── Check one temperature threshold ───────────────────────
function checkTemp(temp: number, min: any, max: any): boolean {
    if (min !== null && temp < Number(min)) return false;
    if (max !== null && temp > Number(max)) return false;
    return true;
}

function checkHumidity(humidity: number, min: any, max: any): boolean {
    if (min !== null && humidity < Number(min)) return false;
    if (max !== null && humidity > Number(max)) return false;
    return true;
}

// ── Determine alert level from crop disease map ───────────
async function getAlertLevel(
    cropId: string,
    diseaseId: string,
    riskMultiplier: number
): Promise<string> {
    const mapping = await prisma.cropDiseaseMap.findUnique({
        where: { cropId_diseaseId: { cropId, diseaseId } },
    });

    const base = mapping?.defaultAlertLevel ?? 'WARNING';

    // Escalate if risk multiplier is elevated inside tunnels
    if (riskMultiplier >= 1.35 && base === 'HIGH') return 'CRITICAL';
    if (riskMultiplier >= 1.3 && base === 'WARNING') return 'HIGH';

    return base;
}

// ── Main entry point ──────────────────────────────────────
export async function evaluateDiseaseRisk(
    cycleId: string,
    cropId: string,
    currentStageNumber: number,
    adjustedForecast: any[],
    tunnelTypeId: string = 'OPEN_FIELD'
) {
    logger.info(`Disease evaluation started — cycle: ${cycleId}`);

    const alerts = [];

    // Get disease triggers mapped to this crop only
    const triggers = await prisma.diseaseWeatherTrigger.findMany({
        where: {
            disease: {
                cropMap: { some: { cropId } },
            },
        },
        include: { disease: true },
    });

    // Get active alerts from last 7 days to avoid duplicates
    const recentAlerts = await prisma.diseaseAlert.findMany({
        where: {
            cycleId,
            isDismissed: false,
            createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
    });
    const recentDiseaseIds = recentAlerts.map(a => a.diseaseId);

    for (const trigger of triggers) {
        // Skip if disease not in risk window for current stage
        if (!trigger.riskWindowStageNums.includes(currentStageNumber)) continue;

        // Skip if we already have an active alert for this disease
        if (recentDiseaseIds.includes(trigger.diseaseId)) continue;

        // Check consecutive days threshold
        let consecutiveDaysMet = 0;
        let triggerDay = null;

        for (const day of adjustedForecast) {
            // Heavy monsoon rain (>= 10 mm/day) saturates flat tunnel beds via runoff/seepage
            const tunnelSoilWaterlogged =
                tunnelTypeId !== 'OPEN_FIELD' &&
                trigger.diseaseId === 'BACTERIAL_WILT' &&
                (day.rainfallMm ?? 0) >= 10;

            const tempOk = checkTemp(day.adjTempAvgC, trigger.tempMinC, trigger.tempMaxC) ||
                (tunnelSoilWaterlogged && checkTemp(day.tempAvgC, trigger.tempMinC, trigger.tempMaxC));
            const humidityOk = checkHumidity(day.adjHumidityPct, trigger.humidityPctMin, trigger.humidityPctMax);

            const effectiveRain = day.adjRainfallMm !== undefined ? day.adjRainfallMm : day.rainfallMm;
            const condensationSaturated =
                tunnelTypeId !== 'OPEN_FIELD' &&
                trigger.diseaseId === 'LATE_BLIGHT' &&
                day.adjHumidityPct >= 92 &&
                (day.leafWetnessHours ?? 0) >= 6;

            const rainfallOk = trigger.rainfallMmTrigger
                ? (effectiveRain >= Number(trigger.rainfallMmTrigger) || condensationSaturated || tunnelSoilWaterlogged)
                : true;

            // Blossom End Rot also triggers under severe canopy heat stress (adjTempMaxC >= 35°C), even in humid tunnels
            const berHeatStress =
                trigger.diseaseId === 'BLOSSOM_END_ROT' &&
                (day.adjTempMaxC ?? day.adjTempAvgC) >= 35;

            const dayMet = (tempOk && humidityOk && rainfallOk) || berHeatStress;

            if (dayMet) {
                consecutiveDaysMet++;
                if (consecutiveDaysMet >= trigger.consecutiveDays) {
                    triggerDay = day;
                    break;
                }
            } else {
                consecutiveDaysMet = 0;
            }
        }

        if (!triggerDay) continue;

        // Get tunnel risk multiplier for this plot's tunnel type
        const tunnelAdj = await prisma.diseaseTunnelAdjustment.findUnique({
            where: {
                diseaseId_tunnelTypeId: {
                    diseaseId: trigger.diseaseId,
                    tunnelTypeId,
                },
            },
        });
        const riskMultiplier = tunnelAdj ? Number(tunnelAdj.riskMultiplier) : 1.0;

        // Skip if risk multiplier is too low
        if (riskMultiplier < 0.5) continue;

        // Determine alert level from crop disease map (data-driven, not hardcoded)
        const alertLevel = await getAlertLevel(cropId, trigger.diseaseId, riskMultiplier);

        // Create alert
        const alert = await prisma.diseaseAlert.create({
            data: {
                cycleId,
                diseaseId: trigger.diseaseId,
                alertSource: 'WEATHER_TRIGGER',
                alertLevel,
                triggerTempC: triggerDay.adjTempAvgC,
                triggerHumidityPct: triggerDay.adjHumidityPct,
            },
        });

        logger.info(`Disease alert created: ${alertLevel} — ${trigger.diseaseId}`);
        alerts.push(alert);
        // Prevent a second trigger for the same disease in this same evaluation run
        recentDiseaseIds.push(trigger.diseaseId);
    }

    logger.info(`Disease evaluation complete — ${alerts.length} alert(s) created`);
    return alerts;
}