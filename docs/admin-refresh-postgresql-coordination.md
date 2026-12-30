# Admin Refresh Coordination — PostgreSQL / Prisma

Admin refresh coordination now lives in the backend's existing PostgreSQL database
(Supabase via Prisma). The admin-panel no longer uses Redis, `ioredis`, an
in-memory rotated-credential cache, or a coordination encryption key.

## Security model

- The backend owns refresh rotation. Only the contract-winning rotation response
  returns rotated access/refresh tokens. Losing concurrent callers receive
  `409 REFRESH_CONCURRENT` and no credentials; the BFF maps this to a transient
  `503` without clearing cookies. No consumed token can retrieve cached rotated
  credentials.
- Every login creates a `RefreshSession` row (one per refresh-token family).
  Refresh rotation and logout lock that row with PostgreSQL `SELECT ... FOR UPDATE`
  inside a Prisma transaction, so rotation, family revocation, and logout are
  atomic and serialized across all backend and admin-panel instances. Locks are
  released automatically on commit, rollback, or connection loss; there is no
  expiring lease ownership.
- Refresh rotation atomically claims the old token (`UPDATE ... WHERE revokedAt
  IS NULL`), creates the replacement token, and writes a credential-free
  `RefreshRotation` coordination record with a 60-second `expiresAt` in the same
  transaction. If any step fails, PostgreSQL rolls back the whole rotation.
  Records are read under the session row lock: an unexpired `ROTATED` marker for
  the consumed token returns `409 REFRESH_CONCURRENT` without credentials and
  without revoking the session/family. This prevents a legitimate post-commit
  retry or delayed request from destroying the winning session. Markers are
  deleted immediately on logout/family revocation and cleaned up during later
  refresh transactions once expired.
- **Known limitation:** if the winning refresh response is permanently lost, the
  replacement token is never returned to a caller holding only the old token.
  Retries within the marker period get `409` with old cookies preserved; after
  the marker expires, replaying the old token is treated as genuine reuse and
  revokes the family. The safe fallback is a fresh login (new session family).
- Old/revoked refresh-token replay after marker expiry never returns rotated
  credentials and revokes the complete session family/session, preserving
  backend reuse detection.
- Admin logout always clears local cookies. Server-side revocation is confirmed
  only for a successful backend 2xx response with `success: true`; timeout,
  network error, missing backend config, malformed response, or backend 5xx
  returns `503` with code `SERVER_LOGOUT_UNCONFIRMED`, and the login page warns
  that server-side revocation could not be confirmed. If the backend is
  unreachable, the old refresh token can remain active until expiry.
- Logout looks up the token's family and revokes the whole session family even
  when given an older already-rotated token, deletes its coordination records,
  and marks the `RefreshSession` revoked.
- New access tokens include a `sid` (session family id) claim. Authentication
  checks the `RefreshSession` is still active, so a stale response or token from
  a logged-out session cannot authenticate even before JWT expiry. Legacy access
  tokens without a `sid` remain valid until their normal expiry.
- Existing refresh-token families are backfilled into `RefreshSession` as active
  sessions by the migration, so existing admin/customer sessions continue to
  work without forced re-login.

## Database migration

Migration: `backend/prisma/migrations/20261215120000_refresh_session_coordination/migration.sql`

Adds `RefreshSession`, `RefreshRotation`, and `RefreshRotationStatus`, indexes,
and backfills one `RefreshSession` per existing `RefreshToken.familyId`.

## Required environment variables

Backend:
- Existing `DATABASE_URL` (pooled) and `DIRECT_URL` (migration/direct) remain required.
- Existing auth env vars (`JWT_ACCESS_SECRET`, refresh lifetime, etc.) remain unchanged.
- `REDIS_URL` is still supported only by the unrelated backend rate-limit store
  and is **not required** for initial deployment (the backend falls back to its
  in-process store when unset).

Admin-panel:
- `BACKEND_API_URL` remains required for admin sign-in/BFF proxying.
- Remove obsolete admin refresh coordination variables:
  `ADMIN_REFRESH_REDIS_URL`, `ADMIN_REFRESH_CACHE_ENCRYPTION_KEY`,
  `ADMIN_REFRESH_COORDINATION_MODE`.
- No Redis or coordination encryption-key variables are needed in admin-panel.

## Deployment sequence

1. Back up the database per normal release procedure.
2. Deploy the Prisma migration before starting the new backend instances:
   ```bash
   cd backend
   npx prisma migrate deploy
   npx prisma generate
   ```
3. Deploy/restart backend instances (they own the PostgreSQL coordination).
4. Deploy/restart admin-panel instances without Redis coordination variables.
5. Verify `POST /api/v1/auth/refresh` returns `409 REFRESH_CONCURRENT` (not
   `401 INVALID_REFRESH_TOKEN`) under concurrent contention while the winning
   caller receives rotated tokens, and verify logout revokes the complete family.
6. Monitor for `P2024`/database connectivity failures: the BFF returns `503`
   without clearing cookies and does not blindly retry uncertain refresh outcomes.

No existing user sessions need to be destroyed; the migration backfills existing
families as active sessions.
