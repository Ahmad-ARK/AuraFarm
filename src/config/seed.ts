import { createRequire } from "module";
const cjsRequire = createRequire(__filename);
const { PrismaClient } = cjsRequire('@prisma/client');

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding...');

    await prisma.crop.upsert({
        where: { id: 'TOMATO' },
        update: {},
        create: {
            id: 'TOMATO',
            name: 'Tomato',
            urduName: 'ٹماٹر',
            family: 'Solanaceae',
            isActive: true,
            phPenaltyTrigger: 7.2,
            phPenaltyKappa: 0.35,
            ecPenaltyTrigger: 2.0,
            ecPenaltyLambda: 0.15,
            ecKCap: 1.60,
        },
    });
    console.log('✓ Crops');

    //—— crop parameters
    await prisma.cropParameter.upsert({
        where: { cropId: 'TOMATO' },
        update: {},
        create: {
            cropId: 'TOMATO',
            optimalTempMinC: 18,
            optimalTempMaxC: 29,
            floweringFailBelowC: 10,
            floweringFailAboveC: 35,
            frostKillTempC: 0,
            ecThresholdNoStress: 2.5,
            ecThreshold50PctLoss: 7.6,
            optimalPhMin: 6.0,
            optimalPhMax: 7.0,
            cropDurationDays: 120,
            nurseryDurationDays: 25,
            plantsPerAcreTypical: 4500,
        },
    });
    console.log('✓ Crop parameters');

    //—— growth stages
    const stages = [
        { stageNumber: 0, stageName: 'Nursery', start: -30, end: -1 },
        { stageNumber: 1, stageName: 'Establishment', start: 0, end: 30 },
        { stageNumber: 2, stageName: 'Flowering', start: 31, end: 60 },
        { stageNumber: 3, stageName: 'Fruit Bulking', start: 61, end: 95 },
        { stageNumber: 4, stageName: 'Maturation', start: 96, end: 999 },
    ];

    for (const s of stages) {
        await prisma.growthStage.upsert({
            where: { cropId_stageNumber: { cropId: 'TOMATO', stageNumber: s.stageNumber } },
            update: {},
            create: {
                cropId: 'TOMATO',
                stageNumber: s.stageNumber,
                stageName: s.stageName,
                daysFromTransplantStart: s.start,
                daysFromTransplantEnd: s.end,
            },
        });
    }
    console.log('✓ Growth stages');

    //—— regions
    const regions = [
        { id: 'PUN-PLAINS', province: 'Punjab', zoneName: 'Punjab Plains', productionSharePct: 35 },
        { id: 'SND-UPPER', province: 'Sindh', zoneName: 'Sindh Upper Plains', productionSharePct: 25 },
        { id: 'SND-COASTAL', province: 'Sindh', zoneName: 'Sindh Coastal Plains', productionSharePct: 20 },
        { id: 'BAL-UPLANDS', province: 'Balochistan', zoneName: 'Balochistan Uplands', productionSharePct: 14 },
        { id: 'KPK-VALLEY', province: 'KPK', zoneName: 'KPK Valleys', productionSharePct: 6 },
    ];

    for (const r of regions) {
        await prisma.region.upsert({
            where: { id: r.id },
            update: {},
            create: {
                id: r.id,
                province: r.province,
                zoneName: r.zoneName,
                focalDistricts: [],
                productionSharePct: r.productionSharePct,
            },
        });
    }
    console.log('✓ Regions');

    // —— tunnel types
    const tunnels = [
        { id: 'OPEN_FIELD', label: 'Open Field', dayOffset: 0, nightOffset: 0, rhAdd: 0, cap: 100 },
        { id: 'TUNNEL_SIMPLE', label: 'Simple Tunnel', dayOffset: 5, nightOffset: 2, rhAdd: 10, cap: 95 },
        { id: 'TUNNEL_ADVANCED', label: 'Advanced Tunnel', dayOffset: 8, nightOffset: 4, rhAdd: 20, cap: 95 },
    ];

    for (const t of tunnels) {
        await prisma.tunnelType.upsert({
            where: { id: t.id },
            update: {},
            create: {
                id: t.id,
                label: t.label,
                tempDayOffsetC: t.dayOffset,
                tempNightOffsetC: t.nightOffset,
                rhAbsoluteAdditionPct: t.rhAdd,
                rhCapPct: t.cap,
                fungalRiskMultiplier: t.id === 'OPEN_FIELD' ? 1.0 : 1.3,
                bacterialRiskMultiplier: t.id === 'TUNNEL_ADVANCED' ? 1.4 : 1.0,
            },
        });
    }
    console.log('✓ Tunnel types');

    //—— water source types
    const waterSources = [
        {
            id: 'CANAL', label: 'Canal Water',
            qualityClass: 'GOOD', defaultEcDsm: 0.3, ecAdditionToSoil: 0.15,
            nMod: 1.00, pMod: 1.00, kMod: 1.00,
            mopProhibited: false, gypsum: 0, sulphur: 0, kCredit: 0,
        },
        {
            id: 'TUBEWELL', label: 'Tubewell Water',
            qualityClass: 'ACCEPTABLE', defaultEcDsm: 1.2, ecAdditionToSoil: 0.60,
            nMod: 0.95, pMod: 1.00, kMod: 1.10,
            mopProhibited: false, gypsum: 50, sulphur: 0, kCredit: 0.5,
        },
        {
            id: 'BRACKISH', label: 'Brackish Tubewell',
            qualityClass: 'POOR', defaultEcDsm: 3.0, ecAdditionToSoil: 1.50,
            nMod: 0.85, pMod: 1.20, kMod: 1.30,
            mopProhibited: true, gypsum: 100, sulphur: 10, kCredit: 1.0,
        },
    ];

    for (const w of waterSources) {
        await prisma.waterSourceType.upsert({
            where: { id: w.id },
            update: {},
            create: {
                id: w.id, label: w.label,
                qualityClass: w.qualityClass,
                defaultEcDsm: w.defaultEcDsm,
                ecAdditionToSoil: w.ecAdditionToSoil,
                nModifier: w.nMod, pModifier: w.pMod, kModifier: w.kMod,
                mopProhibited: w.mopProhibited,
                gypsumKgPerAcre: w.gypsum,
                sulphurKgPerAcre: w.sulphur,
                kCreditKgPerAcreSeason: w.kCredit,
            },
        });
    }
    console.log('✓ Water source types');


    //—— commercial fetilizers
    const fertilizers = [
        { id: 'UREA', name: 'Urea', grade: '46-0-0', nKg: 23.0, pKg: null, kKg: null, price: 3500 },
        { id: 'DAP', name: 'DAP', grade: '18-46-0', nKg: 9.0, pKg: 10.35, kKg: null, price: 9000 },
        { id: 'NITROPHOS', name: 'Nitrophos', grade: '26-14-0', nKg: 13.0, pKg: 3.15, kKg: null, price: 5500 },
        { id: 'MOP', name: 'MOP', grade: '0-0-60', nKg: null, pKg: null, kKg: 25.0, price: 7000 },
        { id: 'SOP', name: 'SOP', grade: '0-0-50', nKg: null, pKg: null, kKg: 21.0, price: 9500 },
    ];

    for (const f of fertilizers) {
        await prisma.commercialFertilizer.upsert({
            where: { id: f.id },
            update: {},
            create: {
                id: f.id,
                commercialName: f.name,
                grade: f.grade,
                bagWeightKg: 50,
                nKgPerBag: f.nKg,
                pElementalKgPerBag: f.pKg,
                kElementalKgPerBag: f.kKg,
                typicalPricePkrPerBag: f.price,
            },
        });
    }
    console.log('✓ Commercial fertilizers');

    // ── SOIL PROFILES ─────────────────────────────────────
    await prisma.soilProfileProvince.upsert({
        where: { province: 'Punjab' },
        update: {},
        create: {
            province: 'Punjab',
            phTypical: 7.9,
            ecDsmTypical: 1.2,
            organicCarbonPct: 0.5,
        },
    });

    await prisma.soilProfileProvince.upsert({
        where: { province: 'Sindh' },
        update: {},
        create: {
            province: 'Sindh',
            phTypical: 8.1,
            ecDsmTypical: 2.0,
            organicCarbonPct: 0.3,
        },
    });

    await prisma.soilProfileProvince.upsert({
        where: { province: 'Balochistan' },
        update: {},
        create: {
            province: 'Balochistan',
            phTypical: 7.7,
            ecDsmTypical: 1.5,
            organicCarbonPct: 0.4,
        },
    });

    await prisma.soilProfileProvince.upsert({
        where: { province: 'KPK' },
        update: {},
        create: {
            province: 'KPK',
            phTypical: 6.8,
            ecDsmTypical: 0.8,
            organicCarbonPct: 0.9,
        },
    });

    await prisma.soilProfileDistrict.upsert({
        where: { district: 'Okara' },
        update: {},
        create: {
            district: 'Okara',
            province: 'Punjab',
            regionId: 'PUN-PLAINS',
            phTypical: 7.8,
            ecDsmTypical: 1.1,
            organicCarbonPct: 0.6,
        },
    });

    await prisma.soilProfileDistrict.upsert({
        where: { district: 'Faisalabad' },
        update: {},
        create: {
            district: 'Faisalabad',
            province: 'Punjab',
            regionId: 'PUN-PLAINS',
            phTypical: 7.9,
            ecDsmTypical: 1.3,
            organicCarbonPct: 0.5,
        },
    });

    console.log('✓ Soil profiles');

    // ── NPK TIERS ─────────────────────────────────────────
    await prisma.npkTier.upsert({
        where: { id: 'TOMATO_COMMERCIAL' },
        update: { totalSeasonPKg: 33 },   // ← was update: {}
        create: {
            id: 'TOMATO_COMMERCIAL',
            cropId: 'TOMATO',
            label: 'Commercial High Yield',
            totalSeasonNKg: 100,
            totalSeasonPKg: 33,           // ← was 75
            totalSeasonKKg: 60,
        },
    });

    await prisma.npkTier.upsert({
        where: { id: 'TOMATO_EXTENSION' },
        update: { totalSeasonPKg: 22 },   // ← was update: {}
        create: {
            id: 'TOMATO_EXTENSION',
            cropId: 'TOMATO',
            label: 'Extension Baseline',
            totalSeasonNKg: 70,
            totalSeasonPKg: 22,           // ← was 50
            totalSeasonKKg: 40,
        },
    });

    console.log('✓ NPK tiers');


    // ── NPK STAGE REQUIREMENTS ────────────────────────────
    // First get the growth stage IDs from DB
    const growthStages = await prisma.growthStage.findMany({
        where: { cropId: 'TOMATO' },
        orderBy: { stageNumber: 'asc' },
    });

    const stageMap: Record<number, string> = {};
    for (const s of growthStages) {
        stageMap[s.stageNumber] = s.id;
    }

    const npkRequirements = [
        // stageNumber, tier,                 N,    P,    K
        { stage: 1, tier: 'TOMATO_COMMERCIAL', n: 20, p: 20, k: 20 },
        { stage: 2, tier: 'TOMATO_COMMERCIAL', n: 35, p: 9, k: 20 },
        { stage: 3, tier: 'TOMATO_COMMERCIAL', n: 30, p: 4, k: 15 },
        { stage: 4, tier: 'TOMATO_COMMERCIAL', n: 15, p: 0, k: 5 },
        { stage: 1, tier: 'TOMATO_EXTENSION', n: 15, p: 13, k: 15 },
        { stage: 2, tier: 'TOMATO_EXTENSION', n: 25, p: 6, k: 15 },
        { stage: 3, tier: 'TOMATO_EXTENSION', n: 20, p: 3, k: 10 },
        { stage: 4, tier: 'TOMATO_EXTENSION', n: 10, p: 0, k: 0 },
    ];

    for (const req of npkRequirements) {
        const stageId = stageMap[req.stage];
        if (!stageId) continue;

        await prisma.npkStageRequirement.upsert({
            where: { tierId_stageId: { tierId: req.tier, stageId } },
            update: { pElementalKg: req.p },   // ← was update: {}
            create: {
                tierId: req.tier,
                stageId,
                nKg: req.n,
                pElementalKg: req.p,
                kElementalKg: req.k,
            },
        });
    }

    console.log('✓ NPK stage requirements');



    // ── DISEASES ──────────────────────────────────────────
    const diseases = [
        { id: 'LATE_BLIGHT', name: 'Late Blight', urdu: 'بدیا جھلساؤ', pathogen: 'Fungal', cure: false },
        { id: 'EARLY_BLIGHT', name: 'Early Blight', urdu: 'اگیتا جھلساؤ', pathogen: 'Fungal', cure: true },
        { id: 'TYLCV', name: 'Tomato Yellow Leaf Curl', urdu: 'پیلا پتہ موڑ', pathogen: 'Viral', cure: false },
        { id: 'BACTERIAL_WILT', name: 'Bacterial Wilt', urdu: 'بیکٹیریائی مرجھاؤ', pathogen: 'Bacterial', cure: false },
        { id: 'POWDERY_MILDEW', name: 'Powdery Mildew', urdu: 'سفید چورن', pathogen: 'Fungal', cure: true },
        { id: 'BLOSSOM_END_ROT', name: 'Blossom End Rot', urdu: 'پھول سڑن', pathogen: 'Physiological', cure: true },
    ];

    for (const d of diseases) {
        await prisma.disease.upsert({
            where: { id: d.id },
            update: {},
            create: {
                id: d.id,
                diseaseName: d.name,
                commonNameUrdu: d.urdu,
                pathogenType: d.pathogen,
                cureAvailable: d.cure,
            },
        });
    }
    console.log('✓ Diseases');

    // ── CROP DISEASE MAP ──────────────────────────────────
    const cropDiseaseMap = [
        { diseaseId: 'LATE_BLIGHT', alertLevel: 'CRITICAL' },
        { diseaseId: 'EARLY_BLIGHT', alertLevel: 'HIGH' },
        { diseaseId: 'TYLCV', alertLevel: 'HIGH' },
        { diseaseId: 'BACTERIAL_WILT', alertLevel: 'CRITICAL' },
        { diseaseId: 'POWDERY_MILDEW', alertLevel: 'WARNING' },
        { diseaseId: 'BLOSSOM_END_ROT', alertLevel: 'WARNING' },
    ];

    for (const m of cropDiseaseMap) {
        await prisma.cropDiseaseMap.upsert({
            where: { cropId_diseaseId: { cropId: 'TOMATO', diseaseId: m.diseaseId } },
            update: {},
            create: {
                cropId: 'TOMATO',
                diseaseId: m.diseaseId,
                defaultAlertLevel: m.alertLevel,
            },
        });
    }
    console.log('✓ Crop disease map');

    // ── DISEASE WEATHER TRIGGERS ──────────────────────────
    const triggers = [
        {
            diseaseId: 'LATE_BLIGHT',
            tempMinC: 10, tempMaxC: 24,
            humidityPctMin: 85, humidityPctMax: null,
            consecutiveDays: 2,
            rainfallMmTrigger: 1.0,
            riskWindowStageNums: [2, 3, 4],
        },
        {
            diseaseId: 'EARLY_BLIGHT',
            tempMinC: 24, tempMaxC: 32,
            humidityPctMin: 80, humidityPctMax: null,
            consecutiveDays: 3,
            rainfallMmTrigger: null,
            riskWindowStageNums: [2, 3, 4],
        },
        {
            diseaseId: 'TYLCV',
            tempMinC: 25, tempMaxC: 38,
            humidityPctMin: 30, humidityPctMax: 70,
            consecutiveDays: 4,
            rainfallMmTrigger: null,
            riskWindowStageNums: [1, 2, 3],
        },
        {
            diseaseId: 'BACTERIAL_WILT',
            tempMinC: 25, tempMaxC: 35,
            humidityPctMin: 70, humidityPctMax: null,
            consecutiveDays: 3,
            rainfallMmTrigger: 2.0,
            riskWindowStageNums: [1, 2, 3],
        },
        {
            diseaseId: 'POWDERY_MILDEW',
            tempMinC: 20, tempMaxC: 30,
            humidityPctMin: 50, humidityPctMax: 80,
            consecutiveDays: 3,
            rainfallMmTrigger: null,
            riskWindowStageNums: [2, 3],
        },
        {
            diseaseId: 'BLOSSOM_END_ROT',
            tempMinC: 28, tempMaxC: null,
            humidityPctMin: null, humidityPctMax: 50,
            consecutiveDays: 3,
            rainfallMmTrigger: null,
            riskWindowStageNums: [3, 4],
        },
    ];

    for (const t of triggers) {
        await prisma.diseaseWeatherTrigger.create({
            data: {
                diseaseId: t.diseaseId,
                tempMinC: t.tempMinC,
                tempMaxC: t.tempMaxC,
                humidityPctMin: t.humidityPctMin,
                humidityPctMax: t.humidityPctMax,
                consecutiveDays: t.consecutiveDays,
                rainfallMmTrigger: t.rainfallMmTrigger,
                riskWindowStageNums: t.riskWindowStageNums,
            },
        });
    }
    console.log('✓ Disease weather triggers');

    console.log('\nSeed complete.');


}

main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(async () => { await prisma.$disconnect(); });