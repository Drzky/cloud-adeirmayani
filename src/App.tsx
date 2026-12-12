import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import type {
  ActivityItem,
  AppStateResponse,
  Bucket,
  Folder,
  NavSection,
  PortalRole,
  PortalSession,
  StoredFile,
} from './types';
import { auth, firebaseProjectId, googleProvider, testConnection } from './firebase';
import {
  ensureAnonymousSession,
  fetchPublicFirestoreBuckets,
  fetchUserFirestoreState,
  signInPortalFirebase,
  subscribeBucketSubcollections,
  subscribePublicActivities,
  subscribePublicFirestoreBuckets,
  subscribeUserBuckets,
  syncActivityToFirestore,
  syncBucketCreateToFirestore,
  syncBucketDeleteToFirestore,
  syncFileCreateToFirestore,
  syncFileDeleteToFirestore,
  syncFolderCreateToFirestore,
  syncFolderDeleteToFirestore,
  syncLocalStateToFirestore,
  upsertUserProfile,
} from './services/firestoreSync';
import {
  buildGeneratedFileBlob,
  clearTombstonesForIds,
  detectFileFormat,
  loadLocalFallbackState,
  loadTombstones,
  recordTombstones,
  saveLocalFallbackState,
  storeLocalFileBlob,
} from './utils/localCloudFallback';
import { LoginView, PORTAL_PRESET_CREDENTIALS } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { BucketsView } from './components/BucketsView';
import { FileManagerView } from './components/FileManagerView';
import { SearchView } from './components/SearchView';
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  FilePreviewModal,
  FirebaseDomainModal,
} from './components/Modals';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

type DeleteTarget =
  | { kind: 'bucket'; bucket: Bucket }
  | { kind: 'folder'; folder: Folder }
  | { kind: 'file'; file: StoredFile }
  | null;

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of primary) {
    map.set(item.id, item);
  }
  for (const item of secondary) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

const SEED_CUTOFF_MS = new Date('2026-12-10T09:00:00.000Z').getTime();

function isUserCreatedAfterSeed(isoDate: string): boolean {
  const ts = Date.parse(isoDate);
  return Number.isFinite(ts) && ts > SEED_CUTOFF_MS;
}

function filterWithTombstones(
  state: AppStateResponse,
  extraDeleted?: AppStateResponse['deletedIds']
): AppStateResponse {
  const tomb = loadTombstones();
  const deadBuckets = new Set([...tomb.buckets, ...(extraDeleted?.buckets || [])]);
  const deadFolders = new Set([...tomb.folders, ...(extraDeleted?.folders || [])]);
  const deadFiles = new Set([...tomb.files, ...(extraDeleted?.files || [])]);

  const buckets = state.buckets.filter((b) => !deadBuckets.has(b.id));
  const liveBucketIds = new Set(buckets.map((b) => b.id));
  const folders = state.folders.filter(
    (f) => liveBucketIds.has(f.bucketId) && !deadFolders.has(f.id)
  );
  const liveFolderIds = new Set(folders.map((f) => f.id));
  const files = state.files.filter(
    (fl) =>
      liveBucketIds.has(fl.bucketId) &&
      !deadFiles.has(fl.id) &&
      (!fl.folderId || liveFolderIds.has(fl.folderId))
  );

  return { buckets, folders, files, activities: state.activities };
}

async function tryApiFetch<T>(
  url: string,
  init?: RequestInit
): Promise<{ hasBackend: boolean; ok: boolean; status: number; data: T | null; errorMsg?: string }> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { hasBackend: false, ok: false, status: res.status, data: null };
    }
    const data = (await res.json()) as T & { error?: string };
    return {
      hasBackend: true,
      ok: res.ok,
      status: res.status,
      data,
      errorMsg: !res.ok ? data?.error : undefined,
    };
  } catch {
    return { hasBackend: false, ok: false, status: 0, data: null };
  }
}

const REMEMBER_ROLE_KEY = 'cloud_bucket_portal_remember_role_v1';

function resolveRoleFromEmail(email: string | null | undefined): PortalRole {
  const clean = (email || '').trim().toLowerCase();
  if (
    clean === PORTAL_PRESET_CREDENTIALS.admin.email ||
    clean === 'irmayaniade015@gmail.com'
  ) {
    return 'admin';
  }
  return 'mahasiswa';
}

