import prisma from '../../config/database';
import { CreateFarmPlotInput, UpdateFarmPlotInput } from './farm-plots.schema';
import { resolveRegion } from '../../services/region-resolver';
import { resolveSoilData } from '../../services/soil-fallback';
import logger from '../../config/logger';

class FarmPlotsService {

    async createPlot(data: CreateFarmPlotInput) {
        const farmer = await prisma.farmer.findUnique({ where: { id: data.farmerId } });
        if (!farmer) throw new Error('FARMER_NOT_FOUND');

        const regionId = await resolveRegion(
            data.latitude,
            data.longitude,
            data.district ?? null,
            data.province ?? null
        );
        if (regionId) {
            logger.info(`Region resolved: ${regionId} for (${data.latitude}, ${data.longitude})`);
        } else {
            logger.warn(`No region matched for (${data.latitude}, ${data.longitude})`);
        }

        const plot = await prisma.farmPlot.create({
            data: {
                farmerId: data.farmerId,
                plotName: data.plotName,
                latitude: data.latitude,
                longitude: data.longitude,
                areaAcres: data.areaAcres,
                province: data.province,
                district: data.district,
                regionId,
                farmingTypeId: data.farmingTypeId,
                irrigationSourceId: data.irrigationSourceId,
                irrigationEcDsm: data.irrigationEcDsm,
            },
        });

        try {
            await resolveSoilData(
                plot.id,
                data.latitude,
                data.longitude,
                data.district ?? null,
                data.province ?? null,
                regionId
            );
        } catch (err) {
            logger.error(`Soil resolution failed for plot ${plot.id}`, err);
        }

        return plot;
    }

    async getAllPlots() {
        return prisma.farmPlot.findMany({
            orderBy: { createdAt: 'desc' },
            include: { region: true, farmingType: true },
        });
    }

    async getPlotById(id: string) {
        const plot = await prisma.farmPlot.findUnique({
            where: { id },
            include: {
                region: true,
                farmingType: true,
                irrigationSource: true,
                soilData: { where: { isActive: true } },
                cycles: true,
            },
        });

        if (!plot) throw new Error('PLOT_NOT_FOUND');
        return plot;
    }

    async getPlotsByFarmer(farmerId: string) {
        return prisma.farmPlot.findMany({
            where: { farmerId },
            orderBy: { createdAt: 'desc' },
            include: {
                region: true,
                farmingType: true,
                soilData: { where: { isActive: true }, select: { id: true } },
                cycles: {
                    where: { status: 'ACTIVE' },
                    select: { id: true, transplantDate: true },
                    take: 1,
                },
            },
        });
    }

    async updatePlot(id: string, data: UpdateFarmPlotInput) {
        const existing = await this.getPlotById(id);

        const locationChanged =
            (data.latitude !== undefined && data.latitude !== Number(existing.latitude)) ||
            (data.longitude !== undefined && data.longitude !== Number(existing.longitude)) ||
            (data.district !== undefined && data.district !== existing.district) ||
            (data.province !== undefined && data.province !== existing.province);

        const nextLat = data.latitude ?? Number(existing.latitude);
        const nextLon = data.longitude ?? Number(existing.longitude);
        const nextDistrict = data.district !== undefined ? data.district : existing.district;
        const nextProvince = data.province !== undefined ? data.province : existing.province;

        const regionId = locationChanged
            ? await resolveRegion(nextLat, nextLon, nextDistrict ?? null, nextProvince ?? null)
            : existing.regionId;

        const updated = await prisma.farmPlot.update({
            where: { id },
            data: {
                ...data,
                ...(locationChanged ? { regionId } : {}),
            },
        });

        if (locationChanged) {
            const hasLabData = existing.soilData.some(
                (s) => s.isActive && s.dataSource === 'FARMER_LAB'
            );

            if (!hasLabData) {
                await prisma.plotSoilData.updateMany({
                    where: { plotId: id, isActive: true, dataSource: { not: 'FARMER_LAB' } },
                    data: { isActive: false },
                });

                try {
                    await resolveSoilData(
                        id,
                        nextLat,
                        nextLon,
                        nextDistrict ?? null,
                        nextProvince ?? null,
                        regionId ?? null
                    );
                } catch (err) {
                    logger.error(`Soil re-resolution failed for plot ${id}`, err);
                }
            }
        }

        logger.info(`Plot updated: ${id}`);
        return updated;
    }

    async deletePlot(id: string) {
        await this.getPlotById(id);
        await prisma.farmPlot.delete({ where: { id } });
        logger.info(`Plot deleted: ${id}`);
    }
}

export default new FarmPlotsService();