import { Request, Response, NextFunction } from 'express';
import farmPlotsService from './farm-plots.service';
import { createFarmPlotSchema, updateFarmPlotSchema } from './farm-plots.schema';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';

class FarmPlotsController {

    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = createFarmPlotSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
                return;
            }
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            if (parsed.data.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const plot = await farmPlotsService.createPlot(parsed.data);
            res.status(201).json(plot);
        } catch (error: any) {
            if (error.message === 'FARMER_NOT_FOUND') {
                res.status(404).json({ error: 'Farmer not found' });
                return;
            }
            next(error);
        }
    }


    async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const plots = await farmPlotsService.getPlotsByFarmer(reqFarmerId);
            res.json(plots);
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const plot = await farmPlotsService.getPlotById(req.params.id as string);
            if (plot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            res.json(plot);
        } catch (error: any) {
            if (error.message === 'PLOT_NOT_FOUND') {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            next(error);
        }
    }

    async getByFarmer(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            if (req.params.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const plots = await farmPlotsService.getPlotsByFarmer(req.params.farmerId as string);
            res.json(plots);
        } catch (error) {
            next(error);
        }
    }


    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const existingPlot = await farmPlotsService.getPlotById(req.params.id as string);
            if (existingPlot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            const parsed = updateFarmPlotSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
                return;
            }
            const plot = await farmPlotsService.updatePlot(req.params.id as string, parsed.data);
            res.json(plot);
        } catch (error: any) {
            if (error.message === 'PLOT_NOT_FOUND') {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            next(error);
        }
    }

    async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const existingPlot = await farmPlotsService.getPlotById(req.params.id as string);
            if (existingPlot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            await farmPlotsService.deletePlot(req.params.id as string);
            res.status(204).send();
        } catch (error: any) {
            if (error.message === 'PLOT_NOT_FOUND') {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            next(error);
        }
    }

    async addSoilData(req: Request, res: Response, next: NextFunction) {
        try {
            const reqFarmerId = (req as AuthenticatedRequest).farmerId;
            const plotId = req.params.id as string;
            const existingPlot = await farmPlotsService.getPlotById(plotId);
            if (existingPlot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }

            const { default: prisma } = await import('../../config/database');
            const { ph, ecDsm, organicCarbonPct, texture } = req.body;

            const phNum = typeof ph === 'number' ? ph : Number(ph);
            if (ph === undefined || ph === null || ph === '' || Number.isNaN(phNum) || phNum < 3 || phNum > 11) {
                res.status(400).json({ error: 'Valid soil pH between 3 and 11 is required' });
                return;
            }
            const ecNum = (ecDsm !== undefined && ecDsm !== null && ecDsm !== '') ? Number(ecDsm) : null;
            if (ecNum !== null && (Number.isNaN(ecNum) || ecNum < 0 || ecNum > 30)) {
                res.status(400).json({ error: 'EC must be between 0 and 30 dS/m' });
                return;
            }
            const ocNum = (organicCarbonPct !== undefined && organicCarbonPct !== null && organicCarbonPct !== '') ? Number(organicCarbonPct) : null;
            if (ocNum !== null && (Number.isNaN(ocNum) || ocNum < 0 || ocNum > 20)) {
                res.status(400).json({ error: 'Organic carbon % must be between 0 and 20' });
                return;
            }

            // Preserve previous/baseline EC, OC, and texture when farmer submits a pH-only lab test
            const { lookupBaseline } = await import('../../services/soil-fallback');
            const prevActive = await prisma.plotSoilData.findFirst({
                where: { plotId, isActive: true },
                orderBy: { recordedAt: 'desc' },
            });
            const baseline = await lookupBaseline(
                existingPlot.district ?? null,
                existingPlot.regionId ?? null,
                existingPlot.province ?? null
            );

            const resolvedEc = ecNum !== null ? ecNum : (prevActive?.ecDsm ?? baseline?.ecDsm ?? null);
            const resolvedOc = ocNum !== null ? ocNum : (prevActive?.organicCarbonPct ?? baseline?.organicCarbonPct ?? null);
            const resolvedTexture = texture || prevActive?.texture || baseline?.texture || null;

            // Deactivate any existing active soil data for this plot
            await prisma.plotSoilData.updateMany({
                where: { plotId, isActive: true },
                data: { isActive: false },
            });

            // Save new lab data as active (preserving 0 values via ?? null)
            const soilData = await prisma.plotSoilData.create({
                data: {
                    plotId,
                    dataSource: 'FARMER_LAB',
                    confidenceLevel: 'HIGH',
                    ph: phNum,
                    ecDsm: resolvedEc,
                    organicCarbonPct: resolvedOc,
                    texture: resolvedTexture,
                    isActive: true,
                },
            });

            res.status(201).json(soilData);
        } catch (error: any) {
            if (error.message === 'PLOT_NOT_FOUND') {
                res.status(404).json({ error: 'Plot not found' });
                return;
            }
            next(error);
        }
    }
}

export default new FarmPlotsController();
