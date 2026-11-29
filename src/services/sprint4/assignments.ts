import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase/config';
import type { LaboratoryAssignment } from '../../types/sprint4';

export const ASSIGNMENTS_COLLECTION = 'laboratoryAssignments';

export type AssignmentInput = {
  laboratoryId: string;
  userId: string;
  role: 'praktikan' | 'asprak';
  source?: 'single' | 'bulk';
  status?: 'pending' | 'accepted' | 'rejected';
  userName?: string;
};

export function assignmentDocId(
  laboratoryId: string,
  userId: string,
  role: 'praktikan' | 'asprak'
): string {
  return `${laboratoryId}_${userId}_${role}`;
}

function mapAssignment(id: string, data: Record<string, unknown>): LaboratoryAssignment {
  const role = data.role === 'asprak' ? 'asprak' : 'praktikan';
  const status =
    data.status === 'accepted' || data.status === 'rejected' ? data.status : 'pending';
  const source = data.source === 'bulk' ? 'bulk' : 'single';
  return {
    id,
    laboratoryId: String(data.laboratoryId ?? ''),
    userId: String(data.userId ?? ''),
    role,
    status,
    source,
    createdAt: String(data.createdAt ?? ''),
    updatedAt: String(data.updatedAt ?? ''),
  };
}

export async function createAssignment(
  input: AssignmentInput
): Promise<LaboratoryAssignment> {
  if (!input.laboratoryId?.trim()) throw new Error('Laboratorium wajib dipilih.');
  if (!input.userId?.trim()) throw new Error('Pengguna wajib dipilih.');

  const id = assignmentDocId(input.laboratoryId, input.userId, input.role);
  const now = new Date().toISOString();
  const payload = {
    laboratoryId: input.laboratoryId,
    userId: input.userId,
    role: input.role,
    status: input.status ?? 'accepted',
    source: input.source ?? 'single',
    userName: input.userName,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, ASSIGNMENTS_COLLECTION, id), payload, { merge: true });
  return {
    id,
    laboratoryId: input.laboratoryId,
    userId: input.userId,
    role: input.role,
    status: payload.status as LaboratoryAssignment['status'],
    source: payload.source as LaboratoryAssignment['source'],
    createdAt: now,
    updatedAt: now,
  };
}

export type BulkAssignmentResult = {
  created: number;
  skipped: number;
  ids: string[];
};

export async function createAssignmentsBulk(
  inputs: AssignmentInput[]
): Promise<BulkAssignmentResult> {
  let created = 0;
  let skipped = 0;
  const ids: string[] = [];

  for (const input of inputs) {
    const id = assignmentDocId(input.laboratoryId, input.userId, input.role);
    const existing = await getDoc(doc(db, ASSIGNMENTS_COLLECTION, id));
    if (existing.exists()) {
      skipped += 1;
      ids.push(id);
      continue;
    }
    await createAssignment({ ...input, source: input.source ?? 'bulk' });
    created += 1;
    ids.push(id);
  }

  return { created, skipped, ids };
}

export async function updateAssignmentStatus(
  assignmentId: string,
  status: LaboratoryAssignment['status']
): Promise<void> {
  await updateDoc(doc(db, ASSIGNMENTS_COLLECTION, assignmentId), {
    status,
    updatedAt: new Date().toISOString(),
  });
}

// Moves a praktikan/asprak to another laboratory without touching schedules.
// The document id embeds the laboratory, so we create the new document first
// (deterministic id) and then remove the old one to stay idempotent.
export async function moveAssignment(
  assignmentId: string,
  newLaboratoryId: string
): Promise<string> {
  const ref = doc(db, ASSIGNMENTS_COLLECTION, assignmentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Data penugasan tidak ditemukan.');
  }
  const current = mapAssignment(snap.id, snap.data());
  if (current.laboratoryId === newLaboratoryId) return assignmentId;

  const newId = assignmentDocId(newLaboratoryId, current.userId, current.role);
  const now = new Date().toISOString();
  await setDoc(
    doc(db, ASSIGNMENTS_COLLECTION, newId),
    {
      laboratoryId: newLaboratoryId,
      userId: current.userId,
      role: current.role,
      status: current.status,
      source: current.source,
      createdAt: current.createdAt || now,
      updatedAt: now,
    },
    { merge: true }
  );
  await deleteDoc(ref);
  return newId;
}

export function subscribeAssignmentsForUser(
  userId: string,
  onData: (assignments: LaboratoryAssignment[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, ASSIGNMENTS_COLLECTION),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapAssignment(docSnap.id, docSnap.data())));
    },
    (error) => onError?.(error)
  );
}

export function subscribeAllAssignments(
  onData: (assignments: LaboratoryAssignment[]) => void,
  onError?: (error: Error) => void
): () => void {
  return onSnapshot(
    collection(db, ASSIGNMENTS_COLLECTION),
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapAssignment(docSnap.id, docSnap.data())));
    },
    (error) => onError?.(error)
  );
}

export function subscribeAssignmentsForLaboratory(
  laboratoryId: string,
  onData: (assignments: LaboratoryAssignment[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, ASSIGNMENTS_COLLECTION),
    where('laboratoryId', '==', laboratoryId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapAssignment(docSnap.id, docSnap.data())));
    },
    (error) => onError?.(error)
  );
}
