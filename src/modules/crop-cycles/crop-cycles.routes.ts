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

export default router;