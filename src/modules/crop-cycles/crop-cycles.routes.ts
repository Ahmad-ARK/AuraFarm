import { Router } from 'express';
import cropCyclesController from './crop-cycles.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();

router.post('/', authenticate, cropCyclesController.create.bind(cropCyclesController));
router.get('/', authenticate, cropCyclesController.getAll.bind(cropCyclesController));
router.get('/active', authenticate, cropCyclesController.getActive.bind(cropCyclesController));
router.get('/:id', authenticate, cropCyclesController.getById.bind(cropCyclesController));
router.get('/plot/:plotId', authenticate, cropCyclesController.getByPlot.bind(cropCyclesController));
router.get('/:id/stage', authenticate, cropCyclesController.getCurrentStage.bind(cropCyclesController));
router.patch('/:id', authenticate, cropCyclesController.update.bind(cropCyclesController));
router.patch('/:id/complete', authenticate, cropCyclesController.complete.bind(cropCyclesController));
router.post('/:id/fertilizer', authenticate, cropCyclesController.generateFertilizer.bind(cropCyclesController));
router.get('/farmer/:farmerId/alerts', authenticate, cropCyclesController.getAlertsByFarmer.bind(cropCyclesController));
router.patch('/alerts/:alertId/dismiss', authenticate, cropCyclesController.dismissAlert.bind(cropCyclesController));

export default router;