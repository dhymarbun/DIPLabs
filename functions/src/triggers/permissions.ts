import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import {
  COLLECTIONS,
  asString,
  attendanceDocId,
  db,
  invoiceDocId,
} from '../lib/firestore';
import { nowIso } from '../lib/time';

// Approved permission marks the absence as `excused` (never `present`) and
// waives any already-created late-fee invoice for that session.
export const onPermissionReviewed = onDocumentUpdated(
  'permissionRequests/{requestId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;
    if (asString(before.status) === 'approved') return;
    if (asString(after.status) !== 'approved') return;

    const sessionId = asString(after.sessionId);
    const studentId = asString(after.studentId);
    if (!sessionId || !studentId) return;

    const attendanceRef = db
      .collection(COLLECTIONS.attendance)
      .doc(attendanceDocId(sessionId, studentId));
    const invoiceRef = db
      .collection(COLLECTIONS.fineInvoices)
      .doc(invoiceDocId(sessionId, studentId));
    const now = nowIso();

    await db.runTransaction(async (transaction) => {
      const attendanceSnap = await transaction.get(attendanceRef);
      const invoiceSnap = await transaction.get(invoiceRef);

      if (attendanceSnap.exists) {
        transaction.update(attendanceRef, { status: 'excused' });
      } else {
        transaction.set(attendanceRef, {
          sessionId,
          studentId,
          studentName: asString(after.studentName),
          checkedInAt: now,
          status: 'excused',
        });
      }

      if (invoiceSnap.exists) {
        const invoice = invoiceSnap.data() as Record<string, unknown>;
        const status = asString(invoice.status);
        if (status !== 'paid' && status !== 'waived') {
          transaction.update(invoiceRef, { status: 'waived', waivedAt: now });
        }
      }
    });
  }
);
