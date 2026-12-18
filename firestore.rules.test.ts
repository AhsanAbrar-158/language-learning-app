import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

function loadRules(): string {
  assert.ok(fs.existsSync(rulesPath), 'firestore.rules must exist before running rules contract tests');
  return fs.readFileSync(rulesPath, 'utf8');
}

function loadBlueprint(): { firestore: Record<string, unknown> } {
  return JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as { firestore: Record<string, unknown> };
}

test('rules declare version 2 and open with a default-deny catch-all', () => {
  const rules = loadRules();
  assert.match(rules, /^rules_version = '2';/);
  assert.match(
    rules,
    /match \/databases\/\{database\}\/documents\s*\{\s*(?:\/\/[^\n]*\n\s*)*match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/,
  );
});

test('every collection declared in firebase-blueprint.json has an explicit match block', () => {
  const rules = loadRules();
  const bp = loadBlueprint();
  const expectedSegments = [
    'match /users/{userId}',
    'match /private/{docId}',
    'match /conversations/{conversationId}',
    'match /messages/{messageId}',
    'match /savedLessons/{lessonId}',
    'match /quizAttempts/{attemptId}',
    'match /learningPlans/{planId}',
    'match /studyLogs/{logId}',
    'match /vocabulary/{wordId}',
  ];
  assert.equal(Object.keys(bp.firestore).length, expectedSegments.length);
  for (const segment of expectedSegments) {
    assert.ok(rules.includes(segment), `Missing match block: ${segment}`);
  }
});

test('blocks Dirty Dozen #1 & #2: verified-email owner gate and no open reads/writes', () => {
  const rules = loadRules();
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('request.auth.uid == userId'));
  assert.doesNotMatch(rules, /allow\s+(read|write|get|list|create|update|delete)\s*:\s*if\s+true\b/);
  assert.doesNotMatch(rules, /allow\s+(read|list)\s*:\s*if\s+isSignedIn\(\)\s*;/);
});

test('blocks Dirty Dozen #3, #7, #11: strict key allowlists, ID regex, and bounds', () => {
  const rules = loadRules();
  assert.ok(rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rules.includes('id.size() <= 128'));
  assert.ok(rules.includes('data.keys().hasAll('));
  assert.ok(rules.includes('data.keys().hasOnly('));
  assert.ok(rules.includes('data.dailyGoalMinutes >= 5 && data.dailyGoalMinutes <= 360'));
  assert.ok(rules.includes("val in ['en', 'ur', 'ar', 'hi', 'es', 'fr', 'de', 'zh', 'ja', 'tr', 'pt', 'it', 'bn', 'pa']"));
});

test('blocks Dirty Dozen #4 & #8: server timestamps and immutable ownerId/createdAt', () => {
  const rules = loadRules();
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));
  assert.ok(rules.includes('incoming().ownerId == existing().ownerId'));
  assert.ok(rules.includes('incoming().createdAt == existing().createdAt'));
});

test('blocks Dirty Dozen #5 & #6: singleton private PII isolation with atomic parent check', () => {
  const rules = loadRules();
  assert.match(rules, /match \/users\/\{userId\}\s*\{[\s\S]*?allow list: if false;/);
  assert.match(rules, /match \/private\/\{docId\}[\s\S]*?allow list: if false;/);
  assert.ok(rules.includes("docId == 'info'"));
  assert.ok(rules.includes('existsAfter(/databases/$(database)/documents/users/$(userId))'));
});

test('blocks Dirty Dozen #9 & #10: append-only quiz attempts, chat messages, and study logs', () => {
  const rules = loadRules();
  assert.match(rules, /match \/quizAttempts\/\{attemptId\}[\s\S]*?allow update: if false;/);
  assert.match(rules, /match \/messages\/\{messageId\}[\s\S]*?allow update: if false;/);
  assert.match(rules, /match \/studyLogs\/\{logId\}[\s\S]*?allow update: if false;/);
  assert.ok(rules.includes("data.status == 'completed'"));
});

test('blocks Dirty Dozen #12: bounded list guards and scoped affectedKeys updates', () => {
  const rules = loadRules();
  assert.ok(rules.includes('isBoundedStringList(data.completedTaskIds, 120, 64)'));
  assert.ok(rules.includes('isBoundedStringList(data.customSubjects, 25, 80)'));
  assert.ok(rules.includes("incoming().diff(existing()).affectedKeys().hasOnly(['completedTaskIds', 'updatedAt'])"));
  assert.ok(rules.includes("incoming().diff(existing()).affectedKeys().hasOnly(['mastered', 'updatedAt'])"));
});

test('enforces ownerId filter on every collection list rule', () => {
  const rules = loadRules();
  const listStatements = Array.from(rules.matchAll(/allow list:([^;]+);/g)).map((m) => m[1].replace(/\s+/g, ' ').trim());
  assert.equal(listStatements.length, 9);
  for (const stmt of listStatements) {
    if (stmt === 'if false') continue;
    assert.ok(
      stmt.includes('resource.data.ownerId == request.auth.uid'),
      `Unexpected list rule: allow list: ${stmt};`,
    );
  }
  const ownerFilteredLists = listStatements.filter((s) => s.includes('resource.data.ownerId == request.auth.uid'));
  assert.equal(ownerFilteredLists.length, 7);
});
