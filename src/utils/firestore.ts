import type { Timestamp } from 'firebase-admin/firestore';

export const toIso = (ts: Timestamp | null | undefined): string | null =>
  ts ? ts.toDate().toISOString() : null;
