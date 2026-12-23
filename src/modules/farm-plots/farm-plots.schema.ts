import { z } from "zod";

export const createFarmPlotSchema = z.object({
    farmerId: z.uuid('Invalid farmer ID'),
    plotName: z.string().optional(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    areaAcres: z.number().positive('Area must be greater than 0'),
    province: z.string().optional(),
    district: z.string().optional(),
    farmingTypeId: z.enum(['OPEN_FIELD', 'TUNNEL_SIMPLE', 'TUNNEL_ADVANCED']),
    irrigationSourceId: z.enum(['CANAL', 'TUBEWELL', 'BRACKISH']).optional(),
    irrigationEcDsm: z.number().min(0).max(20).optional(),
});

export const updateFarmPlotSchema = createFarmPlotSchema.omit({ farmerId: true }).partial();

export type CreateFarmPlotInput = z.infer<typeof createFarmPlotSchema>;
export type UpdateFarmPlotInput = z.infer<typeof updateFarmPlotSchema>;