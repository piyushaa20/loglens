import { Router } from 'express';
import {
  batchIngestSchema,
  eventSchema,
  fingerprintPreviewSchema,
  ingestBatch,
  ingestEvent,
  loadSampleData,
  previewFingerprint,
  simulateEventSchema,
  simulateIngest,
} from '../controllers/ingestController.js';
import { validate } from '../middleware/validate.js';
import { requireApiKey, requireAuth } from '../middleware/auth.js';
import { ingestLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// External SDK ingestion routes (authenticated via hashed project API key)
router.post('/', ingestLimiter, requireApiKey, validate(eventSchema), ingestEvent);
router.post('/batch', ingestLimiter, requireApiKey, validate(batchIngestSchema), ingestBatch);

// In-app developer console routes (authenticated via JWT)
router.post('/simulate', requireAuth, validate(simulateEventSchema), simulateIngest);
router.post('/sample', requireAuth, loadSampleData);
router.post(
  '/fingerprint-preview',
  requireAuth,
  validate(fingerprintPreviewSchema),
  previewFingerprint
);

export default router;
