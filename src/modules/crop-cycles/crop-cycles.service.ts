import prisma from '../../config/database';
import { CreateCropCycleInput, UpdateCropCycleInput } from './crop-cycles.schema';
import logger from '../../config/logger';

class CropCyclesService {

    async createCycle(data: CreateCropCycleInput) {
        const plot = await prisma.farmPlot.findUnique({ where: { id: data.plotId } });
        if (!plot) throw new Error('PLOT_NOT_FOUND');

        const crop = await prisma.crop.findUnique({ where: { id: data.cropId } });
        if (!crop) throw new Error('CROP_NOT_FOUND');

        const npkTier = await prisma.npkTier.findUnique({ where: { id: data.npkTierId } });
        if (!npkTier) throw new Error('NPK_TIER_NOT_FOUND');
        if (npkTier.cropId !== data.cropId) throw new Error('NPK_TIER_CROP_MISMATCH');

        // Block starting a new cycle if this plot already has one active
        const existingActive = await prisma.cropCycle.findFirst({
            where: { plotId: data.plotId, status: 'ACTIVE' },
        });
        if (existingActive) throw new Error('PLOT_ALREADY_HAS_ACTIVE_CYCLE');

        const cycle = await prisma.cropCycle.create({
            data: {
                plotId: data.plotId,
                cropId: data.cropId,
                npkTierId: data.npkTierId,
                varietyName: data.varietyName,
                previousCropId: data.previousCropId,
                stubbleIncorporated: data.stubbleIncorporated,
                transplantDate: new Date(data.transplantDate),
                expectedHarvestDate: data.expectedHarvestDate ? new Date(data.expectedHarvestDate) : null,
                status: 'ACTIVE',
            },
        });

        logger.info(`Crop cycle created: ${cycle.id} | crop: ${data.cropId} | plot: ${data.plotId}`);
        return cycle;
    }

    async getAllCycles() {
        return prisma.cropCycle.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                crop: true,
                plot: { include: { region: true } },
                npkTier: true,
            },
        });
    }

    async getActiveCycles(farmerId: string) {
        return prisma.cropCycle.findMany({
            where: {
                status: 'ACTIVE',
                plot: { farmerId },  // only this farmer's cycles
            },
            orderBy: { transplantDate: 'asc' },
            include: {
                crop: true,
                plot: {
                    include: {
                        region: true,
                        farmingType: true,
                        irrigationSource: true,
                        soilData: { where: { isActive: true } },
                    },
                },
                npkTier: true,
            },
        });
    }

    async getCycleById(id: string) {
        const cycle = await prisma.cropCycle.findUnique({
            where: { id },
            include: {
                crop: true,
                plot: {
                    include: {
                        region: true,
                        farmingType: true,
                        irrigationSource: true,
                        soilData: { where: { isActive: true } },
                    },
                },
                npkTier: true,
                stageLogs: { orderBy: { enteredAt: 'desc' } },
                fertRecs: {
                    orderBy: { generatedAt: 'desc' },
                    include: { items: true },
                },
                diseaseAlerts: {
                    where: { isDismissed: false },
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        if (!cycle) throw new Error('CYCLE_NOT_FOUND');
        return cycle;
    }

    async getCyclesByPlot(plotId: string) {
        return prisma.cropCycle.findMany({
            where: { plotId },
            orderBy: { createdAt: 'desc' },
            include: { crop: true, npkTier: true },
        });
    }

    async updateCycle(id: string, data: UpdateCropCycleInput) {
        await this.getCycleById(id);

        const updated = await prisma.cropCycle.update({
            where: { id },
            data: {
                status: data.status,
                varietyName: data.varietyName,
                actualHarvestDate: data.actualHarvestDate
                    ? new Date(data.actualHarvestDate)
                    : undefined,
                expectedHarvestDate: data.expectedHarvestDate
                    ? new Date(data.expectedHarvestDate)
                    : undefined,
            },
        });

        logger.info(`Crop cycle updated: ${id}`);
        return updated;
    }


    async completeCycle(id: string) {
        const cycle = await prisma.cropCycle.findUnique({ where: { id } });
        if (!cycle) throw new Error('CYCLE_NOT_FOUND');
        if (cycle.status !== 'ACTIVE') throw new Error('CYCLE_NOT_ACTIVE');

        const updated = await prisma.cropCycle.update({
            where: { id },
            data: {
                status: 'COMPLETED',
                actualHarvestDate: new Date(),
            },
        });

        logger.info(`Crop cycle completed: ${id}`);
        return updated;
    }

    async getCurrentStage(cycleId: string) {
        const cycle = await prisma.cropCycle.findUnique({
            where: { id: cycleId },
            include: { crop: true },
        });

        if (!cycle) throw new Error('CYCLE_NOT_FOUND');

        const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
        const nowPktDay = Math.floor((Date.now() + PKT_OFFSET_MS) / 86_400_000);
        const transplantDay = Math.floor(new Date(cycle.transplantDate).getTime() / 86_400_000);
        const daysSinceTransplant = nowPktDay - transplantDay;

        // Query DB for stage — crop-agnostic, works for any crop
        const stage = await prisma.growthStage.findFirst({
            where: {
                cropId: cycle.cropId,
                daysFromTransplantStart: { lte: daysSinceTransplant },
                daysFromTransplantEnd: { gte: daysSinceTransplant },
            },
        });

        return { stage, daysSinceTransplant };
    }
}

export default new CropCyclesService();
