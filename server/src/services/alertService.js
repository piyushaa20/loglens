import { AlertRule } from '../models/AlertRule.js';
import { AlertEvent } from '../models/AlertEvent.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { streamHub } from './streamHub.js';

function isSafeWebhookUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function sendWebhook(url, payload) {
  if (!isSafeWebhookUrl(url)) return 'none';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Evaluates enabled AlertRules for a project after an event is ingested.
 * Supports: new_issue, regression, and threshold-within-window triggers,
 * with cooldown deduplication to prevent alert storms.
 */
export async function evaluateAlertRules({ project, issue, action, reopened }) {
  const rules = await AlertRule.find({ projectId: project._id, enabled: true });
  if (rules.length === 0) return [];

  const triggered = [];
  const now = new Date();

  for (const rule of rules) {
    // Filter by severity
    if (
      Array.isArray(rule.severityFilter) &&
      rule.severityFilter.length > 0 &&
      !rule.severityFilter.includes(issue.severity)
    ) {
      continue;
    }

    // Cooldown check
    if (rule.lastTriggeredAt) {
      const cooldownMs = rule.cooldownMinutes * 60 * 1000;
      if (now.getTime() - rule.lastTriggeredAt.getTime() < cooldownMs) {
        continue;
      }
    }

    let shouldTrigger = false;
    let message = '';

    if (rule.triggerType === 'new_issue' && action === 'created') {
      shouldTrigger = true;
      message = `New ${issue.severity} issue in ${issue.service}: ${issue.title}`;
    } else if (rule.triggerType === 'regression' && reopened) {
      shouldTrigger = true;
      message = `Regression detected (×${issue.regressionCount}) in ${issue.service}: ${issue.title}`;
    } else if (rule.triggerType === 'threshold') {
      const windowStart = new Date(now.getTime() - rule.windowMinutes * 60 * 1000);
      const countInWindow = await ErrorEvent.countDocuments({
        issueId: issue._id,
        timestamp: { $gte: windowStart },
      });
      if (countInWindow >= rule.thresholdCount) {
        shouldTrigger = true;
        message = `${countInWindow} events in last ${rule.windowMinutes}m (threshold ${rule.thresholdCount}) for ${issue.title}`;
      }
    }

    if (!shouldTrigger) continue;

    let webhookStatus = 'none';
    if (rule.webhookUrl) {
      webhookStatus = await sendWebhook(rule.webhookUrl, {
        rule: rule.name,
        triggerType: rule.triggerType,
        project: project.name,
        issueId: issue._id,
        service: issue.service,
        severity: issue.severity,
        message,
        triggeredAt: now.toISOString(),
      });
    }

    const alertEvent = await AlertEvent.create({
      projectId: project._id,
      ruleId: rule._id,
      issueId: issue._id,
      ruleName: rule.name,
      triggerType: rule.triggerType,
      severity: issue.severity,
      message: message.slice(0, 400),
      status: 'firing',
      webhookStatus,
      triggeredAt: now,
    });

    rule.lastTriggeredAt = now;
    await rule.save();

    triggered.push(alertEvent);

    streamHub.publishToUser(project.ownerId, 'alert', {
      projectId: String(project._id),
      alert: alertEvent,
    });
  }

  return triggered;
}
