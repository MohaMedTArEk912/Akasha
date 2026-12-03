import { Router } from 'express';
import * as ctrl from '../controllers/mcpController.js';

const router = Router();

router.get('/status', ctrl.getMcpStatus);
router.post('/test-connection', ctrl.testMcpConnection);
router.post('/call-tool', ctrl.callMcpTool);
router.post('/agent-chat', ctrl.agentChat);

// Internal endpoints invoked by Akasha MCP stdio server tools
router.post('/internal/update-brief', ctrl.internalUpdateBrief);
router.post('/internal/upsert-model', ctrl.internalUpsertModel);
router.post('/internal/delete-model', ctrl.internalDeleteModel);
router.post('/internal/upsert-api', ctrl.internalUpsertApi);
router.post('/internal/delete-api', ctrl.internalDeleteApi);
router.post('/internal/upsert-usecase', ctrl.internalUpsertUseCase);
router.post('/internal/upsert-page', ctrl.internalUpsertPage);
router.post('/internal/upsert-diagram', ctrl.internalUpsertDiagram);

export default router;
