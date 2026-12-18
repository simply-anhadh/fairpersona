import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

/**
 * Connect to Firebase with the Admin SDK. This works on the free Spark plan.
 * serviceAccountJson is the key file from Firebase console > Project
 * settings > Service accounts. With the emulators running, a project id is
 * enough.
 */
export function connectFirebase({ serviceAccountJson, projectId }: { serviceAccountJson?: string; projectId?: string }) {
  initializeApp(serviceAccountJson ? { credential: cert(JSON.parse(serviceAccountJson)) } : { projectId });
  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return { db, auth: getAuth() };
}
