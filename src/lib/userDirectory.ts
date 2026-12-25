import type {User} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';

export type UserRole = 'user' | 'admin';
export type UserAccountStatus = 'active' | 'suspended';

export interface CloudUserRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  status: UserAccountStatus;
  storagePreference?: 'local' | 'server';
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export type AdminAuditAction =
  | 'promote_admin'
  | 'demote_admin'
  | 'suspend_user'
  | 'activate_user'
  | 'delete_user';

export interface AdminAuditRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: AdminAuditAction;
  targetUid: string;
  targetEmail: string;
  createdAt: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function isoFromFirestore(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

function parseUserDoc(id: string, data: Record<string, unknown>): CloudUserRecord {
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'کاربر آرامش'),
    email: String(data.email || ''),
    photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : undefined,
    role: data.role === 'admin' ? 'admin' : 'user',
    status: data.status === 'suspended' ? 'suspended' : 'active',
    storagePreference: data.storagePreference === 'server' ? 'server' : 'local',
    createdAt: isoFromFirestore(data.createdAt),
    updatedAt: isoFromFirestore(data.updatedAt),
    lastLoginAt: isoFromFirestore(data.lastLoginAt),
  };
}

function createAuditDocId(): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `aud_${Date.now()}_${random}`;
}

export function isBootstrapAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL);
}

export async function checkUserIsAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (isBootstrapAdminEmail(user.email, user.emailVerified)) {
    return true;
  }
  if (!VALID_ID_REGEX.test(user.uid)) return false;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

export async function fetchCloudUserProfile(uid: string): Promise<CloudUserRecord | null> {
  if (!VALID_ID_REGEX.test(uid)) return null;
  const userPath = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return parseUserDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function syncSignedInUser(
  user: User,
  storagePreference: 'local' | 'server' = 'local',
): Promise<CloudUserRecord> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const email = clampString(user.email || '', 160);
  const displayName = clampString(
    user.displayName || email.split('@')[0] || 'کاربر آرامش',
    80,
  );
  const safePhoto = user.photoURL ? clampString(user.photoURL, 500) : '';
  const bootstrap = isBootstrapAdminEmail(email, user.emailVerified);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        role: bootstrap ? 'admin' : 'user',
        status: 'active',
        storagePreference,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };
      if (safePhoto) {
        payload.photoURL = safePhoto;
      }
      await setDoc(ref, payload);
      const fresh = await getDoc(ref);
      return parseUserDoc(fresh.id, (fresh.data() || payload) as Record<string, unknown>);
    }

    const existing = parseUserDoc(existingSnap.id, existingSnap.data() as Record<string, unknown>);
    if (existing.status === 'suspended') {
      return existing;
    }

    const updatePayload: Record<string, unknown> = {
      displayName: existing.displayName || displayName,
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safePhoto && existing.photoURL !== safePhoto) {
      updatePayload.photoURL = safePhoto;
    }
    await updateDoc(ref, updatePayload);
    return {
      ...existing,
      displayName: String(updatePayload.displayName),
      photoURL: safePhoto || existing.photoURL,
      lastLoginAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateOwnCloudProfile(
  uid: string,
  patch: {displayName?: string; storagePreference?: 'local' | 'server'},
): Promise<void> {
  if (!VALID_ID_REGEX.test(uid)) return;
  const userPath = `users/${uid}`;
  const payload: Record<string, unknown> = {updatedAt: serverTimestamp()};
  if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
    payload.displayName = clampString(patch.displayName, 80);
  }
  if (patch.storagePreference === 'local' || patch.storagePreference === 'server') {
    payload.storagePreference = patch.storagePreference;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function listAllCloudUsers(): Promise<CloudUserRecord[]> {
  const usersPath = 'users';
  try {
    const q = query(collection(db, usersPath), orderBy('lastLoginAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseUserDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, usersPath);
  }
}

export async function listAdminAuditLogs(): Promise<AdminAuditRecord[]> {
  const auditPath = 'admin_audit';
  try {
    const q = query(collection(db, auditPath), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        actorUid: String(data.actorUid || ''),
        actorEmail: String(data.actorEmail || ''),
        action: String(data.action || 'promote_admin') as AdminAuditAction,
        targetUid: String(data.targetUid || ''),
        targetEmail: String(data.targetEmail || ''),
        createdAt: isoFromFirestore(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, auditPath);
  }
}

export async function promoteUserToAdmin(
  target: CloudUserRecord,
  actor: {uid: string; email: string},
): Promise<void> {
  const batchPath = `users/${target.uid}+admins/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      role: 'admin',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admins', target.uid), {
      uid: target.uid,
      email: clampString(target.email, 160),
      grantedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_audit', createAuditDocId()), {
      actorUid: actor.uid,
      actorEmail: clampString(actor.email, 160),
      action: 'promote_admin',
      targetUid: target.uid,
      targetEmail: clampString(target.email, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, batchPath);
  }
}

export async function demoteUserFromAdmin(
  target: CloudUserRecord,
  actor: {uid: string; email: string},
): Promise<void> {
  const batchPath = `users/${target.uid}+admins/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      role: 'user',
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'admins', target.uid));
    batch.set(doc(db, 'admin_audit', createAuditDocId()), {
      actorUid: actor.uid,
      actorEmail: clampString(actor.email, 160),
      action: 'demote_admin',
      targetUid: target.uid,
      targetEmail: clampString(target.email, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, batchPath);
  }
}

export async function setCloudUserStatus(
  target: CloudUserRecord,
  status: UserAccountStatus,
  actor: {uid: string; email: string},
): Promise<void> {
  const batchPath = `users/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      status,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_audit', createAuditDocId()), {
      actorUid: actor.uid,
      actorEmail: clampString(actor.email, 160),
      action: status === 'suspended' ? 'suspend_user' : 'activate_user',
      targetUid: target.uid,
      targetEmail: clampString(target.email, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, batchPath);
  }
}

export async function adminUpdateUserDisplayName(
  targetUid: string,
  displayName: string,
): Promise<void> {
  const cleanName = clampString(displayName, 80);
  if (!cleanName) return;
  const userPath = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function deleteCloudUserRecord(
  target: CloudUserRecord,
  actor: {uid: string; email: string},
): Promise<void> {
  const batchPath = `users/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', target.uid));
    if (target.role === 'admin') {
      batch.delete(doc(db, 'admins', target.uid));
    }
    batch.set(doc(db, 'admin_audit', createAuditDocId()), {
      actorUid: actor.uid,
      actorEmail: clampString(actor.email, 160),
      action: 'delete_user',
      targetUid: target.uid,
      targetEmail: clampString(target.email, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, batchPath);
  }
}
