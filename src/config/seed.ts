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
        {
            id: 'PUN-PLAINS',
            province: 'Punjab',
            zoneName: 'Punjab Plains',
            productionSharePct: 35,
            focalDistricts: ['Rawalpindi', 'Sahiwal', 'Okara', 'Faisalabad', 'Gujranwala', 'Sargodha', 'Khushab'],
        },
        {
            id: 'SND-UPPER',
            province: 'Sindh',
            zoneName: 'Sindh Upper Plains',
            productionSharePct: 25,
            focalDistricts: ['Mirpurkhas', 'Nawabshah', 'Hyderabad', 'Naushahro Feroze', 'Larkana', 'Sukkur'],
        },
        {
            id: 'SND-COASTAL',
            province: 'Sindh',
            zoneName: 'Sindh Coastal Plains',
            productionSharePct: 20,
            focalDistricts: ['Thatta', 'Badin', 'Karachi'],
        },
        {
            id: 'BAL-UPLANDS',
            province: 'Balochistan',
            zoneName: 'Balochistan Uplands',
            productionSharePct: 14,
            focalDistricts: ['Qilla Saifullah', 'Nasirabad', 'Barkhan', 'Loralai', 'Quetta', 'Pishin'],
        },
        {
            id: 'KPK-VALLEY',
            province: 'KPK',
            zoneName: 'KPK Valleys',
            productionSharePct: 6,
            focalDistricts: ['Swat', 'Mardan', 'Charsadda', 'Malakand', 'Peshawar', 'Dargai'],
        },
    ];

    for (const r of regions) {
        await prisma.region.upsert({
            where: { id: r.id },
            update: { focalDistricts: r.focalDistricts },
            create: {
                id: r.id,
                province: r.province,
                zoneName: r.zoneName,
                focalDistricts: r.focalDistricts,
                productionSharePct: r.productionSharePct,
            },
        });
    }
    console.log('✓ Regions');

    // ── REGION SEASONS ────────────────────────────────────
    const regionSeasons = [
        {
            id: 'SND-COASTAL-WINTER',
            regionId: 'SND-COASTAL',
            cropId: 'TOMATO',
            seasonName: 'Winter / Early Spring',
            nurserySowingStart: '07-01',
            nurserySowingEnd: '08-15',
            transplantingStart: '08-01',
            transplantingEnd: '09-15',
            harvestStart: '10-01',
            harvestEnd: '03-31',
            isPrimary: true,
            notes: "Badin is Pakistan's natural off-season supplier. Coastal microclimate allows July nursery.",
        },
        {
            id: 'SND-UPPER-AUTUMN',
            regionId: 'SND-UPPER',
            cropId: 'TOMATO',
            seasonName: 'Autumn / Winter',
            nurserySowingStart: '07-01',
            nurserySowingEnd: '08-15',
            transplantingStart: '08-01',
            transplantingEnd: '09-15',
            harvestStart: '11-01',
            harvestEnd: '02-28',
            isPrimary: true,
            notes: 'Hot summers prevent spring crop. Winter is only viable window.',
        },
        {
            id: 'BAL-SPRING',
            regionId: 'BAL-UPLANDS',
            cropId: 'TOMATO',
            seasonName: 'Spring / Summer',
            nurserySowingStart: '02-01',
            nurserySowingEnd: '04-15',
            transplantingStart: '03-01',
            transplantingEnd: '04-30',
            harvestStart: '06-01',
            harvestEnd: '09-30',
            isPrimary: true,
            notes: 'Altitudinal cooling enables summer production. Major national supplier June–September.',
        },
        {
            id: 'BAL-AUTUMN',
            regionId: 'BAL-UPLANDS',
            cropId: 'TOMATO',
            seasonName: 'Autumn',
            nurserySowingStart: '07-01',
            nurserySowingEnd: '08-15',
            transplantingStart: '08-01',
            transplantingEnd: '09-15',
            harvestStart: '10-15',
            harvestEnd: '01-15',
            isPrimary: false,
            notes: 'Second season possible. Frost risk increases sharply after late November.',
        },
        {
            id: 'KPK-SPRING',
            regionId: 'KPK-VALLEY',
            cropId: 'TOMATO',
            seasonName: 'Spring',
            nurserySowingStart: '01-15',
            nurserySowingEnd: '02-28',
            transplantingStart: '02-15',
            transplantingEnd: '04-01',
            harvestStart: '06-01',
            harvestEnd: '08-31',
            isPrimary: true,
            notes: 'Plains crop. Monsoon rain after July creates disease pressure.',
        },
        {
            id: 'KPK-DARGAI-WINTER',
            regionId: 'KPK-VALLEY',
            cropId: 'TOMATO',
            seasonName: 'Winter Niche (Dargai Frost-Free Belt)',
            nurserySowingStart: '09-15',
            nurserySowingEnd: '10-15',
            transplantingStart: '10-20',
            transplantingEnd: '11-15',
            harvestStart: '01-01',
            harvestEnd: '04-15',
            isPrimary: false,
            notes: 'Frost-free microclimate at 180–400m elevation. Tunnel farming recommended.',
        },
        {
            id: 'PUN-SPRING',
            regionId: 'PUN-PLAINS',
            cropId: 'TOMATO',
            seasonName: 'Spring',
            nurserySowingStart: '01-20',
            nurserySowingEnd: '02-20',
            transplantingStart: '03-01',
            transplantingEnd: '03-25',
            harvestStart: '05-01',
            harvestEnd: '07-01',
            isPrimary: true,
            notes: 'Heat stress and fruit cracking risk after June 15.',
        },
        {
            id: 'PUN-AUTUMN',
            regionId: 'PUN-PLAINS',
            cropId: 'TOMATO',
            seasonName: 'Autumn',
            nurserySowingStart: '07-10',
            nurserySowingEnd: '08-10',
            transplantingStart: '08-15',
            transplantingEnd: '09-10',
            harvestStart: '10-15',
            harvestEnd: '12-31',
            isPrimary: true,
            notes: 'Better fruit quality window. Avoids peak summer heat.',
        },
    ];

    for (const rs of regionSeasons) {
        await prisma.regionSeason.upsert({
            where: { id: rs.id },
            update: { ...rs },
            create: { ...rs },
        });
    }
    console.log('✓ Region seasons');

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
        { id: 'CAN', name: 'Calcium Ammonium Nitrate (CAN)', grade: '26-0-0 + 8%Ca', nKg: 13.0, pKg: null, kKg: null, price: 4500 },
        { id: 'SSP', name: 'Single Super Phosphate (SSP)', grade: '0-18-0 + 11%S + 20%Ca', nKg: null, pKg: 3.93, kKg: null, price: 2400 },
        { id: 'GYPSUM', name: 'Agricultural Gypsum', grade: 'CaSO4·2H2O', nKg: null, pKg: null, kKg: null, price: 1200 },
    ];

    for (const f of fertilizers) {
        await prisma.commercialFertilizer.upsert({
            where: { id: f.id },
            update: {
                commercialName: f.name,
                grade: f.grade,
                bagWeightKg: 50,
                nKgPerBag: f.nKg,
                pElementalKgPerBag: f.pKg,
                kElementalKgPerBag: f.kKg,
                typicalPricePkrPerBag: f.price,
            },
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

    // ── SOIL PROFILES (REGIONAL) ──────────────────────────
    const regionalProfiles = [
        { id: 'SOIL-SND-COASTAL', regionId: 'SND-COASTAL', profileName: 'Sindh Coastal Alluvial (Badin reference)', phTypical: 8.35, ecDsmTypical: 1.87, organicCarbonPctTypical: 0.36, texture: 'Sandy Loam to Loam' },
        { id: 'SOIL-SND-UPPER', regionId: 'SND-UPPER', profileName: 'Upper Sindh Alluvial Plains', phTypical: 8.25, ecDsmTypical: 2.60, organicCarbonPctTypical: 0.29, texture: 'Clay Loam' },
        { id: 'SOIL-PUN-PLAINS', regionId: 'PUN-PLAINS', profileName: 'Punjab Irrigated Alluvial (Sahiwal reference)', phTypical: 7.95, ecDsmTypical: 1.10, organicCarbonPctTypical: 0.38, texture: 'Loam to Clay Loam' },
        { id: 'SOIL-KPK-VALLEY', regionId: 'KPK-VALLEY', profileName: 'KPK Valley Alluvial', phTypical: 7.70, ecDsmTypical: 0.70, organicCarbonPctTypical: 0.64, texture: 'Clay Loam' },
        { id: 'SOIL-BAL-UPLANDS', regionId: 'BAL-UPLANDS', profileName: 'Balochistan Semi-Arid Highland', phTypical: 8.00, ecDsmTypical: 1.30, organicCarbonPctTypical: 0.32, texture: 'Sandy Loam' },
    ];

    for (const rp of regionalProfiles) {
        await prisma.soilProfileRegional.upsert({
            where: { id: rp.id },
            update: { ...rp },
            create: { ...rp },
        });
    }

    // ── SOIL PROFILES (DISTRICT) ──────────────────────────
    const districtProfiles = [
        { district: 'Badin', province: 'Sindh', regionId: 'SND-COASTAL', phTypical: 8.35, ecDsmTypical: 1.87, organicCarbonPct: 0.36, texture: 'Sandy Loam' },
        { district: 'Thatta', province: 'Sindh', regionId: 'SND-COASTAL', phTypical: 8.40, ecDsmTypical: 2.10, organicCarbonPct: 0.32, texture: 'Loam' },
        { district: 'Mirpurkhas', province: 'Sindh', regionId: 'SND-UPPER', phTypical: 8.20, ecDsmTypical: 2.40, organicCarbonPct: 0.30, texture: 'Sandy Loam to Clay' },
        { district: 'Nawabshah', province: 'Sindh', regionId: 'SND-UPPER', phTypical: 8.30, ecDsmTypical: 2.80, organicCarbonPct: 0.28, texture: 'Clay Loam' },
        { district: 'Sahiwal', province: 'Punjab', regionId: 'PUN-PLAINS', phTypical: 7.95, ecDsmTypical: 1.80, organicCarbonPct: 0.38, texture: 'Clay Loam' },
        { district: 'Okara', province: 'Punjab', regionId: 'PUN-PLAINS', phTypical: 8.00, ecDsmTypical: 1.20, organicCarbonPct: 0.41, texture: 'Loam' },
        { district: 'Faisalabad', province: 'Punjab', regionId: 'PUN-PLAINS', phTypical: 7.90, ecDsmTypical: 1.50, organicCarbonPct: 0.40, texture: 'Loam to Clay Loam' },
        { district: 'Khushab', province: 'Punjab', regionId: 'PUN-PLAINS', phTypical: 8.10, ecDsmTypical: 1.60, organicCarbonPct: 0.35, texture: 'Sandy Loam' },
        { district: 'Swat', province: 'KPK', regionId: 'KPK-VALLEY', phTypical: 7.55, ecDsmTypical: 0.65, organicCarbonPct: 0.70, texture: 'Clay Loam' },
        { district: 'Mardan', province: 'KPK', regionId: 'KPK-VALLEY', phTypical: 7.80, ecDsmTypical: 0.90, organicCarbonPct: 0.60, texture: 'Loam' },
        { district: 'Charsadda', province: 'KPK', regionId: 'KPK-VALLEY', phTypical: 7.75, ecDsmTypical: 0.80, organicCarbonPct: 0.65, texture: 'Loam' },
        { district: 'Qilla Saifullah', province: 'Balochistan', regionId: 'BAL-UPLANDS', phTypical: 8.00, ecDsmTypical: 1.30, organicCarbonPct: 0.32, texture: 'Sandy Loam' },
        { district: 'Killa Saifullah', province: 'Balochistan', regionId: 'BAL-UPLANDS', phTypical: 8.00, ecDsmTypical: 1.30, organicCarbonPct: 0.32, texture: 'Sandy Loam' },
        { district: 'Nasirabad', province: 'Balochistan', regionId: 'BAL-UPLANDS', phTypical: 7.90, ecDsmTypical: 2.20, organicCarbonPct: 0.30, texture: 'Sandy Loam' },
        { district: 'Pishin', province: 'Balochistan', regionId: 'BAL-UPLANDS', phTypical: 7.80, ecDsmTypical: 1.10, organicCarbonPct: 0.35, texture: 'Sandy Loam' },
    ];

    for (const dp of districtProfiles) {
        await prisma.soilProfileDistrict.upsert({
            where: { district: dp.district },
            update: {
                province: dp.province,
                regionId: dp.regionId,
                phTypical: dp.phTypical,
                ecDsmTypical: dp.ecDsmTypical,
                organicCarbonPct: dp.organicCarbonPct,
                texture: dp.texture,
            },
            create: { ...dp },
        });
    }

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

    // ── CROP ROTATION SCENARIOS ───────────────────────────
    const rotationScenarios = [
        {
            id: 'LEGUME',
            cropId: 'TOMATO',
            label: 'Pulse / Legume (Mung, Mash, Chickpea, Lentil, Berseem)',
            nCreditKgStage1: 8.0,
            nDebitKgStage1StubbleIn: 0,
            nDebitKgStage1StubbleRemoved: 0,
            applyCredit: true,
            applyDebit: false,
            biomassRemovalCreditFactor: 0.6,
            rationale: 'Symbiotic N fixation reduces Stage 1 basal nitrogen requirement (60% if biomass removed).',
        },
        {
            id: 'WHEAT',
            cropId: 'TOMATO',
            label: 'Wheat',
            nCreditKgStage1: 0,
            nDebitKgStage1StubbleIn: 6.0,
            nDebitKgStage1StubbleRemoved: 0,
            applyCredit: false,
            applyDebit: true,
            biomassRemovalCreditFactor: 1.0,
            rationale: 'High C:N ratio of wheat straw (~80:1) causes temporary microbial N immobilisation.',
        },
        {
            id: 'MAIZE',
            cropId: 'TOMATO',
            label: 'Maize / Corn',
            nCreditKgStage1: 0,
            nDebitKgStage1StubbleIn: 6.0,
            nDebitKgStage1StubbleRemoved: 0,
            applyCredit: false,
            applyDebit: true,
            biomassRemovalCreditFactor: 1.0,
            rationale: 'Heavy N uptake and stover incorporation immobilise soil nitrogen.',
        },
        {
            id: 'COTTON',
            cropId: 'TOMATO',
            label: 'Cotton',
            nCreditKgStage1: 0,
            nDebitKgStage1StubbleIn: 4.0,
            nDebitKgStage1StubbleRemoved: 2.0,
            applyCredit: false,
            applyDebit: true,
            biomassRemovalCreditFactor: 1.0,
            rationale: 'Deep-rooted cotton leaves moderate residual N deficit.',
        },
        {
            id: 'RICE',
            cropId: 'TOMATO',
            label: 'Rice',
            nCreditKgStage1: 0,
            nDebitKgStage1StubbleIn: 6.0,
            nDebitKgStage1StubbleRemoved: 0,
            applyCredit: false,
            applyDebit: true,
            biomassRemovalCreditFactor: 1.0,
            rationale: 'Rice stubble incorporation temporarily immobilises mineral N.',
        },
        {
            id: 'SOLANACEOUS',
            cropId: 'TOMATO',
            label: 'Solanaceous Crop (Tomato, Potato, Chili, Brinjal)',
            nCreditKgStage1: 0,
            nDebitKgStage1StubbleIn: 2.0,
            nDebitKgStage1StubbleRemoved: 2.0,
            applyCredit: false,
            applyDebit: true,
            biomassRemovalCreditFactor: 1.0,
            rationale: 'Same family increases Bacterial Wilt and Nematode pressure; slight N depletion.',
        },
        {
            id: 'FALLOW',
            cropId: 'TOMATO',
            label: 'Fallow / Bare Field',
            nCreditKgStage1: 5.0,
            nDebitKgStage1StubbleIn: 0,
            nDebitKgStage1StubbleRemoved: 0,
            applyCredit: true,
            applyDebit: false,
            biomassRemovalCreditFactor: 1.0,
            rationale: 'Organic matter mineralisation during fallow releases a modest N pool.',
        },
    ];

    for (const rs of rotationScenarios) {
        await prisma.cropRotationScenario.upsert({
            where: { id: rs.id },
            update: { ...rs },
            create: { ...rs },
        });
    }
    console.log('✓ Crop rotation scenarios');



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
            riskWindowStageNums: [2, 3, 4],
        },
    ];

    const triggerIds = triggers.map(t => `TRIGGER-${t.diseaseId}`);
    await prisma.diseaseWeatherTrigger.deleteMany({
        where: { id: { notIn: triggerIds } },
    });

    for (const t of triggers) {
        const id = `TRIGGER-${t.diseaseId}`;
        await prisma.diseaseWeatherTrigger.upsert({
            where: { id },
            update: {
                diseaseId: t.diseaseId,
                tempMinC: t.tempMinC,
                tempMaxC: t.tempMaxC,
                humidityPctMin: t.humidityPctMin,
                humidityPctMax: t.humidityPctMax,
                consecutiveDays: t.consecutiveDays,
                rainfallMmTrigger: t.rainfallMmTrigger,
                riskWindowStageNums: t.riskWindowStageNums,
            },
            create: {
                id,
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

    // ── DISEASE TUNNEL ADJUSTMENTS ────────────────────────
    const tunnelAdjustments = [
        { diseaseId: 'LATE_BLIGHT', simple: 1.50, advanced: 1.35 },
        { diseaseId: 'EARLY_BLIGHT', simple: 1.45, advanced: 1.35 },
        { diseaseId: 'TYLCV', simple: 0.40, advanced: 0.20 },
        { diseaseId: 'BACTERIAL_WILT', simple: 1.20, advanced: 1.15 },
        { diseaseId: 'POWDERY_MILDEW', simple: 1.35, advanced: 1.40 },
        { diseaseId: 'BLOSSOM_END_ROT', simple: 1.20, advanced: 1.20 },
    ];

    for (const adj of tunnelAdjustments) {
        const entries = [
            { tunnelTypeId: 'OPEN_FIELD', riskMultiplier: 1.00 },
            { tunnelTypeId: 'TUNNEL_SIMPLE', riskMultiplier: adj.simple },
            { tunnelTypeId: 'TUNNEL_ADVANCED', riskMultiplier: adj.advanced },
        ];
        for (const e of entries) {
            await prisma.diseaseTunnelAdjustment.upsert({
                where: {
                    diseaseId_tunnelTypeId: {
                        diseaseId: adj.diseaseId,
                        tunnelTypeId: e.tunnelTypeId,
                    },
                },
                update: { riskMultiplier: e.riskMultiplier },
                create: {
                    diseaseId: adj.diseaseId,
                    tunnelTypeId: e.tunnelTypeId,
                    riskMultiplier: e.riskMultiplier,
                },
            });
        }
    }
    console.log('✓ Disease tunnel adjustments');

    console.log('\nSeed complete.');


}

main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(async () => { await prisma.$disconnect(); });