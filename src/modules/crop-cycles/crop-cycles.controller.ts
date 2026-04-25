import { Request, Response, NextFunction } from 'express';
import cropCyclesService from './crop-cycles.service';
import { createCropCycleSchema, updateCropCycleSchema } from './crop-cycles.schema';


class CropCyclesController {

    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = createCropCycleSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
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
            next(error);
        }
    }


    async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const cycles = await cropCyclesService.getAllCycles();
            res.json(cycles);
        } catch (error) {
            next(error);
        }
    }

    async getActive(req: Request, res: Response, next: NextFunction) {
        try {
            const cycles = await cropCyclesService.getActiveCycles();
            res.json(cycles);
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const cycle = await cropCyclesService.getCycleById(req.params.id as string);
            res.json(cycle);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            next(error);
        }
    }

    async getByPlot(req: Request, res: Response, next: NextFunction) {
        try {
            const cycles = await cropCyclesService.getCyclesByPlot(req.params.plotId as string);
            res.json(cycles);
        } catch (error) {
            next(error);
        }
    }


    async update(req: Request, res: Response, next: NextFunction) {
        try {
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
            next(error);
        }
    }

    async getCurrentStage(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await cropCyclesService.getCurrentStage(req.params.id as string);
            res.json(result);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            next(error);
        }
    }

    async generateFertilizer(req: Request, res: Response, next: NextFunction) {
        try {
            const cycleId = req.params.id as string;

            // Get current growth stage
            const { stage } = await cropCyclesService.getCurrentStage(cycleId);
            if (!stage) {
                res.status(400).json({ error: 'No growth stage found for this cycle' });
                return;
            }

            // Run the calculation
            const { calculateFertilizerRecommendation } = await import('../../services/fertilizer-calculator');
            const rec = await calculateFertilizerRecommendation(cycleId, stage.id);
            res.status(201).json(rec);
        } catch (error: any) {
            if (error.message === 'CYCLE_NOT_FOUND') {
                res.status(404).json({ error: 'Cycle not found' });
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

}

export default new CropCyclesController();