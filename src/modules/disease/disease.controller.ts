import { Request, Response } from 'express';

const MODAL_URL = 'https://m-hussnain4646--tomato-disease-api-fastapi-app.modal.run/predict';

export async function predictDisease(req: Request & { file?: Express.Multer.File }, res: Response) {
    try {
        if (!req.file) {
            res.status(400).json({ error: 'No image file provided' });
            return;
        }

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

        const data = await response.json();
        res.json(data);

    } catch (err: any) {
        console.error('Disease proxy error:', err);
        res.status(500).json({ error: 'Failed to reach disease detection service' });
    }
}