import { Request, Response } from 'express';
import prisma from '../../config/database';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';

const MODAL_URL = 'https://m-hussnain4646--tomato-disease-api-fastapi-app.modal.run/predict';

export async function predictDisease(req: Request & { file?: Express.Multer.File }, res: Response) {
    try {
        if (!req.file) {
            res.status(400).json({ error: 'No image file provided' });
            return;
        }

        const cycleId = req.body.cycleId as string | undefined;
        const reqFarmerId = (req as AuthenticatedRequest).farmerId;

        // Validate cycle ownership BEFORE forwarding the image to Modal
        let ownedCycleId: string | undefined;
        if (cycleId) {
            const cycle = await prisma.cropCycle.findUnique({
                where: { id: cycleId },
                include: { plot: { select: { farmerId: true } } },
            });
            if (!cycle) {
                res.status(404).json({ error: 'Cycle not found' });
                return;
            }
            if (cycle.plot.farmerId !== reqFarmerId) {
                res.status(403).json({ error: 'Forbidden' });
                return;
            }
            ownedCycleId = cycle.id;
        }

        const form = new FormData();
        const blob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype });
        form.append('file', blob, req.file.originalname || 'image.jpg');

        const response = await fetch(MODAL_URL, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(35_000),
        });

        if (!response.ok) {
            const text = await response.text();
            res.status(502).json({ error: 'Disease service error', detail: text });
            return;
        }

        const data = await response.json() as Record<string, any>;

        const rawConf = Number(data.confidence ?? 0);
        const confidence = rawConf > 0 && rawConf <= 1 ? rawConf * 100 : rawConf;
        const prediction = String(data.prediction ?? data.class ?? 'Unknown');
        const ABSTAIN_THRESHOLD = 60;
        const abstained = confidence < ABSTAIN_THRESHOLD;

        // Only persist non-abstained scans to cycle history
        if (ownedCycleId && !abstained) {
            await prisma.leafScan.create({
                data: {
                    cycleId: ownedCycleId,
                    prediction,
                    confidence,
                },
            });
        }

        res.json({ ...data, prediction, confidence, abstained });

    } catch (err: any) {
        console.error('Disease proxy error:', err);
        res.status(500).json({ error: 'Failed to reach disease detection service' });
    }
}

export async function getLeafScans(req: Request, res: Response) {
    try {
        const cycleId = req.params.cycleId as string;
        const reqFarmerId = (req as AuthenticatedRequest).farmerId;
        const cycle = await prisma.cropCycle.findUnique({
            where: { id: cycleId },
            include: { plot: { select: { farmerId: true } } },
        });
        if (!cycle) {
            res.status(404).json({ error: 'Cycle not found' });
            return;
        }
        if (cycle.plot.farmerId !== reqFarmerId) {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }
        const scans = await prisma.leafScan.findMany({
            where: { cycleId },
            orderBy: { scannedAt: 'desc' },
        });
        res.json(scans);
    } catch (err: any) {
        console.error('getLeafScans error:', err);
        res.status(500).json({ error: 'Failed to fetch scan history' });
    }
}
