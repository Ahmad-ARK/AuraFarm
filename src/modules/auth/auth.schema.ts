import { z } from 'zod';

export const registerSchema = z.object({
    fullName: z.string().min(2, 'Name must be at least 2 characters'),
    phoneNumber: z.string().regex(/^03[0-9]{9}$/, 'Must be a valid Pakistani number e.g. 03001234567'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    province: z.string().optional(),
    district: z.string().optional(),
    preferredLanguage: z.enum(['ur', 'en', 'pa']).default('ur'),
    farmingExperienceYears: z.number().int().min(0).max(60).optional(),
});

export const loginSchema = z.object({
    phoneNumber: z.string().regex(/^03[0-9]{9}$/, 'Must be a valid Pakistani number'),
    password: z.string().min(1, 'Password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;