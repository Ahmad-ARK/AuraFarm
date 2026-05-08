import { Request, Response, NextFunction } from 'express';
import farmPlotsService from './farm-plots.service';
import { createFarmPlotSchema, updateFarmPlotSchema } from './farm-plots.schema';

class FarmPlotsController {

    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = createFarmPlotSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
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
            const plots = await farmPlotsService.getAllPlots();
            res.json(plots);
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const plot = await farmPlotsService.getPlotById(req.params.id as string);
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
            const plots = await farmPlotsService.getPlotsByFarmer(req.params.farmerId as string);
            res.json(plots);
        } catch (error) {
            next(error);
        }
    }


    async update(req: Request, res: Response, next: NextFunction) {
        try {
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
            const { default: prisma } = await import('../../config/database');
            const plotId = req.params.id as string;

            const { ph, ecDsm, organicCarbonPct, texture } = req.body;

            if (!ph) {
                res.status(400).json({ error: 'pH is required' });
                return;
            }

            // Deactivate any existing active soil data for this plot
            await prisma.plotSoilData.updateMany({
                where: { plotId, isActive: true },
                data: { isActive: false },
            });

            // Save new lab data as active
            const soilData = await prisma.plotSoilData.create({
                data: {
                    plotId,
                    dataSource: 'FARMER_LAB',
                    confidenceLevel: 'HIGH',
                    ph,
                    ecDsm: ecDsm || null,
                    organicCarbonPct: organicCarbonPct || null,
                    texture: texture || null,
                    isActive: true,
                },
            });

            res.status(201).json(soilData);
        } catch (error) {
            next(error);
        }
    }
}

export default new FarmPlotsController();