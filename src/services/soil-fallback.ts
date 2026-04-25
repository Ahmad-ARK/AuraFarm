import axios from "axios";
import prisma from "../config/database";
import logger from "../config/logger";
import { property } from "zod";
import { tr } from "zod/locales";

export async function resolveSoilData(
    plotId: string,
    latitude: number,
    longitude: number,
    district: string | null,
    province: string | null
) {
    // Tier 1
    const existing = await prisma.plotSoilData.findFirst({
        where: { plotId, isActive: true }
    });

    if (existing) {
        logger.info(`Soil data: using existing active record for plot ${plotId}`);
        return existing;
    }

    // Tier 2
    try {
        const url = `https://rest.isric.org/soilgrids/v2.0/properties/query`;
        const response = await axios.get(url, {
            params: {
                lon: longitude,
                lat: latitude,
                property: ['phh2o', 'soc'],
                depth: '0-5cm',
                value: 'mean',
            },
            timeout: 8000,
        });

        const properties = response.data.properties.layers;
        const phLayer = properties.find((l: any) => l.name === 'phh2o');
        const socLayer = properties.find((l: any) => l.name === 'soc');

        const ph = phLayer?.depths[0]?.values?.mean ? phLayer.depths[0].values.mean / 10 : null;
        const soc = socLayer?.depths[0]?.values?.mean ? phLayer.depths[0].values.mean / 10 : null;

        if (ph) {
            const saved = await prisma.plotSoilData.create({
                data: {
                    plotId,
                    dataSource: 'SOILGRIDS_API',
                    confidenceLevel: 'MEDIUM',
                    ph,
                    organicCarbonPct: soc,
                    isActive: true,
                },
            });
            logger.info(`Soil data: SoilGrids API success for plot ${plotId}`);
            return saved;
        }
    } catch (error) {
        logger.warn(`Soil data: SoilGrids API failed for plot ${plotId}, trying district fallback`);
    }

    //Tier 3 - district fallback
    if (district) {
        const districtProfile = await prisma.soilProfileDistrict.findUnique({
            where: { district }
        });

        if (districtProfile) {
            const saved = await prisma.plotSoilData.create({
                data: {
                    plotId,
                    dataSource: 'DISTRICT_FALLBACK',
                    confidenceLevel: 'LOW',
                    ph: districtProfile.phTypical,
                    ecDsm: districtProfile.ecDsmTypical,
                    organicCarbonPct: districtProfile.organicCarbonPct,
                    isActive: true,
                },
            });
            logger.info(`Soil data: district fallback used for plot ${plotId}`);
            return saved;
        }
    }


    // tier 4 - province fallback
    if (province) {
        const provinceProfile = await prisma.soilProfileProvince.findUnique({
            where: { province }
        });

        if (provinceProfile) {
            const saved = await prisma.plotSoilData.create({
                data: {
                    plotId,
                    dataSource: 'PROVINCE_FALLBACK',
                    confidenceLevel: 'LOW',
                    ph: provinceProfile.phTypical,
                    ecDsm: provinceProfile.ecDsmTypical,
                    organicCarbonPct: provinceProfile.organicCarbonPct,
                    isActive: true,
                },
            });

            logger.info(`Soil data: province fallback used for plot ${plotId}`);
            return saved;
        }
    }

    // Tier 5 — Pakistan generic average (last resort)
    const saved = await prisma.plotSoilData.create({
        data: {
            plotId,
            dataSource: 'GENERIC_FALLBACK',
            confidenceLevel: 'LOW',
            ph: 7.8,
            ecDsm: 1.0,
            organicCarbonPct: 0.5,
            isActive: true,
        },
    });
    logger.warn(`Soil data: using Pakistan generic fallback for plot ${plotId}`);
    return saved;
}