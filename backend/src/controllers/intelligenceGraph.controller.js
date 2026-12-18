import {
  extractAndMatchInvoice,
  inspectGraphNodeRecord,
  runIntelligenceGraphAnalysis,
} from '../services/intelligenceGraph.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getIntelligenceGraph = asyncHandler(async (req, res) => {
  const filters = req.validated?.query || req.query || {};
  const graph = await runIntelligenceGraphAnalysis(filters);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Cross-project evidence intelligence graph computed',
    data: graph,
  });
});

export const getProjectIntelligenceGraph = asyncHandler(async (req, res) => {
  const { projectId } = req.validated?.params || req.params;
  const graph = await runIntelligenceGraphAnalysis({
    projectId: projectId.toUpperCase(),
    signalType: req.query?.signalType || 'all',
  });
  if (!graph.selectedFocus) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', `Project ${projectId} was not found in the graph`);
  }
  return sendSuccess(res, {
    statusCode: 200,
    message: `Intelligence graph computed for ${projectId.toUpperCase()}`,
    data: graph,
  });
});

export const getIntelligenceGraphNode = asyncHandler(async (req, res) => {
  const rawNodeId = req.validated?.query?.nodeId || req.params?.nodeId;
  const nodeData = await inspectGraphNodeRecord(rawNodeId);
  if (!nodeData) {
    throw new AppError(404, 'GRAPH_NODE_NOT_FOUND', 'Requested graph node record could not be found');
  }
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Underlying MongoDB record retrieved for graph node',
    data: nodeData,
  });
});

export const extractInvoiceIntelligence = asyncHandler(async (req, res) => {
  const result = await extractAndMatchInvoice(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Invoice metadata extracted and cross-checked against project registry',
    data: result,
  });
});
