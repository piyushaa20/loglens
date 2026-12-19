import { Router } from 'express';
import {
  bulkIssueSchema,
  bulkUpdateIssues,
  deleteIssue,
  exportIssues,
  exportQuerySchema,
  getIssueById,
  listIssues,
  listIssuesQuerySchema,
  updateIssue,
  updateIssueSchema,
} from '../controllers/issueController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', validate(listIssuesQuerySchema, 'query'), listIssues);
router.get('/export', validate(exportQuerySchema, 'query'), exportIssues);
router.post('/bulk', validate(bulkIssueSchema), bulkUpdateIssues);
router.get('/:id', getIssueById);
router.patch('/:id', validate(updateIssueSchema), updateIssue);
router.delete('/:id', deleteIssue);

export default router;
