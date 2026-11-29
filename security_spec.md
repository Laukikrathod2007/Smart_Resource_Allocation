# Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Perimeter**: All unmatched paths deny read and write (`allow read, write: if false`).
2. **Verified Identity & Anti-Spoofing**: All user-owned writes require `request.auth != null && request.auth.token.email_verified == true`. Admin email checks (`jamesckear226@gmail.com`) strictly enforce `email_verified == true`.
3. **Self-Assigned Privilege Prevention**: Self-created `/users/{userId}` profiles may only initialize `role == 'viewer'` (unless written by verified admin). Users cannot mutate their own `role`.
4. **PII Isolation**: User emails reside exclusively in `/users/{userId}` readable only by `isOwner(userId)` or `isAdmin()`. Phone numbers are never persisted in Firestore.
5. **Immutable Audit Fields & Server Timestamps**: `ownerUid` and `createdAt` (`== request.time` on create) are immutable after creation; updates must set `updatedAt == request.time`.
6. **Parent Integrity & Terminal Locking**: Tasks require an existing parent `/incidents/{incidentDocId}` on creation. Resolved/cancelled incidents and done/cancelled tasks reject further client mutations unless overridden by verified admin.
7. **Zero-Trust Queries (`allow list`)**: List queries on `incidents`, `volunteers`, `tasks`, and `field_briefs` evaluate `resource.data.ownerUid == request.auth.uid || isAdminEmail()` directly without O(n) `get()`/`exists()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: Signed-in token with `email == 'jamesckear226@gmail.com'` and `email_verified == false` attempts read/write -> `PERMISSION_DENIED`.
2. **Self-Escalation on Profile Create**: Non-admin user creates `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
3. **Role Mutation on Profile Update**: User updates `/users/{uid}` with `affectedKeys` containing `role` -> `PERMISSION_DENIED`.
4. **Cross-User PII Read**: Authenticated user A calls `get('/users/userB')` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Coordinator creates `/incidents/inc_1` with extra `isVerifiedAdmin: true` key -> `PERMISSION_DENIED` (`hasOnly` rejects).
6. **ID Poisoning**: Write to `/incidents/bad$id..with/spaces` or >128 chars -> `PERMISSION_DENIED` (`isValidId`).
7. **Identity Spoofing on Create**: User A writes `/incidents/inc_2` with `ownerUid: 'userB'` -> `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: Create `/incidents/inc_3` with `createdAt: Timestamp.fromDate(...)` instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`createdAt == request.time`).
9. **Terminal State Bypass**: Non-admin attempts to reopen an incident whose `status == 'resolved'` -> `PERMISSION_DENIED`.
10. **Orphaned Task Creation**: Coordinator writes `/tasks/task_1` referencing nonexistent `incidentDocId: 'missing_inc'` -> `PERMISSION_DENIED` (`exists()` parent gate).
11. **Value & Boundary Poisoning**: Write `/incidents/inc_4` with `severity: 999` or `description: ''` or `latitude: 200` -> `PERMISSION_DENIED`.
12. **Blanket List Scraping**: User A runs `getDocs(collection(db, 'incidents'))` without filtering `ownerUid == userA.uid` -> `PERMISSION_DENIED` (`allow list` requires `resource.data.ownerUid == request.auth.uid`).
