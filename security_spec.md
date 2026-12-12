# Security Specification — Cloud Bucket Storage (Firestore)

## 1. Data Invariants
1. **Master Gate on Buckets**: Every `/buckets/{bucketId}/folders/{folderId}` and `/buckets/{bucketId}/files/{fileId}` document MUST belong to an existing parent `/buckets/{bucketId}` document checked via `get()`.
2. **Public vs. Private Bucket Reads**: Only buckets with `access == 'Publik'` (and their child folders/files) are publicly readable (`get`/`list`). Buckets marked `Institusi` are readable only by their `ownerId` or an `admin`.
3. **Authenticated & Verified Writes**: All `create`, `update`, and `delete` operations require `isSignedIn()` and `request.auth.token.email_verified == true`.
4. **Identity & Immutability**: Incoming `ownerId` on `create` must strictly equal `request.auth.uid`. `ownerId`, `id`, `bucketId`, and `createdAt` cannot be modified on `update`.
5. **Strict Schema & Size Guards**: Every document enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)` allowlists, type checks, string `.size()` bounds, regex ID validation (`^[a-zA-Z0-9_\\-]+$`), and server timestamp checks (`request.time`).
6. **Self-Assigned Role Prevention**: Users creating `/users/{userId}` can only set `role == 'member'`; `role` is immutable by non-admins, and `/admins/{adminId}` is locked against client writes.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `/buckets/bucket-hack` with `request.auth == null`.
2. **Unverified Email Write**: Create `/buckets/bucket-hack` with `request.auth.token.email_verified == false`.
3. **Identity Spoofing**: Create `/buckets/bucket-spoof` with `ownerId: "victim-uid"` while signed in as `"attacker-uid"`.
4. **Shadow/Ghost Field Injection**: Create `/buckets/bucket-ghost` with an extra field `isAdmin: true`.
5. **Self-Assigned Admin Role**: Create `/users/attacker-uid` with `role: "admin"`.
6. **Role Escalation Update**: Update `/users/attacker-uid` changing `role` from `"member"` to `"admin"`.
7. **Orphaned Folder Write**: Create `/buckets/nonexistent-bucket/folders/fld-1` when parent bucket does not exist.
8. **Invalid Folder Reference on File**: Create `/buckets/bucket-1/files/fil-1` referencing non-existent `folderId: "missing-fld"`.
9. **ID Poisoning**: Create `/buckets/AAA_TOO_LONG_...` or invalid characters `../etc/passwd`.
10. **Client Timestamp Tampering**: Create `/buckets/bucket-ts` with backdated `createdAt` not matching `request.time`.
11. **Non-Owner Bucket Deletion**: Delete `/buckets/bucket-1` when signed in as a different non-admin user.
12. **Blanket/Institusi Bucket Scraping**: Read or list `/buckets/{id}` where `access == 'Institusi'` as an unauthenticated or non-owner user.
