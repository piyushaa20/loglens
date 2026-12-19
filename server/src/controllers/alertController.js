import mongoose from 'mongoose';
import { z } from 'zod';
import { AlertRule, TRIGGER_TYPES } from '../models/AlertRule.js';
import { AlertEvent } from '../models/AlertEvent.js';
import { Project } from '../models/Project.js';
import { SEVERITIES } from '../models/Issue.js';
import { AppError } from '../utils/AppError.js';

export const createRuleSchema = z.object({
  projectId: z.string().trim().min(1, 'projectId is required'),
  name: z.string().trim().min(2, 'Rule name is required').max(100),
  triggerType: z.enum(TRIGGER_TYPES),
  severityFilter: z.array(z.enum(SEVERITIES)).default(['critical', 'error']),
  thresholdCount: z.coerce.number().int().min(1).max(10000).default(5),
  windowMinutes: z.coerce.number().int().min(1).max(1440).default(15),
  cooldownMinutes: z.coerce.number().int().min(1).max(1440).default(30),
  webhookUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((val) => !val || /^https?:\/\//i.test(val), {
      message: 'Webhook URL must start with http:// or https://',
    }),
  enabled: z.boolean().optional().default(true),
});

export const updateRuleSchema = z.object({
  enabled: z.boolean().optional(),
  name: z.string().trim().min(2).max(100).optional(),
  thresholdCount: z.coerce.number().int().min(1).max(10000).optional(),
  windowMinutes: z.coerce.number().int().min(1).max(1440).optional(),
  cooldownMinutes: z.coerce.number().int().min(1).max(1440).optional(),
});

export const updateAlertEventSchema = z.object({
  status: z.enum(['firing', 'acknowledged', 'resolved']),
});

async function getOwnedProjectIds(userId, specificProjectId) {
  if (specificProjectId) {
    if (!mongoose.Types.ObjectId.isValid(specificProjectId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid projectId');
    }
    const owned = await Project.exists({ _id: specificProjectId, ownerId: userId });
    if (!owned) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }
    return [new mongoose.Types.ObjectId(specificProjectId)];
  }
  const projects = await Project.find({ ownerId: userId }).select('_id').lean();
  return projects.map((p) => p._id);
}

export async function listRules(req, res) {
  const projectIds = await getOwnedProjectIds(req.user._id, req.query.projectId);
  const rules = await AlertRule.find({ projectId: { $in: projectIds } })
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ items: rules });
}

export async function createRule(req, res) {
  const data = req.validated.body;
  if (!mongoose.Types.ObjectId.isValid(data.projectId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid projectId');
  }
  const owned = await Project.exists({ _id: data.projectId, ownerId: req.user._id });
  if (!owned) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  const rule = await AlertRule.create(data);
  return res.status(201).json({ rule });
}

export async function updateRule(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid rule ID');
  }
  const projectIds = await getOwnedProjectIds(req.user._id);
  const rule = await AlertRule.findOneAndUpdate(
    { _id: id, projectId: { $in: projectIds } },
    { $set: req.validated.body },
    { new: true }
  );
  if (!rule) {
    throw new AppError(404, 'RULE_NOT_FOUND', 'Alert rule not found');
  }
  return res.json({ rule });
}

export async function deleteRule(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid rule ID');
  }
  const projectIds = await getOwnedProjectIds(req.user._id);
  const deleted = await AlertRule.findOneAndDelete({ _id: id, projectId: { $in: projectIds } });
  if (!deleted) {
    throw new AppError(404, 'RULE_NOT_FOUND', 'Alert rule not found');
  }
  await AlertEvent.deleteMany({ ruleId: id });
  return res.json({ deleted: true, id });
}

export async function listAlertEvents(req, res) {
  const projectIds = await getOwnedProjectIds(req.user._id, req.query.projectId);
  const filter = { projectId: { $in: projectIds } };
  if (req.query.status && ['firing', 'acknowledged', 'resolved'].includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const events = await AlertEvent.find(filter)
    .sort({ triggeredAt: -1 })
    .limit(50)
    .lean();
  return res.json({ items: events });
}

export async function updateAlertEvent(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid alert event ID');
  }
  const projectIds = await getOwnedProjectIds(req.user._id);
  const { status } = req.validated.body;
  const event = await AlertEvent.findOneAndUpdate(
    { _id: id, projectId: { $in: projectIds } },
    {
      $set: {
        status,
        acknowledgedAt: status === 'acknowledged' || status === 'resolved' ? new Date() : null,
      },
    },
    { new: true }
  );
  if (!event) {
    throw new AppError(404, 'ALERT_NOT_FOUND', 'Alert event not found');
  }
  return res.json({ alert: event });
}
