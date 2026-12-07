# BODYVERSE Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId` and `data.uid == userId`.
2. A `LifestyleEntry` at `/users/{userId}/lifestyleLogs/{logId}` cannot exist without a verified parent `/users/{userId}` document (`exists()`), must bind `data.userId == userId`, validate `foodCategories` as a bounded string array, and enforce `request.time` for `createdAt` and `updatedAt`.
3. Every `AiAnalysisReport` and `ChatMessage` is strictly owner-scoped, immutable after creation, bounded by string/list length limits, and verified against the parent user document.
4. No user can list `/users` across accounts (`allow list: if false;`), preventing PII scraping.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-user profile read**: Authenticated user `bob` attempts `get(/users/alice)` -> DENIED.
2. **Ghost field injection**: `alice` creates profile with extra field `isAdmin: true` -> DENIED (`hasOnly`).
3. **Unverified email write**: Unverified token (`email_verified: false`) writes lifestyleLog -> DENIED.
4. **UID spoofing**: `bob` writes `/users/bob/lifestyleLogs/log1` with `userId: "alice"` -> DENIED.
5. **Timestamp backdating**: `alice` sets `createdAt` to client timestamp in 2020 -> DENIED (`== request.time`).
6. **Oversized notes DoS**: `alice` sends 50KB string in `notes` -> DENIED (`size() <= 600`).
7. **Invalid path ID poisoning**: `alice` writes to `logId` containing `$` or 200 chars -> DENIED (`isValidId`).
8. **Orphaned subcollection write**: `alice` writes `lifestyleLogs/log1` before `/users/alice` exists -> DENIED (`exists()`).
9. **Immutable date mutation**: `alice` updates `date` on existing log -> DENIED (`affectedKeys().hasOnly`).
10. **Array type poisoning**: `alice` submits `foodCategories: [12345]` in `lifestyleLogs` or `patterns: [12345]` in `aiAnalyses` -> DENIED (`[0] is string`).
11. **Out-of-range lifestyle input**: `alice` sets `sleepHours: 99` -> DENIED (`<= 24`).
12. **Blanket user list scrape**: `bob` runs `list(/users)` -> DENIED (`allow list: if false`).
