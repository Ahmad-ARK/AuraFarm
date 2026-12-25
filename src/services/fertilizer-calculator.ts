import prisma from "../config/database";
import logger from "../config/logger";


interface FertilizerContext {
    cycle: any;
    plot: any;
    soil: any;
    waterSource: any;
    crop: any;
    npkTier: any;
}

interface NPKResult {
    adjusted: number;
    multiplier: number;
}

async function loadContext(cycleId: string): Promise<FertilizerContext> {
    const cycle = await prisma.cropCycle.findUnique({
        where: { id: cycleId },
        include: {
            crop: true,
            npkTier: true,
            plot: {
                include: {
                    irrigationSource: true,
                    farmingType: true,
                    soilData: { where: { isActive: true } }
                },
            },
        },
    });

    if (!cycle) throw new Error('CYCLE_NOT_FOUND');

    const soil = cycle.plot.soilData[0] ?? null;
    const waterSource = cycle.plot.irrigationSource ?? null;

    if (!soil) throw new Error('NO_SOIL_DATA');

    return {
        cycle,
        plot: cycle.plot,
        soil,
        waterSource,
        crop: cycle.crop,
        npkTier: cycle.npkTier,
    };
}

async function getBaseNPK(tierId: string, stageId: string) {
    const req = await prisma.npkStageRequirement.findUnique({
        where: { tierId_stageId: { tierId, stageId } },
    });

    if (!req) throw new Error('NO_NPK_REQUIREMENTS');
    return req;
}


// Scale rotation credit/debit by plot acreage
async function applyRotationAdjustment(
    nBase: number,
    previousCropId: string,
    stubbleIncorporated: boolean,
    acres: number
): Promise<{ nAdjusted: number; credit: number; debit: number }> {
    const rotation = await prisma.cropRotationScenario.findUnique({
        where: { id: previousCropId },
    });

    if (!rotation) return { nAdjusted: nBase, credit: 0, debit: 0 };

    let nAdjusted = nBase;
    let credit = 0;
    let debit = 0;

    if (rotation.applyCredit) {
        const perAcreCredit = stubbleIncorporated
            ? Number(rotation.nCreditKgStage1)
            : Number(rotation.nCreditKgStage1) * Number(rotation.biomassRemovalCreditFactor);
        credit = perAcreCredit * acres;
        nAdjusted -= credit;
    }

    if (rotation.applyDebit) {
        const perAcreDebit = stubbleIncorporated
            ? Number(rotation.nDebitKgStage1StubbleIn)
            : Number(rotation.nDebitKgStage1StubbleRemoved);
        debit = perAcreDebit * acres;
        nAdjusted += debit;
    }

    return { nAdjusted: Math.max(0, nAdjusted), credit, debit };
}

// Never dilute native soil salinity below soilEC; use measured irrigationEcDsm if present
function calculateEffectiveEC(
    soilEC: number,
    waterSource: any,
    irrigationEcDsm: number | null
): number {
    const soilEc = Math.max(0, soilEC || 0);
    if (irrigationEcDsm !== null && irrigationEcDsm !== undefined) {
        return Math.max(soilEc, (soilEc * 0.5) + (Number(irrigationEcDsm) * 0.5));
    }
    const addition = waterSource ? Number(waterSource.ecAdditionToSoil) : 0;
    return soilEc + addition;
}


// Formula: P_adj = P_base * (1 + kappa * (pH - trigger)²)
function applyPhosphorusPenalty(pBase: number, pH: number, crop: any): NPKResult {
    const trigger = Number(crop.phPenaltyTrigger);
    const kappa = Number(crop.phPenaltyKappa);

    let multiplier = 1.0;
    if (pH > trigger) {
        multiplier = 1 + kappa * Math.pow(pH - trigger, 2);
    }

    return { adjusted: pBase * multiplier, multiplier };
}


