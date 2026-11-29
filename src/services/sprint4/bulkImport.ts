import { addDoc, collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { db } from '../../firebase/config';
import type {
  BulkImportJob,
  BulkImportJobStatus,
  BulkImportResult,
  BulkImportRow,
  BulkImportType,
  Laboratory,
} from '../../types/sprint4';
import { createAssignment } from './assignments';

export const BULK_IMPORT_JOBS_COLLECTION = 'bulkImportJobs';

export const BULK_TEMPLATES: Record<BulkImportType, string[]> = {
  laboratory: [
    'name',
    'courseId',
    'courseName',
    'room',
    'location',
    'latitude',
    'longitude',
    'radiusMeters',
    'lateGraceMinutes',
    'lateFeeAmount',
  ],
  praktikan: ['laboratoryId', 'userId', 'userName'],
  asprak: ['laboratoryId', 'userId', 'userName'],
};

function mapJobStatus(value: unknown): BulkImportJobStatus {
  if (value === 'committed' || value === 'partial' || value === 'failed') return value;
  return 'draft';
}

function mapBulkJob(id: string, data: Record<string, unknown>): BulkImportJob {
  const type = data.type;
  return {
    id,
    type: type === 'laboratory' || type === 'asprak' ? type : 'praktikan',
    uploaderId: String(data.uploaderId ?? ''),
    laboratoryId: data.laboratoryId ? String(data.laboratoryId) : undefined,
    status: mapJobStatus(data.status),
    totalRows: Number(data.totalRows ?? 0),
    acceptedRows: Number(data.acceptedRows ?? 0),
    rejectedRows: Number(data.rejectedRows ?? 0),
    createdAt: String(data.createdAt ?? ''),
    updatedAt: String(data.updatedAt ?? ''),
  };
}

export function subscribeBulkImportJobs(
  uploaderId: string,
  onData: (jobs: BulkImportJob[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, BULK_IMPORT_JOBS_COLLECTION),
    where('uploaderId', '==', uploaderId)
  );
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map((docSnap) => mapBulkJob(docSnap.id, docSnap.data()))),
    (error) => onError?.(error)
  );
}

export function generateTemplateCsv(type: BulkImportType): string {
  const header = BULK_TEMPLATES[type].join(',');
  const example: Record<BulkImportType, string[]> = {
    laboratory: [
      'Laboratorium Dasar 2',
      'IF-201',
      'Praktikum Algoritma',
      'Lab Dasar 2',
      'Gedung A Lantai 2',
      '-6.9731',
      '107.6302',
      '50',
      '15',
      '25000',
    ],
    praktikan: ['LAB_ID', 'STUDENT_UID', 'Nama Praktikan'],
    asprak: ['LAB_ID', 'ASPRAK_UID', 'Nama Asprak'],
  };
  return `${header}\n${example[type].join(',')}\n`;
}

// Minimal RFC4180-ish CSV parser (no external dependency on the client).
export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;

  const text = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.length > 0));
}

function toRecord(headers: string[], cells: string[]): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((header, index) => {
    record[header] = cells[index] ?? '';
  });
  return record;
}

