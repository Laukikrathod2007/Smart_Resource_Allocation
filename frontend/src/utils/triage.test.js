import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardStats,
  computeImpactMetrics,
  filterIncidents,
  formatPriority,
  getSeverityMeta,
  normalizeStatus,
  resolveApiBaseUrl,
  simulateTriage,
} from './triage.js';

test('normalizeStatus converts underscores and uppercase', () => {
  assert.equal(normalizeStatus('IN_PROGRESS'), 'in-progress');
  assert.equal(normalizeStatus('resolved'), 'resolved');
});

test('formatPriority clamps between 1 and 100', () => {
  assert.equal(formatPriority(0), 1);
  assert.equal(formatPriority(140), 100);
  assert.equal(formatPriority(67.6), 68);
});

test('getSeverityMeta classifies severity levels cleanly', () => {
  assert.equal(getSeverityMeta(9).level, 'critical');
  assert.equal(getSeverityMeta(6).level, 'high');
  assert.equal(getSeverityMeta(3).level, 'medium');
  assert.equal(getSeverityMeta(1).level, 'low');
});

test('filterIncidents filters by search, status, and severity', () => {
  const sample = [
    { id: 1, type: 'water', description: 'Clean water needed in Ward 4', severity: 9, status: 'reported' },
    { id: 2, type: 'food', description: 'Meal packets for families', severity: 5, status: 'in_progress' },
    { id: 3, type: 'medical', description: 'Clinic supplies', severity: 2, status: 'resolved' },
  ];
  assert.equal(filterIncidents(sample, { search: 'ward 4' }).length, 1);
  assert.equal(filterIncidents(sample, { status: 'in_progress' }).length, 1);
  assert.equal(filterIncidents(sample, { severity: 'critical' }).length, 1);
  assert.equal(filterIncidents(sample, { status: 'resolved', severity: 'low' })[0].id, 3);
});

test('computeDashboardStats and computeImpactMetrics aggregate real records', () => {
  const incidents = [
    { id: 1, status: 'resolved', severity: 8, location_approx: false, latitude: 19.076, longitude: 72.877 },
    { id: 2, status: 'assigned', severity: 9, location_approx: true, latitude: 19.076, longitude: 72.877 },
  ];
  const stats = computeDashboardStats(incidents, [{ id: 1 }, { id: 2 }]);
  assert.deepEqual(stats, { totalIncidents: 2, activeVolunteers: 2, resolved: 1, inProgress: 1 });

  const impact = computeImpactMetrics(incidents, { people_reached_reported: 40, median_resolution_hours: 1.5, completed_tasks: 1 });
  assert.equal(impact.peopleReached, 40);
  assert.equal(impact.requestsResolved, 1);
  assert.equal(impact.areasCovered, 1);
  assert.equal(impact.pendingUrgentRequests, 1);
  assert.equal(impact.resolutionRate, 50);
});

test('resolveApiBaseUrl normalizes local port 8000 env overrides to same-origin', () => {
  assert.equal(resolveApiBaseUrl(''), '');
  assert.equal(resolveApiBaseUrl('http://127.0.0.1:8000'), '');
  assert.equal(resolveApiBaseUrl('http://localhost:8000/'), '');
  assert.equal(resolveApiBaseUrl('https://api.example.org'), 'https://api.example.org');
});

test('simulateTriage classifies multilingual requests and matches volunteers', () => {
  const foodRes = simulateTriage('Ward 7 mein 50 log ko khana chahiye, turant.');
  assert.equal(foodRes.type, 'food');
  assert.equal(foodRes.severity, 9);
  assert.equal(foodRes.people_affected, 50);
  assert.equal(foodRes.people_known, true);
  assert.equal(foodRes.matched_volunteer.name, 'Ananya Iyer');

  const noGps = simulateTriage('12 families need drinking water', { requireGps: true, hasGps: false });
  assert.equal(noGps.type, 'water');
  assert.equal(noGps.people_affected, 48);
  assert.match(noGps.dispatch_state, /Awaiting reporter location/);
});
