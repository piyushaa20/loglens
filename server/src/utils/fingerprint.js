import crypto from 'node:crypto';

/**
 * Replaces high-cardinality dynamic values (timestamps, UUIDs, ObjectIds,
 * IPv4 addresses, quoted IDs, URL query params, and bare numbers) so that
 * repeated instances of the same underlying bug produce the same signature.
 */
export function normalizeMessage(message = '') {
  return String(message)
    .trim()
    .toLowerCase()
    // ISO-8601 timestamps
    .replace(/\b\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}:\d{2}(?:\.\d+)?z?\b/gi, '<timestamp>')
    // UUIDs
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    // MongoDB ObjectIds (24 hex chars)
    .replace(/\b[0-9a-f]{24}\b/gi, '<id>')
    // IPv4 addresses (with optional :port)
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, '<ip>')
    // URL query strings
    .replace(/\?[^\s"'`]+/g, '?<query>')
    // Email addresses
    .replace(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, '<email>')
    // Standalone numbers and numeric durations/sizes (e.g., 5000ms, 30s, 429, 10492)
    .replace(/(?<![a-z0-9_])\d+(?:\.\d+)?(?=[a-z]*\b)/gi, '<num>')
    // Collapse repeated whitespace
    .replace(/\s+/g, ' ');
}

/**
 * Builds a deterministic SHA-256 fingerprint for grouping identical errors.
 */
export function createFingerprint({ service, errorType, message }) {
  const normalizedService = String(service || '').trim().toLowerCase();
  const normalizedType = String(errorType || 'Error').trim().toLowerCase();
  const normalizedMessage = normalizeMessage(message);

  const signature = `${normalizedService}|${normalizedType}|${normalizedMessage}`;
  return {
    normalizedMessage,
    fingerprint: crypto.createHash('sha256').update(signature).digest('hex').slice(0, 24),
  };
}
