import crypto from 'node:crypto';

export function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(String(rawKey)).digest('hex');
}

export function generateApiKey() {
  const random = crypto.randomBytes(24).toString('hex');
  const rawKey = `ll_${random}`;
  return {
    rawKey,
    prefix: `${rawKey.slice(0, 11)}...`,
    hash: hashApiKey(rawKey),
  };
}
