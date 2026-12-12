import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { ActivityItem, Bucket, Folder, StoredFile } from '../types';

function clampStr(val: string, maxLen: number): string {
  const trimmed = val.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function normalizeId(val: string, maxLen = 128): string {
  const cleaned = val.replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, maxLen) || 'item_id';
}

function normalizeBucketId(val: string): string {
  const cleaned = val
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned.length >= 3 ? cleaned : `bucket-${cleaned}`).slice(0, 64);
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function mapDocToBucket(id: string, data: Record<string, unknown>): Bucket {
  return {
    id: String(data.id || id),
    name: String(data.name || id),
    description: String(data.description || ''),
    region: String(data.region || 'ap-southeast-1 (Jakarta)'),
    access: data.access === 'Institusi' ? 'Institusi' : 'Publik',
    createdAt: toIsoString(data.createdAt),
  };
}

function mapDocToFolder(id: string, bucketId: string, data: Record<string, unknown>): Folder {
  return {
    id: String(data.id || id),
    bucketId,
    parentId: data.parentId ? String(data.parentId) : null,
    name: String(data.name || id),
    createdAt: toIsoString(data.createdAt),
  };
}

function mapDocToFile(id: string, bucketId: string, data: Record<string, unknown>): StoredFile {
  return {
    id: String(data.id || id),
    bucketId,
    folderId: data.folderId ? String(data.folderId) : null,
    name: String(data.name || id),
    format: data.format as StoredFile['format'],
    mimeType: String(data.mimeType || 'application/octet-stream'),
    size: Number(data.size) || 0,
    uploadedAt: toIsoString(data.createdAt),
    uploadedBy: String(data.uploadedBy || 'Cloud Visitor'),
    diskName: String(data.diskName || ''),
  };
}

export async function ensureAnonymousSession(): Promise<{
  user: User | null;
  anonDisabled: boolean;
}> {
  if (auth.currentUser) {
    return { user: auth.currentUser, anonDisabled: false };
  }
  try {
    const cred = await signInAnonymously(auth);
    return { user: cred.user, anonDisabled: false };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const anonDisabled =
      code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation';
    return { user: null, anonDisabled };
  }
}

export async function signInPortalFirebase(
  email: string,
  password: string,
  displayName: string
): Promise<{
  user: User | null;
  emailAuthDisabled: boolean;
  anonDisabled: boolean;
}> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    if (auth.currentUser && auth.currentUser.email?.toLowerCase() === cleanEmail) {
      return { user: auth.currentUser, emailAuthDisabled: false, anonDisabled: false };
    }
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    if (!cred.user.displayName && displayName) {
      await updateProfile(cred.user, { displayName }).catch(() => {});
    }
    return { user: cred.user, emailAuthDisabled: false, anonDisabled: false };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';

    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password'
    ) {
      try {
        const created = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (displayName) {
          await updateProfile(created.user, { displayName }).catch(() => {});
        }
        return { user: created.user, emailAuthDisabled: false, anonDisabled: false };
      } catch (createErr) {
        const createCode = (createErr as { code?: string })?.code || '';
        if (
          createCode === 'auth/operation-not-allowed' ||
          createCode === 'auth/admin-restricted-operation'
        ) {
          const anon = await ensureAnonymousSession();
          return {
            user: anon.user,
            emailAuthDisabled: true,
            anonDisabled: anon.anonDisabled,
          };
        }
      }
    }

    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      const anon = await ensureAnonymousSession();
      return {
        user: anon.user,
        emailAuthDisabled: true,
        anonDisabled: anon.anonDisabled,
      };
    }

    const anon = await ensureAnonymousSession();
    return {
      user: anon.user,
      emailAuthDisabled: false,
      anonDisabled: anon.anonDisabled,
    };
  }
}

