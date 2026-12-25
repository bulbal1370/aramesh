# Security Specification — Aramesh Auth & Admin RBAC

## 1. Data Invariants
1. A user document `/users/{userId}` can only be created by the matching verified Firebase Auth user (`request.auth.uid == userId`), with `email == request.auth.token.email`, `status == 'active'`, and `role == 'user'` (unless the caller is the verified bootstrap admin `bulbal1370@gmail.com`).
2. Regular users can never read other users' `/users/{otherId}` documents, never list `/users`, and never modify `role`, `status`, `email`, `uid`, or `createdAt`.
3. Every admin privilege check uses either the verified bootstrap admin email (`bulbal1370@gmail.com` with `email_verified == true`) or an authoritative lookup in `/admins/{request.auth.uid}`.
4. Promoting or demoting a user in `/users/{userId}` MUST atomically create or delete `/admins/{userId}` in the same batch (`existsAfter` check).
5. Bootstrap admin record `bulbal1370@gmail.com` cannot be deleted or demoted, and no admin can delete or demote themselves.
6. `/admin_audit/{logId}` is append-only by verified admins (`update` and `delete` strictly denied).

## 2. The "Dirty Dozen" Attack Payloads
1. Self-promotion on signup: `PUT /users/u1` with `{ role: "admin" }` by non-bootstrap user -> `PERMISSION_DENIED`.
2. Self-promotion on update: `PATCH /users/u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
3. Unverified bootstrap spoof: `email: "bulbal1370@gmail.com"`, `email_verified: false` -> `PERMISSION_DENIED`.
4. PII scraping: `LIST /users` by non-admin user -> `PERMISSION_DENIED`.
5. Cross-user read: `GET /users/u2` by `u1` -> `PERMISSION_DENIED`.
6. Shadow field injection: `CREATE /users/u1` with `{ isVerified: true }` -> `PERMISSION_DENIED`.
7. Fake suspended bypass: suspended user attempting `PATCH /users/u1` with `{ status: "active" }` -> `PERMISSION_DENIED`.
8. Non-atomic role drift: admin updates `/users/u2.role` to `"admin"` without creating `/admins/u2` -> `PERMISSION_DENIED`.
9. Non-admin granting admin: non-admin `CREATE /admins/u1` -> `PERMISSION_DENIED`.
10. Self-lockout delete: admin `DELETE /users/<ownUid>` or `DELETE /admins/<ownUid>` -> `PERMISSION_DENIED`.
11. Audit tampering: admin `UPDATE /admin_audit/log1` or `DELETE /admin_audit/log1` -> `PERMISSION_DENIED`.
12. Value poisoning / ID poisoning: document ID containing spaces or >128 chars, or `displayName` >80 chars -> `PERMISSION_DENIED`.
