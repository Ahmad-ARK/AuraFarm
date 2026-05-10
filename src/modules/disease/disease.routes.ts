import { Router } from 'express';
import multer from 'multer';
import { predictDisease, getLeafScans } from './disease.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/predict', authenticate, upload.single('file'), predictDisease);
router.get('/scans/:cycleId', authenticate, getLeafScans);

export default router;