/**
 * Escapes a value for RFC-4180 CSV and neutralizes spreadsheet formula
 * injection by prefixing values that start with =, +, -, or @ with a quote.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function issuesToCsv(issues) {
  const headers = [
    'id',
    'fingerprint',
    'service',
    'errorType',
    'title',
    'severity',
    'status',
    'environments',
    'introducedInRelease',
    'occurrenceCount',
    'regressionCount',
    'assignee',
    'firstSeen',
    'lastSeen',
  ];

  const rows = issues.map((issue) =>
    [
      issue._id,
      issue.fingerprint,
      issue.service,
      issue.errorType,
      issue.title,
      issue.severity,
      issue.status,
      (issue.environments || []).join('|'),
      issue.introducedInRelease || '',
      issue.occurrenceCount,
      issue.regressionCount,
      issue.assignee || '',
      issue.firstSeen ? new Date(issue.firstSeen).toISOString() : '',
      issue.lastSeen ? new Date(issue.lastSeen).toISOString() : '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