function isPositiveNumber(value: string): boolean {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

function isNonNegativeNumber(value: string): boolean {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0;
}

export function validateRow(
  type: BulkImportType,
  raw: Record<string, string>,
  rowNumber: number
): BulkImportRow {
  const errors: string[] = [];
  const normalized: Record<string, string> = {};

  if (type === 'laboratory') {
    normalized.name = raw.name?.trim() ?? '';
    normalized.courseId = raw.courseId?.trim() ?? '';
    normalized.courseName = raw.courseName?.trim() ?? '';
    normalized.room = raw.room?.trim() ?? '';
    normalized.location = raw.location?.trim() ?? '';
    normalized.latitude = raw.latitude?.trim() ?? '';
    normalized.longitude = raw.longitude?.trim() ?? '';
    normalized.radiusMeters = raw.radiusMeters?.trim() ?? '';
    normalized.lateGraceMinutes = raw.lateGraceMinutes?.trim() ?? '0';
    normalized.lateFeeAmount = raw.lateFeeAmount?.trim() ?? '0';

    if (!normalized.name) errors.push('Nama laboratorium kosong.');
    if (!normalized.courseId) errors.push('courseId kosong.');
    if (!normalized.courseName) errors.push('courseName kosong.');
    if (!Number.isFinite(Number(normalized.latitude))) errors.push('latitude tidak valid.');
    if (!Number.isFinite(Number(normalized.longitude))) errors.push('longitude tidak valid.');
    if (!isPositiveNumber(normalized.radiusMeters)) errors.push('radiusMeters harus > 0.');
    if (!isNonNegativeNumber(normalized.lateGraceMinutes)) {
      errors.push('lateGraceMinutes tidak boleh negatif.');
    }
    if (!isNonNegativeNumber(normalized.lateFeeAmount)) {
      errors.push('lateFeeAmount tidak boleh negatif.');
    }
  } else {
    normalized.laboratoryId = raw.laboratoryId?.trim() ?? '';
    normalized.userId = raw.userId?.trim() ?? '';
    normalized.userName = raw.userName?.trim() ?? '';
    if (!normalized.laboratoryId) errors.push('laboratoryId kosong.');
    if (!normalized.userId) errors.push('userId kosong.');
  }

  return {
    rowNumber,
    raw,
    normalized,
    status: errors.length > 0 ? 'rejected' : 'pending',
    errors,
  };
}

export function parseAndValidate(
  type: BulkImportType,
  content: string
): BulkImportRow[] {
  const table = parseCsv(content);
  if (table.length < 2) return [];
  const headers = table[0];
  return table.slice(1).map((cells, index) =>
    validateRow(type, toRecord(headers, cells), index + 2)
  );
}

export type CommitOptions = {
  uploaderId: string;
  laboratoryId?: string;
};

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function commitLaboratoryRow(
  row: BulkImportRow,
  options: CommitOptions
): Promise<string> {
  const n = row.normalized;
  const now = new Date().toISOString();
  const id = `${slug(n.courseId)}_${slug(n.name)}`;
  const payload: Omit<Laboratory, 'id'> = {
    name: n.name,
    courseId: n.courseId,
    courseName: n.courseName,
    location: n.location || undefined,
    room: n.room || undefined,
    latitude: Number(n.latitude),
    longitude: Number(n.longitude),
    radiusMeters: Number(n.radiusMeters),
    lateGraceMinutes: Number(n.lateGraceMinutes),
    lateFeeAmount: Number(n.lateFeeAmount),
    managedByAslabIds: options.uploaderId ? [options.uploaderId] : [],
    asprakIds: [],
    participantIds: [],
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'laboratories', id), payload, { merge: true });
  return id;
}

// Commits already-validated rows idempotently (deterministic ids), then writes
// an audit job to bulkImportJobs. Re-running on rejected rows will not duplicate
// accepted records.
export async function commitRows(
  type: BulkImportType,
  rows: BulkImportRow[],
  options: CommitOptions
): Promise<BulkImportResult> {
  const committedRows: BulkImportRow[] = [];
  let committed = 0;
  let rejected = 0;

  for (const row of rows) {
    if (row.errors.length > 0 || row.status === 'rejected') {
      rejected += 1;
      committedRows.push({ ...row, status: 'rejected' });
      continue;
    }
    try {
      if (type === 'laboratory') {
        await commitLaboratoryRow(row, options);
      } else {
        await createAssignment({
          laboratoryId: row.normalized.laboratoryId,
          userId: row.normalized.userId,
          role: type === 'asprak' ? 'asprak' : 'praktikan',
          source: 'bulk',
          userName: row.normalized.userName || undefined,
        });
      }
      committed += 1;
      committedRows.push({ ...row, status: 'completed' });
    } catch (error) {
      rejected += 1;
      committedRows.push({
        ...row,
        status: 'rejected',
        errors: [...row.errors, error instanceof Error ? error.message : 'Gagal menyimpan baris.'],
      });
    }
  }

  const now = new Date().toISOString();
  const jobRef = await addDoc(collection(db, BULK_IMPORT_JOBS_COLLECTION), {
    type,
    uploaderId: options.uploaderId,
    laboratoryId: options.laboratoryId,
    status: rejected === 0 ? 'committed' : committed === 0 ? 'failed' : 'partial',
    totalRows: rows.length,
    acceptedRows: committed,
    rejectedRows: rejected,
    createdAt: now,
    updatedAt: now,
  });

  return {
    jobId: jobRef.id,
    type,
    committed,
    rejected,
    rows: committedRows,
  };
}
