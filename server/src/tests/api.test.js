import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/loglens_test';

import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Issue } from '../models/Issue.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { AlertRule } from '../models/AlertRule.js';
import { AlertEvent } from '../models/AlertEvent.js';

const app = createApp();

let token = '';
let secondToken = '';
let projectId = '';
let apiKey = '';
let createdIssueId = '';

test.before(async () => {
  await mongoose.connect(TEST_DB_URI);
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Issue.deleteMany({}),
    ErrorEvent.deleteMany({}),
    AlertRule.deleteMany({}),
    AlertEvent.deleteMany({}),
  ]);
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

test('GET /api/health returns v2 service status', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.version, '2.0.0');
});

test('Protected endpoints reject unauthenticated requests', async () => {
  const issuesRes = await request(app).get('/api/issues');
  assert.equal(issuesRes.status, 401);

  const ingestRes = await request(app).post('/api/ingest').send({
    service: 'api',
    errorType: 'Error',
    message: 'Boom',
  });
  assert.equal(ingestRes.status, 401);
  assert.equal(ingestRes.body.error.code, 'API_KEY_REQUIRED');
});

test('Auth register, login, invalid credentials, and /me flow work', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Test Engineer',
    email: 'tester@loglens.dev',
    password: 'Password123!',
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  assert.ok(reg.body.starterProject.rawApiKey.startsWith('ll_'));

  token = reg.body.token;
  projectId = reg.body.starterProject._id;
  apiKey = reg.body.starterProject.rawApiKey;

  const badLogin = await request(app).post('/api/auth/login').send({
    email: 'tester@loglens.dev',
    password: 'WrongPassword!',
  });
  assert.equal(badLogin.status, 401);

  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'tester@loglens.dev');

  // Register second user for multi-tenant isolation test
  const reg2 = await request(app).post('/api/auth/register').send({
    name: 'Other User',
    email: 'other@loglens.dev',
    password: 'Password123!',
  });
  assert.equal(reg2.status, 201);
  secondToken = reg2.body.token;
});

test('API key rotation invalidates the old key immediately', async () => {
  const rotated = await request(app)
    .post(`/api/projects/${projectId}/rotate-key`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(rotated.status, 200);
  assert.notEqual(rotated.body.rawApiKey, apiKey);

  const oldAttempt = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'billing-api',
      errorType: 'Error',
      message: 'Should fail with old key',
    });
  assert.equal(oldAttempt.status, 401);
  assert.equal(oldAttempt.body.error.code, 'INVALID_API_KEY');

  apiKey = rotated.body.rawApiKey;
});

test('POST /api/ingest validates payload, groups duplicates, tracks releases, and fires alert', async () => {
  const bad = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({ service: 'payment-worker' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.code, 'VALIDATION_ERROR');

  const first = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'payment-worker',
      environment: 'staging',
      severity: 'critical',
      release: 'v2.4.0',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.1.10:5432 after 5000ms',
      stackTrace: 'ConnectionTimeoutError at pool.js:48',
    });
  assert.equal(first.status, 201);
  assert.equal(first.body.action, 'created');
  assert.equal(first.body.alertsTriggered, 1); // starter "New Critical Issue" rule
  createdIssueId = first.body.issueId;

  const second = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'payment-worker',
      environment: 'production',
      severity: 'error',
      release: 'v2.4.1',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.2.88:5432 after 3000ms',
    });
  assert.equal(second.status, 200);
  assert.equal(second.body.action, 'grouped');
  assert.equal(second.body.issueId, createdIssueId);
  assert.equal(second.body.occurrenceCount, 2);
  assert.equal(second.body.issue.severity, 'critical'); // preserves higher severity
  assert.deepEqual(second.body.issue.releases.sort(), ['v2.4.0', 'v2.4.1']);
});

