/**
 * BODYVERSE Firestore Security Rules Verification Specification (Phase 0 / Phase 5)
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-user profile read',
    operation: 'get',
    path: '/users/alice_uid',
    authUid: 'bob_uid',
    emailVerified: true,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId)',
  },
  {
    id: 2,
    name: 'Ghost field injection on profile create',
    operation: 'create',
    path: '/users/alice_uid',
    authUid: 'alice_uid',
    emailVerified: true,
    payload: { uid: 'alice_uid', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'data.keys().hasOnly(...)',
  },
  {
    id: 3,
    name: 'Unverified email write',
    operation: 'create',
    path: '/users/alice_uid/lifestyleLogs/2026-12-06',
    authUid: 'alice_uid',
    emailVerified: false,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser()',
  },
  {
    id: 4,
    name: 'UID spoofing inside lifestyleLog',
    operation: 'create',
    path: '/users/bob_uid/lifestyleLogs/2026-12-06',
    authUid: 'bob_uid',
    emailVerified: true,
    payload: { userId: 'alice_uid', date: '2026-12-06' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'data.userId == userId',
  },
  {
    id: 5,
    name: 'Client timestamp backdating',
    operation: 'create',
    path: '/users/alice_uid/lifestyleLogs/2026-12-06',
    authUid: 'alice_uid',
    emailVerified: true,
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 6,
    name: 'Oversized notes string DoS',
    operation: 'create',
    path: '/users/alice_uid/lifestyleLogs/2026-12-06',
    authUid: 'alice_uid',
    emailVerified: true,
    payload: { notes: 'x'.repeat(2000) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'data.notes.size() <= 600',
  },
  {
    id: 7,
    name: 'Invalid path ID poisoning',
    operation: 'create',
    path: '/users/alice_uid/lifestyleLogs/bad$id!',
    authUid: 'alice_uid',
    emailVerified: true,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(logId)',
  },
  {
    id: 8,
    name: 'Orphaned lifestyleLog before user profile exists',
    operation: 'create',
    path: '/users/new_uid/lifestyleLogs/2026-12-06',
    authUid: 'new_uid',
    emailVerified: true,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/users/$(userId))',
  },
  {
    id: 9,
    name: 'Immutable date mutation on log update',
    operation: 'update',
    path: '/users/alice_uid/lifestyleLogs/2026-12-06',
    authUid: 'alice_uid',
    emailVerified: true,
    payload: { date: '2026-12-07' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().date == existing().date && affectedKeys().hasOnly(...)',
  },
  {
    id: 10,
    name: 'Array element type poisoning in aiAnalyses',
    operation: 'create',
    path: '/users/alice_uid/aiAnalyses/analysis_1',
    authUid: 'alice_uid',
    emailVerified: true,
    payload: { patterns: [12345] },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'data.patterns[0] is string',
  },
  {
    id: 11,
    name: 'Out-of-range physiological value',
    operation: 'create',
    path: '/users/alice_uid/lifestyleLogs/2026-12-06',
    authUid: 'alice_uid',
    emailVerified: true,
    payload: { sleepHours: 99 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'data.sleepHours <= 24',
  },
  {
    id: 12,
    name: 'Blanket /users collection scrape',
    operation: 'list',
    path: '/users',
    authUid: 'bob_uid',
    emailVerified: true,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if false;',
  },
];
