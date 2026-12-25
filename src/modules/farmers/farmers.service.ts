import prisma from "../../config/database";
import { CreateFarmerInput, UpdateFarmerInput } from "./farmers.schema";
import logger from "../../config/logger";

class FarmersService {
    async createFarmer(data: CreateFarmerInput) {
        const farmer = await prisma.farmer.create({
            data: {
                fullName: data.fullName,
                phoneNumber: data.phoneNumber,
                province: data.province,
                district: data.district,
                preferredLanguage: data.preferredLanguage,
                farmingExperienceYears: data.farmingExperienceYears,
            },
        });

        logger.info(`Farmer created: ${farmer.id}`);
        const { passwordHash, ...safe } = farmer;
        return safe;
    }

    async getAllFarmers() {
        const farmers = await prisma.farmer.findMany({
            include: { plots: true },
            orderBy: { createdAt: 'desc' }
        });
        return farmers.map(({ passwordHash, ...f }) => f);
    }

    async getFarmerById(id: string) {
        const farmer = await prisma.farmer.findUnique({
            where: { id },
            include: { plots: true },
        });

        if (!farmer) throw new Error('FARMER_NOT_FOUND');

        const { passwordHash, ...safe } = farmer;
        return safe;
    }

    async updateFarmer(id: string, data: UpdateFarmerInput) {
        await this.getFarmerById(id);

        const updated = await prisma.farmer.update({
            where: { id },
            data,
        });

        logger.info(`Farmer updated: ${id}`);
        const { passwordHash, ...safe } = updated;
        return safe;
    }

    async deleteFarmer(id: string) {
        await this.getFarmerById(id);

        await prisma.farmer.delete({
            where: { id },
        });

        logger.info(`Farmer deleted: ${id}`);
    }
}

export default new FarmersService();