// Formula: K_adj = (K_base - K_credit_stage) * min(1 + lambda * (EC - trigger), cap) * kModifier
function applyPotassiumPenalty(
    kBase: number,
    ecEffective: number,
    crop: any,
    waterSource: any,
    acres: number,
    stageKShare: number
): NPKResult {
    const trigger = Number(crop.ecPenaltyTrigger);
    const lambda = Number(crop.ecPenaltyLambda);
    const cap = Number(crop.ecKCap);

    let multiplier = 1.0;
    if (ecEffective > trigger) {
        multiplier = Math.min(1 + lambda * (ecEffective - trigger), cap);
    }

    const kModifier = waterSource ? Number(waterSource.kModifier) : 1.0;
    const kCredit = waterSource
        ? Number(waterSource.kCreditKgPerAcreSeason) * acres * stageKShare
        : 0;
    const kAfterCredit = Math.max(0, kBase - kCredit);

    return {
        adjusted: kAfterCredit * multiplier * kModifier,
        multiplier: multiplier * kModifier,
    };
}


// Formula: N_adj = N_base * max(0, 1 - 0.10 * (EC - trigger))
function applyNitrogenReduction(nBase: number, ecEffective: number, crop: any, waterSource: any): NPKResult {
    const trigger = Number(crop.ecPenaltyTrigger);
    const reductionFactor = 0.10;

    let multiplier = 1.0;
    if (ecEffective > trigger) {
        multiplier = Math.max(0, 1 - reductionFactor * (ecEffective - trigger));
    }

    const nModifier = waterSource ? Number(waterSource.nModifier) : 1.0;

    return {
        adjusted: nBase * multiplier * nModifier,
        multiplier: multiplier * nModifier,
    };
}


function selectKSource(ecEffective: number, waterSource: any): string {
    if (ecEffective > 1.5) return 'SOP';
    if (waterSource?.mopProhibited) return 'SOP';
    if (waterSource?.preferredKSourceId) return waterSource.preferredKSourceId;
    return 'MOP';
}


