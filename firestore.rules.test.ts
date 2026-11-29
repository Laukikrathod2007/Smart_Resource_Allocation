/**
 * Dirty Dozen Adversarial Security Test Matrix for Smart Resource Allocation
 * Targets firestore.rules for /users, /admins, /incidents, /volunteers, /tasks, /field_briefs.
 */

export interface DirtyDozenCase {
  id: string;
  pillar: string;
  collection: string;
  expected: 'PERMISSION_DENIED';
  description: string;
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    pillar: 'Email Spoofing',
    collection: '/users/spoof_uid',
    expected: 'PERMISSION_DENIED',
    description: 'Admin claim without a verified email must be rejected.',
    payload: { uid: 'spoof_uid', email: 'admin@example.org', email_verified: false, admin: true },
  },
  {
    id: 'DD-02',
    pillar: 'Privilege Escalation',
    collection: '/users/user_a',
    expected: 'PERMISSION_DENIED',
    description: 'Self-registration cannot assign role=admin.',
    payload: { uid: 'user_a', email: 'a@ngo.org', displayName: 'User A', role: 'admin' },
  },
  {
    id: 'DD-03',
    pillar: 'Action-Based Update Lock',
    collection: '/users/user_a',
    expected: 'PERMISSION_DENIED',
    description: 'Owner cannot modify role field on profile update.',
    payload: { role: 'operator' },
  },
  {
    id: 'DD-04',
    pillar: 'PII Isolation',
    collection: '/users/user_b',
    expected: 'PERMISSION_DENIED',
    description: 'Non-owner cannot read another user profile containing email.',
    payload: { requesterUid: 'user_a', targetUid: 'user_b' },
  },
  {
    id: 'DD-05',
    pillar: 'Shadow Field Injection',
    collection: '/incidents/inc_101',
    expected: 'PERMISSION_DENIED',
    description: 'Extra undocumented shadow keys rejected by hasOnly schema check.',
    payload: { incidentId: 101, ownerUid: 'user_a', isVerifiedAdmin: true },
  },
  {
    id: 'DD-06',
    pillar: 'ID Poisoning',
    collection: '/incidents/invalid$$id',
    expected: 'PERMISSION_DENIED',
    description: 'Non-alphanumeric or oversized document IDs fail isValidId().',
    payload: { docId: 'invalid$$id_' + 'x'.repeat(130) },
  },
  {
    id: 'DD-07',
    pillar: 'Identity Integrity',
    collection: '/incidents/inc_102',
    expected: 'PERMISSION_DENIED',
    description: 'Authenticated user cannot spoof ownerUid belonging to another user.',
    payload: { requesterUid: 'user_a', ownerUid: 'user_b' },
  },
  {
    id: 'DD-08',
    pillar: 'Temporal Integrity',
    collection: '/incidents/inc_103',
    expected: 'PERMISSION_DENIED',
    description: 'Client-forged createdAt timestamp mismatching request.time rejected.',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-09',
    pillar: 'Terminal State Locking',
    collection: '/incidents/inc_resolved',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin cannot reopen an incident already marked resolved or cancelled.',
    payload: { priorStatus: 'resolved', status: 'reported' },
  },
  {
    id: 'DD-10',
    pillar: 'Orphaned Task Prevention',
    collection: '/tasks/task_orphan',
    expected: 'PERMISSION_DENIED',
    description: 'Task referencing nonexistent incidentDocId fails exists() check.',
    payload: { taskId: 99, incidentDocId: 'missing_incident_999' },
  },
  {
    id: 'DD-11',
    pillar: 'Value & Boundary Poisoning',
    collection: '/incidents/inc_104',
    expected: 'PERMISSION_DENIED',
    description: 'Out-of-range severity (99) or out-of-range latitude (200) rejected.',
    payload: { severity: 99, latitude: 200, description: 'ok' },
  },
  {
    id: 'DD-12',
    pillar: 'Query Enforcer',
    collection: '/incidents',
    expected: 'PERMISSION_DENIED',
    description: 'Unfiltered collection list query without ownerUid equality rejected.',
    payload: { query: 'getDocs(collection(db, "incidents"))' },
  },
];
