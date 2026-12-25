import axios from "axios";
import prisma from "../config/database";
import logger from "../config/logger";

function normalizeName(value: string): string {
    return value
        .replace(/\b(District|Tehsil|City|Division)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeProvince(province: string): string {
    const p = province.trim().toLowerCase();
    if (p === 'punjab' || p.includes('islamabad')) return 'Punjab';
    if (p === 'sindh') return 'Sindh';
    if (p === 'balochistan') return 'Balochistan';
    if (p === 'kpk' || p.includes('khyber')) return 'KPK';
    return province.trim();
}

export async function lookupBaseline(
    district: string | null,
    regionId: string | null,
    province: string | null
) {
    if (district) {
        const cleanDistrict = normalizeName(district);
        const districtProfile = await prisma.soilProfileDistrict.findFirst({
            where: { district: { equals: cleanDistrict, mode: 'insensitive' } },
        });
        if (districtProfile) {
            return {
                dataSource: 'DISTRICT_FALLBACK' as const,
                confidenceLevel: 'LOW' as const,
                ph: districtProfile.phTypical,
                ecDsm: districtProfile.ecDsmTypical,
                organicCarbonPct: districtProfile.organicCarbonPct,
                texture: districtProfile.texture,
            };
        }
    }

    if (regionId) {
        const regionalProfile = await prisma.soilProfileRegional.findFirst({
            where: { regionId },
        });
        if (regionalProfile) {
            return {
                dataSource: 'REGIONAL_FALLBACK' as const,
                confidenceLevel: 'LOW' as const,
                ph: regionalProfile.phTypical,
                ecDsm: regionalProfile.ecDsmTypical,
                organicCarbonPct: regionalProfile.organicCarbonPctTypical,
                texture: regionalProfile.texture,
            };
        }
    }

    if (province) {
        const cleanProvince = normalizeProvince(province);
        const provinceProfile = await prisma.soilProfileProvince.findFirst({
            where: { province: { equals: cleanProvince, mode: 'insensitive' } },
        });
        if (provinceProfile) {
            return {
                dataSource: 'PROVINCE_FALLBACK' as const,
                confidenceLevel: 'LOW' as const,
                ph: provinceProfile.phTypical,
                ecDsm: provinceProfile.ecDsmTypical,
                organicCarbonPct: provinceProfile.organicCarbonPct,
                texture: null,
            };
        }
    }

    return null;
}

async function saveFallbackSoilData(
    plotId: string,
    payload: {
        dataSource: string;
        confidenceLevel: string;
        ph: any;
        ecDsm: any;
        organicCarbonPct: any;
        texture?: string | null;
    }
) {
    // Guard against overwriting an existing active FARMER_LAB row
    const lab = await prisma.plotSoilData.findFirst({
        where: { plotId, isActive: true, dataSource: 'FARMER_LAB' },
    });
    if (lab) return lab;

    await prisma.plotSoilData.updateMany({
        where: { plotId, isActive: true, dataSource: { not: 'FARMER_LAB' } },
        data: { isActive: false },
    });

    return prisma.plotSoilData.create({
        data: {
            plotId,
            dataSource: payload.dataSource,
            confidenceLevel: payload.confidenceLevel,
            ph: payload.ph,
            ecDsm: payload.ecDsm,
            organicCarbonPct: payload.organicCarbonPct,
            texture: payload.texture ?? null,
            isActive: true,
        },
    });
}

export async function resolveSoilData(
    plotId: string,
    latitude: number,
    longitude: number,
    district: string | null,
    province: string | null,
    regionId: string | null = null
) {
    // Tier 1 — Always prefer active FARMER_LAB record, else any active record
    const existingLab = await prisma.plotSoilData.findFirst({
        where: { plotId, isActive: true, dataSource: 'FARMER_LAB' },
    });
    if (existingLab) {
        logger.info(`Soil data: using FARMER_LAB record for plot ${plotId}`);
        return existingLab;
    }

    const existingActive = await prisma.plotSoilData.findFirst({
        where: { plotId, isActive: true },
        orderBy: { recordedAt: 'desc' },
    });
    if (existingActive) {
        logger.info(`Soil data: using existing active record for plot ${plotId}`);
        return existingActive;
    }

    // Load best local baseline once (used for Tier 2 EC/texture enrichment and Tiers 3–5)
    const baseline = await lookupBaseline(district, regionId, province);

    // Tier 2 — SoilGrids API (with repeated query params, dg/kg -> % conversion, 3.5s timeout)
    try {
        const params = new URLSearchParams();
        params.append('lon', String(longitude));
        params.append('lat', String(latitude));
        params.append('property', 'phh2o');
        params.append('property', 'soc');
        params.append('depth', '0-5cm');
        params.append('value', 'mean');

        const url = `https://rest.isric.org/soilgrids/v2.0/properties/query?${params.toString()}`;
        const response = await axios.get(url, { timeout: 3500 });

        const layers = response.data?.properties?.layers ?? [];
        const phRaw = layers.find((l: any) => l.name === 'phh2o')?.depths?.[0]?.values?.mean;
        const socRaw = layers.find((l: any) => l.name === 'soc')?.depths?.[0]?.values?.mean;

        const ph = typeof phRaw === 'number' ? phRaw / 10 : null;
        const soc = typeof socRaw === 'number' ? socRaw / 100 : null; // dg/kg -> %

        if (ph !== null) {
            const saved = await saveFallbackSoilData(plotId, {
                dataSource: 'SOILGRIDS_API',
                confidenceLevel: 'MEDIUM',
                ph,
                ecDsm: baseline?.ecDsm ?? 0.8,
                organicCarbonPct: soc ?? baseline?.organicCarbonPct ?? null,
                texture: baseline?.texture ?? null,
            });
            logger.info(`Soil data: SoilGrids API success for plot ${plotId}`);
            return saved;
        }
    } catch {
        logger.warn(`Soil data: SoilGrids API failed for plot ${plotId}, using local fallback`);
    }

    // Tiers 3–5 — District → Regional → Province → Generic
    if (baseline) {
        const saved = await saveFallbackSoilData(plotId, baseline);
        logger.info(`Soil data: ${baseline.dataSource} used for plot ${plotId}`);
        return saved;
    }

    const saved = await saveFallbackSoilData(plotId, {
        dataSource: 'GENERIC_FALLBACK',
        confidenceLevel: 'LOW',
        ph: 7.8,
        ecDsm: 0.8,
        organicCarbonPct: 0.5,
        texture: null,
    });
    logger.warn(`Soil data: using Pakistan generic fallback for plot ${plotId}`);
    return saved;
}
