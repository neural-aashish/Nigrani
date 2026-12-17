import { Router } from 'express';
import { getDashboardOverview } from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/overview', getDashboardOverview);

export default router;
