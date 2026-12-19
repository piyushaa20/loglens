import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { AppError } from '../utils/AppError.js';
import { hashApiKey } from '../utils/apiKey.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    let token = '';

    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (
      typeof req.query.token === 'string' &&
      req.originalUrl.startsWith('/api/stream')
    ) {
      // EventSource API in browsers cannot attach custom Authorization headers
      token = req.query.token;
    }

    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required'));
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Account no longer exists'));
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      return next(new AppError(401, 'TOKEN_EXPIRED', 'Session expired. Please sign in again.'));
    }
    return next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token'));
  }
}

export async function requireApiKey(req, _res, next) {
  try {
    const rawKey = req.headers['x-api-key'];
    if (!rawKey || typeof rawKey !== 'string') {
      return next(
        new AppError(401, 'API_KEY_REQUIRED', 'Provide a valid project API key in the x-api-key header')
      );
    }

    const keyHash = hashApiKey(rawKey.trim());
    const project = await Project.findOne({ apiKeyHash: keyHash });
    if (!project) {
      return next(new AppError(401, 'INVALID_API_KEY', 'Project API key is invalid or revoked'));
    }

    // Update last-used timestamp asynchronously without blocking ingest latency
    Project.updateOne({ _id: project._id }, { $set: { apiKeyLastUsedAt: new Date() } }).catch(
      () => {}
    );

    req.project = project;
    return next();
  } catch (err) {
    return next(err);
  }
}