async function convertToBags(
    nAdj: number,
    pAdj: number,
    kAdj: number,
    pH: number,
    kSource: string,
    waterSource: any,
    acres: number,
    stageNumber: number
) {
    const bags: Array<{
        fertilizerId: string;
        bagsRequired: number;
        kgTotal: number;
        applicationTiming: string;
        purpose: string;
    }> = [];

    const getFert = async (id: string) => {
        const f = await prisma.commercialFertilizer.findUnique({ where: { id } });
        if (!f) throw new Error(`Fertilizer not found: ${id}`);
        return f;
    };

    const DAP = await getFert('DAP');
    const NP = await getFert('NITROPHOS');
    const UREA = await getFert('UREA');

    if (pH > 7.8 && pAdj > 0) {
        const dapN = Number(DAP.nKgPerBag);
        const dapP = Number(DAP.pElementalKgPerBag);
        const npN = Number(NP.nKgPerBag);
        const npP = Number(NP.pElementalKgPerBag);

        // Solve 2x2 linear balance (DAP + Nitrophos) so DAP's N contribution isn't ignored
        const det = (dapP * npN) - (dapN * npP); // 10.35*13 - 9*3.15 = 106.2
        const npExact = det > 0 ? Math.max(0, ((dapP * nAdj) - (dapN * pAdj)) / det) : 0;
        const npBags = Math.min(Math.floor(pAdj / npP), Math.round(npExact));

        if (npBags > 0) {
            bags.push({
                fertilizerId: 'NITROPHOS',
                bagsRequired: npBags,
                kgTotal: npBags * NP.bagWeightKg,
                applicationTiming: 'Split: basal + 3 weeks',
                purpose: 'NP',
            });
        }

        const pRemaining = Math.max(0, pAdj - npBags * npP);
        const dapBags = pRemaining > 0 ? Math.ceil(pRemaining / dapP) : 0;
        if (dapBags > 0) {
            bags.push({
                fertilizerId: 'DAP',
                bagsRequired: dapBags,
                kgTotal: dapBags * DAP.bagWeightKg,
                applicationTiming: 'Basal (at transplant)',
                purpose: 'P',
            });
        }

        const nDelivered = (npBags * npN) + (dapBags * dapN);
        const nRemaining = Math.max(0, nAdj - nDelivered);
        const ureaBags = nRemaining > 0 ? Math.ceil(nRemaining / Number(UREA.nKgPerBag)) : 0;
        if (ureaBags > 0) {
            bags.push({
                fertilizerId: 'UREA',
                bagsRequired: ureaBags,
                kgTotal: ureaBags * UREA.bagWeightKg,
                applicationTiming: 'Split: 50% at 2 weeks, 50% at 5 weeks',
                purpose: 'N',
            });
        }
    } else {
        // Neutral/acidic soil OR pure-N stage (pAdj === 0)
        const dapBags = pAdj > 0 ? Math.ceil(pAdj / Number(DAP.pElementalKgPerBag)) : 0;
        const nFromDAP = dapBags * Number(DAP.nKgPerBag);

        if (dapBags > 0) {
            bags.push({
                fertilizerId: 'DAP',
                bagsRequired: dapBags,
                kgTotal: dapBags * DAP.bagWeightKg,
                applicationTiming: 'Basal (at transplant)',
                purpose: 'P',
            });
        }

        const nRemaining = Math.max(0, nAdj - nFromDAP);
        const ureaBags = nRemaining > 0 ? Math.ceil(nRemaining / Number(UREA.nKgPerBag)) : 0;
        if (ureaBags > 0) {
            bags.push({
                fertilizerId: 'UREA',
                bagsRequired: ureaBags,
                kgTotal: ureaBags * UREA.bagWeightKg,
                applicationTiming: 'Split: 50% at 2 weeks, 50% at 5 weeks',
                purpose: 'N',
            });
        }
    }

    // Potassium (skip 0-bag rows)
    const Kfert = await getFert(kSource);
    const kBags = kAdj > 0 ? Math.ceil(kAdj / Number(Kfert.kElementalKgPerBag)) : 0;
    if (kBags > 0) {
        bags.push({
            fertilizerId: kSource,
            bagsRequired: kBags,
            kgTotal: kBags * Kfert.bagWeightKg,
            applicationTiming: 'Split: basal + top-dress',
            purpose: 'K',
        });
    }

    // Gypsum (scaled by acres, pre-transplant Stage 1 only)
    if (stageNumber === 1 && waterSource && Number(waterSource.gypsumKgPerAcre) > 0) {
        const GYPSUM = await getFert('GYPSUM');
        const gypsumKg = Number(waterSource.gypsumKgPerAcre) * acres;
        const bagWeight = GYPSUM.bagWeightKg || 50;
        bags.push({
            fertilizerId: 'GYPSUM',
            bagsRequired: Math.ceil(gypsumKg / bagWeight),
            kgTotal: gypsumKg,
            applicationTiming: 'Before transplant',
            purpose: 'GYPSUM',
        });
    }

    return bags;
}


