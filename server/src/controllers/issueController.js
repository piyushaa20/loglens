import mongoose from 'mongoose';
import { z } from 'zod';
import { ENVIRONMENTS, Issue, SEVERITIES, STATUSES } from '../models/Issue.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { Project } from '../models/Project.js';
import { AppError } from '../utils/AppError.js';
import { issuesToCsv } from '../utils/csv.js';

const SORT_MAP = {
  lastSeen_desc: { lastSeen: -1 },
  lastSeen_asc: { lastSeen: 1 },
  occurrences_desc: { occurrenceCount: -1, lastSeen: -1 },
  severity_desc: { severityOrder: -1, lastSeen: -1 },
};

const SEVERITY_ORDER = {
  info: 0,
  warning: 1,
  error: 2,
  critical: 3,
};

export const listIssuesQuerySchema = z.object({
  projectId: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
  status: z.enum(STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  service: z.string().trim().max(80).optional(),
  environment: z.enum(ENVIRONMENTS).optional(),
  release: z.string().trim().max(60).optional(),
  sort: z
    .enum(['lastSeen_desc', 'lastSeen_asc', 'occurrences_desc', 'severity_desc'])
    .default('lastSeen_desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const exportQuerySchema = listIssuesQuerySchema.extend({
  format: z.enum(['csv', 'json']).default('csv'),
});

export const updateIssueSchema = z
  .object({
    status: z.enum(STATUSES).optional(),
    severity: z.enum(SEVERITIES).optional(),
    assignee: z.string().trim().max(80).optional(),
    note: z
      .object({
        author: z.string().trim().min(1).max(80).optional(),
        text: z.string().trim().min(1, 'Note text is required').max(1000),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.severity !== undefined ||
      data.assignee !== undefined ||
      data.note !== undefined,
    { message: 'Provide at least one field to update' }
  );

export const bulkIssueSchema = z.object({
  ids: z.array(z.string().trim()).min(1, 'Select at least one issue').max(100),
  action: z.enum(['open', 'investigating', 'resolved', 'ignored', 'delete']),
});

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', `Invalid issue ID: ${id}`);
  }
}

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

function buildIssueFilter(projectIds, query) {
  const filter = { projectId: { $in: projectIds } };
  if (query.status) filter.status = query.status;
  if (query.severity) filter.severity = query.severity;
  if (query.service) filter.service = query.service.toLowerCase();
  if (query.environment) filter.environments = query.environment;
  if (query.release) filter.releases = query.release;

  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { title: regex },
      { service: regex },
      { errorType: regex },
      { fingerprint: regex },
    ];
  }
  return filter;
}

export async function listIssues(req, res) {
  const query = req.validated.query;
  const projectIds = await getOwnedProjectIds(req.user._id, query.projectId);
  const filter = buildIssueFilter(projectIds, query);
  const skip = (query.page - 1) * query.limit;

  let items;
  let total;

  if (query.sort === 'severity_desc') {
    const [aggResult] = await Issue.aggregate([
      { $match: filter },
      {
        $addFields: {
          severityOrder: {
            $switch: {
              branches: Object.entries(SEVERITY_ORDER).map(([k, v]) => ({
                case: { $eq: ['$severity', k] },
                then: v,
              })),
              default: 0,
            },
          },
        },
      },
      { $sort: SORT_MAP.severity_desc },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: query.limit }, { $project: { severityOrder: 0 } }],
          meta: [{ $count: 'total' }],
        },
      },
    ]);
    items = aggResult.items;
    total = aggResult.meta[0]?.total || 0;
  } else {
    [items, total] = await Promise.all([
      Issue.find(filter)
        .sort(SORT_MAP[query.sort] || SORT_MAP.lastSeen_desc)
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Issue.countDocuments(filter),
    ]);
  }

  const [services, releases] = await Promise.all([
    Issue.distinct('service', { projectId: { $in: projectIds } }),
    Issue.distinct('releases', { projectId: { $in: projectIds } }),
  ]);

  return res.json({
    items,
    services: services.sort(),
    releases: releases.filter(Boolean).sort().reverse(),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
}

export async function exportIssues(req, res) {
  const query = req.validated.query;
  const projectIds = await getOwnedProjectIds(req.user._id, query.projectId);
  const filter = buildIssueFilter(projectIds, query);

  const issues = await Issue.find(filter)
    .sort(SORT_MAP[query.sort] || SORT_MAP.lastSeen_desc)
    .limit(1000)
    .lean();

  if (query.format === 'json') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="loglens-issues.json"');
    return res.send(
      JSON.stringify({ exportedAt: new Date().toISOString(), count: issues.length, issues }, null, 2)
    );
  }

  const csv = issuesToCsv(issues);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="loglens-issues.csv"');
  return res.send(csv);
}

