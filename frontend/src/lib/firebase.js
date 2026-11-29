import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import {
  isValidDocId,
  sanitizeFieldBriefPayload,
  sanitizeIncidentPayload,
  clampString,
  USER_ROLES,
} from './firestoreValidation';

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

const hasValidConfig = Boolean(
  firebaseConfig?.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig?.firestoreDatabaseId &&
    firebaseConfig.firestoreDatabaseId !== 'remixed-firestore-database-id'
);

const app = hasValidConfig
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const db = app
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : null;
export const auth = app ? getAuth(app) : null;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isFirebaseReady() {
  return Boolean(app && db && auth);
}

export async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export function handleFirestoreError(error, operationType, path) {
  const user = auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGooglePopup() {
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }
  const credential = await signInWithPopup(auth, googleProvider);
  const idToken = await credential.user.getIdToken();
  return { user: credential.user, idToken };
}

export async function signOutFirebase() {
  if (!auth) return;
  await signOut(auth);
}

export async function upsertUserProfileInFirestore(fbUser, preferredRole = 'viewer') {
  if (!db || !fbUser?.uid || !fbUser?.email) return;
  const uid = fbUser.uid;
  if (!isValidDocId(uid)) return;
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);
  const role = USER_ROLES.includes(preferredRole) ? preferredRole : 'viewer';

  try {
    const existingSnap = await getDocFromServer(docRef);
    const displayName = clampString(fbUser.displayName || fbUser.email.split('@')[0], 120, 'Coordinator');
    const email = clampString(fbUser.email, 254, 'unknown@example.com');

    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        uid,
        email,
        displayName,
        role: fbUser.email === 'jamesckear226@gmail.com' ? 'admin' : role === 'admin' ? 'viewer' : 'viewer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncIncidentToFirestore(incident) {
  const user = auth?.currentUser;
  if (!db || !user?.uid || !user.emailVerified) return;
  const docId = `inc_${Math.max(1, Math.trunc(Number(incident?.id || Date.now())))}`;
  if (!isValidDocId(docId)) return;
  const path = `incidents/${docId}`;
  try {
    const payload = sanitizeIncidentPayload(incident, user.uid);
    const docRef = doc(db, 'incidents', docId);
    const snap = await getDocFromServer(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        status: payload.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveFieldBriefToFirestore(brief) {
  const user = auth?.currentUser;
  if (!db || !user?.uid || !user.emailVerified) {
    throw new Error('Sign in with Google to save Field Intelligence briefs to Firestore.');
  }
  const docId = `brief_${Date.now()}`;
  const path = `field_briefs/${docId}`;
  try {
    const payload = sanitizeFieldBriefPayload(brief, user.uid);
    await setDoc(doc(db, 'field_briefs', docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeFieldBriefs(uid, onData, onErrorCallback) {
  if (!db || !uid || !isValidDocId(uid)) return () => {};
  const q = query(collection(db, 'field_briefs'), where('ownerUid', '==', uid), limit(15));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'field_briefs');
      } catch (wrapped) {
        onErrorCallback?.(wrapped);
      }
    }
  );
}
