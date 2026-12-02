import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../firebase/config';
import type { Laboratory } from '../../types/sprint4';

export const LABORATORIES_COLLECTION = 'laboratories';

export type LaboratoryInput = Omit<Laboratory, 'id' | 'createdAt' | 'updatedAt'>;

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asString(value: unknown, fallback = ''): string {
  return value === undefined || value === null ? fallback : String(value);
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

export function mapLaboratory(id: string, data: Record<string, unknown>): Laboratory {
  return {
    id,
    name: asString(data.name),
    courseId: asString(data.courseId),
    courseName: asString(data.courseName),
    location: data.location ? asString(data.location) : undefined,
    room: data.room ? asString(data.room) : undefined,
    latitude: asNumber(data.latitude),
    longitude: asNumber(data.longitude),
    radiusMeters: asNumber(data.radiusMeters),
    lateGraceMinutes: asNumber(data.lateGraceMinutes),
    lateFeeAmount: asNumber(data.lateFeeAmount),
    managedByAslabIds: asStringArray(data.managedByAslabIds),
    asprakIds: asStringArray(data.asprakIds),
    participantIds: asStringArray(data.participantIds),
    createdAt: asString(data.createdAt, new Date().toISOString()),
    updatedAt: asString(data.updatedAt, new Date().toISOString()),
  };
}

export function validateLaboratoryInput(input: LaboratoryInput): string[] {
  const errors: string[] = [];
  if (!input.name?.trim()) errors.push('Nama laboratorium wajib diisi.');
  if (!input.courseId?.trim()) errors.push('ID mata kuliah wajib diisi.');
  if (!input.courseName?.trim()) errors.push('Nama mata kuliah wajib diisi.');
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    errors.push('Latitude harus berupa angka antara -90 dan 90.');
  }
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    errors.push('Longitude harus berupa angka antara -180 dan 180.');
  }
  if (!Number.isFinite(input.radiusMeters) || input.radiusMeters <= 0) {
    errors.push('Radius presensi harus lebih dari 0 meter.');
  }
  if (!Number.isFinite(input.lateGraceMinutes) || input.lateGraceMinutes < 0) {
    errors.push('Grace period tidak boleh negatif.');
  }
  if (!Number.isFinite(input.lateFeeAmount) || input.lateFeeAmount < 0) {
    errors.push('Nominal denda tidak boleh negatif.');
  }
  return errors;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const clean: Partial<T> = {};
  for (const key of Object.keys(obj) as (keyof T)[]) {
    if (obj[key] !== undefined) {
      clean[key] = obj[key];
    }
  }
  return clean;
}

export async function createLaboratory(input: LaboratoryInput): Promise<string> {
  const errors = validateLaboratoryInput(input);
  if (errors.length > 0) {
    throw new Error(errors[0]);
  }
  const now = new Date().toISOString();
  const ref = await addDoc(
    collection(db, LABORATORIES_COLLECTION),
    stripUndefined({
      ...input,
      name: input.name.trim(),
      courseId: input.courseId.trim(),
      courseName: input.courseName.trim(),
      createdAt: now,
      updatedAt: now,
    })
  );
  return ref.id;
}

export async function updateLaboratory(
  laboratoryId: string,
  data: Partial<LaboratoryInput>
): Promise<void> {
  const ref = doc(db, LABORATORIES_COLLECTION, laboratoryId);
  await updateDoc(
    ref,
    stripUndefined({
      ...data,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function deleteLaboratory(laboratoryId: string): Promise<void> {
  await deleteDoc(doc(db, LABORATORIES_COLLECTION, laboratoryId));
}

export async function fetchLaboratoryById(
  laboratoryId: string
): Promise<Laboratory | null> {
  const snap = await getDoc(doc(db, LABORATORIES_COLLECTION, laboratoryId));
  if (!snap.exists()) return null;
  return mapLaboratory(snap.id, snap.data());
}

export function subscribeLaboratories(
  onData: (laboratories: Laboratory[]) => void,
  onError?: (error: Error) => void
): () => void {
  return onSnapshot(
    collection(db, LABORATORIES_COLLECTION),
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapLaboratory(docSnap.id, docSnap.data())));
    },
    (error) => onError?.(error)
  );
}