test('PATCH /api/issues/:id tracks activityLog and triggers regression alert on reopen', async () => {
  const patchRes = await request(app)
    .patch(`/api/issues/${createdIssueId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      status: 'resolved',
      assignee: 'oncall-eng',
      note: { text: 'Increased DB connection pool limit.' },
    });

  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.issue.status, 'resolved');
  assert.ok(patchRes.body.issue.activityLog.length >= 3);

  const regressed = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'payment-worker',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.2',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.9.9:5432 after 5000ms',
      timestamp: new Date(Date.now() + 10_000).toISOString(),
    });

  assert.equal(regressed.status, 200);
  assert.equal(regressed.body.action, 'reopened');
  assert.equal(regressed.body.reopened, true);
  assert.equal(regressed.body.issue.status, 'open');
  assert.equal(regressed.body.issue.regressionCount, 1);
  assert.equal(regressed.body.alertsTriggered, 1); // starter "Any Regression Detected" rule
});

test('Multi-tenant isolation blocks other users from accessing foreign issues', async () => {
  const otherList = await request(app)
    .get('/api/issues')
    .set('Authorization', `Bearer ${secondToken}`);
  assert.equal(otherList.status, 200);
  assert.equal(otherList.body.items.length, 0);

  const otherDetail = await request(app)
    .get(`/api/issues/${createdIssueId}`)
    .set('Authorization', `Bearer ${secondToken}`);
  assert.equal(otherDetail.status, 404);
});

test('Threshold alert rule fires with cooldown deduplication and supports acknowledge', async () => {
  const ruleRes = await request(app)
    .post('/api/alerts/rules')
    .set('Authorization', `Bearer ${token}`)
    .send({
      projectId,
      name: 'Burst Threshold',
      triggerType: 'threshold',
      severityFilter: ['critical', 'error'],
      thresholdCount: 2,
      windowMinutes: 60,
      cooldownMinutes: 60,
    });
  assert.equal(ruleRes.status, 201);

  await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'auth-api',
      errorType: 'RateError',
      severity: 'error',
      message: 'Limit hit for user 111',
    });

  const hit2 = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'auth-api',
      errorType: 'RateError',
      severity: 'error',
      message: 'Limit hit for user 222',
    });
  assert.equal(hit2.body.alertsTriggered, 1);

  // Cooldown prevents duplicate firing on immediate 3rd event
  const hit3 = await request(app)
    .post('/api/ingest')
    .set('x-api-key', apiKey)
    .send({
      service: 'auth-api',
      errorType: 'RateError',
      severity: 'error',
      message: 'Limit hit for user 333',
    });
  assert.equal(hit3.body.alertsTriggered, 0);

  const alertsList = await request(app)
    .get('/api/alerts/events?status=firing')
    .set('Authorization', `Bearer ${token}`);
  assert.ok(alertsList.body.items.length >= 2);

  const ackRes = await request(app)
    .patch(`/api/alerts/events/${alertsList.body.items[0]._id}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'acknowledged' });
  assert.equal(ackRes.status, 200);
  assert.equal(ackRes.body.alert.status, 'acknowledged');
});

test('Fingerprint preview, bulk actions, CSV/JSON export, and stats work', async () => {
  const fp = await request(app)
    .post('/api/ingest/fingerprint-preview')
    .set('Authorization', `Bearer ${token}`)
    .send({
      service: 'payment-worker',
      errorType: 'ConnectionTimeoutError',
      messageA: 'Timeout host 10.0.1.1:5432 after 5000ms',
      messageB: 'Timeout host 10.0.8.9:5432 after 3000ms',
    });
  assert.equal(fp.status, 200);
  assert.equal(fp.body.willGroup, true);

  const bulk = await request(app)
    .post('/api/issues/bulk')
    .set('Authorization', `Bearer ${token}`)
    .send({ ids: [createdIssueId], action: 'ignored' });
  assert.equal(bulk.status, 200);
  assert.equal(bulk.body.affected, 1);

  const csvRes = await request(app)
    .get('/api/issues/export?format=csv')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers['content-type'].includes('text/csv'));
  assert.ok(csvRes.text.includes('payment-worker'));

  const statsRes = await request(app)
    .get('/api/stats?days=14')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.body.trend.length, 14);
  assert.ok(statsRes.body.releases.length >= 2);
  assert.ok(statsRes.body.totals.noiseReductionPct > 0);
});

test('DELETE /api/issues/:id cascades to linked ErrorEvents', async () => {
  const del = await request(app)
    .delete(`/api/issues/${createdIssueId}`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(del.status, 200);
  assert.equal(del.body.deleted, true);

  const left = await ErrorEvent.countDocuments({ issueId: createdIssueId });
  assert.equal(left, 0);
});
