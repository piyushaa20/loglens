import test from 'node:test';
import assert from 'node:assert/strict';
import { createFingerprint, normalizeMessage } from '../utils/fingerprint.js';

test('normalizeMessage collapses dynamic tokens into placeholders', () => {
  const input =
    'Timeout connecting to 10.0.14.22:5432 for user 550e8400-e29b-41d4-a716-446655440000 at 2026-12-19T10:15:30Z after 5000ms';
  const normalized = normalizeMessage(input);

  assert.equal(
    normalized,
    'timeout connecting to <ip> for user <uuid> at <timestamp> after <num>ms'
  );
});

test('normalizeMessage masks MongoDB ObjectIds, emails, and query strings', () => {
  const input =
    'Failed cart 65f2a9c1b4d3e2f109876543 for ops@example.com on /api/items?page=3&sort=asc';
  const normalized = normalizeMessage(input);

  assert.equal(
    normalized,
    'failed cart <id> for <email> on /api/items?<query>'
  );
});

test('createFingerprint groups identical errors with different dynamic values', () => {
  const a = createFingerprint({
    service: 'Payment-Worker',
    errorType: 'ConnectionTimeoutError',
    message: 'Timeout connecting to postgres host 10.0.14.22:5432 after 5000ms',
  });
  const b = createFingerprint({
    service: 'payment-worker',
    errorType: 'connectiontimeouterror',
    message: 'Timeout connecting to postgres host 10.0.99.4:5432 after 3000ms',
  });

  assert.equal(a.fingerprint, b.fingerprint);
  assert.equal(a.normalizedMessage, b.normalizedMessage);
});

test('createFingerprint separates errors from different services or error types', () => {
  const a = createFingerprint({
    service: 'auth-api',
    errorType: 'TimeoutError',
    message: 'Request timed out',
  });
  const b = createFingerprint({
    service: 'billing-api',
    errorType: 'TimeoutError',
    message: 'Request timed out',
  });
  const c = createFingerprint({
    service: 'auth-api',
    errorType: 'ValidationError',
    message: 'Request timed out',
  });

  assert.notEqual(a.fingerprint, b.fingerprint);
  assert.notEqual(a.fingerprint, c.fingerprint);
});
