import admin from 'firebase-admin';
import { env } from './env';

function init(): admin.app.App {
  if (admin.apps.length) return admin.app();

  // Emulator doesn't need real credentials
  if (env.FIRESTORE_EMULATOR_HOST) {
    return admin.initializeApp({ projectId: env.FIREBASE_PROJECT_ID });
  }

  if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    throw new Error('FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are required');
  }

  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
}

const app = init();

export const firestore = app.firestore();
firestore.settings({ ignoreUndefinedProperties: true });

export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;
