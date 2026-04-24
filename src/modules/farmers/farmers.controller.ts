import { Request, Response, NextFunction } from 'express';
import farmersService from './farmers.service';
import { createFarmerSchema, updateFarmerSchema } from './farmers.schema';


class FarmersController {

    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = createFarmerSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({
                    error: 'Validation failed',
                    details: parsed.error.flatten().fieldErrors,
                });
                return;
            }

            const farmer = await farmersService.createFarmer(parsed.data);
            res.status(201).json(farmer);
        } catch (error: any) {
            if (error.code === 'P2002') {
                res.status(409).json({ error: 'Phone number already registered' });
                return;
            }
            next(error);
        }
    }


    async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const farmers = await farmersService.getAllFarmers();
            res.json(farmers);
        } catch (error) {
            next(error);
        }
    }

    async getById(req: Request, res: Response, next: NextFunction) {
        try {
            const farmer = await farmersService.getFarmerById(req.params.id as string);
            res.json(farmer);
        } catch (error: any) {
            if (error.message === 'FARMER_NOT_FOUND') {
                res.status(404).json({ error: 'Farmer not found' });
                return;
            }
            next(error);
        }
    }


    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const parsed = updateFarmerSchema.safeParse(req.body);

            if (!parsed.success) {
                res.status(400).json({
                    error: 'Validation failed',
                    details: parsed.error.flatten().fieldErrors,
                });
                return;
            }

            const farmer = await farmersService.updateFarmer(req.params.id as string, parsed.data);
            res.json(farmer);
        } catch (error: any) {
            if (error.message === 'FARMER_NOT_FOUND') {
                res.status(404).json({ error: 'Farmer not found' });
                return;
            }
            next(error);
        }
    }

    async delete(req: Request, res: Response, next: NextFunction) {
        try {
            await farmersService.deleteFarmer(req.params.id as string);
            res.status(204).send();
        } catch (error: any) {
            if (error.message === 'FARMER_NOT_FOUND') {
                res.status(404).json({ error: 'Farmer not found' });
                return;
            }
            next(error);
        }
    }
}

export default new FarmersController();