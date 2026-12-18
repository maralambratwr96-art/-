# Security Specification — دفتر الحمام & عالم الغواة 3D

## Data Invariants
1. Every document under `/users/{userId}/pigeons`, `/pairs`, `/logs`, and `/gameState/genetics` MUST have `ownerId == userId == request.auth.uid`.
2. `/users/{userId}` stores **zero PII** (no email, phone, address, or password fields); `keys().hasOnly(...)` strictly blocks any shadow PII fields.
3. Timestamps (`createdAt`, `updatedAt`) MUST equal `request.time` on write and `createdAt` / `ownerId` / `uid` are immutable on update.
4. Every document ID passes `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
5. Numeric counters (`points`, `grain`, `pigeonsCount`, `geneticsStars`, `geneticsUnlocked`, `incubateDays`, `chicksCount`) have strict min/max bounds.

## Dirty Dozen Malicious Payloads (All MUST fail with PERMISSION_DENIED)
1. **Unauthenticated profile read/write**: anon client writes `/users/u1`.
2. **Cross-user profile hijack**: user A updates `/users/B`.
3. **Ghost PII injection**: user A creates `/users/A` with `{ email: "a@b.com" }` shadow field.
4. **Role escalation field**: user A creates `/users/A` with `{ isAdmin: true }`.
5. **Poisoned document ID**: user A creates `/users/A/pigeons/../../bad!id`.
6. **Oversized string DoW**: user A sets `displayName` to 5000 chars.
7. **Forged timestamp**: user A sets `createdAt` to client date instead of `request.time`.
8. **Cross-user pigeon read**: user A reads `/users/B/pigeons/p1`.
9. **OwnerId spoofing**: user A creates `/users/A/pigeons/p1` with `ownerId: "B"`.
10. **Immutable field mutation**: user A updates `createdAt` or `uid` on `/users/A`.
11. **Out-of-bounds score manipulation**: user A sets `geneticsUnlocked: 99` or `geneticsStars: 999`.
12. **Chat spoofing**: user A creates `/chatMessages/m1` with `ownerId: "B"`.
