import { db, COLLECTIONS, invoiceDocId, attendanceDocId } from '../lib/firestore';
import { computeTiming, nowIso } from '../lib/time';

export async function processAttendanceCreation(sessionId: string, studentId: string): Promise<void> {
  const attendanceRef = db.collection(COLLECTIONS.attendance).doc(attendanceDocId(sessionId, studentId));
  const attendanceSnap = await attendanceRef.get();

  if (!attendanceSnap.exists) return;

  const attendanceData = attendanceSnap.data() as Record<string, unknown>;
  if (String(attendanceData.status || '') === 'excused') return;

  const sessionRef = db.collection(COLLECTIONS.sessions).doc(sessionId);
  const sessionSnap = await sessionRef.get();
  if (!sessionSnap.exists) return;

  const session = sessionSnap.data() as Record<string, unknown>;
  const labId = String(attendanceData.labId || session.laboratoryId || session.labId || '');
  const labRef = labId ? db.collection(COLLECTIONS.laboratories).doc(labId) : null;

  let graceMinutes = 0;
  let feeAmount = 0;
  if (labRef) {
    const labSnap = await labRef.get();
    if (labSnap.exists) {
      const lab = labSnap.data() as Record<string, unknown>;
      graceMinutes = typeof lab.lateGraceMinutes === 'number' ? lab.lateGraceMinutes : Number(lab.lateGraceMinutes || 0);
      feeAmount = typeof lab.lateFeeAmount === 'number' ? lab.lateFeeAmount : Number(lab.lateFeeAmount || 0);
    }
  }

  const timing = computeTiming(
    String(attendanceData.checkedInAt || attendanceData.timestamp || nowIso()),
    {
      date: String(session.date || ''),
      startTime: String(session.startTime || ''),
      openedAt: session.openedAt ? String(session.openedAt) : undefined,
    },
    graceMinutes
  );

  if (!timing) return;

  const updateData: Record<string, unknown> = {
    status: String(attendanceData.status || 'present'),
    timing: timing.timing,
    lateMinutes: timing.lateMinutes,
  };

  if (timing.timing === 'late' && feeAmount > 0) {
    const invoiceId = invoiceDocId(sessionId, studentId);
    const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(invoiceId);
    const invoiceSnap = await invoiceRef.get();

    const now = nowIso();
    if (!invoiceSnap.exists) {
      await invoiceRef.set({
        studentId,
        studentName: String(attendanceData.studentName || ''),
        sessionId,
        attendanceKey: attendanceDocId(sessionId, studentId),
        amount: feeAmount,
        currency: 'IDR',
        reason: 'late',
        lateMinutes: timing.lateMinutes,
        status: 'unpaid',
        createdAt: now,
      });
    }

    updateData.fineInvoiceId = invoiceId;
  }

  await attendanceRef.update(updateData);
}

export async function processPermissionApproval(sessionId: string, studentId: string): Promise<void> {
  const attendanceRef = db.collection(COLLECTIONS.attendance).doc(attendanceDocId(sessionId, studentId));
  const invoiceRef = db.collection(COLLECTIONS.fineInvoices).doc(invoiceDocId(sessionId, studentId));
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
        studentName: '',
        checkedInAt: now,
        status: 'excused',
      });
    }

    if (invoiceSnap.exists) {
      const invoice = invoiceSnap.data() as Record<string, unknown>;
      if (String(invoice.status || '') !== 'paid' && String(invoice.status || '') !== 'waived') {
        transaction.update(invoiceRef, { status: 'waived', waivedAt: now });
      }
    }
  });
}