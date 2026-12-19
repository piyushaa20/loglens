import mongoose from 'mongoose';
import { Issue } from '../models/Issue.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { Project } from '../models/Project.js';
import { AlertEvent } from '../models/AlertEvent.js';
import { AppError } from '../utils/AppError.js';

function buildDateRange(days = 7) {
  const dates = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export async function getStats(req, res) {
  const daysParam = Number(req.query.days);
  const days = [7, 14, 30].includes(daysParam) ? daysParam : 7;

  let projectIds;
  if (req.query.projectId) {
    if (!mongoose.Types.ObjectId.isValid(req.query.projectId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid projectId');
    }
    const owned = await Project.exists({ _id: req.query.projectId, ownerId: req.user._id });
    if (!owned) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    }
    projectIds = [new mongoose.Types.ObjectId(req.query.projectId)];
  } else {
    const projects = await Project.find({ ownerId: req.user._id }).select('_id').lean();
    projectIds = projects.map((p) => p._id);
  }

  const issueMatch = { projectId: { $in: projectIds } };
  const startDate = new Date();
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

  const [
    totalIssues,
    totalEvents,
    firingAlerts,
    byStatusRaw,
    bySeverityRaw,
    byEnvironmentRaw,
    topServices,
    releaseStats,
    dailyEventsRaw,
    recentIssues,
  ] = await Promise.all([
    Issue.countDocuments(issueMatch),
    ErrorEvent.countDocuments(issueMatch),
    AlertEvent.countDocuments({ ...issueMatch, status: 'firing' }),
    Issue.aggregate([{ $match: issueMatch }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Issue.aggregate([{ $match: issueMatch }, { $group: { _id: '$severity', count: { $sum: 1 } } }]),
    ErrorEvent.aggregate([
      { $match: issueMatch },
      { $group: { _id: '$environment', count: { $sum: 1 } } },
    ]),
    Issue.aggregate([
      { $match: issueMatch },
      {
        $group: {
          _id: '$service',
          issues: { $sum: 1 },
          events: { $sum: '$occurrenceCount' },
          openIssues: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
        },
      },
      { $sort: { events: -1 } },
      { $limit: 6 },
      { $project: { _id: 0, service: '$_id', issues: 1, events: 1, openIssues: 1 } },
    ]),
    ErrorEvent.aggregate([
      { $match: { ...issueMatch, release: { $ne: '' } } },
      {
        $group: {
          _id: '$release',
          events: { $sum: 1 },
          uniqueIssues: { $addToSet: '$issueId' },
          criticalEvents: { $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] } },
          lastSeen: { $max: '$timestamp' },
          firstSeen: { $min: '$timestamp' },
        },
      },
      {
        $project: {
          _id: 0,
          release: '$_id',
          events: 1,
          issueCount: { $size: '$uniqueIssues' },
          criticalEvents: 1,
          firstSeen: 1,
          lastSeen: 1,
        },
      },
      { $sort: { lastSeen: -1 } },
      { $limit: 10 },
    ]),
    ErrorEvent.aggregate([
      { $match: { ...issueMatch, timestamp: { $gte: startDate } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            severity: '$severity',
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Issue.find({ ...issueMatch, status: { $in: ['open', 'investigating'] } })
      .sort({ lastSeen: -1 })
      .limit(5)
      .lean(),
  ]);

  const byStatus = { open: 0, investigating: 0, resolved: 0, ignored: 0 };
  for (const row of byStatusRaw) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  const bySeverity = { critical: 0, error: 0, warning: 0, info: 0 };
  for (const row of bySeverityRaw) {
    if (row._id in bySeverity) bySeverity[row._id] = row.count;
  }

  const byEnvironment = { production: 0, staging: 0, development: 0 };
  for (const row of byEnvironmentRaw) {
    if (row._id in byEnvironment) byEnvironment[row._id] = row.count;
  }

  const trendMap = new Map(
    buildDateRange(days).map((date) => [
      date,
      { date, total: 0, critical: 0, error: 0, warning: 0, info: 0 },
    ])
  );

  for (const row of dailyEventsRaw) {
    const bucket = trendMap.get(row._id.date);
    if (bucket) {
      bucket[row._id.severity] = (bucket[row._id.severity] || 0) + row.count;
      bucket.total += row.count;
    }
  }

  const noiseReductionPct =
    totalEvents > 0 ? Math.round(((totalEvents - totalIssues) / totalEvents) * 100) : 0;

  return res.json({
    days,
    totals: {
      totalIssues,
      totalEvents,
      openIssues: byStatus.open,
      investigatingIssues: byStatus.investigating,
      resolvedIssues: byStatus.resolved,
      criticalIssues: bySeverity.critical,
      firingAlerts,
      noiseReductionPct,
    },
    byStatus,
    bySeverity,
    byEnvironment,
    topServices,
    releases: releaseStats,
    trend: Array.from(trendMap.values()),
    recentIssues,
  });
}
