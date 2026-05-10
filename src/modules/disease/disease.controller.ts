import { Request, Response } from 'express';
import prisma from '../../config/database';

const MODAL_URL = 'https://m-hussnain4646--tomato-disease-api-fastapi-app.modal.run/predict';

export async function predictDisease(req: Request & { file?: Express.Multer.File }, res: Response) {
    try {
        if (!req.file) {
            res.status(400).json({ error: 'No image file provided' });
            return;
        }

        const cycleId = req.body.cycleId as string | undefined;

        const form = new FormData();
        const blob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype });
        form.append('file', blob, req.file.originalname || 'image.jpg');

        const response = await fetch(MODAL_URL, {
            method: 'POST',
            body: form,
        });

        if (!response.ok) {
            const text = await response.text();
            res.status(502).json({ error: 'Disease service error', detail: text });
            return;
        }

        const data = await response.json() as Record<string, any>;

        // Persist scan if a cycleId was provided
        if (cycleId) {
            const cycle = await prisma.cropCycle.findUnique({ where: { id: cycleId } });
            if (cycle) {
                await prisma.leafScan.create({
                    data: {
                        cycleId,
                        prediction: String(data.prediction ?? data.class ?? 'Unknown'),
                        confidence: Number(data.confidence ?? 0),
                    },
                });
            }
        }

        res.json(data);

    } catch (err: any) {
        console.error('Disease proxy error:', err);
        res.status(500).json({ error: 'Failed to reach disease detection service' });
    }
}

export async function getLeafScans(req: Request, res: Response) {
    try {
        const cycleId = req.params.cycleId as string;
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
