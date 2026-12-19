import { Router } from 'express';
import {
  createProject,
  createProjectSchema,
  deleteProject,
  listProjects,
  rotateApiKey,
} from '../controllers/projectController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);
router.get('/', listProjects);
router.post('/', validate(createProjectSchema), createProject);
router.post('/:id/rotate-key', rotateApiKey);
router.delete('/:id', deleteProject);

export default router;
