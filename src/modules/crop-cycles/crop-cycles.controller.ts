import { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import cropCyclesService from './crop-cycles.service';
import { createCropCycleSchema, updateCropCycleSchema } from './crop-cycles.schema';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';


class CropCyclesController {

    private async assertCycleOwner(cycleId: string, reqFarmerId: string) {
        const cycle = await prisma.cropCycle.findUnique({
            where: { id: cycleId },
            include: { plot: { select: { farmerId: true } } },
        });
        if (!cycle) throw new Error('CYCLE_NOT_FOUND');
        if (cycle.plot.farmerId !== reqFarmerId) throw new Error('FORBIDDEN');
    }

    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = createCropCycleSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
                return;
            }
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const plot = await prisma.farmPlot.findUnique({ where: { id: parsed.data.plotId } });
            if (!plot) {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            if (plot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const cycle = await cropCyclesService.createCycle(parsed.data);
            res.status(201).json(cycle);
        } catch (error: any) {
            if (error.message === 'PLOT_NOT_FOUND') {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            if (error.message === 'CROP_NOT_FOUND') {
                res.status(404).json({ error: 'Crop not found' });
                return;
            }
            if (error.message === 'NPK_TIER_NOT_FOUND') {
                res.status(404).json({ error: 'NPK tier not found' });
                return;
            }
            if (error.message === 'NPK_TIER_CROP_MISMATCH') {
                res.status(400).json({ error: 'NPK tier does not belong to this crop' });
                return;
            }
            if (error.message === 'PLOT_ALREADY_HAS_ACTIVE_CYCLE') {
                res.status(409).json({ error: 'This plot already has an active crop cycle. End the current cycle before starting a new one.' });
                return;
            }
            next(error);
        }
    }


    async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const cycles = await prisma.cropCycle.findMany({
                where: { plot: { farmerId: reqFarmerId } },
                orderBy: { createdAt: 'desc' },
                include: {
                    crop: true,
                    plot: { include: { region: true } },
                    npkTier: true,
                },
            });
            res.json(cycles);
        } catch (error) {
            next(error);
        }
    }

    async getActive(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const cycles = await cropCyclesService.getActiveCycles(reqFarmerId);
            res.json(cycles);
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            await this.assertCycleOwner(req.params.id as string, reqFarmerId);
            const cycle = await cropCyclesService.getCycleById(req.params.id as string);
            res.json(cycle);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            if (error.message === 'FORBIDDEN') {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            next(error);
        }
    }

    async getByPlot(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const plot = await prisma.farmPlot.findUnique({ where: { id: req.params.plotId as string } });
            if (!plot) {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            if (plot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const cycles = await cropCyclesService.getCyclesByPlot(req.params.plotId as string);
            res.json(cycles);
        } catch (error) {
            next(error);
        }
    }


    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            await this.assertCycleOwner(req.params.id as string, reqFarmerId);
            const parsed = updateCropCycleSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
                return;
            }
            const cycle = await cropCyclesService.updateCycle(req.params.id as string, parsed.data);
            res.json(cycle);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            if (error.message === 'FORBIDDEN') {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            next(error);
        }
    }

    async getCurrentStage(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            await this.assertCycleOwner(req.params.id as string, reqFarmerId);
            const result = await cropCyclesService.getCurrentStage(req.params.id as string);
            res.json(result);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            if (error.message === 'FORBIDDEN') {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            next(error);
        }
    }

    async generateFertilizer(req: Request, res: Response, next: NextFunction) {
        try {
            const cycleId = req.params.id as string;
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            await this.assertCycleOwner(cycleId, reqFarmerId);

            // Get current growth stage
            const { stage } = await cropCyclesService.getCurrentStage(cycleId);
            if (!stage) {
                res.status(400).json({ error: 'No growth stage found for this cycle' });
                return;
            }

            // Ensure soil data exists before running calculation (4-tier fallback)
            const { resolveSoilData } = await import('../../services/soil-fallback');

            const cycle = await prisma.cropCycle.findUnique({
                where: { id: cycleId },
                include: {
                    plot: {
                        include: { soilData: { where: { isActive: true } } }
                    }
                }
            });

            if (!cycle) {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }

            if (cycle.plot.soilData.length === 0) {
                const soil = await resolveSoilData(
                    cycle.plot.id,
                    Number(cycle.plot.latitude),
                    Number(cycle.plot.longitude),
                    cycle.plot.district ?? null,
                    cycle.plot.province ?? null,
                    cycle.plot.regionId ?? null,
                );
                if (!soil) {
                    res.status(400).json({ error: 'Could not resolve soil data for this plot' });
                    return;
                }
            }

            // Run the fertilizer calculation
            const { calculateFertilizerRecommendation } = await import('../../services/fertilizer-calculator');
            const rec = await calculateFertilizerRecommendation(cycleId, stage.id);
            res.status(201).json(rec);

        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            if (error.message === 'FORBIDDEN') {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            if (error.message === 'NO_SOIL_DATA') {
                res.status(400).json({ error: 'No soil data found for this plot' });
                return;
            }
            if (error.message === 'NO_NPK_REQUIREMENTS') {
                res.status(400).json({ error: 'No NPK requirements found for this stage' });
                return;
            }
            next(error);
        }
    }

    async complete(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            await this.assertCycleOwner(req.params.id as string, reqFarmerId);
            const cycle = await cropCyclesService.completeCycle(req.params.id as string);
            res.json(cycle);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            if (error.message === 'FORBIDDEN') {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            if (error.message === 'CYCLE_NOT_ACTIVE') {
                res.status(400).json({ error: 'Cycle is already completed' });
                return;
            }
            next(error);
        }
    }

    async getAlertsByFarmer(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            if (req.params.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const alerts = await prisma.diseaseAlert.findMany({
                where: {
                    isDismissed: false,
                    cycle: { plot: { farmerId: req.params.farmerId as string } },
                },
                include: {
                    disease: true,
                    cycle: { include: { plot: true } },
                },
                orderBy: { createdAt: 'desc' },
            });
            res.json(alerts);
        } catch (error) {
            next(error);
        }
    }

    async dismissAlert(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const existingAlert = await prisma.diseaseAlert.findUnique({
                where: { id: req.params.alertId as string },
                include: { cycle: { include: { plot: { select: { farmerId: true } } } } },
            });
            if (!existingAlert) {
                res.status(404).json({ error: 'Alert not found' });
                return;
            }
            if (existingAlert.cycle.plot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const alert = await prisma.diseaseAlert.update({
                where: { id: req.params.alertId as string },
                data: { isDismissed: true },
            });
            res.json(alert);
        } catch (error) {
            next(error);
        }
    }

}

export default new CropCyclesController();
