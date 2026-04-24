-- CreateTable
CREATE TABLE "crops" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "urduName" TEXT,
    "family" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "phPenaltyTrigger" DECIMAL(4,2) NOT NULL DEFAULT 7.2,
    "phPenaltyKappa" DECIMAL(5,4) NOT NULL DEFAULT 0.35,
    "ecPenaltyTrigger" DECIMAL(4,2) NOT NULL DEFAULT 2.0,
    "ecPenaltyLambda" DECIMAL(5,4) NOT NULL DEFAULT 0.15,
    "ecKCap" DECIMAL(4,2) NOT NULL DEFAULT 1.60,

    CONSTRAINT "crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_parameters" (
    "id" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "optimalTempMinC" DECIMAL(4,1),
    "optimalTempMaxC" DECIMAL(4,1),
    "floweringFailBelowC" DECIMAL(4,1),
    "floweringFailAboveC" DECIMAL(4,1),
    "frostKillTempC" DECIMAL(4,1),
    "ecThresholdNoStress" DECIMAL(4,1),
    "ecThreshold50PctLoss" DECIMAL(4,1),
    "optimalPhMin" DECIMAL(4,2),
    "optimalPhMax" DECIMAL(4,2),
    "cropDurationDays" INTEGER,
    "nurseryDurationDays" INTEGER,
    "plantsPerAcreTypical" INTEGER,

    CONSTRAINT "crop_parameters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_stages" (
    "id" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "stageNumber" INTEGER NOT NULL,
    "stageName" TEXT NOT NULL,
    "daysFromTransplantStart" INTEGER NOT NULL,
    "daysFromTransplantEnd" INTEGER NOT NULL,
    "description" TEXT,

    CONSTRAINT "growth_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regions" (
    "id" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "zoneName" TEXT NOT NULL,
    "focalDistricts" TEXT[],
    "climateType" TEXT,
    "elevationMinM" INTEGER,
    "elevationMaxM" INTEGER,
    "avgAnnualRainfallMm" INTEGER,
    "soilTypeDominant" TEXT,
    "productionSharePct" DECIMAL(5,2),

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "region_seasons" (
    "id" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "seasonName" TEXT NOT NULL,
    "nurserySowingStart" TEXT NOT NULL,
    "nurserySowingEnd" TEXT NOT NULL,
    "transplantingStart" TEXT NOT NULL,
    "transplantingEnd" TEXT NOT NULL,
    "harvestStart" TEXT NOT NULL,
    "harvestEnd" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,

    CONSTRAINT "region_seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "soil_profiles_regional" (
    "id" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,
    "profileName" TEXT NOT NULL,
    "phTypical" DECIMAL(4,2) NOT NULL,
    "ecDsmTypical" DECIMAL(5,2) NOT NULL,
    "organicCarbonPctTypical" DECIMAL(4,2),
    "texture" TEXT,

    CONSTRAINT "soil_profiles_regional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "soil_profiles_district" (
    "district" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "regionId" TEXT,
    "phTypical" DECIMAL(4,2) NOT NULL,
    "ecDsmTypical" DECIMAL(5,2) NOT NULL,
    "organicCarbonPct" DECIMAL(4,2),
    "texture" TEXT,

    CONSTRAINT "soil_profiles_district_pkey" PRIMARY KEY ("district")
);

-- CreateTable
CREATE TABLE "soil_profiles_province" (
    "province" TEXT NOT NULL,
    "phTypical" DECIMAL(4,2) NOT NULL,
    "ecDsmTypical" DECIMAL(5,2) NOT NULL,
    "organicCarbonPct" DECIMAL(4,2),

    CONSTRAINT "soil_profiles_province_pkey" PRIMARY KEY ("province")
);

-- CreateTable
CREATE TABLE "water_source_types" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "qualityClass" TEXT NOT NULL,
    "defaultEcDsm" DECIMAL(5,2) NOT NULL,
    "ecAdditionToSoil" DECIMAL(5,2) NOT NULL,
    "nModifier" DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    "pModifier" DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    "kModifier" DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    "mopProhibited" BOOLEAN NOT NULL DEFAULT false,
    "preferredKSourceId" TEXT,
    "preferredNSourceId" TEXT,
    "gypsumKgPerAcre" INTEGER NOT NULL DEFAULT 0,
    "sulphurKgPerAcre" INTEGER NOT NULL DEFAULT 0,
    "kCreditKgPerAcreSeason" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "leachingFraction" DECIMAL(4,2) NOT NULL DEFAULT 0,
    "alertMessage" TEXT,

    CONSTRAINT "water_source_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tunnel_types" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "tempDayOffsetC" DECIMAL(4,1) NOT NULL DEFAULT 0,
    "tempNightOffsetC" DECIMAL(4,1) NOT NULL DEFAULT 0,
    "rhAbsoluteAdditionPct" DECIMAL(4,1) NOT NULL DEFAULT 0,
    "rhCapPct" INTEGER NOT NULL DEFAULT 100,
    "fungalRiskMultiplier" DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    "bacterialRiskMultiplier" DECIMAL(4,2) NOT NULL DEFAULT 1.00,

    CONSTRAINT "tunnel_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commercial_fertilizers" (
    "id" TEXT NOT NULL,
    "commercialName" TEXT NOT NULL,
    "grade" TEXT,
    "bagWeightKg" INTEGER NOT NULL DEFAULT 50,
    "nKgPerBag" DECIMAL(5,2),
    "pElementalKgPerBag" DECIMAL(5,2),
    "kElementalKgPerBag" DECIMAL(5,2),
    "phSuitability" TEXT,
    "typicalPricePkrPerBag" INTEGER,

    CONSTRAINT "commercial_fertilizers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "npk_tiers" (
    "id" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "totalSeasonNKg" DECIMAL(6,2) NOT NULL,
    "totalSeasonPKg" DECIMAL(6,2) NOT NULL,
    "totalSeasonKKg" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "npk_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "npk_stage_requirements" (
    "id" TEXT NOT NULL,
    "tierId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "nKg" DECIMAL(6,2) NOT NULL,
    "pElementalKg" DECIMAL(6,2) NOT NULL,
    "kElementalKg" DECIMAL(6,2) NOT NULL,
    "applicationNote" TEXT,

    CONSTRAINT "npk_stage_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_rotation_scenarios" (
    "id" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "nCreditKgStage1" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "nDebitKgStage1StubbleIn" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "nDebitKgStage1StubbleRemoved" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "applyCredit" BOOLEAN NOT NULL DEFAULT false,
    "applyDebit" BOOLEAN NOT NULL DEFAULT false,
    "biomassRemovalCreditFactor" DECIMAL(4,2) NOT NULL DEFAULT 1.0,
    "rationale" TEXT,

    CONSTRAINT "crop_rotation_scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diseases" (
    "id" TEXT NOT NULL,
    "diseaseName" TEXT NOT NULL,
    "commonNameUrdu" TEXT,
    "pathogenType" TEXT,
    "vector" TEXT,
    "cureAvailable" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "diseases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_disease_map" (
    "id" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "diseaseId" TEXT NOT NULL,
    "defaultAlertLevel" TEXT NOT NULL,

    CONSTRAINT "crop_disease_map_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disease_weather_triggers" (
    "id" TEXT NOT NULL,
    "diseaseId" TEXT NOT NULL,
    "tempMinC" DECIMAL(5,1),
    "tempMaxC" DECIMAL(5,1),
    "humidityPctMin" INTEGER,
    "humidityPctMax" INTEGER,
    "consecutiveDays" INTEGER NOT NULL DEFAULT 1,
    "rainfallMmTrigger" DECIMAL(5,1),
    "riskWindowStageNums" INTEGER[],

    CONSTRAINT "disease_weather_triggers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disease_tunnel_adjustments" (
    "id" TEXT NOT NULL,
    "diseaseId" TEXT NOT NULL,
    "tunnelTypeId" TEXT NOT NULL,
    "riskMultiplier" DECIMAL(4,2) NOT NULL,

    CONSTRAINT "disease_tunnel_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmers" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "province" TEXT,
    "district" TEXT,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'ur',
    "farmingExperienceYears" INTEGER,
    "passwordHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_plots" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "plotName" TEXT,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "areaAcres" DECIMAL(7,3) NOT NULL,
    "province" TEXT,
    "district" TEXT,
    "regionId" TEXT,
    "farmingTypeId" TEXT NOT NULL,
    "irrigationSourceId" TEXT,
    "irrigationEcDsm" DECIMAL(5,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_plots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plot_soil_data" (
    "id" SERIAL NOT NULL,
    "plotId" TEXT NOT NULL,
    "dataSource" TEXT NOT NULL,
    "confidenceLevel" TEXT NOT NULL,
    "ph" DECIMAL(4,2),
    "ecDsm" DECIMAL(5,2),
    "organicCarbonPct" DECIMAL(4,2),
    "texture" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plot_soil_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crop_cycles" (
    "id" TEXT NOT NULL,
    "plotId" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "npkTierId" TEXT NOT NULL,
    "varietyName" TEXT,
    "previousCropId" TEXT,
    "stubbleIncorporated" BOOLEAN,
    "transplantDate" TIMESTAMP(3) NOT NULL,
    "expectedHarvestDate" TIMESTAMP(3),
    "actualHarvestDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crop_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_stage_logs" (
    "id" SERIAL NOT NULL,
    "cycleId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "enteredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "daysSinceTransplant" INTEGER NOT NULL,

    CONSTRAINT "cycle_stage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weather_logs" (
    "id" SERIAL NOT NULL,
    "plotId" TEXT NOT NULL,
    "readingDate" DATE NOT NULL,
    "rawTempMaxC" DECIMAL(5,2),
    "rawTempMinC" DECIMAL(5,2),
    "rawTempAvgC" DECIMAL(5,2),
    "rawHumidityPct" DECIMAL(5,2),
    "rawRainfallMm" DECIMAL(6,2),
    "adjTempMaxC" DECIMAL(5,2),
    "adjTempMinC" DECIMAL(5,2),
    "adjTempAvgC" DECIMAL(5,2),
    "adjHumidityPct" DECIMAL(5,2),
    "leafWetnessHours" DECIMAL(4,1),

    CONSTRAINT "weather_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fertilizer_recs" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "soilPhUsed" DECIMAL(4,2),
    "soilEcUsed" DECIMAL(5,2),
    "effectiveEcUsed" DECIMAL(5,2),
    "irrigationEcUsed" DECIMAL(5,2),
    "nAdjKg" DECIMAL(7,2),
    "pAdjKg" DECIMAL(7,2),
    "kAdjKg" DECIMAL(7,2),
    "gypsumKgRecommended" DECIMAL(7,2),
    "sulphurKgRecommended" DECIMAL(7,2),
    "fertilizerRoute" TEXT,
    "kSourceId" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedByFarmer" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "fertilizer_recs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fertilizer_rec_items" (
    "id" SERIAL NOT NULL,
    "recId" TEXT NOT NULL,
    "fertilizerId" TEXT NOT NULL,
    "bagsRequired" DECIMAL(6,2) NOT NULL,
    "kgTotal" DECIMAL(7,2) NOT NULL,
    "applicationTiming" TEXT,
    "purpose" TEXT,

    CONSTRAINT "fertilizer_rec_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disease_alerts" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "diseaseId" TEXT NOT NULL,
    "alertSource" TEXT NOT NULL,
    "alertLevel" TEXT NOT NULL,
    "triggerTempC" DECIMAL(5,2),
    "triggerHumidityPct" DECIMAL(5,2),
    "isDismissed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disease_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dsv_accumulation" (
    "id" SERIAL NOT NULL,
    "cycleId" TEXT NOT NULL,
    "asOfDate" DATE NOT NULL,
    "cumulativeDsv" INTEGER NOT NULL DEFAULT 0,
    "lastResetDate" DATE,

    CONSTRAINT "dsv_accumulation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_logs" (
    "id" SERIAL NOT NULL,
    "farmerId" TEXT NOT NULL,
    "notificationType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "delivered" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crops_name_key" ON "crops"("name");

-- CreateIndex
CREATE UNIQUE INDEX "crop_parameters_cropId_key" ON "crop_parameters"("cropId");

-- CreateIndex
CREATE UNIQUE INDEX "growth_stages_cropId_stageNumber_key" ON "growth_stages"("cropId", "stageNumber");

-- CreateIndex
CREATE UNIQUE INDEX "npk_stage_requirements_tierId_stageId_key" ON "npk_stage_requirements"("tierId", "stageId");

-- CreateIndex
CREATE UNIQUE INDEX "crop_disease_map_cropId_diseaseId_key" ON "crop_disease_map"("cropId", "diseaseId");

-- CreateIndex
CREATE UNIQUE INDEX "disease_tunnel_adjustments_diseaseId_tunnelTypeId_key" ON "disease_tunnel_adjustments"("diseaseId", "tunnelTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "farmers_phoneNumber_key" ON "farmers"("phoneNumber");

-- CreateIndex
CREATE UNIQUE INDEX "weather_logs_plotId_readingDate_key" ON "weather_logs"("plotId", "readingDate");

-- CreateIndex
CREATE UNIQUE INDEX "dsv_accumulation_cycleId_asOfDate_key" ON "dsv_accumulation"("cycleId", "asOfDate");

-- AddForeignKey
ALTER TABLE "crop_parameters" ADD CONSTRAINT "crop_parameters_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_stages" ADD CONSTRAINT "growth_stages_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "region_seasons" ADD CONSTRAINT "region_seasons_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "region_seasons" ADD CONSTRAINT "region_seasons_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soil_profiles_regional" ADD CONSTRAINT "soil_profiles_regional_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soil_profiles_district" ADD CONSTRAINT "soil_profiles_district_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "npk_tiers" ADD CONSTRAINT "npk_tiers_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "npk_stage_requirements" ADD CONSTRAINT "npk_stage_requirements_tierId_fkey" FOREIGN KEY ("tierId") REFERENCES "npk_tiers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "npk_stage_requirements" ADD CONSTRAINT "npk_stage_requirements_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "growth_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_rotation_scenarios" ADD CONSTRAINT "crop_rotation_scenarios_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_disease_map" ADD CONSTRAINT "crop_disease_map_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_disease_map" ADD CONSTRAINT "crop_disease_map_diseaseId_fkey" FOREIGN KEY ("diseaseId") REFERENCES "diseases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disease_weather_triggers" ADD CONSTRAINT "disease_weather_triggers_diseaseId_fkey" FOREIGN KEY ("diseaseId") REFERENCES "diseases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disease_tunnel_adjustments" ADD CONSTRAINT "disease_tunnel_adjustments_diseaseId_fkey" FOREIGN KEY ("diseaseId") REFERENCES "diseases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disease_tunnel_adjustments" ADD CONSTRAINT "disease_tunnel_adjustments_tunnelTypeId_fkey" FOREIGN KEY ("tunnelTypeId") REFERENCES "tunnel_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_plots" ADD CONSTRAINT "farm_plots_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_plots" ADD CONSTRAINT "farm_plots_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "regions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_plots" ADD CONSTRAINT "farm_plots_farmingTypeId_fkey" FOREIGN KEY ("farmingTypeId") REFERENCES "tunnel_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_plots" ADD CONSTRAINT "farm_plots_irrigationSourceId_fkey" FOREIGN KEY ("irrigationSourceId") REFERENCES "water_source_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plot_soil_data" ADD CONSTRAINT "plot_soil_data_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "farm_plots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_cycles" ADD CONSTRAINT "crop_cycles_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "farm_plots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_cycles" ADD CONSTRAINT "crop_cycles_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crop_cycles" ADD CONSTRAINT "crop_cycles_npkTierId_fkey" FOREIGN KEY ("npkTierId") REFERENCES "npk_tiers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_stage_logs" ADD CONSTRAINT "cycle_stage_logs_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "crop_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_stage_logs" ADD CONSTRAINT "cycle_stage_logs_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "growth_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weather_logs" ADD CONSTRAINT "weather_logs_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "farm_plots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fertilizer_recs" ADD CONSTRAINT "fertilizer_recs_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "crop_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fertilizer_rec_items" ADD CONSTRAINT "fertilizer_rec_items_recId_fkey" FOREIGN KEY ("recId") REFERENCES "fertilizer_recs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fertilizer_rec_items" ADD CONSTRAINT "fertilizer_rec_items_fertilizerId_fkey" FOREIGN KEY ("fertilizerId") REFERENCES "commercial_fertilizers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disease_alerts" ADD CONSTRAINT "disease_alerts_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "crop_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disease_alerts" ADD CONSTRAINT "disease_alerts_diseaseId_fkey" FOREIGN KEY ("diseaseId") REFERENCES "diseases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dsv_accumulation" ADD CONSTRAINT "dsv_accumulation_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "crop_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