export async function bulkUpdateIssues(req, res) {
  const { ids, action } = req.validated.body;
  const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
  if (validIds.length === 0) {
    throw new AppError(400, 'INVALID_ID', 'No valid issue IDs supplied');
  }

  const projectIds = await getOwnedProjectIds(req.user._id);
  const filter = { _id: { $in: validIds }, projectId: { $in: projectIds } };

  if (action === 'delete') {
    const targets = await Issue.find(filter).select('_id').lean();
    const targetIds = targets.map((t) => t._id);
    await Promise.all([
      Issue.deleteMany({ _id: { $in: targetIds } }),
      ErrorEvent.deleteMany({ issueId: { $in: targetIds } }),
    ]);
    return res.json({ action: 'delete', affected: targetIds.length });
  }

  const update = {
    $set: {
      status: action,
      resolvedAt: action === 'resolved' ? new Date() : null,
    },
    $push: {
      activityLog: {
        actor: req.user.name,
        action: `Bulk action: status set to ${action}`,
        createdAt: new Date(),
      },
    },
  };

  const result = await Issue.updateMany(filter, update);
  return res.json({ action, affected: result.modifiedCount });
}

export async function getIssueById(req, res) {
  const { id } = req.params;
  assertValidObjectId(id);

  const projectIds = await getOwnedProjectIds(req.user._id);
  const issue = await Issue.findOne({ _id: id, projectId: { $in: projectIds } }).lean();
  if (!issue) {
    throw new AppError(404, 'ISSUE_NOT_FOUND', 'Issue not found');
  }

  const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);

  const [events, rawTrend] = await Promise.all([
    ErrorEvent.find({ issueId: id }).sort({ timestamp: -1 }).limit(50).lean(),
    ErrorEvent.aggregate([
      {
        $match: {
          issueId: new mongoose.Types.ObjectId(id),
          timestamp: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return res.json({ issue, events, trend: rawTrend });
}

export async function updateIssue(req, res) {
  const { id } = req.params;
  assertValidObjectId(id);

  const projectIds = await getOwnedProjectIds(req.user._id);
  const existing = await Issue.findOne({ _id: id, projectId: { $in: projectIds } });
  if (!existing) {
    throw new AppError(404, 'ISSUE_NOT_FOUND', 'Issue not found');
  }

  const { status, severity, assignee, note } = req.validated.body;
  const actor = req.user.name;

  if (status !== undefined && status !== existing.status) {
    existing.activityLog.push({
      actor,
      action: `Status changed from ${existing.status} to ${status}`,
    });
    existing.status = status;
    existing.resolvedAt = status === 'resolved' ? new Date() : null;
  }
  if (severity !== undefined && severity !== existing.severity) {
    existing.activityLog.push({
      actor,
      action: `Severity changed from ${existing.severity} to ${severity}`,
    });
    existing.severity = severity;
  }
  if (assignee !== undefined && assignee !== existing.assignee) {
    existing.activityLog.push({
      actor,
      action: assignee ? `Assigned to ${assignee}` : 'Unassigned issue',
    });
    existing.assignee = assignee;
  }
  if (note) {
    existing.notes.push({
      author: note.author || actor,
      text: note.text,
      createdAt: new Date(),
    });
    existing.activityLog.push({
      actor: note.author || actor,
      action: 'Added an investigation note',
    });
  }

  await existing.save();
  return res.json({ issue: existing });
}

export async function deleteIssue(req, res) {
  const { id } = req.params;
  assertValidObjectId(id);

  const projectIds = await getOwnedProjectIds(req.user._id);
  const deleted = await Issue.findOneAndDelete({ _id: id, projectId: { $in: projectIds } });
  if (!deleted) {
    throw new AppError(404, 'ISSUE_NOT_FOUND', 'Issue not found');
  }

  await ErrorEvent.deleteMany({ issueId: id });
  return res.json({ deleted: true, id });
}
