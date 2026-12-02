// Sprint 4 frozen contracts (PERTEMUAN 4).
// Field names, statuses, and endpoints in this file must not change without an
// explicit written contract change from both agents.

export type Sprint4Role = 'praktikan' | 'asprak' | 'aslab';

export type Laboratory = {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  location?: string;
  room?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  lateGraceMinutes: number;
  lateFeeAmount: number;
  managedByAslabIds: string[];
  asprakIds: string[];
  participantIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type LaboratoryAssignment = {
  id: string;
  laboratoryId: string;
  userId: string;
  role: 'praktikan' | 'asprak';
  status: 'pending' | 'accepted' | 'rejected';
  source: 'single' | 'bulk';
  createdAt: string;
  updatedAt: string;
};

export type AttendanceTiming = 'on-time' | 'late';

export type FineInvoiceStatus =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'waived';

export type PaymentStatus = 'pending' | 'success' | 'failed';

export type FineInvoice = {
  id: string;
  studentId: string;
  sessionId: string;
  attendanceKey: string;
  amount: number;
  currency: 'IDR';
  reason: 'late';
  lateMinutes: number;
  status: FineInvoiceStatus;
  createdAt: string;
  dueAt?: string;
  paidAt?: string;
  latestTransactionId?: string;
};

export type PaymentTransaction = {
  id: string;
  invoiceId: string;
  studentId: string;
  provider: 'midtrans';
  environment: 'sandbox';
  orderId: string;
  amount: number;
  status: PaymentStatus;
  transactionTime?: string;
  verifiedAt?: string;
  failureReason?: string;
};

export type AttendanceDocStatus = 'present' | 'excused';

// Client -> backend DTOs (frozen HTTP contract).
export type CreatePaymentRequest = {
  invoiceId: string;
};

export type CreatePaymentResponse = {
  transactionId: string;
  orderId: string;
  redirectUrl?: string;
  token?: string;
  status: 'pending';
};

export type BulkImportType = 'laboratory' | 'praktikan' | 'asprak';

export type BulkImportRowStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'completed';

export type BulkImportRow = {
  rowNumber: number;
  raw: Record<string, string>;
  normalized: Record<string, string>;
  status: BulkImportRowStatus;
  errors: string[];
};

export type BulkImportResult = {
  jobId: string;
  type: BulkImportType;
  committed: number;
  rejected: number;
  rows: BulkImportRow[];
};

export type BulkImportJobStatus = 'draft' | 'committed' | 'partial' | 'failed';

export type BulkImportJob = {
  id: string;
  type: BulkImportType;
  uploaderId: string;
  laboratoryId?: string;
  status: BulkImportJobStatus;
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  createdAt: string;
  updatedAt: string;
};

// One documented timezone for session, grace-period, and payment timestamps.
export const APP_TIMEZONE = 'Asia/Jakarta' as const;

export const ATTENDANCE_DOC_STATUS: readonly AttendanceDocStatus[] = [
  'present',
  'excused',
];

export const CURRENCY_IDR = 'IDR' as const;
