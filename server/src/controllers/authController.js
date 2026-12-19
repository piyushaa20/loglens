import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { AlertRule } from '../models/AlertRule.js';
import { AppError } from '../utils/AppError.js';
import { generateApiKey } from '../utils/apiKey.js';
import { signToken } from '../middleware/auth.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

async function bootstrapStarterProject(user) {
  const key = generateApiKey();
  const project = await Project.create({
    name: 'Core Platform',
    slug: 'core-platform',
    description: 'Default workspace project for backend APIs and web services.',
    platform: 'node',
    ownerId: user._id,
    apiKeyPrefix: key.prefix,
    apiKeyHash: key.hash,
  });

  await AlertRule.create([
    {
      projectId: project._id,
      name: 'New Critical Issue',
      triggerType: 'new_issue',
      severityFilter: ['critical'],
      cooldownMinutes: 10,
      enabled: true,
    },
    {
      projectId: project._id,
      name: 'Any Regression Detected',
      triggerType: 'regression',
      severityFilter: ['critical', 'error', 'warning'],
      cooldownMinutes: 5,
      enabled: true,
    },
  ]);

  return { project, initialApiKey: key.rawKey };
}

export async function register(req, res) {
  const { name, email, password } = req.validated.body;
  const normalizedEmail = email.toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: 'owner',
  });

  const { project, initialApiKey } = await bootstrapStarterProject(user);
  const token = signToken(user);

  return res.status(201).json({
    token,
    user: user.toSafeJSON(),
    starterProject: {
      ...project.toObject({ versionKey: false }),
      apiKeyHash: undefined,
      rawApiKey: initialApiKey,
    },
  });
}

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const normalizedEmail = email.toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signToken(user);
  return res.json({
    token,
    user: user.toSafeJSON(),
  });
}

export async function getMe(req, res) {
  return res.json({ user: req.user.toSafeJSON() });
}
