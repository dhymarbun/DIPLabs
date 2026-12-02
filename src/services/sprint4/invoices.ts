import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase/config';
import type { FineInvoice, FineInvoiceStatus } from '../../types/sprint4';

export const INVOICES_COLLECTION = 'fineInvoices';

function mapInvoiceStatus(value: unknown): FineInvoiceStatus {
  if (
    value === 'unpaid' ||
    value === 'pending' ||
    value === 'paid' ||
    value === 'failed' ||
    value === 'waived'
  ) {
    return value;
  }
  return 'unpaid';
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function mapInvoice(id: string, data: Record<string, unknown>): FineInvoice {
  return {
    id,
    studentId: String(data.studentId ?? ''),
    sessionId: String(data.sessionId ?? ''),
    attendanceKey: String(data.attendanceKey ?? ''),
    amount: asNumber(data.amount),
    currency: 'IDR',
    reason: 'late',
    lateMinutes: asNumber(data.lateMinutes),
    status: mapInvoiceStatus(data.status),
    createdAt: String(data.createdAt ?? ''),
    dueAt: data.dueAt ? String(data.dueAt) : undefined,
    paidAt: data.paidAt ? String(data.paidAt) : undefined,
    latestTransactionId: data.latestTransactionId
      ? String(data.latestTransactionId)
      : undefined,
  };
}

export async function fetchInvoice(invoiceId: string): Promise<FineInvoice | null> {
  const snap = await getDoc(doc(db, INVOICES_COLLECTION, invoiceId));
  if (!snap.exists()) return null;
  return mapInvoice(snap.id, snap.data());
}

export function subscribeInvoicesForStudent(
  studentId: string,
  onData: (invoices: FineInvoice[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, INVOICES_COLLECTION),
    where('studentId', '==', studentId),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map((docSnap) => mapInvoice(docSnap.id, docSnap.data()))),
    (error) => onError?.(error)
  );
}

export function subscribeAllInvoices(
  onData: (invoices: FineInvoice[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(collection(db, INVOICES_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map((docSnap) => mapInvoice(docSnap.id, docSnap.data()))),
    (error) => onError?.(error)
  );
}
