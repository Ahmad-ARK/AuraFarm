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


async function applyRotationAdjustment(
    nBase: number,
    previousCropId: string,
    stubbleIncorporated: boolean
): Promise<{ nAdjusted: number; credit: number; debit: number }> {
    const rotation = await prisma.cropRotationScenario.findUnique({
        where: { id: previousCropId },
    });

    if (!rotation) return { nAdjusted: nBase, credit: 0, debit: 0 };

    let nAdjusted = nBase;
    let credit = 0;
    let debit = 0;

    if (rotation.applyCredit) {
        credit = stubbleIncorporated
            ? Number(rotation.nCreditKgStage1)
            : Number(rotation.nCreditKgStage1) * Number(rotation.biomassRemovalCreditFactor);
        nAdjusted -= credit;
    }

    if (rotation.applyDebit) {
        debit = stubbleIncorporated
            ? Number(rotation.nDebitKgStage1StubbleIn)
            : Number(rotation.nDebitKgStage1StubbleRemoved);
        nAdjusted += debit;
    }

    return { nAdjusted: Math.max(0, nAdjusted), credit, debit };
}

function calculateEffectiveEC(soilEC: number, waterSource: any): number {
    const soilEc = soilEC || 0;
    const irrigationEc = waterSource ? Number(waterSource.ecAdditionToSoil) : 0;
    return (soilEc * 0.5) + (irrigationEc * 0.5);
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


// Formula: K_adj = K_base * min(1 + lambda * (EC - trigger), cap)
function applyPotassiumPenalty(kBase: number, ecEffective: number, crop: any, waterSource: any): NPKResult {
    const trigger = Number(crop.ecPenaltyTrigger);
    const lambda = Number(crop.ecPenaltyLambda);
    const cap = Number(crop.ecKCap);

    let multiplier = 1.0;
    if (ecEffective > trigger) {
        multiplier = Math.min(1 + lambda * (ecEffective - trigger), cap);
    }

    // Apply water source K modifier (NEW — was ignored in old project)
    const kModifier = waterSource ? Number(waterSource.kModifier) : 1.0;

    // Apply K credit from irrigation water (NEW — was ignored in old project)
    const kCredit = waterSource ? Number(waterSource.kCreditKgPerAcreSeason) : 0;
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

    // Apply water source N modifier (NEW — was ignored in old project)
    const nModifier = waterSource ? Number(waterSource.nModifier) : 1.0;

    return {
        adjusted: nBase * multiplier * nModifier,
        multiplier: multiplier * nModifier,
    };
}


function determineFertilizerRoute(pH: number): string {
    return pH > 7.8 ? 'NITROPHOS_ROUTE' : 'DAP_ROUTE';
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
    route: string,
    kSource: string,
    waterSource: any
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

    if (route === 'DAP_ROUTE') {
        const DAP = await getFert('DAP');
        const dapBags = Math.ceil(pAdj / Number(DAP.pElementalKgPerBag));
        const nFromDAP = dapBags * Number(DAP.nKgPerBag);

        bags.push({
            fertilizerId: 'DAP',
            bagsRequired: dapBags,
            kgTotal: dapBags * DAP.bagWeightKg,
            applicationTiming: 'Basal (at transplant)',
            purpose: 'P',
        });

        const nRemaining = Math.max(0, nAdj - nFromDAP);
        if (nRemaining > 0) {
            const UREA = await getFert('UREA');
            const ureaBags = Math.ceil(nRemaining / Number(UREA.nKgPerBag));
            bags.push({
                fertilizerId: 'UREA',
                bagsRequired: ureaBags,
                kgTotal: ureaBags * UREA.bagWeightKg,
                applicationTiming: 'Split: 50% at 2 weeks, 50% at 5 weeks',
                purpose: 'N',
            });
        }
    } else {
        // NITROPHOS_ROUTE — size by P requirement only
        const NP = await getFert('NITROPHOS');
        const npBags = Math.ceil(pAdj / Number(NP.pElementalKgPerBag!));
        const nFromNP = npBags * Number(NP.nKgPerBag!);

        bags.push({
            fertilizerId: 'NITROPHOS',
            bagsRequired: npBags,
            kgTotal: npBags * NP.bagWeightKg,
            applicationTiming: 'Basal (at transplant)',
            purpose: 'NP',
        });

        // If Nitrophos didn't cover all the N, top up with Urea
        const nRemaining = Math.max(0, nAdj - nFromNP);
        if (nRemaining > 0) {
            const UREA = await getFert('UREA');
            const ureaBags = Math.ceil(nRemaining / Number(UREA.nKgPerBag));
            bags.push({
                fertilizerId: 'UREA',
                bagsRequired: ureaBags,
                kgTotal: ureaBags * UREA.bagWeightKg,
                applicationTiming: 'Split: 50% at 2 weeks, 50% at 5 weeks',
                purpose: 'N',
            });
        }
    }

    // Potassium
    const Kfert = await getFert(kSource);
    const kBags = Math.ceil(kAdj / Number(Kfert.kElementalKgPerBag));
    bags.push({
        fertilizerId: kSource,
        bagsRequired: kBags,
        kgTotal: kBags * Kfert.bagWeightKg,
        applicationTiming: 'Split: basal + top-dress',
        purpose: 'K',
    });

    // Gypsum recommendation (NEW — from water source, was ignored before)
    if (waterSource && waterSource.gypsumKgPerAcre > 0) {
        bags.push({
            fertilizerId: 'GYPSUM',
            bagsRequired: Math.ceil(waterSource.gypsumKgPerAcre / 50),
            kgTotal: waterSource.gypsumKgPerAcre,
            applicationTiming: 'Before transplant',
            purpose: 'CA',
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
    // If farmer didn't enter EC, use 0.8 as a safe Punjab default instead of 0
    const soilEC = (ctx.soil.ecDsm !== null && ctx.soil.ecDsm !== undefined)
        ? Number(ctx.soil.ecDsm)
        : 0.8;

    // Step 2
    const baseNPK = await getBaseNPK(ctx.npkTier.id, stageId);
    let nBase = Number(baseNPK.nKg);

    // Step 3 — rotation adjustment (only at stage 1)
    let rotationCredit = 0;
    let rotationDebit = 0;

    const stageRecord = await prisma.growthStage.findUnique({ where: { id: stageId } });
    if (stageRecord?.stageNumber === 1 && ctx.cycle.previousCropId) {
        const rotation = await applyRotationAdjustment(
            nBase,
            ctx.cycle.previousCropId,
            ctx.cycle.stubbleIncorporated ?? false
        );
        nBase = rotation.nAdjusted;
        rotationCredit = rotation.credit;
        rotationDebit = rotation.debit;
    }

    // Step 4
    const ecEffective = calculateEffectiveEC(soilEC, ctx.waterSource);

    // Step 5
    const pResult = applyPhosphorusPenalty(Number(baseNPK.pElementalKg), pH, ctx.crop);
    const kResult = applyPotassiumPenalty(Number(baseNPK.kElementalKg), ecEffective, ctx.crop, ctx.waterSource);
    const nResult = applyNitrogenReduction(nBase, ecEffective, ctx.crop, ctx.waterSource);

    logger.info(`Penalties — N: ×${nResult.multiplier.toFixed(2)}, P: ×${pResult.multiplier.toFixed(2)}, K: ×${kResult.multiplier.toFixed(2)}`);

    // Step 6 + 7
    const route = determineFertilizerRoute(pH);
    const kSource = selectKSource(ecEffective, ctx.waterSource);

    // Step 8
    const bags = await convertToBags(
        nResult.adjusted, pResult.adjusted, kResult.adjusted,
        route, kSource, ctx.waterSource
    );

    // Save to database
    const rec = await prisma.fertilizerRec.create({
        data: {
            cycleId,
            stageId,
            soilPhUsed: pH,
            soilEcUsed: soilEC,
            effectiveEcUsed: ecEffective,
            irrigationEcUsed: ctx.waterSource ? Number(ctx.waterSource.ecAdditionToSoil) : 0,
            nAdjKg: nResult.adjusted,
            pAdjKg: pResult.adjusted,
            kAdjKg: kResult.adjusted,
            gypsumKgRecommended: ctx.waterSource?.gypsumKgPerAcre ?? 0,
            sulphurKgRecommended: ctx.waterSource?.sulphurKgPerAcre ?? 0,
            fertilizerRoute: route,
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
