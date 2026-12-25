import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { predictDisease, getLeafScans } from './disease.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (!file.mimetype || !file.mimetype.startsWith('image/')) {
            cb(new Error('INVALID_IMAGE_TYPE'));
            return;
        }
        cb(null, true);
    },
});

function uploadSingleImage(req: Request, res: Response, next: NextFunction) {
    upload.single('file')(req, res, (err: any) => {
        if (!err) {
            next();
            return;
        }
        if (err.message === 'INVALID_IMAGE_TYPE') {
            res.status(400).json({ error: 'Only image files are allowed' });
            return;
        }
        if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: 'Image file size must be under 10 MB' });
            return;
        }
        res.status(400).json({ error: 'Invalid file upload' });
    });
}

router.post('/predict', authenticate, uploadSingleImage, predictDisease);
router.get('/scans/:cycleId', authenticate, getLeafScans);

export default router;
