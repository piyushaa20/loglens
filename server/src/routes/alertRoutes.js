import { Router } from 'express';
import {
  createRule,
  createRuleSchema,
  deleteRule,
  listAlertEvents,
  listRules,
  updateAlertEvent,
  updateAlertEventSchema,
  updateRule,
  updateRuleSchema,
} from '../controllers/alertController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);
router.get('/rules', listRules);
router.post('/rules', validate(createRuleSchema), createRule);
router.patch('/rules/:id', validate(updateRuleSchema), updateRule);
router.delete('/rules/:id', deleteRule);

router.get('/events', listAlertEvents);
router.patch('/events/:id', validate(updateAlertEventSchema), updateAlertEvent);

export default router;