export async function upsertUserProfile(user: User): Promise<void> {
  if (user.isAnonymous) return;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const displayName =
      clampStr(user.displayName || user.email?.split('@')[0] || 'Pengguna Cloud', 120) ||
      'Pengguna Cloud';
    const photoURL = user.photoURL ? clampStr(user.photoURL, 500) : '';

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        ...(photoURL ? { photoURL } : {}),
        role: 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function sortFoldersTopologically(folders: Folder[]): Folder[][] {
  const remaining = [...folders];
  const levels: Folder[][] = [];
  const placedIds = new Set<string>();

  for (let depth = 0; depth < 12 && remaining.length > 0; depth += 1) {
    const currentLevel: Folder[] = [];
    const nextRemaining: Folder[] = [];
    for (const fl of remaining) {
      if (!fl.parentId || placedIds.has(fl.parentId)) {
        currentLevel.push(fl);
      } else {
        nextRemaining.push(fl);
      }
    }
    if (currentLevel.length === 0) {
      levels.push(nextRemaining.map((fl) => ({ ...fl, parentId: null })));
      break;
    }
    for (const fl of currentLevel) {
      placedIds.add(fl.id);
    }
    levels.push(currentLevel);
    remaining.splice(0, remaining.length, ...nextRemaining);
  }

  return levels;
}

export async function syncLocalStateToFirestore(
  user: User,
  buckets: Bucket[],
  folders: Folder[],
  files: StoredFile[],
  activities: ActivityItem[],
  forceMerge = false
): Promise<number> {
  const countPath = 'buckets';
  let syncedCount = 0;

  if (!forceMerge) {
    try {
      const [ownedCountSnap, publicCountSnap] = await Promise.all([
        getCountFromServer(
          query(collection(db, 'buckets'), where('ownerId', '==', user.uid), limit(10))
        ),
        getCountFromServer(
          query(collection(db, 'buckets'), where('access', '==', 'Publik'), limit(10))
        ),
      ]);
      if (ownedCountSnap.data().count > 0 || publicCountSnap.data().count > 0) {
        return 0;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, countPath);
    }
  }

  const existingOwnedIds = new Set<string>();
  const existingPublicIds = new Set<string>();
  try {
    const [ownedSnap, publicSnap] = await Promise.all([
      getDocs(query(collection(db, 'buckets'), where('ownerId', '==', user.uid), limit(50))),
      getDocs(query(collection(db, 'buckets'), where('access', '==', 'Publik'), limit(50))),
    ]);
    for (const d of ownedSnap.docs) {
      existingOwnedIds.add(d.id);
    }
    for (const d of publicSnap.docs) {
      existingPublicIds.add(d.id);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, countPath);
  }

  const writableBucketIds = new Set<string>([...existingOwnedIds, ...existingPublicIds]);
  const bucketsToCreate = buckets
    .slice(0, 15)
    .filter((b) => {
      if (b.access === 'Institusi' && user.isAnonymous) return false;
      const id = normalizeBucketId(b.id);
      return !existingOwnedIds.has(id) && !existingPublicIds.has(id);
    });

  for (let i = 0; i < bucketsToCreate.length; i += 4) {
    const chunk = bucketsToCreate.slice(i, i + 4);
    const bucketBatch = writeBatch(db);
    for (const b of chunk) {
      const bucketId = normalizeBucketId(b.id);
      writableBucketIds.add(bucketId);
      bucketBatch.set(doc(db, 'buckets', bucketId), {
        id: bucketId,
        name: bucketId,
        description:
          clampStr(b.description || 'Penyimpanan dokumen cloud akademik', 240) ||
          'Penyimpanan dokumen cloud akademik',
        region:
          clampStr(b.region || 'ap-southeast-1 (Jakarta)', 64) || 'ap-southeast-1 (Jakarta)',
        access: b.access === 'Institusi' && !user.isAnonymous ? 'Institusi' : 'Publik',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount += 1;
    }
    try {
      await bucketBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'buckets');
    }
  }

  if (writableBucketIds.size === 0) {
    return 0;
  }

  const existingFolderKeys = new Set<string>();
  const existingFileKeys = new Set<string>();
  for (const bucketId of writableBucketIds) {
    try {
      const [flSnap, fileSnap] = await Promise.all([
        getDocs(query(collection(db, `buckets/${bucketId}/folders`), limit(60))),
        getDocs(query(collection(db, `buckets/${bucketId}/files`), limit(60))),
      ]);
      for (const d of flSnap.docs) existingFolderKeys.add(`${bucketId}::${d.id}`);
      for (const d of fileSnap.docs) existingFileKeys.add(`${bucketId}::${d.id}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `buckets/${bucketId}`);
    }
  }

  const candidateFolders = folders
    .slice(0, 50)
    .filter((fl) => writableBucketIds.has(normalizeBucketId(fl.bucketId)));

  const validFolderMap = new Map<string, string>();
  for (const fl of candidateFolders) {
    validFolderMap.set(fl.id, normalizeId(fl.id));
  }

  const folderLevels = sortFoldersTopologically(candidateFolders);
  for (const levelFolders of folderLevels) {
    const toWrite = levelFolders.filter((fl) => {
      const bucketId = normalizeBucketId(fl.bucketId);
      const folderId = normalizeId(fl.id);
      return !existingFolderKeys.has(`${bucketId}::${folderId}`);
    });
    for (let i = 0; i < toWrite.length; i += 4) {
      const chunk = toWrite.slice(i, i + 4);
      const folderBatch = writeBatch(db);
      for (const fl of chunk) {
        const bucketId = normalizeBucketId(fl.bucketId);
        const folderId = normalizeId(fl.id);
        const rawParentId = fl.parentId ? validFolderMap.get(fl.parentId) ?? null : null;
        const parentId =
          rawParentId && existingFolderKeys.has(`${bucketId}::${rawParentId}`) ? rawParentId : null;
        folderBatch.set(doc(db, 'buckets', bucketId, 'folders', folderId), {
          id: folderId,
          bucketId,
          parentId,
          name: clampStr(fl.name || 'Folder', 120) || 'Folder',
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        existingFolderKeys.add(`${bucketId}::${folderId}`);
        syncedCount += 1;
      }

      try {
        await folderBatch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'buckets/folders');
      }
    }
  }

  const filesToWrite = files
    .slice(0, 60)
    .filter((f) => {
      const bucketId = normalizeBucketId(f.bucketId);
      const fileId = normalizeId(f.id);
      return writableBucketIds.has(bucketId) && !existingFileKeys.has(`${bucketId}::${fileId}`);
    });

  for (let i = 0; i < filesToWrite.length; i += 4) {
    const chunk = filesToWrite.slice(i, i + 4);
    const fileBatch = writeBatch(db);
    for (const file of chunk) {
      const bucketId = normalizeBucketId(file.bucketId);
      const fileId = normalizeId(file.id);
      const rawFolderId = file.folderId ? validFolderMap.get(file.folderId) ?? null : null;
      const folderId =
        rawFolderId && existingFolderKeys.has(`${bucketId}::${rawFolderId}`) ? rawFolderId : null;
      const safeFormat =
        file.format === 'PDF' ||
        file.format === 'DOCX' ||
        file.format === 'XLSX' ||
        file.format === 'JPG' ||
        file.format === 'OTHER'
          ? file.format
          : 'OTHER';
      const rawMime = clampStr(file.mimeType || '', 128);
      const safeMime = rawMime.length >= 3 ? rawMime : 'application/octet-stream';
      const safeName = clampStr(file.name || 'dokumen', 180) || 'dokumen';
      const safeDiskName = clampStr(file.diskName || safeName, 220) || safeName;
      const safeUploader =
        clampStr(file.uploadedBy || user.displayName || 'Pengguna Cloud', 120) || 'Pengguna Cloud';

      fileBatch.set(doc(db, 'buckets', bucketId, 'files', fileId), {
        id: fileId,
        bucketId,
        folderId,
        name: safeName,
        format: safeFormat,
        mimeType: safeMime,
        size: Math.min(52428800, Math.max(0, Number(file.size) || 0)),
        uploadedBy: safeUploader,
        diskName: safeDiskName,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingFileKeys.add(`${bucketId}::${fileId}`);
      syncedCount += 1;
    }

    try {
      await fileBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'buckets/files');
    }
  }

  const activitiesToWrite = forceMerge ? [] : activities.slice(0, 8);
  if (activitiesToWrite.length > 0) {
    const actBatch = writeBatch(db);
    for (const act of activitiesToWrite) {
      const actId = normalizeId(`${act.id}_${user.uid.slice(0, 8)}`);
      actBatch.set(doc(db, 'activities', actId), {
        id: actId,
        action: act.action,
        title: clampStr(act.title || 'Aktivitas Cloud', 180) || 'Aktivitas Cloud',
        detail: clampStr(act.detail || 'Cloud Bucket Storage', 240) || 'Cloud Bucket Storage',
        visibility: 'public',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await actBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'activities');
    }
  }

  return syncedCount;
}

export async function fetchFoldersAndFilesForBuckets(
  buckets: Bucket[]
): Promise<{ folders: Folder[]; files: StoredFile[] }> {
  const folders: Folder[] = [];
  const files: StoredFile[] = [];

  for (const b of buckets) {
    const foldersPath = `buckets/${b.id}/folders`;
    try {
      const fSnap = await getDocs(query(collection(db, foldersPath), limit(60)));
      for (const fd of fSnap.docs) {
        folders.push(mapDocToFolder(fd.id, b.id, fd.data()));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, foldersPath);
    }

    const filesPath = `buckets/${b.id}/files`;
    try {
      const flSnap = await getDocs(query(collection(db, filesPath), limit(60)));
      for (const fl of flSnap.docs) {
        files.push(mapDocToFile(fl.id, b.id, fl.data()));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, filesPath);
    }
  }

  return { folders, files };
}

export async function fetchPublicFirestoreBuckets(): Promise<{
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
}> {
  const buckets: Bucket[] = [];

  try {
    const q = query(collection(db, 'buckets'), where('access', '==', 'Publik'), limit(25));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      buckets.push(mapDocToBucket(d.id, d.data()));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'buckets');
  }

  const { folders, files } = await fetchFoldersAndFilesForBuckets(buckets);
  return { buckets, folders, files };
}

export async function fetchUserFirestoreState(user: User): Promise<{
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
}> {
  const bucketMap = new Map<string, Bucket>();

  try {
    const [ownedSnap, publicSnap] = await Promise.all([
      getDocs(query(collection(db, 'buckets'), where('ownerId', '==', user.uid), limit(40))),
      getDocs(query(collection(db, 'buckets'), where('access', '==', 'Publik'), limit(25))),
    ]);
    for (const d of ownedSnap.docs) {
      bucketMap.set(d.id, mapDocToBucket(d.id, d.data()));
    }
    for (const d of publicSnap.docs) {
      if (!bucketMap.has(d.id)) {
        bucketMap.set(d.id, mapDocToBucket(d.id, d.data()));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'buckets');
  }

  const buckets = Array.from(bucketMap.values());
  const { folders, files } = await fetchFoldersAndFilesForBuckets(buckets);
  return { buckets, folders, files };
}

export function subscribePublicFirestoreBuckets(
  onUpdate: (buckets: Bucket[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'buckets'), where('access', '==', 'Publik'), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Bucket[] = snapshot.docs.map((d) => mapDocToBucket(d.id, d.data()));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'buckets');
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export function subscribeBucketSubcollections(
  bucketIds: string[],
  onFoldersUpdate: (bucketId: string, folders: Folder[]) => void,
  onFilesUpdate: (bucketId: string, files: StoredFile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  for (const rawBucketId of bucketIds.slice(0, 15)) {
    const bucketId = normalizeBucketId(rawBucketId);
    const foldersPath = `buckets/${bucketId}/folders`;
    const filesPath = `buckets/${bucketId}/files`;

    unsubs.push(
      onSnapshot(
        query(collection(db, foldersPath), limit(60)),
        (snap) => {
          onFoldersUpdate(
            bucketId,
            snap.docs.map((d) => mapDocToFolder(d.id, bucketId, d.data()))
          );
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, foldersPath);
          } catch (wrapped) {
            if (onError) {
              onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, filesPath), limit(60)),
        (snap) => {
          onFilesUpdate(
            bucketId,
            snap.docs.map((d) => mapDocToFile(d.id, bucketId, d.data()))
          );
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, filesPath);
          } catch (wrapped) {
            if (onError) {
              onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
          }
        }
      )
    );
  }

  return () => {
    for (const u of unsubs) {
      u();
    }
  };
}

export function subscribePublicActivities(
  onUpdate: (activities: ActivityItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'activities'), where('visibility', '==', 'public'), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ActivityItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          action: data.action,
          title: String(data.title || ''),
          detail: String(data.detail || ''),
          timestamp: toIsoString(data.createdAt),
        };
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'activities');
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export function subscribeUserBuckets(
  user: User,
  onUpdate: (buckets: Bucket[]) => void,
  onPermissionError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'buckets'), where('ownerId', '==', user.uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Bucket[] = snapshot.docs.map((d) => mapDocToBucket(d.id, d.data()));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'buckets');
      } catch (wrapped) {
        onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function syncBucketCreateToFirestore(user: User, bucket: Bucket): Promise<void> {
  const bucketId = normalizeBucketId(bucket.id);
  const path = `buckets/${bucketId}`;
  try {
    await setDoc(doc(db, 'buckets', bucketId), {
      id: bucketId,
      name: bucketId,
      description:
        clampStr(bucket.description || 'Penyimpanan dokumen cloud institusi', 240) ||
        'Penyimpanan dokumen cloud institusi',
      region: clampStr(bucket.region || 'ap-southeast-1 (Jakarta)', 64) || 'ap-southeast-1 (Jakarta)',
      access: bucket.access === 'Institusi' && !user.isAnonymous ? 'Institusi' : 'Publik',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncBucketDeleteToFirestore(
  bucketId: string,
  folderIds: string[],
  fileIds: string[]
): Promise<void> {
  const cleanBucketId = normalizeBucketId(bucketId);
  try {
    const allFileIds = new Set<string>(fileIds.map((id) => normalizeId(id)));
    const allFolderIds = new Set<string>(folderIds.map((id) => normalizeId(id)));

    const [flSnap, fileSnap] = await Promise.all([
      getDocs(query(collection(db, `buckets/${cleanBucketId}/folders`), limit(60))),
      getDocs(query(collection(db, `buckets/${cleanBucketId}/files`), limit(60))),
    ]);
    for (const d of fileSnap.docs) allFileIds.add(d.id);
    for (const d of flSnap.docs) allFolderIds.add(d.id);

    const fileArr = Array.from(allFileIds);
    for (let i = 0; i < fileArr.length; i += 4) {
      const batch = writeBatch(db);
      for (const fId of fileArr.slice(i, i + 4)) {
        batch.delete(doc(db, 'buckets', cleanBucketId, 'files', fId));
      }
      await batch.commit();
    }

    const folderArr = Array.from(allFolderIds);
    for (let i = 0; i < folderArr.length; i += 4) {
      const batch = writeBatch(db);
      for (const flId of folderArr.slice(i, i + 4)) {
        batch.delete(doc(db, 'buckets', cleanBucketId, 'folders', flId));
      }
      await batch.commit();
    }

    await deleteDoc(doc(db, 'buckets', cleanBucketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `buckets/${cleanBucketId}`);
  }
}

async function ensureParentBucketExists(user: User, bucketId: string, bucketHint?: Bucket): Promise<void> {
  const cleanId = normalizeBucketId(bucketId);
  const bucketRef = doc(db, 'buckets', cleanId);
  const snap = await getDoc(bucketRef);
  if (snap.exists()) return;

  await setDoc(bucketRef, {
    id: cleanId,
    name: cleanId,
    description:
      clampStr(bucketHint?.description || 'Penyimpanan dokumen cloud akademik', 240) ||
      'Penyimpanan dokumen cloud akademik',
    region: clampStr(bucketHint?.region || 'ap-southeast-1 (Jakarta)', 64) || 'ap-southeast-1 (Jakarta)',
    access: 'Publik',
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function syncFolderCreateToFirestore(
  user: User,
  folder: Folder,
  bucketHint?: Bucket
): Promise<void> {
  const bucketId = normalizeBucketId(folder.bucketId);
  const folderId = normalizeId(folder.id);
  const path = `buckets/${bucketId}/folders/${folderId}`;
  try {
    await ensureParentBucketExists(user, bucketId, bucketHint);
    let safeParentId: string | null = folder.parentId ? normalizeId(folder.parentId) : null;
    if (safeParentId) {
      const parentSnap = await getDoc(doc(db, 'buckets', bucketId, 'folders', safeParentId));
      if (!parentSnap.exists()) {
        safeParentId = null;
      }
    }
    await setDoc(doc(db, 'buckets', bucketId, 'folders', folderId), {
      id: folderId,
      bucketId,
      parentId: safeParentId,
      name: clampStr(folder.name || 'Folder', 120) || 'Folder',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncFolderDeleteToFirestore(
  bucketId: string,
  deletedFolderIds: string[],
  deletedFileIds: string[]
): Promise<void> {
  const cleanBucketId = normalizeBucketId(bucketId);
  try {
    for (let i = 0; i < deletedFileIds.length; i += 4) {
      const batch = writeBatch(db);
      for (const fileId of deletedFileIds.slice(i, i + 4)) {
        batch.delete(doc(db, 'buckets', cleanBucketId, 'files', normalizeId(fileId)));
      }
      await batch.commit();
    }
    for (let i = 0; i < deletedFolderIds.length; i += 4) {
      const batch = writeBatch(db);
      for (const flId of deletedFolderIds.slice(i, i + 4)) {
        batch.delete(doc(db, 'buckets', cleanBucketId, 'folders', normalizeId(flId)));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `buckets/${cleanBucketId}/folders`);
  }
}

export async function syncFileCreateToFirestore(
  user: User,
  file: StoredFile,
  bucketHint?: Bucket,
  folderHint?: Folder | null
): Promise<void> {
  const bucketId = normalizeBucketId(file.bucketId);
  const fileId = normalizeId(file.id);
  const path = `buckets/${bucketId}/files/${fileId}`;
  const safeFormat =
    file.format === 'PDF' ||
    file.format === 'DOCX' ||
    file.format === 'XLSX' ||
    file.format === 'JPG' ||
    file.format === 'OTHER'
      ? file.format
      : 'OTHER';
  const rawMime = clampStr(file.mimeType || '', 128);
  const safeMime = rawMime.length >= 3 ? rawMime : 'application/octet-stream';
  const safeName = clampStr(file.name || 'dokumen', 180) || 'dokumen';
  const safeDiskName = clampStr(file.diskName || safeName, 220) || safeName;
  const safeUploader =
    clampStr(file.uploadedBy || user.displayName || 'Pengguna Publik', 120) || 'Pengguna Publik';

  try {
    await ensureParentBucketExists(user, bucketId, bucketHint);
    let safeFolderId: string | null = file.folderId ? normalizeId(file.folderId) : null;
    if (safeFolderId) {
      const flSnap = await getDoc(doc(db, 'buckets', bucketId, 'folders', safeFolderId));
      if (!flSnap.exists()) {
        if (folderHint && normalizeId(folderHint.id) === safeFolderId) {
          await setDoc(doc(db, 'buckets', bucketId, 'folders', safeFolderId), {
            id: safeFolderId,
            bucketId,
            parentId: null,
            name: clampStr(folderHint.name || 'Folder', 120) || 'Folder',
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          safeFolderId = null;
        }
      }
    }

    await setDoc(doc(db, 'buckets', bucketId, 'files', fileId), {
      id: fileId,
      bucketId,
      folderId: safeFolderId,
      name: safeName,
      format: safeFormat,
      mimeType: safeMime,
      size: Math.min(52428800, Math.max(0, Number(file.size) || 0)),
      uploadedBy: safeUploader,
      diskName: safeDiskName,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncFileDeleteToFirestore(bucketId: string, fileId: string): Promise<void> {
  const cleanBucketId = normalizeBucketId(bucketId);
  const cleanFileId = normalizeId(fileId);
  const path = `buckets/${cleanBucketId}/files/${cleanFileId}`;
  try {
    await deleteDoc(doc(db, 'buckets', cleanBucketId, 'files', cleanFileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncActivityToFirestore(
  user: User,
  activity: ActivityItem
): Promise<void> {
  const actId = normalizeId(activity.id);
  const path = `activities/${actId}`;
  try {
    await setDoc(doc(db, 'activities', actId), {
      id: actId,
      action: activity.action,
      title: clampStr(activity.title || 'Aktivitas Cloud', 180) || 'Aktivitas Cloud',
      detail: clampStr(activity.detail || 'Cloud Bucket Storage', 240) || 'Cloud Bucket Storage',
      visibility: 'public',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
