import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import {
  COLLECTIONS,
  asNumber,
  asString,
  attendanceDocId,
  db,
  invoiceDocId,
} from '../lib/firestore';
import { computeTiming, nowIso } from '../lib/time';
import { sendPushToUsers } from '../lib/notifications';

function formatIdr(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

async function resolveLaboratory(
  session: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const labId = asString(session.laboratoryId) || asString(session.labId);
  if (labId) {
    const labSnap = await db.collection(COLLECTIONS.laboratories).doc(labId).get();
    if (labSnap.exists) return labSnap.data() as Record<string, unknown>;
  }
  const room = asString(session.room);
  if (room) {
    const byRoom = await db
      .collection(COLLECTIONS.laboratories)
      .where('room', '==', room)
      .limit(1)
      .get();
    if (!byRoom.empty) return byRoom.docs[0].data() as Record<string, unknown>;
  }
  return null;
}

// Server-authoritative timing + late-fee invoice creation for a new attendance.
export const onAttendanceCreated = onDocumentCreated(
  'attendance/{attendanceId}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const data = snap.data();
    if (asString(data.status) === 'excused') return;

    const sessionId = asString(data.sessionId);
    const studentId = asString(data.studentId);
    if (!sessionId || !studentId) return;

    const sessionSnap = await db.collection(COLLECTIONS.sessions).doc(sessionId).get();
    if (!sessionSnap.exists) return;
    const session = sessionSnap.data() as Record<string, unknown>;

    const laboratory = await resolveLaboratory(session);
    const graceMinutes = asNumber(laboratory?.lateGraceMinutes, 0);
    const feeAmount = asNumber(laboratory?.lateFeeAmount, 0);

    const timing = computeTiming(
      asString(data.checkedInAt),
      {
        date: asString(session.date),
        startTime: asString(session.startTime),
      },
      graceMinutes
    );
    if (!timing) return;

    await snap.ref.update({
      status: asString(data.status, 'present') || 'present',
      timing: timing.timing,
      lateMinutes: timing.lateMinutes,
    });

    if (timing.timing !== 'late' || feeAmount <= 0) return;

    const invoiceId = invoiceDocId(sessionId, studentId);
    const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(invoiceId);
    const now = nowIso();
    let created = false;

    await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(invoiceRef);
      if (existing.exists) return;
      transaction.set(invoiceRef, {
        studentId,
        studentName: asString(data.studentName),
        sessionId,
        attendanceKey: attendanceDocId(sessionId, studentId),
        amount: feeAmount,
        currency: 'IDR',
        reason: 'late',
        lateMinutes: timing.lateMinutes,
        status: 'unpaid',
        createdAt: now,
      });
      created = true;
    });

    await snap.ref.update({ fineInvoiceId: invoiceId });

    if (created) {
      await sendPushToUsers(
        [studentId],
        'Denda Keterlambatan Baru',
        `Anda memiliki denda ${formatIdr(feeAmount)} untuk sesi praktikum.`,
        {
          type: 'invoice_created',
          sessionId,
          invoiceId,
          studentId,
          amount: feeAmount,
        }
      );
    }
  }
);
