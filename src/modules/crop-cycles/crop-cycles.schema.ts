import { z } from 'zod';

export const createCropCycleSchema = z.object({
    plotId: z.string().uuid('Invalid plot ID'),
    cropId: z.string().min(1, 'Crop ID is required'),
    npkTierId: z.string().min(1, 'NPK tier ID is required'),
    varietyName: z.string().optional(),
    previousCropId: z.string().optional(),
    stubbleIncorporated: z.boolean().optional(),
    transplantDate: z.string().regex(
        /^\d{4}-\d{2}-\d{2}$/,
        'Transplant date must be in YYYY-MM-DD format'
    ),
    expectedHarvestDate: z.string().regex(
        /^\d{4}-\d{2}-\d{2}$/,
        'Expected harvest date must be in YYYY-MM-DD format'
    ).optional(),
});

export const updateCropCycleSchema = z.object({
    status: z.enum(['ACTIVE', 'HARVESTED', 'ABANDONED']).optional(),
    actualHarvestDate: z.string().regex(
        /^\d{4}-\d{2}-\d{2}$/
    ).optional(),
    expectedHarvestDate: z.string().regex(
        /^\d{4}-\d{2}-\d{2}$/
    ).optional(),
    varietyName: z.string().optional(),
});

export type CreateCropCycleInput = z.infer<typeof createCropCycleSchema>;
export type UpdateCropCycleInput = z.infer<typeof updateCropCycleSchema>;