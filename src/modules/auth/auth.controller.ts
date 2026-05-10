import { Request, Response, NextFunction } from "express";
import authService from './auth.service.js';
import { registerSchema, loginSchema } from "./auth.schema";

class AuthController {
    async register(req: Request, res: Response, next: NextFunction) {
        const result = registerSchema.safeParse(req.body);
        if (!result.success) {
            res.status(400).json({ errors: result.error.flatten().fieldErrors });
            return;
        }

        try {
            const { farmer, token } = await authService.register(result.data);
            res.status(201).json({ farmer, token });
        } catch (error) {
            if (error instanceof Error && error.message === 'PHONE_ALREADY_REGISTERED') {
                res.status(409).json({ error: 'This phone number is already registered.' });
                return;
            }
            next(error);
        }
    }

    async login(req: Request, res: Response, next: NextFunction) {
        const result = loginSchema.safeParse(req.body);
        if (!result.success) {
            res.status(400).json({ errors: result.error.flatten().fieldErrors });
            return;
        }

        try {
            const { farmer, token } = await authService.login(result.data);
            res.status(200).json({ farmer, token });
        } catch (error) {
            if (error instanceof Error && error.message === 'INVALID_CREDENTIALS') {
                res.status(401).json({ error: 'Incorrect phone number or password.' });
                return;
            }
            next(error);
        }
    }
}

export const authController = new AuthController();