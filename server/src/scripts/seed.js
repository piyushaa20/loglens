import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Issue } from '../models/Issue.js';
import { ErrorEvent } from '../models/ErrorEvent.js';
import { AlertRule } from '../models/AlertRule.js';
import { AlertEvent } from '../models/AlertEvent.js';
import { ingestBatchEvents } from '../services/ingestService.js';
import { buildSampleEvents } from '../services/sampleData.js';
import { hashApiKey } from '../utils/apiKey.js';

const DEMO_EMAIL = 'demo@loglens.dev';
const DEMO_PASSWORD = 'LogLens123!';
const DEMO_API_KEY_CORE = 'll_demo_core_platform_key_2026_loglens';
const DEMO_API_KEY_WEB = 'll_demo_checkout_web_key_2026_loglens';

async function seed() {
  await mongoose.connect(env.mongoUri);
  console.log(`[Seed] Connected to ${env.mongoUri}`);

  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Issue.deleteMany({}),
    ErrorEvent.deleteMany({}),
    AlertRule.deleteMany({}),
    AlertEvent.deleteMany({}),
  ]);
  console.log('[Seed] Cleared existing collections');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await User.create({
    name: 'Demo Engineer',
    email: DEMO_EMAIL,
    passwordHash,
    role: 'owner',
  });

  const [coreProject, webProject] = await Project.create([
    {
      name: 'Core Platform',
      slug: 'core-platform',
      description: 'Backend APIs, payment workers, inventory & notification services.',
      platform: 'node',
      ownerId: user._id,
      apiKeyPrefix: `${DEMO_API_KEY_CORE.slice(0, 11)}...`,
      apiKeyHash: hashApiKey(DEMO_API_KEY_CORE),
    },
    {
      name: 'Checkout Web',
      slug: 'checkout-web',
      description: 'Customer-facing React storefront and cart checkout flow.',
      platform: 'react',
      ownerId: user._id,
      apiKeyPrefix: `${DEMO_API_KEY_WEB.slice(0, 11)}...`,
      apiKeyHash: hashApiKey(DEMO_API_KEY_WEB),
    },
  ]);

  await AlertRule.create([
    {
      projectId: coreProject._id,
      name: 'Critical New Issue',
      triggerType: 'new_issue',
      severityFilter: ['critical'],
      cooldownMinutes: 10,
      enabled: true,
    },
    {
      projectId: coreProject._id,
      name: 'Production Regression',
      triggerType: 'regression',
      severityFilter: ['critical', 'error', 'warning'],
      cooldownMinutes: 5,
      enabled: true,
    },
    {
      projectId: coreProject._id,
      name: 'Error Spike (3+ in 24h)',
      triggerType: 'threshold',
      severityFilter: ['critical', 'error'],
      thresholdCount: 3,
      windowMinutes: 1440,
      cooldownMinutes: 15,
      enabled: true,
    },
    {
      projectId: webProject._id,
      name: 'Checkout Frontend Error',
      triggerType: 'new_issue',
      severityFilter: ['critical', 'error'],
      cooldownMinutes: 10,
      enabled: true,
    },
  ]);

  const allSamples = buildSampleEvents();
  const coreEvents = allSamples.filter((e) => e.service !== 'checkout-web');
  const webEvents = allSamples.filter((e) => e.service === 'checkout-web');

  await ingestBatchEvents(coreProject, coreEvents, { skipStream: true });
  await ingestBatchEvents(webProject, webEvents, { skipStream: true });

  await Issue.findOneAndUpdate(
    { projectId: coreProject._id, service: 'search-api' },
    {
      $set: { status: 'resolved', resolvedAt: new Date(), assignee: 'platform-team' },
      $push: {
        activityLog: {
          actor: 'platform-team',
          action: 'Marked resolved after tuning Redis maxmemory-policy',
        },
      },
    }
  );
  await Issue.findOneAndUpdate(
    { projectId: coreProject._id, service: 'auth-api', errorType: 'TokenExpiredError' },
    {
      $set: { status: 'investigating', assignee: 'auth-oncall' },
      $push: {
        notes: {
          author: 'auth-oncall',
          text: 'Investigating clock skew across edge nodes and token refresh retry logic.',
        },
        activityLog: {
          actor: 'auth-oncall',
          action: 'Status changed to investigating',
        },
      },
    }
  );

  const [issueCount, eventCount, alertCount] = await Promise.all([
    Issue.countDocuments(),
    ErrorEvent.countDocuments(),
    AlertEvent.countDocuments(),
  ]);

  console.log(
    `[Seed] Done! ${issueCount} issues, ${eventCount} events, ${alertCount} triggered alerts.`
  );
  console.log(`[Seed] Demo Login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`[Seed] Core Platform API Key: ${DEMO_API_KEY_CORE}`);
  console.log(`[Seed] Checkout Web API Key:  ${DEMO_API_KEY_WEB}`);

  await mongoose.connection.close();
}

seed().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await mongoose.connection.close();
  process.exit(1);
});
