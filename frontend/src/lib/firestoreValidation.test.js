import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidDocId,
  sanitizeFieldBriefPayload,
  sanitizeIncidentPayload,
} from './firestoreValidation.js';

test('isValidDocId rejects poisoning payloads and oversized IDs', () => {
  assert.equal(isValidDocId('user_123-abc'), true);
  assert.equal(isValidDocId(''), false);
  assert.equal(isValidDocId('bad$$id/with/slashes'), false);
  assert.equal(isValidDocId('x'.repeat(129)), false);
});

test('sanitizeIncidentPayload clamps out-of-range coordinates, severity, and strings to blueprint bounds', () => {
  const sanitized = sanitizeIncidentPayload(
    {
      id: 42,
      type: 'unknown-cat',
      severity: 99,
      people_affected: 500000,
      people_known: true,
      priority_score: 250,
      description: 'Need water ' + 'a'.repeat(2500),
      status: 'reported',
      channel: 'voice',
      latitude: 240,
      longitude: -300,
    },
    'user_uid_1'
  );

  assert.equal(sanitized.type, 'general');
  assert.equal(sanitized.severity, 10);
  assert.equal(sanitized.peopleAffected, 100000);
  assert.equal(sanitized.priorityScore, 100);
  assert.equal(sanitized.description.length, 2000);
  assert.equal(sanitized.latitude, 90);
  assert.equal(sanitized.longitude, -180);
  assert.equal(sanitized.channel, 'voice');
  assert.equal(sanitized.ownerUid, 'user_uid_1');
});

test('sanitizeFieldBriefPayload limits source arrays to max 25 items and clamps text lengths', () => {
  const many = Array.from({ length: 40 }, (_, i) => `Item ${i}`);
  const brief = sanitizeFieldBriefPayload(
    {
      kind: 'facilities',
      query: 'Hospitals near Ward 4',
      summaryText: 'Summary '.repeat(1000),
      sourceTitles: many,
      sourceUrls: many.map((x) => `https://maps.google.com/?q=${encodeURIComponent(x)}`),
      latitude: 19.08,
      longitude: 72.88,
    },
    'user_uid_2'
  );

  assert.equal(brief.sourceTitles.length, 25);
  assert.equal(brief.sourceUrls.length, 25);
  assert.equal(brief.summaryText.length <= 6000, true);
  assert.equal(brief.kind, 'facilities');
});
