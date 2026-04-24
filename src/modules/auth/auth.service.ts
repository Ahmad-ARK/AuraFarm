import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../../config/database';
import { env } from '../../config/env';
import { RegisterInput, LoginInput } from './auth.schema';
import logger from '../../config/logger';

class AuthService {

    async register(data: RegisterInput) {
        // Check phone not already registered
        const existing = await prisma.farmer.findUnique({
            where: { phoneNumber: data.phoneNumber },
        });

        if (existing) throw new Error('PHONE_ALREADY_REGISTERED');

        // Hash password — never store plain text
        const passwordHash = await bcrypt.hash(data.password, 12);

        const farmer = await prisma.farmer.create({
            data: {
                fullName: data.fullName,
                phoneNumber: data.phoneNumber,
                passwordHash,
                province: data.province,
                district: data.district,
                preferredLanguage: data.preferredLanguage,
                farmingExperienceYears: data.farmingExperienceYears,
            },
        });

        logger.info(`New farmer registered: ${farmer.id}`);

        const token = this.generateToken(farmer.id);
        return { farmer: this.sanitize(farmer), token };
    }

    async login(data: LoginInput) {
        const farmer = await prisma.farmer.findUnique({
            where: { phoneNumber: data.phoneNumber },
        });

        if (!farmer || !farmer.passwordHash) {
            throw new Error('INVALID_CREDENTIALS');
        }

        const passwordMatch = await bcrypt.compare(data.password, farmer.passwordHash);
        if (!passwordMatch) throw new Error('INVALID_CREDENTIALS');

        logger.info(`Farmer logged in: ${farmer.id}`);

        const token = this.generateToken(farmer.id);
        return { farmer: this.sanitize(farmer), token };
    }

    generateToken(farmerId: string): string {
        return jwt.sign(
            { farmerId },
            env.JWT_SECRET,
            { expiresIn: '30d' }
        );
    }

    // Remove sensitive fields before sending to client
    sanitize(farmer: any) {
        const { passwordHash, ...safe } = farmer;
        return safe;
    }
}

export default new AuthService();