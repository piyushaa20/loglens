import mongoose from 'mongoose';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { Issue } from '../models/Issue.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { AlertRule } from '../models/AlertRule.js';
import { AlertEvent } from '../models/AlertEvent.js';
import { generateApiKey } from '../utils/apiKey.js';
import { AppError } from '../utils/AppError.js';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required').max(80),
  description: z.string().trim().max(300).optional().default(''),
  platform: z
    .enum(['node', 'react', 'python', 'go', 'java', 'general'])
    .optional()
    .default('node'),
});

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'project';
}

export async function listProjects(req, res) {
  const projects = await Project.find({ ownerId: req.user._id }).sort({ createdAt: 1 }).lean();

  const projectIds = projects.map((p) => p._id);
  const [issueCounts, openCounts, firingAlertCounts] = await Promise.all([
    Issue.aggregate([
      { $match: { projectId: { $in: projectIds } } },
      { $group: { _id: '$projectId', count: { $sum: 1 }, events: { $sum: '$occurrenceCount' } } },
    ]),
    Issue.aggregate([
      { $match: { projectId: { $in: projectIds }, status: 'open' } },
      { $group: { _id: '$projectId', count: { $sum: 1 } } },
    ]),
    AlertEvent.aggregate([
      { $match: { projectId: { $in: projectIds }, status: 'firing' } },
      { $group: { _id: '$projectId', count: { $sum: 1 } } },
    ]),
  ]);

  const issueMap = new Map(issueCounts.map((r) => [String(r._id), r]));
  const openMap = new Map(openCounts.map((r) => [String(r._id), r.count]));
  const alertMap = new Map(firingAlertCounts.map((r) => [String(r._id), r.count]));

  const enriched = projects.map((p) => {
    const key = String(p._id);
    return {
      ...p,
      stats: {
        issues: issueMap.get(key)?.count || 0,
        events: issueMap.get(key)?.events || 0,
        openIssues: openMap.get(key) || 0,
        firingAlerts: alertMap.get(key) || 0,
      },
    };
  });

  return res.json({ items: enriched });
}

export async function createProject(req, res) {
  const { name, description, platform } = req.validated.body;
  const baseSlug = slugify(name);

  let slug = baseSlug;
  let counter = 1;
  while (await Project.exists({ ownerId: req.user._id, slug })) {
    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }

  const key = generateApiKey();
  const project = await Project.create({
    name,
    slug,
    description,
    platform,
    ownerId: req.user._id,
    apiKeyPrefix: key.prefix,
    apiKeyHash: key.hash,
  });

  const safeProject = project.toObject({ versionKey: false });
  delete safeProject.apiKeyHash;

  return res.status(201).json({
    project: safeProject,
    // Full raw API key is returned once on creation and never stored in plaintext
    rawApiKey: key.rawKey,
  });
}

export async function rotateApiKey(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid project ID');
  }

  const project = await Project.findOne({ _id: id, ownerId: req.user._id });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  const key = generateApiKey();
  project.apiKeyPrefix = key.prefix;
  project.apiKeyHash = key.hash;
  project.apiKeyLastUsedAt = null;
  await project.save();

  return res.json({
    projectId: project._id,
    apiKeyPrefix: project.apiKeyPrefix,
    rawApiKey: key.rawKey,
  });
}

export async function deleteProject(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid project ID');
  }

  const project = await Project.findOneAndDelete({ _id: id, ownerId: req.user._id });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  await Promise.all([
    Issue.deleteMany({ projectId: project._id }),
    ErrorEvent.deleteMany({ projectId: project._id }),
    AlertRule.deleteMany({ projectId: project._id }),
    AlertEvent.deleteMany({ projectId: project._id }),
  ]);

  return res.json({ deleted: true, id });
}
