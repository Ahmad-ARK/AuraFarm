import { z } from "zod";

export const createFarmerSchema = z.object({
    fullName: z.string().min(2, 'Name must be at least 2 characters'),
    phoneNumber: z.string().regex(/^03[0-9]{9}$/, 'Phone must be a valid Pakistani number e.g. 03001234567'),
    province: z.string().optional(),
    district: z.string().optional(),
    preferredLanguage: z.enum(['ur', 'en', 'pa']).default('ur'),
    farmingExperienceYears: z.number().int().min(0).max(60).optional(),
});

export const updateFarmerSchema = createFarmerSchema.partial();

export type CreateFarmerInput = z.infer<typeof createFarmerSchema>;
export type UpdateFarmerInput = z.infer<typeof updateFarmerSchema>;