// ── Main entry point ──────────────────────────────────────
export async function calculateFertilizerRecommendation(cycleId: string, stageId: string) {
    logger.info(`Fertilizer calculation started — cycle: ${cycleId}, stage: ${stageId}`);

    // Step 1
    const ctx = await loadContext(cycleId);
    const pH = Number(ctx.soil.ph);
    const soilEC = (ctx.soil.ecDsm !== null && ctx.soil.ecDsm !== undefined)
        ? Number(ctx.soil.ecDsm)
        : 0.8;
    const acres = Number(ctx.plot.areaAcres) || 1;

    // Step 2 — scale base NPK by plot acreage
    const baseNPK = await getBaseNPK(ctx.npkTier.id, stageId);
    let nBase = Number(baseNPK.nKg) * acres;
    const pBase = Number(baseNPK.pElementalKg) * acres;
    const kBase = Number(baseNPK.kElementalKg) * acres;

    // Step 3 — rotation adjustment (only at stage 1, scaled by acres)
    let rotationCredit = 0;
    let rotationDebit = 0;

    const stageRecord = await prisma.growthStage.findUnique({ where: { id: stageId } });
    const stageNumber = stageRecord?.stageNumber ?? 1;
    if (stageNumber === 1 && ctx.cycle.previousCropId) {
        const rotation = await applyRotationAdjustment(
            nBase,
            ctx.cycle.previousCropId,
            ctx.cycle.stubbleIncorporated ?? false,
            acres
        );
        nBase = rotation.nAdjusted;
        rotationCredit = rotation.credit;
        rotationDebit = rotation.debit;
    }

    // Step 4 — effective EC (never dilutes native soilEC)
    const plotIrrigationEc = (ctx.plot.irrigationEcDsm !== null && ctx.plot.irrigationEcDsm !== undefined)
        ? Number(ctx.plot.irrigationEcDsm)
        : null;
    const ecEffective = calculateEffectiveEC(soilEC, ctx.waterSource, plotIrrigationEc);

    // Step 5 — apply penalties using acreage-scaled base values and prorated K credit
    const totalSeasonK = Number(ctx.npkTier.totalSeasonKKg) || 0;
    const stageKShare = totalSeasonK > 0 ? Number(baseNPK.kElementalKg) / totalSeasonK : 0;

    const pResult = applyPhosphorusPenalty(pBase, pH, ctx.crop);
    const kResult = applyPotassiumPenalty(kBase, ecEffective, ctx.crop, ctx.waterSource, acres, stageKShare);
    const nResult = applyNitrogenReduction(nBase, ecEffective, ctx.crop, ctx.waterSource);

    logger.info(`Acres: ${acres} — Stage: ${stageNumber} — Rotation credit/debit: -${rotationCredit.toFixed(1)}/+${rotationDebit.toFixed(1)} kg — Penalties — N: ×${nResult.multiplier.toFixed(2)}, P: ×${pResult.multiplier.toFixed(2)}, K: ×${kResult.multiplier.toFixed(2)}`);

    // Step 6: K source selection
    const kSource = selectKSource(ecEffective, ctx.waterSource);

    // Step 7: Convert to fertilizer bags
    const bags = await convertToBags(
        nResult.adjusted,
        pResult.adjusted,
        kResult.adjusted,
        pH,
        kSource,
        ctx.waterSource,
        acres,
        stageNumber
    );

    const irrigationEcUsed = plotIrrigationEc !== null
        ? plotIrrigationEc
        : (ctx.waterSource ? Number(ctx.waterSource.ecAdditionToSoil) : 0);

    const gypsumKgRecommended = stageNumber === 1
        ? Number(ctx.waterSource?.gypsumKgPerAcre ?? 0) * acres
        : 0;
    const sulphurKgRecommended = stageNumber === 1
        ? Number(ctx.waterSource?.sulphurKgPerAcre ?? 0) * acres
        : 0;

    // Step 8: Save to database
    const rec = await prisma.fertilizerRec.create({
        data: {
            cycleId,
            stageId,
            soilPhUsed: pH,
            soilEcUsed: soilEC,
            effectiveEcUsed: ecEffective,
            irrigationEcUsed,
            nAdjKg: nResult.adjusted,
            pAdjKg: pResult.adjusted,
            kAdjKg: kResult.adjusted,
            gypsumKgRecommended,
            sulphurKgRecommended,
            fertilizerRoute: (pH > 7.8 && pResult.adjusted > 0) ? 'NITROPHOS_DAP_UREA' : 'DAP_UREA',
            kSourceId: kSource,
            items: {
                create: bags,
            },
        },
        include: { items: true },
    });

    logger.info(`Fertilizer recommendation saved: ${rec.id}`);
    return rec;
}
