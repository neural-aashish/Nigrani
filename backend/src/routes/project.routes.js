import { Router } from 'express';
import { getProjectEvidence } from '../controllers/evidence.controller.js';
import {
  addBudgetTranche,
  addProjectDocument,
  assignProjectAuditor,
  createProject,
  getProjectBudget,
  getProjectById,
  getProjectMeta,
  getProjectStatistics,
  getProjectTimeline,
  listProjects,
  transitionProjectStatus,
  updateProject,
  updateProjectBudget,
} from '../controllers/project.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addTrancheSchema,
  assignAuditorSchema,
  createProjectSchema,
  listProjectsQuerySchema,
  transitionStatusSchema,
  updateBudgetSchema,
  updateProjectSchema,
} from '../validators/project.validator.js';
import { addProjectDocumentSchema } from '../validators/stageWorkflow.validator.js';

const router = Router();

router.get('/meta', optionalAuthenticate, getProjectMeta);

router.get('/', optionalAuthenticate, validate(listProjectsQuerySchema, 'query'), listProjects);
router.post('/', authenticate, authorize('official', 'admin'), validate(createProjectSchema), createProject);

router.get('/:id', optionalAuthenticate, getProjectById);
router.put('/:id', authenticate, authorize('official', 'admin'), validate(updateProjectSchema), updateProject);
router.patch(
  '/:id/status',
  authenticate,
  authorize('official', 'auditor', 'admin'),
  validate(transitionStatusSchema),
  transitionProjectStatus
);
router.patch(
  '/:id/assign-auditor',
  authenticate,
  authorize('admin'),
  validate(assignAuditorSchema),
  assignProjectAuditor
);

router.get('/:id/timeline', optionalAuthenticate, getProjectTimeline);
router.get('/:id/statistics', optionalAuthenticate, getProjectStatistics);
router.get('/:id/evidence', optionalAuthenticate, getProjectEvidence);
router.post(
  '/:id/documents',
  authenticate,
  authorize('official', 'auditor', 'admin'),
  validate(addProjectDocumentSchema),
  addProjectDocument
);

router.get('/:id/budget', optionalAuthenticate, getProjectBudget);
router.post(
  '/:id/budget/tranches',
  authenticate,
  authorize('official', 'admin'),
  validate(addTrancheSchema),
  addBudgetTranche
);
router.put(
  '/:id/budget',
  authenticate,
  authorize('official', 'admin'),
  validate(updateBudgetSchema),
  updateProjectBudget
);

export default router;
