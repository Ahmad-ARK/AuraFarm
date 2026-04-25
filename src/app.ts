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


const app = express();

app.use(cors({
    origin: ['http://localhost:3000', 'https://aurafarm-production-1691.up.railway.app'],
    credentials: true,
}));

app.use(express.json());

app.use('/api/farmers', farmersRouter);
app.use('/api/auth', authRouter);
app.use('/api/farm-plots', farmPlotsRouter);
app.use('/api/crop-cycles', cropCyclesRouter);
app.use('/test', testRouter);


//Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timeStamp: new Date().toISOString() });
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error(err.message, err);
    res.status(500).json({ error: 'Internal server error' });
});

export default app;