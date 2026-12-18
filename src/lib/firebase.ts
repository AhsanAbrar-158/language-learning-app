import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import config from '../../firebase-applet-config.json';

const firebaseApp = initializeApp(config);

export const db = getFirestore(firebaseApp, config.firestoreDatabaseId);
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = config.projectId;
export const FIRESTORE_DATABASE_ID = config.firestoreDatabaseId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  err: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const current = auth.currentUser;
  const payload: FirestoreErrorInfo = {
    error: err instanceof Error ? err.message : String(err),
    operationType,
    path,
    authInfo: {
      userId: current?.uid ?? null,
      email: current?.email ?? null,
      emailVerified: current?.emailVerified ?? null,
      isAnonymous: current?.isAnonymous ?? null,
      tenantId: current?.tenantId ?? null,
      providerInfo: (current?.providerData ?? []).map((item) => ({
        providerId: item.providerId,
        email: item.email,
      })),
    },
  };
  const serialized = JSON.stringify(payload);
  console.error('Firestore operation failed:', serialized);
  throw new Error(serialized);
}

let connectionChecked = false;

export async function verifyFirestoreConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('client is offline')) {
      console.error('Firestore appears offline; verify Firebase configuration.');
    }
  }
}

void verifyFirestoreConnection();