export default function App() {
  const [portalSession, setPortalSession] = useState<PortalSession | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasBackendApi, setHasBackendApi] = useState(true);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseSyncing, setFirebaseSyncing] = useState(false);
  const [firestoreLive, setFirestoreLive] = useState(false);
  const [emailAuthDisabled, setEmailAuthDisabled] = useState(false);
  const [anonAuthDisabled, setAnonAuthDisabled] = useState(false);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const [domainModalOpen, setDomainModalOpen] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [previewFile, setPreviewFile] = useState<StoredFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const stateRef = useRef({ buckets, folders, files, activities, hasBackendApi, portalSession });
  stateRef.current = { buckets, folders, files, activities, hasBackendApi, portalSession };
  const cloudAuthoritativeRef = useRef(false);
  const serverStateRef = useRef<AppStateResponse | null>(null);

  if (firestoreError) {
    throw firestoreError;
  }

  const isAdmin = portalSession?.role === 'admin';

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const persistStaticState = useCallback((next: AppStateResponse) => {
    saveLocalFallbackState(next);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const apiRes = await tryApiFetch<AppStateResponse>('/api/state');
      let baseState: AppStateResponse;

      if (apiRes.hasBackend && apiRes.ok && apiRes.data) {
        setHasBackendApi(true);
        baseState = apiRes.data;
        serverStateRef.current = apiRes.data;
      } else {
        setHasBackendApi(false);
        baseState = loadLocalFallbackState();
      }

      const serverDeleted = baseState.deletedIds;
      let cloudBuckets: Bucket[] = [];
      let cloudFolders: Folder[] = [];
      let cloudFiles: StoredFile[] = [];

      if (auth.currentUser) {
        try {
          const userCloud = await fetchUserFirestoreState(auth.currentUser);
          cloudBuckets = userCloud.buckets;
          cloudFolders = userCloud.folders;
          cloudFiles = userCloud.files;
        } catch {
          // Keep state resilient
        }
      } else {
        try {
          const publicCloud = await fetchPublicFirestoreBuckets();
          cloudBuckets = publicCloud.buckets;
          cloudFolders = publicCloud.folders;
          cloudFiles = publicCloud.files;
        } catch {
          // Public Firestore read fallback
        }
      }

      let finalState: AppStateResponse;
      if (cloudBuckets.length > 0) {
        // Merge Firestore with any user-created/uploaded items stored on the live Express backend
        cloudAuthoritativeRef.current = true;
        setFirestoreLive(true);
        const serverNewBuckets = baseState.buckets.filter((b) => isUserCreatedAfterSeed(b.createdAt));
        const serverNewFolders = baseState.folders.filter((f) => isUserCreatedAfterSeed(f.createdAt));
        const serverNewFiles = baseState.files.filter((fl) => isUserCreatedAfterSeed(fl.uploadedAt));

        finalState = filterWithTombstones(
          {
            buckets: mergeById(serverNewBuckets, cloudBuckets),
            folders: mergeById(serverNewFolders, cloudFolders),
            files: mergeById(serverNewFiles, cloudFiles),
            activities: mergeById(baseState.activities, []),
          },
          serverDeleted
        );
      } else {
        finalState = filterWithTombstones(baseState, serverDeleted);
      }

      setBuckets(finalState.buckets);
      setFolders(finalState.folders);
      setFiles(finalState.files);
      setActivities(finalState.activities);
      persistStaticState(finalState);
      setSelectedBucketId((prev) =>
        prev && finalState.buckets.some((b) => b.id === prev)
          ? prev
          : finalState.buckets[0]?.id ?? null
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Terjadi kesalahan memuat data.');
    } finally {
      setLoading(false);
    }
  }, [persistStaticState, showToast]);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  // Real-time Server-Sent Events (/api/events) so all users accessing the same link see uploads & changes instantly
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    let disposed = false;
    const es = new EventSource('/api/events');

    const handleStateChanged = () => {
      if (!disposed) {
        void fetchState();
      }
    };

    es.addEventListener('state-changed', handleStateChanged);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !disposed) {
        void fetchState();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      es.removeEventListener('state-changed', handleStateChanged);
      es.close();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchState]);

  // Automatic Firestore reachability + real-time public bucket & activity listeners on load
  useEffect(() => {
    let active = true;

    void testConnection().then((ok) => {
      if (active && ok) setFirestoreLive(true);
    });

    void getRedirectResult(auth)
      .then((result) => {
        if (active && result?.user && !result.user.isAnonymous) {
          showToast(
            'success',
            `Terhubung ke Firebase sebagai ${result.user.displayName || result.user.email}.`
          );
        }
      })
      .catch(() => {
        // Ignore if no pending redirect
      });

    const unsubPublicBuckets = subscribePublicFirestoreBuckets(
      (publicBuckets) => {
        if (!active) return;
        setFirestoreLive(true);
        if (publicBuckets.length === 0 && !cloudAuthoritativeRef.current) return;

        cloudAuthoritativeRef.current = true;
        const serverDeleted = serverStateRef.current?.deletedIds?.buckets || [];
        const tomb = new Set([...loadTombstones().buckets, ...serverDeleted]);
        const visiblePublic = publicBuckets.filter((b) => !tomb.has(b.id));
        const serverNewBuckets = (serverStateRef.current?.buckets || []).filter(
          (b) => isUserCreatedAfterSeed(b.createdAt) && !tomb.has(b.id)
        );

        setBuckets((prev) => {
          // Preserve any user's private Institusi buckets + recent server buckets alongside public cloud buckets
          const privateInstitusi = prev.filter((b) => b.access === 'Institusi' && !tomb.has(b.id));
          return mergeById(mergeById(visiblePublic, serverNewBuckets), privateInstitusi);
        });
        setSelectedBucketId((prev) => {
          const allVisible = mergeById(visiblePublic, serverNewBuckets);
          return prev && allVisible.some((b) => b.id === prev) ? prev : allVisible[0]?.id ?? null;
        });
      },
      () => {
        // Non-fatal
      }
    );

    const unsubPublicActivities = subscribePublicActivities(
      (cloudActivities) => {
        if (!active || cloudActivities.length === 0) return;
        setActivities((prev) => mergeById(cloudActivities, prev).slice(0, 25));
      },
      () => {
        // Non-fatal
      }
    );

    return () => {
      active = false;
      unsubPublicBuckets();
      unsubPublicActivities();
    };
  }, [showToast]);

  // Live subcollection listeners for folders & files inside every active cloud bucket (real-time across all links)
  const cloudBucketIdsKey = useMemo(() => {
    if (!firestoreLive) return '';
    return buckets
      .map((b) => b.id)
      .sort()
      .join(',');
  }, [buckets, firestoreLive]);

  useEffect(() => {
    if (!cloudBucketIdsKey) return;
    const ids = cloudBucketIdsKey.split(',').filter(Boolean);
    if (ids.length === 0) return;

    const unsubscribe = subscribeBucketSubcollections(
      ids,
      (bucketId, cloudFolders) => {
        if (!cloudAuthoritativeRef.current && cloudFolders.length === 0) return;
        const deadFolders = new Set([
          ...loadTombstones().folders,
          ...(serverStateRef.current?.deletedIds?.folders || []),
        ]);
        const filteredFolders = cloudFolders.filter((fl) => !deadFolders.has(fl.id));
        const serverBucketFolders = (serverStateRef.current?.folders || []).filter(
          (fl) => fl.bucketId === bucketId && isUserCreatedAfterSeed(fl.createdAt) && !deadFolders.has(fl.id)
        );
        const mergedFolders = mergeById(serverBucketFolders, filteredFolders);
        setFolders((prev) => [
          ...prev.filter((fl) => fl.bucketId !== bucketId),
          ...mergedFolders,
        ]);
      },
      (bucketId, cloudFiles) => {
        if (!cloudAuthoritativeRef.current && cloudFiles.length === 0) return;
        const deadFiles = new Set([
          ...loadTombstones().files,
          ...(serverStateRef.current?.deletedIds?.files || []),
        ]);
        const filteredFiles = cloudFiles.filter((f) => !deadFiles.has(f.id));
        const serverBucketFiles = (serverStateRef.current?.files || []).filter(
          (f) => f.bucketId === bucketId && isUserCreatedAfterSeed(f.uploadedAt) && !deadFiles.has(f.id)
        );
        const mergedFiles = mergeById(serverBucketFiles, filteredFiles);
        setFiles((prev) => [
          ...prev.filter((f) => f.bucketId !== bucketId),
          ...mergedFiles,
        ]);
      },
      () => {
        // Non-fatal if a bucket isn't readable yet
      }
    );

    return () => {
      unsubscribe();
    };
  }, [cloudBucketIdsKey]);

  // Firebase Auth listener (restores remembered non-anonymous session only if user chose "Ingat Saya")
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user && !user.isAnonymous) {
        let remembered: string | null = null;
        try {
          remembered = localStorage.getItem(REMEMBER_ROLE_KEY);
        } catch {
          remembered = null;
        }
        if (remembered === 'admin' || remembered === 'mahasiswa') {
          const email = user.email || PORTAL_PRESET_CREDENTIALS[remembered].email;
          const resolvedRole = resolveRoleFromEmail(email);
          setPortalSession((prev) =>
            prev ?? {
              role: resolvedRole,
              email,
              displayName:
                user.displayName || PORTAL_PRESET_CREDENTIALS[resolvedRole].label,
              bearerToken: null,
            }
          );
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Auto-sync & live subscribe user's Firestore buckets when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    let cancelled = false;
    let unsubscribeBuckets: (() => void) | undefined;

    const initFirebaseSync = async () => {
      setFirebaseSyncing(true);
      try {
        if (!firebaseUser.isAnonymous) {
          await upsertUserProfile(firebaseUser);
        }

        let seedSource = stateRef.current;
        if (seedSource.buckets.length === 0) {
          const apiRes = await tryApiFetch<AppStateResponse>('/api/state');
          seedSource =
            apiRes.hasBackend && apiRes.ok && apiRes.data
              ? { ...apiRes.data, hasBackendApi: true, portalSession: stateRef.current.portalSession }
              : { ...loadLocalFallbackState(), hasBackendApi: false, portalSession: stateRef.current.portalSession };
        }

        await syncLocalStateToFirestore(
          firebaseUser,
          seedSource.buckets,
          seedSource.folders,
          seedSource.files,
          seedSource.activities,
          false
        );

        const cloudState = await fetchUserFirestoreState(firebaseUser);
        if (!cancelled) {
          setFirestoreLive(true);
          if (cloudState.buckets.length > 0) {
            cloudAuthoritativeRef.current = true;
            const reconciled = filterWithTombstones({
              buckets: cloudState.buckets,
              folders: cloudState.folders,
              files: cloudState.files,
              activities: stateRef.current.activities,
            });
            setBuckets(reconciled.buckets);
            setFolders(reconciled.folders);
            setFiles(reconciled.files);
          }

          unsubscribeBuckets = subscribeUserBuckets(
            firebaseUser,
            (ownedBuckets) => {
              const deadBuckets = new Set(loadTombstones().buckets);
              const visibleOwned = ownedBuckets.filter((b) => !deadBuckets.has(b.id));
              setBuckets((prev) => mergeById(prev, visibleOwned));
            },
            (err) => {
              setFirestoreError(err);
            }
          );
        }
      } catch {
        // Keep UI usable even if background sync fails
      } finally {
        if (!cancelled) {
          setFirebaseSyncing(false);
        }
      }
    };

    void initFirebaseSync();

    return () => {
      cancelled = true;
      if (unsubscribeBuckets) {
        unsubscribeBuckets();
      }
    };
  }, [authReady, firebaseUser]);

  const handleConnectFirebase = async () => {
    setFirebaseSyncing(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast('success', `Terhubung ke Firebase sebagai ${cred.user.displayName || cred.user.email}.`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setDomainModalOpen(true);
        setFirebaseSyncing(false);
        return;
      }
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          showToast('error', 'Popup diblokir browser. Izinkan popup untuk menghubungkan Google Firebase.');
        }
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        showToast('error', `Gagal menghubungkan akun Google (${code || 'error'}).`);
      }
      setFirebaseSyncing(false);
    }
  };

  const handleSyncNow = async () => {
    if (!firebaseUser || firebaseUser.isAnonymous) {
      await handleConnectFirebase();
      return;
    }
    setFirebaseSyncing(true);
    try {
      const current = stateRef.current;
      const synced = await syncLocalStateToFirestore(
        firebaseUser,
        current.buckets,
        current.folders,
        current.files,
        current.activities,
        true
      );
      const cloudState = await fetchUserFirestoreState(firebaseUser);
      if (cloudState.buckets.length > 0) {
        cloudAuthoritativeRef.current = true;
        setBuckets(cloudState.buckets);
        setFolders(cloudState.folders);
        setFiles(cloudState.files);
      }
      showToast(
        'success',
        synced > 0
          ? `${synced} item baru berhasil disinkronkan ke Firestore.`
          : 'Semua bucket, folder & file sudah sinkron dengan Firestore.'
      );
    } catch {
      showToast('error', 'Gagal menyinkronkan ke Firestore. Periksa aturan akses Firebase.');
    } finally {
      setFirebaseSyncing(false);
    }
  };

  const handlePortalLogin = async (payload: {
    role: PortalRole;
    email: string;
    password: string;
    rememberMe: boolean;
  }) => {
    setLoginError('');
    setLoginLoading(true);
    try {
      const cleanEmail = payload.email.trim().toLowerCase();
      let sessionRole: PortalRole = payload.role;
      let sessionDisplayName = PORTAL_PRESET_CREDENTIALS[payload.role].label;
      let bearerToken: string | null = null;

      const apiRes = await tryApiFetch<{
        role: PortalRole;
        email: string;
        displayName: string;
        token: string;
      }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: payload.password }),
      });

      if (apiRes.hasBackend) {
        if (!apiRes.ok || !apiRes.data) {
          throw new Error(apiRes.errorMsg || 'Email atau password tidak sesuai.');
        }
        sessionRole = apiRes.data.role;
        sessionDisplayName = apiRes.data.displayName;
        bearerToken = apiRes.data.token;
      } else {
        setHasBackendApi(false);
        const matchedRole = (['admin', 'mahasiswa'] as const).find(
          (r) =>
            PORTAL_PRESET_CREDENTIALS[r].email === cleanEmail &&
            PORTAL_PRESET_CREDENTIALS[r].passcode === payload.password
        );
        if (!matchedRole) {
          throw new Error('Email atau password tidak sesuai.');
        }
        sessionRole = matchedRole;
        sessionDisplayName = PORTAL_PRESET_CREDENTIALS[matchedRole].label;
      }

      const fbAuth = await signInPortalFirebase(cleanEmail, payload.password, sessionDisplayName);
      if (fbAuth.emailAuthDisabled) setEmailAuthDisabled(true);
      if (fbAuth.anonDisabled) setAnonAuthDisabled(true);

      try {
        if (payload.rememberMe) {
          localStorage.setItem(REMEMBER_ROLE_KEY, sessionRole);
        } else {
          localStorage.removeItem(REMEMBER_ROLE_KEY);
        }
      } catch {
        // ignore
      }

      setPortalSession({
        role: sessionRole,
        email: cleanEmail,
        displayName: sessionDisplayName,
        bearerToken,
      });

      if (!fbAuth.user && fbAuth.emailAuthDisabled && !stateRef.current.hasBackendApi) {
        showToast(
          'error',
          'Aktifkan login Email/Password di Firebase Console agar unggahan tersinkron ke semua link.'
        );
      } else {
        showToast(
          'success',
          `Berhasil masuk sebagai ${sessionRole === 'admin' ? 'Admin / Dosen' : 'Mahasiswa'}.`
        );
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Gagal masuk ke portal.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGooglePortalLogin = async () => {
    setLoginError('');
    setLoginLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email || 'google-user@unpam.ac.id';
      const role = resolveRoleFromEmail(email);
      try {
        localStorage.setItem(REMEMBER_ROLE_KEY, role);
      } catch {
        // ignore
      }
      setPortalSession({
        role,
        email,
        displayName: cred.user.displayName || PORTAL_PRESET_CREDENTIALS[role].label,
        bearerToken: null,
      });
      showToast('success', `Masuk via Google sebagai ${cred.user.displayName || email}.`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setDomainModalOpen(true);
      } else if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider).catch(() => {
          setLoginError('Popup diblokir browser. Izinkan popup untuk login Google.');
        });
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setLoginError(`Gagal login Google (${code || 'error'}).`);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogoutPortal = async () => {
    try {
      localStorage.removeItem(REMEMBER_ROLE_KEY);
    } catch {
      // ignore
    }
    setPortalSession(null);
    setActiveSection('dashboard');
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    showToast('success', 'Anda telah keluar dari portal.');
  };

  const getAuthHeaders = useCallback((): Record<string, string> => {
    const token = stateRef.current.portalSession?.bearerToken;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const ensureServerBearerToken = useCallback(async (): Promise<Record<string, string>> => {
    const cur = stateRef.current.portalSession;
    if (!cur) return {};
    if (cur.bearerToken) return { Authorization: `Bearer ${cur.bearerToken}` };
    const preset = PORTAL_PRESET_CREDENTIALS[cur.role];
    const loginRes = await tryApiFetch<{ token: string }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: preset.email, password: preset.passcode }),
    });
    if (loginRes.hasBackend && loginRes.ok && loginRes.data?.token) {
      const token = loginRes.data.token;
      setPortalSession((prev) => (prev ? { ...prev, bearerToken: token } : prev));
      return { Authorization: `Bearer ${token}` };
    }
    return {};
  }, []);

  const handleDisconnectFirebase = async () => {
    try {
      await signOut(auth);
      showToast('success', 'Sesi Google Firebase diputus.');
    } catch {
      showToast('error', 'Gagal memutus koneksi Firebase.');
    }
  };

  const getActiveWriterUser = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const session = stateRef.current.portalSession;
    if (session && (session.email === PORTAL_PRESET_CREDENTIALS.admin.email || session.email === PORTAL_PRESET_CREDENTIALS.mahasiswa.email)) {
      const preset = PORTAL_PRESET_CREDENTIALS[session.role];
      const res = await signInPortalFirebase(preset.email, preset.passcode, session.displayName);
      if (res.emailAuthDisabled) setEmailAuthDisabled(true);
      if (res.anonDisabled) setAnonAuthDisabled(true);
      if (res.user) return res.user;
    }
    const { user, anonDisabled } = await ensureAnonymousSession();
    if (anonDisabled) {
      setAnonAuthDisabled(true);
    }
    return user;
  }, []);

  const handleNavigate = (section: NavSection, bucketId?: string | null) => {
    setActiveSection(section);
    if (bucketId !== undefined && bucketId !== null) {
      setSelectedBucketId(bucketId);
      setSelectedFolderId(null);
    }
  };

  const handleOpenBucket = (bucketId: string, folderId: string | null = null) => {
    setSelectedBucketId(bucketId);
    setSelectedFolderId(folderId);
    setActiveSection('files');
  };

  const handleCreateBucket = async (payload: {
    name: string;
    description: string;
    access: 'Publik' | 'Institusi';
  }) => {
    if (stateRef.current.portalSession?.role !== 'admin') {
      throw new Error('Hanya Admin / Dosen yang memiliki izin membuat bucket baru.');
    }
    const cleanName = payload.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    if (cleanName.length < 3) {
      throw new Error('Nama bucket minimal 3 karakter (huruf kecil, angka, atau tanda hubung).');
    }
    if (buckets.some((b) => b.name.toLowerCase() === cleanName)) {
      throw new Error(`Bucket "${cleanName}" sudah tersedia.`);
    }

    let createdBucket: Bucket | null = null;
    if (stateRef.current.hasBackendApi) {
      const authHeaders = await ensureServerBearerToken();
      const apiRes = await tryApiFetch<Bucket>('/api/buckets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(payload),
      });
      if (apiRes.hasBackend) {
        if (!apiRes.ok || !apiRes.data) {
          throw new Error(apiRes.errorMsg || 'Gagal membuat bucket.');
        }
        createdBucket = apiRes.data;
      } else {
        setHasBackendApi(false);
      }
    }

    if (!createdBucket) {
      createdBucket = {
        id: cleanName,
        name: cleanName,
        description: payload.description.trim() || 'Penyimpanan dokumen cloud institusi',
        region: 'ap-southeast-1 (Jakarta)',
        access: payload.access,
        createdAt: new Date().toISOString(),
      };
    }

    clearTombstonesForIds({ buckets: [createdBucket.id] });
    const nextBuckets = mergeById(buckets, [createdBucket]);
    const nextAct: ActivityItem = {
      id: `act-${Date.now()}`,
      action: 'create_bucket',
      title: `Bucket ${createdBucket.name} dibuat`,
      detail: createdBucket.description,
      timestamp: new Date().toISOString(),
    };
    const nextActivities = [nextAct, ...activities].slice(0, 30);
    setBuckets(nextBuckets);
    setActivities(nextActivities);
    persistStaticState({
      buckets: nextBuckets,
      folders,
      files,
      activities: nextActivities,
    });

    const writer = await getActiveWriterUser();
    if (writer) {
      try {
        await syncBucketCreateToFirestore(writer, createdBucket);
        await syncActivityToFirestore(writer, nextAct);
        cloudAuthoritativeRef.current = true;
      } catch {
        if (!stateRef.current.hasBackendApi) {
          showToast('error', 'Bucket tersimpan lokal, gagal menyinkronkan ke Firestore.');
        }
      }
    } else if ((anonAuthDisabled || emailAuthDisabled) && !stateRef.current.hasBackendApi) {
      showToast(
        'error',
        'Aktifkan login Email/Password di Firebase Console agar bucket baru tersinkron ke semua link.'
      );
      setSelectedBucketId(createdBucket.id);
      return;
    }

    setSelectedBucketId(createdBucket.id);
    showToast('success', `Bucket "${createdBucket.name}" berhasil dibuat & tersinkron real-time.`);
  };

  const handleCreateFolder = async (folderName: string) => {
    const targetBucketId = selectedBucketId ?? buckets[0]?.id;
    if (!targetBucketId) throw new Error('Pilih bucket terlebih dahulu.');

    const cleanName = folderName.trim().replace(/[<>:"/\\|?*]/g, '_').replace(/\s+/g, '_');
    if (!cleanName) throw new Error('Nama folder tidak boleh kosong.');

    const duplicate = folders.some(
      (f) =>
        f.bucketId === targetBucketId &&
        f.parentId === selectedFolderId &&
        f.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Folder "${cleanName}" sudah ada di lokasi ini.`);
    }

    let createdFolder: Folder | null = null;
    if (stateRef.current.hasBackendApi) {
      const authHeaders = await ensureServerBearerToken();
      const apiRes = await tryApiFetch<Folder>('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          bucketId: targetBucketId,
          parentId: selectedFolderId,
          name: folderName,
        }),
      });
      if (apiRes.hasBackend) {
        if (apiRes.ok && apiRes.data) {
          createdFolder = apiRes.data;
        } else if (apiRes.status !== 404) {
          throw new Error(apiRes.errorMsg || 'Gagal membuat folder.');
        }
      } else {
        setHasBackendApi(false);
      }
    }

    if (!createdFolder) {
      createdFolder = {
        id: `fld-${crypto.randomUUID().slice(0, 8)}`,
        bucketId: targetBucketId,
        parentId: selectedFolderId,
        name: cleanName,
        createdAt: new Date().toISOString(),
      };
    }

    clearTombstonesForIds({ folders: [createdFolder.id] });
    const nextFolders = mergeById(folders, [createdFolder]);
    const nextAct: ActivityItem = {
      id: `act-${Date.now()}`,
      action: 'create_folder',
      title: `Folder ${createdFolder.name} dibuat`,
      detail: targetBucketId,
      timestamp: new Date().toISOString(),
    };
    const nextActivities = [nextAct, ...activities].slice(0, 30);
    setFolders(nextFolders);
    setActivities(nextActivities);
    persistStaticState({
      buckets,
      folders: nextFolders,
      files,
      activities: nextActivities,
    });

    const writer = await getActiveWriterUser();
    const targetBucketObj = buckets.find((b) => b.id === targetBucketId);
    if (writer) {
      try {
        await syncFolderCreateToFirestore(writer, createdFolder, targetBucketObj);
        await syncActivityToFirestore(writer, nextAct);
        cloudAuthoritativeRef.current = true;
      } catch {
        showToast('error', 'Folder tersimpan lokal, gagal menyinkronkan ke Firestore.');
      }
    }

    showToast('success', `Folder "${createdFolder.name}" berhasil ditambahkan.`);
  };

  const handleUploadFiles = async (fileList: FileList, bucketId: string, folderId: string | null) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setUploading(true);
    let successCount = 0;
    let cloudSyncFailed = false;
    const newlyUploaded: StoredFile[] = [];
    const writer = await getActiveWriterUser();
    const targetBucketObj = buckets.find((b) => b.id === bucketId);
    const targetFolderObj = folderId ? folders.find((fl) => fl.id === folderId) ?? null : null;
    const authHeaders = stateRef.current.hasBackendApi ? await ensureServerBearerToken() : getAuthHeaders();

    try {
      for (const file of incoming) {
        let createdFile: StoredFile | null = null;

        if (stateRef.current.hasBackendApi) {
          const apiRes = await tryApiFetch<StoredFile>('/api/files/upload', {
            method: 'POST',
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
              'X-Bucket-Id': bucketId,
              'X-Folder-Id': folderId ?? 'null',
              'X-File-Name': encodeURIComponent(file.name),
              ...authHeaders,
            },
            body: file,
          });
          if (apiRes.hasBackend) {
            if (apiRes.ok && apiRes.data) {
              createdFile = apiRes.data;
            } else if (apiRes.status !== 404) {
              throw new Error(apiRes.errorMsg || `Gagal mengunggah ${file.name}`);
            }
          } else {
            setHasBackendApi(false);
          }
        }

        const uploaderLabel =
          stateRef.current.portalSession?.displayName ||
          (writer && !writer.isAnonymous ? writer.displayName || 'Pengguna Cloud' : 'Pengguna Publik');

        if (!createdFile) {
          const id = `fil-${crypto.randomUUID().slice(0, 8)}`;
          createdFile = {
            id,
            bucketId,
            folderId,
            name: file.name,
            format: detectFileFormat(file.name, file.type),
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            uploadedAt: new Date().toISOString(),
            uploadedBy: uploaderLabel,
            diskName: `${id}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
          };
        }

        storeLocalFileBlob(createdFile.id, file);
        clearTombstonesForIds({ files: [createdFile.id] });
        newlyUploaded.push(createdFile);

        if (writer) {
          try {
            await syncFileCreateToFirestore(
              writer,
              {
                ...createdFile,
                uploadedBy: uploaderLabel,
              },
              targetBucketObj,
              targetFolderObj
            );
            cloudAuthoritativeRef.current = true;
          } catch {
            cloudSyncFailed = true;
          }
        } else {
          cloudSyncFailed = true;
        }
        successCount += 1;
      }

      if (newlyUploaded.length > 0) {
        const nextFiles = mergeById(newlyUploaded, files);
        const nextAct: ActivityItem = {
          id: `act-${Date.now()}`,
          action: 'upload',
          title:
            newlyUploaded.length === 1
              ? `${newlyUploaded[0].name} diunggah`
              : `${newlyUploaded.length} file diunggah`,
          detail: `${bucketId} · ${stateRef.current.portalSession?.role === 'admin' ? 'Admin/Dosen' : 'Mahasiswa'}`,
          timestamp: new Date().toISOString(),
        };
        const nextActivities = [nextAct, ...activities].slice(0, 30);
        setFiles(nextFiles);
        setActivities(nextActivities);
        persistStaticState({
          buckets,
          folders,
          files: nextFiles,
          activities: nextActivities,
        });

        if (writer && !cloudSyncFailed) {
          try {
            await syncActivityToFirestore(writer, nextAct);
          } catch {
            // ignore
          }
        }
      }

      if (cloudSyncFailed && !stateRef.current.hasBackendApi) {
        showToast(
          'error',
          `${successCount} file tersimpan lokal, namun belum tersinkron ke semua link karena Firebase Email/Password belum diaktifkan di Console.`
        );
      } else {
        showToast(
          'success',
          `${successCount} file berhasil diunggah ke ${bucketId} & tersinkron real-time untuk semua pengguna.`
        );
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengunggah file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadFile = async (file: StoredFile) => {
    try {
      let blob: Blob | null = null;
      if (stateRef.current.hasBackendApi) {
        const res = await fetch(`/api/files/${file.id}/content?download=1`).catch(() => null);
        const ct = res?.headers.get('content-type') || '';
        if (res && res.ok && !ct.includes('text/html')) {
          blob = await res.blob();
        }
      }
      if (!blob) {
        blob = buildGeneratedFileBlob(file);
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengunduh file.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (stateRef.current.portalSession?.role !== 'admin') {
      showToast('error', 'Hanya Admin / Dosen yang memiliki izin menghapus bucket, folder, atau file.');
      setDeleteTarget(null);
      return;
    }
    const writer = await getActiveWriterUser();
    const authHeaders = stateRef.current.hasBackendApi ? await ensureServerBearerToken() : {};

    if (deleteTarget.kind === 'bucket') {
      const targetBucket = deleteTarget.bucket;
      const relatedFolderIds = folders.filter((f) => f.bucketId === targetBucket.id).map((f) => f.id);
      const relatedFileIds = files.filter((f) => f.bucketId === targetBucket.id).map((f) => f.id);

      if (stateRef.current.hasBackendApi) {
        const apiRes = await tryApiFetch(`/api/buckets/${targetBucket.id}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        if (apiRes.hasBackend && !apiRes.ok && apiRes.status !== 404) {
          throw new Error(apiRes.errorMsg || 'Gagal menghapus bucket.');
        }
      }

      let syncedDelete = false;
      if (writer) {
        try {
          await syncBucketDeleteToFirestore(targetBucket.id, relatedFolderIds, relatedFileIds);
          syncedDelete = true;
        } catch {
          syncedDelete = false;
        }
      }
      if (!syncedDelete) {
        recordTombstones({
          buckets: [targetBucket.id],
          folders: relatedFolderIds,
          files: relatedFileIds,
        });
      }

      const nextBuckets = buckets.filter((b) => b.id !== targetBucket.id);
      const nextFolders = folders.filter((f) => f.bucketId !== targetBucket.id);
      const nextFiles = files.filter((f) => f.bucketId !== targetBucket.id);
      setBuckets(nextBuckets);
      setFolders(nextFolders);
      setFiles(nextFiles);
      persistStaticState({
        buckets: nextBuckets,
        folders: nextFolders,
        files: nextFiles,
        activities,
      });

      if (selectedBucketId === targetBucket.id) {
        setSelectedBucketId(nextBuckets[0]?.id ?? null);
        setSelectedFolderId(null);
      }
      showToast('success', `Bucket "${targetBucket.name}" telah dihapus.`);
    } else if (deleteTarget.kind === 'folder') {
      const targetFolder = deleteTarget.folder;
      const deletedFolderIds = new Set<string>([targetFolder.id]);
      let added = true;
      while (added) {
        added = false;
        for (const fl of folders) {
          if (fl.parentId && deletedFolderIds.has(fl.parentId) && !deletedFolderIds.has(fl.id)) {
            deletedFolderIds.add(fl.id);
            added = true;
          }
        }
      }
      const deletedFileIds = files
        .filter((f) => f.folderId && deletedFolderIds.has(f.folderId))
        .map((f) => f.id);

      if (stateRef.current.hasBackendApi) {
        const apiRes = await tryApiFetch(`/api/folders/${targetFolder.id}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        if (apiRes.hasBackend && !apiRes.ok && apiRes.status !== 404) {
          throw new Error(apiRes.errorMsg || 'Gagal menghapus folder.');
        }
      }

      let syncedDelete = false;
      if (writer) {
        try {
          await syncFolderDeleteToFirestore(
            targetFolder.bucketId,
            Array.from(deletedFolderIds),
            deletedFileIds
          );
          syncedDelete = true;
        } catch {
          syncedDelete = false;
        }
      }
      if (!syncedDelete) {
        recordTombstones({
          folders: Array.from(deletedFolderIds),
          files: deletedFileIds,
        });
      }

      const nextFolders = folders.filter((f) => !deletedFolderIds.has(f.id));
      const nextFiles = files.filter((f) => !f.folderId || !deletedFolderIds.has(f.folderId));
      setFolders(nextFolders);
      setFiles(nextFiles);
      persistStaticState({
        buckets,
        folders: nextFolders,
        files: nextFiles,
        activities,
      });

      if (selectedFolderId === targetFolder.id) {
        setSelectedFolderId(targetFolder.parentId);
      }
      showToast('success', `Folder "${targetFolder.name}" telah dihapus.`);
    } else if (deleteTarget.kind === 'file') {
      const targetFile = deleteTarget.file;
      if (stateRef.current.hasBackendApi) {
        const apiRes = await tryApiFetch(`/api/files/${targetFile.id}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        if (apiRes.hasBackend && !apiRes.ok && apiRes.status !== 404) {
          throw new Error(apiRes.errorMsg || 'Gagal menghapus file.');
        }
      }

      let syncedDelete = false;
      if (writer) {
        try {
          await syncFileDeleteToFirestore(targetFile.bucketId, targetFile.id);
          syncedDelete = true;
        } catch {
          syncedDelete = false;
        }
      }
      if (!syncedDelete) {
        recordTombstones({ files: [targetFile.id] });
      }

      const nextFiles = files.filter((f) => f.id !== targetFile.id);
      const nextAct: ActivityItem = {
        id: `act-${Date.now()}`,
        action: 'delete_file',
        title: `${targetFile.name} dihapus`,
        detail: targetFile.bucketId,
        timestamp: new Date().toISOString(),
      };
      const nextActivities = [nextAct, ...activities].slice(0, 30);
      setFiles(nextFiles);
      setActivities(nextActivities);
      persistStaticState({
        buckets,
        folders,
        files: nextFiles,
        activities: nextActivities,
      });

      if (writer && syncedDelete) {
        try {
          await syncActivityToFirestore(writer, nextAct);
        } catch {
          // ignore
        }
      }
      showToast('success', `Dokumen "${targetFile.name}" telah dihapus.`);
    }
  };

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const activeBucket = buckets.find((b) => b.id === selectedBucketId) ?? buckets[0] ?? null;
  const activeFolder = folders.find((f) => f.id === selectedFolderId) ?? null;

  if (!portalSession) {
    return (
      <>
        <LoginView
          onLogin={handlePortalLogin}
          onGoogleLogin={handleGooglePortalLogin}
          loading={loginLoading}
          error={loginError}
        />

        <FirebaseDomainModal
          open={domainModalOpen}
          hostname={typeof window !== 'undefined' ? window.location.hostname : ''}
          projectId={firebaseProjectId}
          onClose={() => setDomainModalOpen(false)}
          onRetry={handleGooglePortalLogin}
        />

        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-[0_14px_34px_rgba(219,39,119,0.22)] border text-xs font-semibold transition-all ${
              toast.type === 'success'
                ? 'bg-[#FDF2F8] border-[#F472B6]/45 text-[#831843]'
                : 'bg-[#FCE7F3] border-[#EC4899] text-[#9D174D]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#DB2777] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#BE185D] shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 rounded-lg hover:bg-[#FBCFE8] text-[#9D174D] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#FCE7F3] via-[#F5E1FF] to-[#FBCFE8] relative overflow-x-clip">
      {/* Dreamy rose-pink & orchid bokeh glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 right-8 w-[460px] h-[460px] rounded-full bg-[#F472B6]/25 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-[220px] w-[440px] h-[440px] rounded-full bg-[#C084FC]/25 blur-[120px]"
      />

      <Sidebar
        activeSection={activeSection}
        selectedBucketId={selectedBucketId}
        buckets={buckets}
        files={files}
        totalBytes={totalBytes}
        mobileOpen={mobileMenuOpen}
        isAdmin={isAdmin}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={handleNavigate}
        onOpenCreateBucket={() => setCreateBucketOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <Header
          activeSection={activeSection}
          activeBucketName={activeBucket?.name ?? null}
          searchQuery={searchQuery}
          activities={activities}
          totalBuckets={buckets.length}
          totalFiles={files.length}
          totalBytes={totalBytes}
          portalSession={portalSession}
          firebaseUser={firebaseUser}
          firebaseSyncing={firebaseSyncing}
          emailAuthDisabled={emailAuthDisabled}
          firebaseProjectId={firebaseProjectId}
          onConnectFirebase={handleConnectFirebase}
          onSyncNow={handleSyncNow}
          onDisconnectFirebase={handleDisconnectFirebase}
          onLogoutPortal={handleLogoutPortal}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (q.trim() && activeSection !== 'search') {
              setActiveSection('search');
            }
          }}
          onSearchSubmit={() => setActiveSection('search')}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="space-y-6">
              <div className="h-80 rounded-3xl silk-card animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-32 rounded-3xl silk-card animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : activeSection === 'dashboard' ? (
            <DashboardView
              buckets={buckets}
              folders={folders}
              files={files}
              isAdmin={isAdmin}
              onOpenBucket={handleOpenBucket}
              onOpenAllBuckets={() => setActiveSection('buckets')}
              onOpenCreateBucket={() => setCreateBucketOpen(true)}
              onPreviewFile={setPreviewFile}
              onDownloadFile={handleDownloadFile}
            />
          ) : activeSection === 'buckets' ? (
            <BucketsView
              buckets={buckets}
              folders={folders}
              files={files}
              isAdmin={isAdmin}
              onOpenBucket={handleOpenBucket}
              onCreateBucket={() => setCreateBucketOpen(true)}
              onDeleteBucket={(bucket) => setDeleteTarget({ kind: 'bucket', bucket })}
            />
          ) : activeSection === 'files' ? (
            <FileManagerView
              buckets={buckets}
              folders={folders}
              files={files}
              selectedBucketId={selectedBucketId}
              selectedFolderId={selectedFolderId}
              uploading={uploading}
              isAdmin={isAdmin}
              onSelectBucket={(id) => setSelectedBucketId(id)}
              onSelectFolder={(id) => setSelectedFolderId(id)}
              onOpenCreateFolder={() => setCreateFolderOpen(true)}
              onDeleteBucket={(bucket) => setDeleteTarget({ kind: 'bucket', bucket })}
              onDeleteFolder={(folder) => setDeleteTarget({ kind: 'folder', folder })}
              onUploadFiles={handleUploadFiles}
              onPreviewFile={setPreviewFile}
              onDownloadFile={handleDownloadFile}
              onDeleteFile={(file) => setDeleteTarget({ kind: 'file', file })}
            />
          ) : (
            <SearchView
              query={searchQuery}
              buckets={buckets}
              folders={folders}
              files={files}
              onQueryChange={setSearchQuery}
              onPreviewFile={setPreviewFile}
              onDownloadFile={handleDownloadFile}
              onNavigateToFolder={(bucketId, folderId) => handleOpenBucket(bucketId, folderId)}
            />
          )}
        </main>
      </div>

      {/* Action Modals */}
      {isAdmin && (
        <CreateBucketModal
          open={createBucketOpen}
          onClose={() => setCreateBucketOpen(false)}
          onSubmit={handleCreateBucket}
        />
      )}

      <CreateFolderModal
        open={createFolderOpen}
        bucketName={activeBucket?.name ?? ''}
        parentFolderName={activeFolder?.name ?? null}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      {isAdmin && (
        <ConfirmDeleteModal
          open={deleteTarget !== null}
          title={
            deleteTarget?.kind === 'bucket'
              ? `Hapus Bucket "${deleteTarget.bucket.name}"?`
              : deleteTarget?.kind === 'folder'
              ? `Hapus Folder "${deleteTarget.folder.name}"?`
              : deleteTarget?.kind === 'file'
              ? `Hapus File "${deleteTarget.file.name}"?`
              : ''
          }
          description={
            deleteTarget?.kind === 'bucket'
              ? 'Semua folder dan dokumen di dalam bucket ini akan ikut terhapus secara permanen.'
              : deleteTarget?.kind === 'folder'
              ? 'Semua subfolder dan file di dalam folder ini akan dihapus.'
              : 'Dokumen yang dihapus tidak dapat dipulihkan kembali.'
          }
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      <FilePreviewModal
        file={previewFile}
        folderName={
          previewFile
            ? folders.find((f) => f.id === previewFile.folderId)?.name ?? 'Root'
            : 'Root'
        }
        onDownloadFile={handleDownloadFile}
        onClose={() => setPreviewFile(null)}
      />

      <FirebaseDomainModal
        open={domainModalOpen}
        hostname={typeof window !== 'undefined' ? window.location.hostname : ''}
        projectId={firebaseProjectId}
        onClose={() => setDomainModalOpen(false)}
        onRetry={handleConnectFirebase}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-[0_14px_34px_rgba(219,39,119,0.22)] border text-xs font-semibold transition-all ${
            toast.type === 'success'
              ? 'bg-[#FDF2F8] border-[#F472B6]/45 text-[#831843]'
              : 'bg-[#FCE7F3] border-[#EC4899] text-[#9D174D]'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#DB2777] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#BE185D] shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded-lg hover:bg-[#FBCFE8] text-[#9D174D] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
