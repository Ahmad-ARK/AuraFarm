import { Router } from 'express';
import farmersController from './farmers.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

const router = Router();

router.get('/', authenticate, farmersController.getAll.bind(farmersController));
router.get('/:id', authenticate, farmersController.getById.bind(farmersController));
router.patch('/:id', authenticate, farmersController.update.bind(farmersController));
router.delete('/:id', authenticate, farmersController.delete.bind(farmersController));

export default router;