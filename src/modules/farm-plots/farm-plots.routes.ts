import { Router } from 'express';
import farmPlotsController from './farm-plots.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

const router = Router();

router.post('/', authenticate, farmPlotsController.create.bind(farmPlotsController));
router.post('/:id/soil', authenticate, farmPlotsController.addSoilData.bind(farmPlotsController));
router.get('/farmer/:farmerId', authenticate, farmPlotsController.getByFarmer.bind(farmPlotsController));
router.get('/:id', authenticate, farmPlotsController.getById.bind(farmPlotsController));
router.patch('/:id', authenticate, farmPlotsController.update.bind(farmPlotsController));
router.delete('/:id', authenticate, farmPlotsController.delete.bind(farmPlotsController));


export default router;