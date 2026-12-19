import mongoose from 'mongoose';
import { z } from 'zod';
import { ENVIRONMENTS, Issue, SEVERITIES } from '../models/Issue.js';
import { Project } from '../models/Project.js';
import { ingestBatchEvents, ingestSingleEvent } from '../services/ingestService.js';
import { buildSampleEvents } from '../services/sampleData.js';
import { createFingerprint } from '../utils/fingerprint.js';
import { AppError } from '../utils/AppError.js';

export const eventSchema = z.object({
  service: z.string().trim().min(1, 'service is required').max(80),
  environment: z.enum(ENVIRONMENTS).default('production'),
  severity: z.enum(SEVERITIES).default('error'),
  release: z.string().trim().max(60).optional().default(''),
  errorType: z.string().trim().min(1, 'errorType is required').max(120),
  message: z.string().trim().min(1, 'message is required').max(2000),
  stackTrace: z.string().max(12000).optional().default(''),
  metadata: z.record(z.any()).optional().default({}),
  timestamp: z
    .string()
    .datetime({ offset: true })
    .or(z.string().datetime())
    .optional(),
});

export const batchIngestSchema = z.object({
  events: z.array(eventSchema).min(1, 'At least one event is required').max(100),
});

export const simulateEventSchema = eventSchema.extend({
  projectId: z.string().trim().min(1, 'projectId is required'),
});

export const fingerprintPreviewSchema = z.object({
  service: z.string().trim().min(1).max(80),
  errorType: z.string().trim().min(1).max(120),
  messageA: z.string().trim().min(1).max(2000),
  messageB: z.string().trim().min(1).max(2000),
});

export async function ingestEvent(req, res) {
  const result = await ingestSingleEvent(req.project, req.validated.body);
  return res.status(result.action === 'created' ? 201 : 200).json({
    action: result.action,
    reopened: result.reopened,
    alertsTriggered: result.alertsTriggered,
    issueId: result.issue._id,
    fingerprint: result.issue.fingerprint,
    occurrenceCount: result.issue.occurrenceCount,
    issue: result.issue,
    event: result.event,
  });
}

export async function ingestBatch(req, res) {
  const results = await ingestBatchEvents(req.project, req.validated.body.events);
  const summary = results.reduce(
    (acc, r) => {
      acc[r.action] = (acc[r.action] || 0) + 1;
      acc.alertsTriggered += r.alertsTriggered;
      return acc;
    },
    { created: 0, grouped: 0, reopened: 0, alertsTriggered: 0 }
  );

  return res.status(201).json({
    ingested: results.length,
    summary,
  });
}

async function resolveUserProject(userId, projectId) {
  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid projectId');
    }
    const found = await Project.findOne({ _id: projectId, ownerId: userId });
    if (!found) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }
    return found;
  }
  const first = await Project.findOne({ ownerId: userId }).sort({ createdAt: 1 });
  if (!first) {
    throw new AppError(400, 'NO_PROJECT', 'Create a project before ingesting events');
  }
  return first;
}

export async function simulateIngest(req, res) {
  const { projectId, ...eventPayload } = req.validated.body;
  const project = await resolveUserProject(req.user._id, projectId);
  const result = await ingestSingleEvent(project, eventPayload);

  return res.status(result.action === 'created' ? 201 : 200).json({
    action: result.action,
    reopened: result.reopened,
    alertsTriggered: result.alertsTriggered,
    issueId: result.issue._id,
    fingerprint: result.issue.fingerprint,
    occurrenceCount: result.issue.occurrenceCount,
    issue: result.issue,
  });
}

export async function loadSampleData(req, res) {
  const project = await resolveUserProject(req.user._id, req.body?.projectId);
  const events = buildSampleEvents();
  const results = await ingestBatchEvents(project, events, { skipAlerts: false });

  await Issue.findOneAndUpdate(
    { projectId: project._id, service: 'search-api', status: 'open' },
    {
      $set: { status: 'resolved', resolvedAt: new Date(), assignee: 'platform-team' },
      $push: {
        activityLog: {
          actor: 'platform-team',
          action: 'Marked issue as resolved (Redis eviction policy tuned)',
        },
      },
    }
  );
  await Issue.findOneAndUpdate(
    { projectId: project._id, service: 'auth-api', errorType: 'TokenExpiredError', status: 'open' },
    {
      $set: { status: 'investigating', assignee: 'auth-oncall' },
      $push: {
        notes: {
          author: 'auth-oncall',
          text: 'Checking clock skew across edge nodes and token refresh retry logic.',
        },
        activityLog: {
          actor: 'auth-oncall',
          action: 'Status changed to investigating',
        },
      },
    }
  );

  const summary = results.reduce(
    (acc, r) => {
      acc[r.action] = (acc[r.action] || 0) + 1;
      acc.alertsTriggered += r.alertsTriggered;
      return acc;
    },
    { created: 0, grouped: 0, reopened: 0, alertsTriggered: 0 }
  );

  return res.status(201).json({
    projectId: project._id,
    ingested: results.length,
    summary,
  });
}

export async function previewFingerprint(req, res) {
  const { service, errorType, messageA, messageB } = req.validated.body;
  const a = createFingerprint({ service, errorType, message: messageA });
  const b = createFingerprint({ service, errorType, message: messageB });

  return res.json({
    willGroup: a.fingerprint === b.fingerprint,
    a,
    b,
  });
}
