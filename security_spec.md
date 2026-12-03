# CareerOS Firestore Security Specification

## 1. Data Invariants
1. Every document in `/users/{userId}` and `/profiles/{userId}` can only be read, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`) with a verified email (`request.auth.token.email_verified == true`).
2. Users cannot self-assign elevated roles (`role` in `/users/{userId}` is strictly constrained to `'student'`).
3. Every record in `/roadmaps`, `/skills`, `/courses`, `/projects`, `/opportunities`, `/applications`, `/achievements`, and `/conversations` must belong to an existing user (`/users/$(request.auth.uid)`), must store `userId == request.auth.uid`, and `userId` + `createdAt` are immutable after creation.
4. All `createdAt` and `updatedAt` timestamps must match `request.time` (server timestamp).
5. All document IDs are validated with `^[a-zA-Z0-9_\-]+$` and bounded to 128 characters.
6. All strings and arrays have explicit upper bounds to prevent resource exhaustion ("Denial of Wallet").
7. List queries require `resource.data.userId == request.auth.uid` so collection-wide scraping is rejected at the rule layer.
8. Applications reaching `'Archived'` terminal status cannot be mutated further via client SDKs.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read**: Authenticated User B attempts `get(/profiles/userA)` -> `PERMISSION_DENIED`.
2. **Self-Privilege Escalation**: Authenticated User A creates `/users/userA` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field Injection**: User A creates `/skills/skill1` with an extra `{ isVerifiedByStaff: true }` field -> `PERMISSION_DENIED`.
4. **UID Spoofing on Create**: User A creates `/projects/proj1` with `{ userId: "userB" }` -> `PERMISSION_DENIED`.
5. **Immutable Owner Swap on Update**: User A updates `/projects/proj1` changing `userId` to `"userB"` -> `PERMISSION_DENIED`.
6. **Client-Forged Timestamp**: User A creates `/achievements/ach1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Unbounded String Poisoning**: User A creates `/profiles/userA` with a 50KB `careerGoal` string -> `PERMISSION_DENIED`.
8. **Unbounded Array Exhaustion**: User A updates `/profiles/userA` with 100 items in `technicalSkills` -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: User A writes to `/skills/invalid$id!with*spaces` -> `PERMISSION_DENIED`.
10. **Blanket List Scraping**: User B runs `getDocs(collection(db, "applications"))` without `where("userId", "==", userB)` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: User A attempts to update `/applications/app1` after `status == 'Archived'` -> `PERMISSION_DENIED`.
12. **Unverified Email Bypass**: Authenticated user with `email_verified: false` attempts to write `/profiles/userA` -> `PERMISSION_DENIED`.
