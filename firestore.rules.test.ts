// Security rules verification test specification for Cloud Bucket Storage
// Covers the "Dirty Dozen" adversarial payloads defined in security_spec.md

export interface RuleTestCase {
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: RuleTestCase[] = [
  {
    name: '1. Unauthenticated bucket create must fail',
    path: '/buckets/bucket-hack',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'bucket-hack', name: 'bucket-hack', access: 'Publik' },
  },
  {
    name: '2. Unverified email bucket create must fail',
    path: '/buckets/bucket-unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Identity spoofing on bucket create (ownerId != auth.uid) must fail',
    path: '/buckets/bucket-spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'bucket-spoof', name: 'bucket-spoof', ownerId: 'victim-uid' },
  },
  {
    name: '4. Shadow/ghost field injection (isAdmin: true) must fail',
    path: '/buckets/bucket-ghost',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'bucket-ghost', name: 'bucket-ghost', isAdmin: true },
  },
  {
    name: '5. Self-assigned admin role on /users/{uid} create must fail',
    path: '/users/attacker-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker-uid', displayName: 'Attacker', role: 'admin' },
  },
  {
    name: '6. Role escalation on /users/{uid} update must fail',
    path: '/users/attacker-uid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
  },
  {
    name: '7. Orphaned folder write without existing parent bucket must fail',
    path: '/buckets/missing-bucket/folders/fld-orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. File referencing non-existent folderId must fail',
    path: '/buckets/bucket-akademik/files/fil-orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'fil-orphan', bucketId: 'bucket-akademik', folderId: 'missing-fld' },
  },
  {
    name: '9. ID poisoning with invalid characters or excessive length must fail',
    path: '/buckets/Invalid_Bucket_ID_!@#',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Client timestamp tampering (createdAt != request.time) must fail',
    path: '/buckets/bucket-ts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Non-owner bucket deletion must fail',
    path: '/buckets/bucket-akademik',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unauthorized read/list of Institusi bucket must fail',
    path: '/buckets/bucket-private-institusi',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
];
