import { Router } from 'express';
import {
  extractInvoiceIntelligence,
  getIntelligenceGraph,
  getIntelligenceGraphNode,
  getProjectIntelligenceGraph,
} from '../controllers/intelligenceGraph.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  extractInvoiceSchema,
  focusProjectParamSchema,
  intelligenceGraphQuerySchema,
  nodeQuerySchema,
} from '../validators/intelligenceGraph.validator.js';

const router = Router();

router.get(
  '/',
  authenticate,
  authorize('auditor', 'admin'),
  validate(intelligenceGraphQuerySchema, 'query'),
  getIntelligenceGraph
);

router.get(
  '/project/:projectId',
  authenticate,
  authorize('auditor', 'admin'),
  validate(focusProjectParamSchema, 'params'),
  getProjectIntelligenceGraph
);

router.get(
  '/node',
  authenticate,
  authorize('auditor', 'admin'),
  validate(nodeQuerySchema, 'query'),
  getIntelligenceGraphNode
);

router.get(
  '/nodes/:nodeId',
  authenticate,
  authorize('auditor', 'admin'),
  getIntelligenceGraphNode
);

router.post(
  '/extract-invoice',
  authenticate,
  authorize('auditor', 'admin'),
  validate(extractInvoiceSchema),
  extractInvoiceIntelligence
);

export default router;
