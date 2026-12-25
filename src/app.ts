import express from "express";
import cors from 'cors';
import logger from "./config/logger";
import farmersRouter from "./modules/farmers/farmers.routes";
import farmPlotsRouter from "./modules/farm-plots/farm-plots.routes";
import cropCyclesRouter from './modules/crop-cycles/crop-cycles.routes';
import { calculateFertilizerRecommendation } from "./services/fertilizer-calculator";
import cropCyclesService from './modules/crop-cycles/crop-cycles.service';
import testRouter from './routes/test.routes';
import authRouter from './modules/auth/auth.routes.js';
import { getForecast } from './services/weather';
import diseaseRoutes from './modules/disease/disease.routes';
import { authenticate } from './middleware/auth.middleware';



const app = express();

app.use(cors({
    origin: [
        'http://localhost:3000',
        'https://aurafarm-production-1691.up.railway.app',
        'https://aurafarm-frontend.vercel.app',
        'capacitor://localhost',   // Android Capacitor app
        'https://localhost',       // iOS Capacitor app
        'http://localhost',        // Android debug WebView
    ],
    credentials: true,
}));

app.use(express.json());

app.use('/api/farmers', farmersRouter);
app.use('/api/auth', authRouter);
app.use('/api/farm-plots', farmPlotsRouter);
app.use('/api/crop-cycles', cropCyclesRouter);
app.use('/test', authenticate, testRouter);
app.use('/api/disease', diseaseRoutes);



app.get('/api/weather', async (req, res, next) => {
    try {
        const lat = parseFloat(req.query.lat as string);
        const lng = parseFloat(req.query.lng as string);

        if (isNaN(lat) || isNaN(lng)) {
            res.status(400).json({ error: 'lat and lng are required' });
            return;
        }

        const forecast = await getForecast(lat, lng);
        res.json(forecast);
    } catch (error) {
        next(error);
    }
});

//Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timeStamp: new Date().toISOString() });
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error(err.message, err);
    res.status(500).json({ error: 'Internal server error' });
});

export default app;