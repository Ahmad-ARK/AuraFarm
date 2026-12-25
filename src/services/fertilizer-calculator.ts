import prisma from "../config/database";
import logger from "../config/logger";
import { lookupBaseline } from "./soil-fallback";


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


// Formula: P_adj = P_base * min(1 + kappa * (pH - trigger)², 1.80)
function applyPhosphorusPenalty(pBase: number, pH: number, crop: any): NPKResult {
    const trigger = Number(crop.phPenaltyTrigger);
    const kappa = Number(crop.phPenaltyKappa);
    const P_PENALTY_CAP = 1.80;

    let multiplier = 1.0;
    if (pH > trigger) {
        multiplier = Math.min(1 + kappa * Math.pow(pH - trigger, 2), P_PENALTY_CAP);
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


function roundStep(value: number, step: number = 0.1): number {
    const inv = Math.round(1 / step);
    return Math.round(value * inv) / inv;
}

function roundTenth(value: number): number {
    return Math.round(value * 10) / 10;
}

function roundPrimaryBags(exactBags: number, step: number = 0.1): number {
    if (exactBags <= 0) return 0;
    return Math.max(step, roundStep(exactBags, step));
}

function roundBackfillBags(exactBags: number, step: number = 0.1): number {
    if (exactBags <= 0) return 0;
    return roundStep(exactBags, step);
}


async function convertToBags(
    nAdj: number,
    pAdj: number,
    kAdj: number,
    pH: number,
    ecEffective: number,
    kSource: string,
    waterSource: any,
    acres: number,
    stageNumber: number
) {
    // Allow 0.05-bag (2.5 kg half-dhari) steps on micro-plots < 0.5 acre
    const bagStep = acres < 0.5 ? 0.05 : 0.1;
    const invStep = Math.round(1 / bagStep);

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
    const CAN = await prisma.commercialFertilizer.findUnique({ where: { id: 'CAN' } });
    const SSP = await prisma.commercialFertilizer.findUnique({ where: { id: 'SSP' } });

    const dapN = Number(DAP.nKgPerBag);
    const dapP = Number(DAP.pElementalKgPerBag);
    const npN = Number(NP.nKgPerBag);
    const npP = Number(NP.pElementalKgPerBag);

    const useCanTopDress =
        Boolean(CAN) &&
        stageNumber === 2 &&
        (ecEffective > 2.0 ||
            waterSource?.id === 'TUBEWELL' ||
            waterSource?.id === 'BRACKISH' ||
            Boolean(waterSource?.mopProhibited));
    const topDressFert = useCanTopDress && CAN ? CAN : UREA;
    const topDressId = useCanTopDress && CAN ? 'CAN' : 'UREA';
    const topDressTiming = useCanTopDress && CAN
        ? 'Split: 50% at flowering start, 50% at fruit set (supplies Ca against Blossom End Rot)'
        : 'Split: 50% at 2 weeks, 50% at 5 weeks';
    const topDressPurpose = useCanTopDress && CAN ? 'N + Ca' : 'N';

    if (pH > 7.8 && pAdj > 0 && !useCanTopDress) {
        // Solve 2x2 linear balance (DAP + Nitrophos) with dhari precision
        const det = (dapP * npN) - (dapN * npP); // 10.35*13 - 9*3.15 = 106.2
        const npExact = det > 0 ? Math.max(0, ((dapP * nAdj) - (dapN * pAdj)) / det) : 0;
        const maxNpByP = Math.floor((pAdj / npP) * invStep) / invStep;
        const maxNpByN = nAdj > 0 ? Math.floor(((nAdj * 1.10) / npN) * invStep) / invStep : 0;
        const npBags = Math.min(maxNpByP, maxNpByN, roundStep(npExact, bagStep));

        if (npBags > 0) {
            bags.push({
                fertilizerId: 'NITROPHOS',
                bagsRequired: npBags,
                kgTotal: roundTenth(npBags * NP.bagWeightKg),
                applicationTiming: 'Split: basal + 3 weeks',
                purpose: 'NP',
            });
        }

        const pRemaining = Math.max(0, pAdj - npBags * npP);
        const nAfterNP = npBags * npN;

        const dapBagsWanted = pRemaining > 0
            ? (npBags > 0 ? roundBackfillBags(pRemaining / dapP, bagStep) : roundPrimaryBags(pRemaining / dapP, bagStep))
            : 0;
        const maxDapByN = SSP
            ? Math.max(0, roundStep(Math.max(0, (nAdj * 1.15) - nAfterNP) / dapN, bagStep))
            : dapBagsWanted;
        const dapBags = Math.min(dapBagsWanted, maxDapByN);

        if (dapBags > 0) {
            bags.push({
                fertilizerId: 'DAP',
                bagsRequired: dapBags,
                kgTotal: roundTenth(dapBags * DAP.bagWeightKg),
                applicationTiming: 'Basal (at transplant)',
                purpose: 'P',
            });
        }

        const pAfterDap = Math.max(0, pRemaining - dapBags * dapP);
        if (SSP && pAfterDap > 0) {
            const sspP = Number(SSP.pElementalKgPerBag);
            const sspBags = (npBags === 0 && dapBags === 0)
                ? roundPrimaryBags(pAfterDap / sspP, bagStep)
                : roundBackfillBags(pAfterDap / sspP, bagStep);
            if (sspBags > 0) {
                bags.push({
                    fertilizerId: 'SSP',
                    bagsRequired: sspBags,
                    kgTotal: roundTenth(sspBags * SSP.bagWeightKg),
                    applicationTiming: 'Basal (zero-N phosphorus backfill)',
                    purpose: 'P',
                });
            }
        }

        const nDelivered = nAfterNP + (dapBags * dapN);
        const nRemaining = Math.max(0, nAdj - nDelivered);
        const topBags = (npBags === 0 && dapBags === 0)
            ? roundPrimaryBags(nRemaining / Number(topDressFert.nKgPerBag), bagStep)
            : roundBackfillBags(nRemaining / Number(topDressFert.nKgPerBag), bagStep);
        if (topBags > 0) {
            bags.push({
                fertilizerId: topDressId,
                bagsRequired: topBags,
                kgTotal: roundTenth(topBags * topDressFert.bagWeightKg),
                applicationTiming: topDressTiming,
                purpose: topDressPurpose,
            });
        }
    } else {
        // Neutral/acidic soil, pure-N stage (pAdj === 0), or Stage-2 CAN BER-prevention route
        let dapBags = 0;
        if (pAdj > 0) {
            const nBudgetForDap = useCanTopDress ? nAdj * 0.65 : nAdj * 1.15;
            const dapBagsWanted = roundPrimaryBags(pAdj / dapP, bagStep);
            const maxDapByN = SSP
                ? Math.max(0, roundStep(nBudgetForDap / dapN, bagStep))
                : dapBagsWanted;
            dapBags = Math.min(dapBagsWanted, maxDapByN);

            if (dapBags > 0) {
                bags.push({
                    fertilizerId: 'DAP',
                    bagsRequired: dapBags,
                    kgTotal: roundTenth(dapBags * DAP.bagWeightKg),
                    applicationTiming: 'Basal (at transplant)',
                    purpose: 'P',
                });
            }

            const pAfterDap = Math.max(0, pAdj - dapBags * dapP);
            if (SSP && pAfterDap > 0) {
                const sspP = Number(SSP.pElementalKgPerBag);
                const sspBags = dapBags === 0
                    ? roundPrimaryBags(pAfterDap / sspP, bagStep)
                    : roundBackfillBags(pAfterDap / sspP, bagStep);
                if (sspBags > 0) {
                    bags.push({
                        fertilizerId: 'SSP',
                        bagsRequired: sspBags,
                        kgTotal: roundTenth(sspBags * SSP.bagWeightKg),
                        applicationTiming: 'Basal (zero-N phosphorus backfill)',
                        purpose: 'P',
                    });
                }
            }
        }

        const nFromDAP = dapBags * dapN;
        const nRemaining = Math.max(0, nAdj - nFromDAP);
        const topBags = dapBags === 0
            ? roundPrimaryBags(nRemaining / Number(topDressFert.nKgPerBag), bagStep)
            : roundBackfillBags(nRemaining / Number(topDressFert.nKgPerBag), bagStep);
        if (topBags > 0) {
            bags.push({
                fertilizerId: topDressId,
                bagsRequired: topBags,
                kgTotal: roundTenth(topBags * topDressFert.bagWeightKg),
                applicationTiming: topDressTiming,
                purpose: topDressPurpose,
            });
        }
    }

    // Potassium (skip 0-bag rows; dhari precision)
    const Kfert = await getFert(kSource);
    const kBags = kAdj > 0 ? roundPrimaryBags(kAdj / Number(Kfert.kElementalKgPerBag), bagStep) : 0;
    if (kBags > 0) {
        bags.push({
            fertilizerId: kSource,
            bagsRequired: kBags,
            kgTotal: roundTenth(kBags * Kfert.bagWeightKg),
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
            bagsRequired: roundPrimaryBags(gypsumKg / bagWeight, bagStep),
            kgTotal: roundTenth(gypsumKg),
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
    let soilEC = 0.8;
    if (ctx.soil.ecDsm !== null && ctx.soil.ecDsm !== undefined) {
        soilEC = Number(ctx.soil.ecDsm);
    } else {
        const baseline = await lookupBaseline(
            ctx.plot.district ?? null,
            ctx.plot.regionId ?? null,
            ctx.plot.province ?? null
        );
        soilEC = baseline?.ecDsm !== null && baseline?.ecDsm !== undefined
            ? Number(baseline.ecDsm)
            : 0.8;
    }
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
            ctx.cycle.stubbleIncorporated ?? true,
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
        ecEffective,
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
            fertilizerRoute: (stageNumber === 2 && (ecEffective > 2.0 || ctx.waterSource?.id === 'TUBEWELL' || ctx.waterSource?.id === 'BRACKISH' || Boolean(ctx.waterSource?.mopProhibited)))
                ? 'DAP_CAN_BER'
                : ((pH > 7.8 && pResult.adjusted > 0) ? 'NITROPHOS_DAP_UREA' : 'DAP_UREA'),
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
