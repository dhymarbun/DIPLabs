import { cert, getApps, initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'path';
import fs from 'fs';

const PROJECT_ID = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'ppk-praktikum-43b39';
const serviceAccountPath = path.resolve(process.cwd(), 'serviceAccountKey.json');

// Emulator config: if env vars are set, firebase-admin will auto-connect to emulator
if (process.env.FIRESTORE_EMULATOR_HOST) {
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
}
if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

function initAdmin(): void {
  if (getApps().length > 0) return;

  if (fs.existsSync(serviceAccountPath)) {
    initializeApp({
      credential: cert(JSON.parse(fs.readFileSync(serviceAccountPath, 'utf-8'))),
      projectId: PROJECT_ID,
    });
    return;
  }

  initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
}

initAdmin();

export const db = getFirestore();

export const COLLECTIONS = {
  users: 'users',
  sessions: 'sessions',
  attendance: 'attendance',
  permissionRequests: 'permissionRequests',
  laboratories: 'laboratories',
  fineInvoices: 'fineInvoices',
  paymentTransactions: 'paymentTransactions',
  notifications: 'notifications',
} as const;

export function stripUndefined<T extends object>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) result[key] = value;
  }
  return result as T;
}

export function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function attendanceDocId(sessionId: string, studentId: string): string {
  return `${sessionId}_${studentId}`;
}

export function invoiceDocId(sessionId: string, studentId: string): string {
  return `${sessionId}_${studentId}`;
}

export function orderIdFor(invoiceId: string): string {
  const shortId = invoiceId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16);
  return `DIPLABS-${shortId}-${Date.now()}`;
}
