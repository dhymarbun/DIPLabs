import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import { classifyPermissionReason } from '../services/ai';
import {
  createPermissionDoc,
  updatePermissionReviewDoc,
} from '../services/firestore';
import {
  sendPushNotificationToUsers,
  createNotificationPayload,
} from '../services/notifications';
import {
  AIClassification,
  PermissionContextValue,
  PermissionRequest,
  PermissionStatus,
} from '../types/attendance';
import { useAuth } from './AuthContext';
import { isStaffRole } from '../services/sprint4/role';
import { apiRequest } from '../services/sprint4/apiClient';

const PermissionContext = createContext<PermissionContextValue | undefined>(
  undefined
);

export function PermissionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { authUser } = useAuth();
  const [permissions, setPermissions] = useState<PermissionRequest[]>([]);
  const [permissionsLoading, setPermissionsLoading] = useState<boolean>(false);
  const [permissionsError, setPermissionsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !authUser) {
      setPermissions([]);
      setPermissionsLoading(false);
      return;
    }

    setPermissionsLoading(true);
    setPermissionsError(null);
    // Prevent permission requests from a previous account flashing on screen.
    setPermissions([]);

    const baseCollection = collection(db, 'permissionRequests');
    const q = isStaffRole(authUser.role)
      ? query(baseCollection, where('assistantId', '==', authUser.uid))
      : query(baseCollection, where('studentId', '==', authUser.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: PermissionRequest[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const status: PermissionStatus =
            d.status === 'approved' || d.status === 'rejected'
              ? d.status
              : 'pending';
          return {
            id: docSnap.id,
            sessionId: String(d.sessionId ?? ''),
            assistantId: d.assistantId ? String(d.assistantId) : undefined,
            studentId: String(d.studentId ?? ''),
            studentName: String(d.studentName ?? ''),
            reason: String(d.reason ?? ''),
            aiCategory: d.aiCategory ? String(d.aiCategory) : undefined,
            aiConfidence:
              typeof d.aiConfidence === 'number' ? d.aiConfidence : undefined,
            status,
            createdAt: String(d.createdAt ?? ''),
            reviewedAt: d.reviewedAt ? String(d.reviewedAt) : undefined,
            reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
            reviewerNote: d.reviewerNote ? String(d.reviewerNote) : undefined,
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setPermissions(list);
        setPermissionsLoading(false);
      },
      (err) => {
        setPermissionsError(
          err.message || 'Gagal memuat data pengajuan izin dari Firestore.'
        );
        setPermissionsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [authUser]);

  const myPermissions = useMemo(() => {
    if (!authUser) return [];
    return permissions.filter((p) => p.studentId === authUser.uid);
  }, [permissions, authUser]);

  const pendingPermissions = useMemo(() => {
    return permissions.filter((p) => p.status === 'pending');
  }, [permissions]);

  const submitPermission = useCallback(
    async (
      sessionId: string,
      reason: string
    ): Promise<{
      ok: boolean;
      error?: string;
      aiClassification?: AIClassification;
    }> => {
      const trimmedReason = reason.trim();
      if (!sessionId) {
        return { ok: false, error: 'Pilih sesi praktikum terlebih dahulu.' };
      }
      if (!trimmedReason) {
        return { ok: false, error: 'Alasan izin wajib diisi.' };
      }
      if (!authUser) {
        return {
          ok: false,
          error: 'Anda harus login terlebih dahulu untuk mengajukan izin.',
        };
      }

      const existingActive = permissions.find(
        (p) =>
          p.sessionId === sessionId &&
          p.studentId === authUser.uid &&
          p.status !== 'rejected'
      );
      if (existingActive) {
        return {
          ok: false,
          error:
            existingActive.status === 'approved'
              ? 'Pengajuan izin Anda untuk sesi ini sudah disetujui.'
              : 'Anda sudah memiliki pengajuan izin yang sedang menunggu untuk sesi ini.',
        };
      }

      let aiResult: AIClassification = { category: 'tidak_diketahui' };
      try {
        aiResult = await classifyPermissionReason(trimmedReason);
      } catch {
        aiResult = { category: 'tidak_diketahui' };
      }

      const newRequest: Omit<PermissionRequest, 'id'> = {
        sessionId,
        assistantId: undefined,
        studentId: authUser.uid,
        studentName: authUser.name,
        reason: trimmedReason,
        aiCategory: aiResult.category,
        aiConfidence: aiResult.confidence,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      try {
        if (isFirebaseConfigured) {
          const session = await getDoc(doc(db, 'sessions', sessionId));
          if (!session.exists()) {
            return { ok: false, error: 'Sesi tidak ditemukan.' };
          }
          const sessionData = session.data();
          const sessionStatus = sessionData?.status;
          if (sessionStatus !== 'open') {
            return { ok: false, error: 'Pengajuan izin hanya dapat dilakukan saat sesi dibuka.' };
          }
          const assistantId = sessionData?.assistantId;
          if (typeof assistantId !== 'string' || !assistantId) {
            return { ok: false, error: 'Sesi belum memiliki asisten penanggung jawab.' };
          }
          await createPermissionDoc({ ...newRequest, assistantId });
        } else {
          setPermissions((prev) => [
            { ...newRequest, id: `perm-${Date.now()}` },
            ...prev,
          ]);
        }
        return {
          ok: true,
          aiClassification: aiResult,
        };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan pengajuan izin ke Firestore.',
          aiClassification: aiResult,
        };
      }
    },
    [authUser, permissions]
  );

  const reviewPermission = useCallback(
    async (
      requestId: string,
      decision: 'approved' | 'rejected',
      note?: string
    ) => {
      const reviewer = authUser?.name ?? authUser?.uid ?? 'Asisten';
      if (isFirebaseConfigured && authUser) {
        await updatePermissionReviewDoc(requestId, decision, reviewer, note);
        const request = permissions.find((p) => p.id === requestId);
        if (request) {
          // Call server to create/mark excused absence when approved
          if (decision === 'approved') {
            try {
              await apiRequest(
                '/api/permissions/process-approval',
                {
                  method: 'POST',
                  body: { sessionId: request.sessionId, studentId: request.studentId },
                }
              );
            } catch (e) {
              console.error('[permissions/process-approval] server error:', e);
            }
          }
          sendPushNotificationToUsers(
            [request.studentId],
            createNotificationPayload('permission_reviewed', {
              permissionId: requestId,
              sessionId: request.sessionId,
              decision,
              studentId: request.studentId,
            })
          );
        }
      } else {
        setPermissions((prev) =>
          prev.map((p) =>
            p.id === requestId
              ? {
                  ...p,
                  status: decision,
                  reviewedAt: new Date().toISOString(),
                  reviewedBy: reviewer,
                  reviewerNote: note,
                }
              : p
          )
        );
      }
    },
    [authUser, permissions]
  );

  const value = useMemo<PermissionContextValue>(
    () => ({
      myPermissions,
      pendingPermissions,
      allPermissions: permissions,
      permissionsLoading,
      permissionsError,
      submitPermission,
      reviewPermission,
    }),
    [
      myPermissions,
      pendingPermissions,
      permissions,
      permissionsLoading,
      permissionsError,
      submitPermission,
      reviewPermission,
    ]
  );

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermissions(): PermissionContextValue {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionProvider');
  }
  return context;
}
