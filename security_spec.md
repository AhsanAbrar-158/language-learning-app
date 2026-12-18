# Polyglot AI Security Specification

## 1. Ownership Model & Data Invariants

Every persistent document lives inside a single-tenant subtree rooted at `/users/{userId}` where `{userId}` equals the authenticated Firebase UID with a verified email (`request.auth.token.email_verified == true`). There is no shared public collection, no directory listing of `/users`, and no admin override role.

1. **Identity isolation**: A learner may read or mutate only documents under their own `userId` where `ownerId == request.auth.uid`.
2. **Email isolation**: Email addresses are stored solely in `/users/{userId}/private/info`, never inside `/users/{userId}`. Only the verified owner may retrieve or write that singleton document (`docId == 'info'`).
3. **Atomic onboarding**: Creating `/users/{userId}/private/info` requires the parent `/users/{userId}` document to exist in the post-commit state (`existsAfter`), supporting single-batch signup while preventing orphaned PII records.
4. **Parent existence for subcollections**: Conversations, saved lessons, quiz attempts, learning plans, study logs, and vocabulary records cannot be created unless `/users/{userId}` exists. Messages cannot be created unless both `/users/{userId}` and the parent `/users/{userId}/conversations/{conversationId}` belong to the caller and exist.
5. **Strict schema and bounds**: Every document enforces required keys, allowed keys (rejecting undeclared fields), exact primitive types, enum allowlists (14 supported language codes, 3 teaching modes, 5 voices, 5 age groups), bounded string lengths, and bounded list sizes with first-element type checks.
6. **Document ID hygiene**: Every single-document operation (`get`, `create`, `update`, `delete`) restricts path IDs to `1..128` characters matching `^[a-zA-Z0-9_-]+$`. Collection `list` queries omit `isValidId` on the queried wildcard and always require `resource.data.ownerId == request.auth.uid`.
7. **Server-verified timestamps & immutability**: On creation, `createdAt` (and `updatedAt` where present) must equal `request.time`. On update, `ownerId` and `createdAt` are immutable and `updatedAt` must equal `request.time`.
8. **Scoped updates & terminal records**: Mutable documents expose explicit, minimal field allowlists per action via `affectedKeys().hasOnly(...)` combined with the entity validator. Chat messages, completed quiz attempts (`status == 'completed'`), and study logs are append-only (`update` denied).
9. **Default deny**: Any path not explicitly matched is rejected for both read and write.

## 2. Adversarial Test Payloads ("Dirty Dozen")

All 12 payloads below must be rejected (`PERMISSION_DENIED`) by Firestore security rules.

### 1. Cross-tenant profile spoof (Identity)
Target: `CREATE /users/victim_uid` as `attacker_uid` (verified).
```json
{
  "ownerId": "attacker_uid",
  "displayName": "Impostor"
}
```

### 2. Unverified email write (Auth)
Target: `CREATE /users/user_a` as `user_a` with `email_verified: false`.
```json
{
  "ownerId": "user_a",
  "displayName": "Unverified"
}
```

### 3. Undeclared privilege field on signup (Shadow Create)
Target: `CREATE /users/user_a` as `user_a` (verified) with extra `isAdmin` key.
```json
{
  "ownerId": "user_a",
  "displayName": "Amina",
  "isAdmin": true
}
```

### 4. Backdated client timestamp (Temporal Integrity)
Target: `CREATE /users/user_a/studyLogs/log_1` as `user_a` (verified).
```json
{
  "ownerId": "user_a",
  "date": "2026-01-01",
  "subject": "Mathematics",
  "language": "en",
  "minutes": 30,
  "activityType": "lesson",
  "createdAt": "2020-01-01T00:00:00Z"
}
```

### 5. PII cross-account read or non-singleton write (PII Isolation)
Target: `CREATE /users/user_a/private/backup` as `user_a` (verified).
```json
{
  "ownerId": "user_a",
  "email": "amina@example.com"
}
```

### 6. Orphaned private PII record (Atomicity)
Target: `CREATE /users/user_no_profile/private/info` without creating `/users/user_no_profile` in the same batch.
```json
{
  "ownerId": "user_no_profile",
  "email": "orphan@example.com"
}
```

### 7. Oversized or malformed document ID (ID Poisoning)
Target: `CREATE /users/user_a/savedLessons/bad$id..with.chars` as `user_a` (verified).
```json
{
  "ownerId": "user_a",
  "title": "Valid title"
}
```

### 8. Owner reassignment during update (Immutability)
Target: `UPDATE /users/user_a/savedLessons/lesson_1` as `user_a` (verified).
```json
{
  "ownerId": "user_b",
  "notes": "Transferred"
}
```

### 9. Modifying a completed quiz score (Terminal State Lock)
Target: `UPDATE /users/user_a/quizAttempts/quiz_1` as `user_a` (verified).
```json
{
  "score": 10,
  "percentage": 100
}
```

### 10. Mutating an immutable chat message (Append-Only Integrity)
Target: `UPDATE /users/user_a/conversations/conv_1/messages/msg_1` as `user_a` (verified).
```json
{
  "text": "Altered transcript"
}
```

### 11. Value poisoning on allowed profile field (Type/Range Integrity)
Target: `UPDATE /users/user_a` as `user_a` (verified).
```json
{
  "dailyGoalMinutes": 999999,
  "preferredLanguage": "klingon"
}
```

### 12. Oversized array & plan structure tampering (Array Guard + Action Scope)
Target: `UPDATE /users/user_a/learningPlans/plan_1` as `user_a` (verified).
```json
{
  "title": "Tampered",
  "completedTaskIds": [1, 2, 3]
}
```

## 3. Additional Query & Read Guarantees
- `LIST /users` is explicitly denied for all callers.
- `GET /users/victim_uid/private/info` is denied for any non-owner.
- `LIST /users/user_a/conversations` without a `where('ownerId', '==', 'user_a')` filter is denied because the rule asserts `resource.data.ownerId == request.auth.uid`.
