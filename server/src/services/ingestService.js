import { Issue, SEVERITIES } from '../models/Issue.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { createFingerprint } from '../utils/fingerprint.js';
import { evaluateAlertRules } from './alertService.js';
import { streamHub } from './streamHub.js';

const SEVERITY_RANK = {
  info: 0,
  warning: 1,
  error: 2,
  critical: 3,
};

function pickHigherSeverity(currentSeverity, incomingSeverity) {
  const cur = SEVERITY_RANK[currentSeverity] ?? 0;
  const inc = SEVERITY_RANK[incomingSeverity] ?? 0;
  return inc > cur ? incomingSeverity : currentSeverity;
}

function buildIssueTitle(errorType, message) {
  const cleanMsg = String(message || '').trim().replace(/\s+/g, ' ');
  const combined = `${errorType}: ${cleanMsg}`;
  return combined.length > 180 ? `${combined.slice(0, 177)}...` : combined;
}

/**
 * Ingests a single error event scoped to a Project:
 * 1. Normalizes message & computes SHA-256 fingerprint.
 * 2. Finds existing Issue (projectId + fingerprint) or creates a new one.
 * 3. Tracks release tag, escalates severity, and detects regressions.
 * 4. Persists the individual ErrorEvent linked to the Issue.
 * 5. Evaluates alert rules and emits a real-time SSE notification.
 */
export async function ingestSingleEvent(project, payload, options = {}) {
  const service = payload.service.trim().toLowerCase();
  const errorType = payload.errorType.trim();
  const environment = payload.environment || 'production';
  const severity = SEVERITIES.includes(payload.severity) ? payload.severity : 'error';
  const release = String(payload.release || '').trim();
  const timestamp = payload.timestamp ? new Date(payload.timestamp) : new Date();
  const stackTrace = payload.stackTrace || '';
  const metadata = payload.metadata && typeof payload.metadata === 'object' ? payload.metadata : {};

  const { fingerprint, normalizedMessage } = createFingerprint({
    service,
    errorType,
    message: payload.message,
  });

  let issue = await Issue.findOne({ projectId: project._id, fingerprint });
  let action = 'grouped';
  let reopened = false;

  if (!issue) {
    try {
      issue = await Issue.create({
        projectId: project._id,
        fingerprint,
        title: buildIssueTitle(errorType, payload.message),
        normalizedMessage,
        service,
        errorType,
        severity,
        status: 'open',
        environments: [environment],
        introducedInRelease: release,
        releases: release ? [release] : [],
        occurrenceCount: 1,
        regressionCount: 0,
        firstSeen: timestamp,
        lastSeen: timestamp,
        sampleStackTrace: stackTrace,
        activityLog: [
          {
            actor: 'system',
            action: release
              ? `Issue created via ingest API (release ${release})`
              : 'Issue created via ingest API',
            createdAt: timestamp,
          },
        ],
      });
      action = 'created';
    } catch (err) {
      if (err?.code === 11000) {
        issue = await Issue.findOne({ projectId: project._id, fingerprint });
      } else {
        throw err;
      }
    }
  }

  if (action !== 'created' && issue) {
    const update = {
      $inc: { occurrenceCount: 1 },
      $addToSet: { environments: environment },
      $max: { lastSeen: timestamp },
      $min: { firstSeen: timestamp },
    };

    if (release) {
      update.$addToSet.releases = release;
    }

    const setFields = {
      severity: pickHigherSeverity(issue.severity, severity),
    };

    if (!issue.sampleStackTrace && stackTrace) {
      setFields.sampleStackTrace = stackTrace;
    }
    if (!issue.introducedInRelease && release) {
      setFields.introducedInRelease = release;
    }

    if (issue.status === 'resolved' && timestamp >= issue.lastSeen) {
      setFields.status = 'open';
      setFields.resolvedAt = null;
      update.$inc.regressionCount = 1;
      update.$push = {
        activityLog: {
          actor: 'system',
          action: release
            ? `Auto-reopened due to regression in release ${release}`
            : 'Auto-reopened due to regression',
          createdAt: timestamp,
        },
      };
      reopened = true;
      action = 'reopened';
    }

    update.$set = setFields;
    issue = await Issue.findByIdAndUpdate(issue._id, update, { new: true });
  }

  const event = await ErrorEvent.create({
    projectId: project._id,
    issueId: issue._id,
    service,
    environment,
    severity,
    release,
    errorType,
    message: payload.message.trim(),
    stackTrace,
    metadata,
    timestamp,
  });

  const alerts = options.skipAlerts
    ? []
    : await evaluateAlertRules({ project, issue, action, reopened });

  if (!options.skipStream) {
    streamHub.publishToUser(project.ownerId, 'ingest', {
      projectId: String(project._id),
      action,
      reopened,
      issue: {
        _id: issue._id,
        title: issue.title,
        service: issue.service,
        severity: issue.severity,
        status: issue.status,
        occurrenceCount: issue.occurrenceCount,
        regressionCount: issue.regressionCount,
        lastSeen: issue.lastSeen,
      },
    });
  }

  return { action, reopened, issue, event, alertsTriggered: alerts.length };
}

export async function ingestBatchEvents(project, events, options = {}) {
  const results = [];
  for (const item of events) {
    results.push(await ingestSingleEvent(project, item, options));
  }
  return results;
}
