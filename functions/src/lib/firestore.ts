import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (getApps().length === 0) {
  initializeApp();
}

export const db = getFirestore();

export const COLLECTIONS = {
  users: 'users',
  laboratories: 'laboratories',
  assignments: 'laboratoryAssignments',
  sessions: 'sessions',
  attendance: 'attendance',
  permissionRequests: 'permissionRequests',
  fineInvoices: 'fineInvoices',
  paymentTransactions: 'paymentTransactions',
  notifications: 'notifications',
  bulkImportJobs: 'bulkImportJobs',
} as const;

export function stripUndefined<T extends Record<string, unknown>>(value: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) {
      result[key] = entry;
    }
  }
  return result as T;
}

export function attendanceDocId(sessionId: string, studentId: string): string {
  return `${sessionId}_${studentId}`;
}

export function invoiceDocId(sessionId: string, studentId: string): string {
  return `${sessionId}_${studentId}`;
}

export function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function asString(value: unknown, fallback = ''): string {
  return value === undefined || value === null ? fallback : String(value);
}
