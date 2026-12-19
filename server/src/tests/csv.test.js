import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, issuesToCsv } from '../utils/csv.js';

test('escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD|calc'), "'=CMD|calc");
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(escapeCsvCell('-100'), "'-100");
});

test('escapeCsvCell properly quotes commas, quotes, and newlines', () => {
  assert.equal(escapeCsvCell('hello, "world"'), '"hello, ""world"""');
  assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
});

test('issuesToCsv emits headers and formatted rows', () => {
  const csv = issuesToCsv([
    {
      _id: 'abc123',
      fingerprint: 'fp1',
      service: 'auth-api',
      errorType: 'TypeError',
      title: 'TypeError: bad, input',
      severity: 'critical',
      status: 'open',
      environments: ['production', 'staging'],
      introducedInRelease: 'v2.4.1',
      occurrenceCount: 5,
      regressionCount: 1,
      assignee: 'oncall-eng',
      firstSeen: '2026-12-19T00:00:00.000Z',
      lastSeen: '2026-12-19T01:00:00.000Z',
    },
  ]);

  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('id,fingerprint,service'));
  assert.ok(lines[1].includes('"TypeError: bad, input"'));
  assert.ok(lines[1].includes('production|staging'));
});
