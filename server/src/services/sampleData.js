function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export function buildSampleEvents() {
  return [
    // DB connection timeouts -> grouped into 1 critical issue (introduced in v2.4.0)
    {
      service: 'payment-worker',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.0',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.14.22:5432 after 5000ms',
      stackTrace: `ConnectionTimeoutError: Timeout connecting to postgres host 10.0.14.22:5432 after 5000ms
    at Pool.connect (/app/src/db/pool.js:48:17)
    at async chargeOrder (/app/src/jobs/chargeOrder.js:23:18)
    at async Worker.process (/app/src/worker.js:91:9)`,
      metadata: { region: 'ap-south-1', pod: 'payment-worker-7d9f', retry: 1 },
      timestamp: hoursAgo(132),
    },
    {
      service: 'payment-worker',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.0',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.19.8:5432 after 5000ms',
      stackTrace: `ConnectionTimeoutError: Timeout connecting to postgres host 10.0.19.8:5432 after 5000ms
    at Pool.connect (/app/src/db/pool.js:48:17)
    at async chargeOrder (/app/src/jobs/chargeOrder.js:23:18)`,
      metadata: { region: 'ap-south-1', pod: 'payment-worker-4k2b', retry: 2 },
      timestamp: hoursAgo(94),
    },
    {
      service: 'payment-worker',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.1',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.21.114:5432 after 5000ms',
      stackTrace: `ConnectionTimeoutError: Timeout connecting to postgres host 10.0.21.114:5432 after 5000ms
    at Pool.connect (/app/src/db/pool.js:48:17)
    at async chargeOrder (/app/src/jobs/chargeOrder.js:23:18)`,
      metadata: { region: 'ap-south-1', pod: 'payment-worker-8m1c', retry: 3 },
      timestamp: hoursAgo(42),
    },
    {
      service: 'payment-worker',
      environment: 'staging',
      severity: 'error',
      release: 'v2.4.1',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.3.15:5432 after 3000ms',
      stackTrace: `ConnectionTimeoutError: Timeout connecting to postgres host 10.0.3.15:5432 after 3000ms
    at Pool.connect (/app/src/db/pool.js:48:17)`,
      metadata: { region: 'ap-south-1', pod: 'payment-worker-stg-1', retry: 1 },
      timestamp: hoursAgo(10),
    },
    {
      service: 'payment-worker',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.1',
      errorType: 'ConnectionTimeoutError',
      message: 'Timeout connecting to postgres host 10.0.14.99:5432 after 5000ms',
      stackTrace: `ConnectionTimeoutError: Timeout connecting to postgres host 10.0.14.99:5432 after 5000ms
    at Pool.connect (/app/src/db/pool.js:48:17)
    at async chargeOrder (/app/src/jobs/chargeOrder.js:23:18)`,
      metadata: { region: 'ap-south-1', pod: 'payment-worker-7d9f', retry: 4 },
      timestamp: hoursAgo(2),
    },

    // JWT expired errors -> grouped (v2.3.0)
    {
      service: 'auth-api',
      environment: 'production',
      severity: 'error',
      release: 'v2.3.0',
      errorType: 'TokenExpiredError',
      message: 'JWT expired for session 550e8400-e29b-41d4-a716-446655440000',
      stackTrace: `TokenExpiredError: jwt expired
    at verifyAccessToken (/app/src/auth/jwt.js:31:11)
    at requireAuth (/app/src/middleware/auth.js:14:21)`,
      metadata: { path: '/api/v1/profile', clientVersion: '2.3.0' },
      timestamp: hoursAgo(118),
    },
    {
      service: 'auth-api',
      environment: 'production',
      severity: 'error',
      release: 'v2.3.0',
      errorType: 'TokenExpiredError',
      message: 'JWT expired for session 8f14e45f-ceea-467a-a83d-91d41f8f0012',
      stackTrace: `TokenExpiredError: jwt expired
    at verifyAccessToken (/app/src/auth/jwt.js:31:11)`,
      metadata: { path: '/api/v1/orders', clientVersion: '2.3.0' },
      timestamp: hoursAgo(70),
    },
    {
      service: 'auth-api',
      environment: 'production',
      severity: 'error',
      release: 'v2.4.0',
      errorType: 'TokenExpiredError',
      message: 'JWT expired for session a2b91c0d-1182-47ef-9001-22aabbccdd44',
      stackTrace: `TokenExpiredError: jwt expired
    at verifyAccessToken (/app/src/auth/jwt.js:31:11)`,
      metadata: { path: '/api/v1/settings', clientVersion: '2.4.0' },
      timestamp: hoursAgo(18),
    },

    // Checkout TypeError (introduced in v2.4.1)
    {
      service: 'checkout-web',
      environment: 'production',
      severity: 'error',
      release: 'v2.4.1',
      errorType: 'TypeError',
      message: "Cannot read properties of undefined (reading 'currency') for cart 65f2a9c1b4d3e2f109876543",
      stackTrace: `TypeError: Cannot read properties of undefined (reading 'currency')
    at formatTotal (https://cdn.example.com/assets/checkout.js:114:28)
    at CartSummary (https://cdn.example.com/assets/checkout.js:209:14)`,
      metadata: { browser: 'Chrome 131', route: '/checkout/review' },
      timestamp: hoursAgo(50),
    },
    {
      service: 'checkout-web',
      environment: 'production',
      severity: 'error',
      release: 'v2.4.1',
      errorType: 'TypeError',
      message: "Cannot read properties of undefined (reading 'currency') for cart 65f2b112c9a0e4d211223344",
      stackTrace: `TypeError: Cannot read properties of undefined (reading 'currency')
    at formatTotal (https://cdn.example.com/assets/checkout.js:114:28)`,
      metadata: { browser: 'Safari 18', route: '/checkout/review' },
      timestamp: hoursAgo(26),
    },
    {
      service: 'checkout-web',
      environment: 'staging',
      severity: 'warning',
      release: 'v2.4.2-rc1',
      errorType: 'TypeError',
      message: "Cannot read properties of undefined (reading 'currency') for cart 65f2c445d7e8f9a155667788",
      stackTrace: `TypeError: Cannot read properties of undefined (reading 'currency')
    at formatTotal (https://cdn.example.com/assets/checkout.js:114:28)`,
      metadata: { browser: 'Firefox 133', route: '/checkout/review' },
      timestamp: hoursAgo(5),
    },

    // Rate limit warning (v2.3.0)
    {
      service: 'notification-svc',
      environment: 'production',
      severity: 'warning',
      release: 'v2.3.0',
      errorType: 'RateLimitError',
      message: 'SMTP relay rate limit exceeded for ops-alerts@company.com (429 Too Many Requests)',
      stackTrace: `RateLimitError: SMTP relay rate limit exceeded (429)
    at sendEmail (/app/src/providers/smtp.js:77:13)`,
      metadata: { queueDepth: 342, provider: 'ses' },
      timestamp: hoursAgo(62),
    },
    {
      service: 'notification-svc',
      environment: 'production',
      severity: 'warning',
      release: 'v2.4.0',
      errorType: 'RateLimitError',
      message: 'SMTP relay rate limit exceeded for billing@company.com (429 Too Many Requests)',
      stackTrace: `RateLimitError: SMTP relay rate limit exceeded (429)
    at sendEmail (/app/src/providers/smtp.js:77:13)`,
      metadata: { queueDepth: 418, provider: 'ses' },
      timestamp: hoursAgo(14),
    },

    // Cache miss spike (resolved in v2.4.0)
    {
      service: 'search-api',
      environment: 'staging',
      severity: 'info',
      release: 'v2.3.0',
      errorType: 'CacheMissSpike',
      message: 'Redis cache miss ratio reached 78% on cluster 10.2.4.11:6379',
      stackTrace: `CacheMissSpike: Redis cache miss ratio exceeded threshold (60%)
    at evaluateCacheHealth (/app/src/metrics/cache.js:54:15)`,
      metadata: { cluster: 'eu-central-redis-1', hitRatio: 0.22 },
      timestamp: hoursAgo(49),
    },

    // Inventory write conflicts (v2.4.1)
    {
      service: 'inventory-api',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.1',
      errorType: 'TransactionConflictError',
      message: 'Write conflict updating sku 88421 in warehouse 4 at 2026-12-18T11:15:40Z',
      stackTrace: `TransactionConflictError: Write conflict updating sku 88421
    at reserveStock (/app/src/services/stock.js:92:19)`,
      metadata: { attempt: 3, maxAttempts: 3 },
      timestamp: hoursAgo(29),
    },
    {
      service: 'inventory-api',
      environment: 'production',
      severity: 'critical',
      release: 'v2.4.1',
      errorType: 'TransactionConflictError',
      message: 'Write conflict updating sku 99104 in warehouse 2 at 2026-12-19T08:42:11Z',
      stackTrace: `TransactionConflictError: Write conflict updating sku 99104
    at reserveStock (/app/src/services/stock.js:92:19)`,
      metadata: { attempt: 3, maxAttempts: 3 },
      timestamp: hoursAgo(4),
    },

    // Dev warning (v2.4.2-rc1)
    {
      service: 'auth-api',
      environment: 'development',
      severity: 'warning',
      release: 'v2.4.2-rc1',
      errorType: 'EnvConfigWarning',
      message: 'OAuth callback URL fallback active for client 10492',
      stackTrace: `EnvConfigWarning: Missing OAUTH_CALLBACK_URL; falling back to localhost
    at loadOAuthConfig (/app/src/config/oauth.js:18:11)`,
      metadata: { developer: 'local' },
      timestamp: hoursAgo(75),
    },
  ];
}
