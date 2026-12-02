import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { isAslab } from '../services/sprint4/role';
import {
  createLaboratory as createLaboratoryDoc,
  deleteLaboratory as deleteLaboratoryDoc,
  subscribeLaboratories,
  updateLaboratory as updateLaboratoryDoc,
  type LaboratoryInput,
} from '../services/sprint4/laboratories';
import {
  createAssignment,
  createAssignmentsBulk,
  moveAssignment as moveAssignmentDoc,
  subscribeAllAssignments,
  subscribeAssignmentsForUser,
  type BulkAssignmentResult,
} from '../services/sprint4/assignments';
import {
  commitRows,
  subscribeBulkImportJobs,
} from '../services/sprint4/bulkImport';
import type {
  BulkImportJob,
  BulkImportResult,
  BulkImportRow,
  BulkImportType,
  Laboratory,
  LaboratoryAssignment,
} from '../types/sprint4';

export type AssignUser = {
  userId: string;
  userName?: string;
};

export type LaboratoryManagementContextValue = {
  laboratories: Laboratory[];
  assignments: LaboratoryAssignment[];
  bulkJobs: BulkImportJob[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
  addLaboratory: (input: LaboratoryInput) => Promise<string>;
  updateLaboratory: (
    laboratoryId: string,
    data: Partial<LaboratoryInput>
  ) => Promise<void>;
  deleteLaboratory: (laboratoryId: string) => Promise<void>;
  assignPraktikan: (
    laboratoryId: string,
    user: AssignUser
  ) => Promise<void>;
  assignAsprak: (laboratoryId: string, user: AssignUser) => Promise<void>;
  assignPraktikanBulk: (
    laboratoryId: string,
    users: AssignUser[]
  ) => Promise<BulkAssignmentResult>;
  assignAsprakBulk: (
    laboratoryId: string,
    users: AssignUser[]
  ) => Promise<BulkAssignmentResult>;
  moveAssignment: (
    assignmentId: string,
    newLaboratoryId: string
  ) => Promise<string>;
  retryRejectedRows: (
    type: BulkImportType,
    rows: BulkImportRow[]
  ) => Promise<BulkImportResult>;
};

const LaboratoryManagementContext = createContext<
  LaboratoryManagementContextValue | undefined
>(undefined);

export function LaboratoryManagementProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { authUser } = useAuth();
  const [laboratories, setLaboratories] = useState<Laboratory[]>([]);
  const [assignments, setAssignments] = useState<LaboratoryAssignment[]>([]);
  const [bulkJobs, setBulkJobs] = useState<BulkImportJob[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  useEffect(() => {
    if (!authUser) {
      setLaboratories([]);
      setAssignments([]);
      setBulkJobs([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const aslab = isAslab(authUser.role);
    const onError = (err: Error) =>
      setError(err.message || 'Gagal memuat data laboratorium.');

    const unsubLaboratories = subscribeLaboratories(
      (list) => {
        setLaboratories(list);
        setLoading(false);
      },
      (err) => {
        onError(err);
        setLoading(false);
      }
    );

    const unsubAssignments = aslab
      ? subscribeAllAssignments((list) => setAssignments(list), onError)
      : subscribeAssignmentsForUser(
          authUser.uid,
          (list) => setAssignments(list),
          onError
        );

    let unsubJobs: (() => void) | null = null;
    if (aslab) {
      unsubJobs = subscribeBulkImportJobs(authUser.uid, (list) => setBulkJobs(list), onError);
    }

    return () => {
      unsubLaboratories();
      unsubAssignments();
      unsubJobs?.();
    };
  }, [authUser, reloadToken]);

  const addLaboratory = useCallback(
    (input: LaboratoryInput) => createLaboratoryDoc(input),
    []
  );

  const updateLaboratory = useCallback(
    (laboratoryId: string, data: Partial<LaboratoryInput>) =>
      updateLaboratoryDoc(laboratoryId, data),
    []
  );

  const deleteLaboratory = useCallback(
    (laboratoryId: string) => deleteLaboratoryDoc(laboratoryId),
    []
  );

  const assignPraktikan = useCallback(
    async (laboratoryId: string, user: AssignUser) => {
      await createAssignment({
        laboratoryId,
        userId: user.userId,
        role: 'praktikan',
        source: 'single',
        userName: user.userName,
      });
    },
    []
  );

  const assignAsprak = useCallback(
    async (laboratoryId: string, user: AssignUser) => {
      await createAssignment({
        laboratoryId,
        userId: user.userId,
        role: 'asprak',
        source: 'single',
        userName: user.userName,
      });
    },
    []
  );

  const assignPraktikanBulk = useCallback(
    (laboratoryId: string, users: AssignUser[]) =>
      createAssignmentsBulk(
        users.map((user) => ({
          laboratoryId,
          userId: user.userId,
          role: 'praktikan' as const,
          source: 'bulk' as const,
          userName: user.userName,
        }))
      ),
    []
  );

  const assignAsprakBulk = useCallback(
    (laboratoryId: string, users: AssignUser[]) =>
      createAssignmentsBulk(
        users.map((user) => ({
          laboratoryId,
          userId: user.userId,
          role: 'asprak' as const,
          source: 'bulk' as const,
          userName: user.userName,
        }))
      ),
    []
  );

  const moveAssignment = useCallback(
    (assignmentId: string, newLaboratoryId: string) =>
      moveAssignmentDoc(assignmentId, newLaboratoryId),
    []
  );

  const retryRejectedRows = useCallback(
    (type: BulkImportType, rows: BulkImportRow[]) => {
      if (!authUser) {
        return Promise.reject(new Error('Anda harus masuk untuk mengulang impor.'));
      }
      return commitRows(type, rows, { uploaderId: authUser.uid });
    },
    [authUser]
  );

  const refresh = useCallback(() => setReloadToken((value) => value + 1), []);

  const value = useMemo<LaboratoryManagementContextValue>(
    () => ({
      laboratories,
      assignments,
      bulkJobs,
      loading,
      error,
      refresh,
      addLaboratory,
      updateLaboratory,
      deleteLaboratory,
      assignPraktikan,
      assignAsprak,
      assignPraktikanBulk,
      assignAsprakBulk,
      moveAssignment,
      retryRejectedRows,
    }),
    [
      laboratories,
      assignments,
      bulkJobs,
      loading,
      error,
      refresh,
      addLaboratory,
      updateLaboratory,
      deleteLaboratory,
      assignPraktikan,
      assignAsprak,
      assignPraktikanBulk,
      assignAsprakBulk,
      moveAssignment,
      retryRejectedRows,
    ]
  );

  return (
    <LaboratoryManagementContext.Provider value={value}>
      {children}
    </LaboratoryManagementContext.Provider>
  );
}

export function useLaboratoryManagement(): LaboratoryManagementContextValue {
  const context = useContext(LaboratoryManagementContext);
  if (!context) {
    throw new Error(
      'useLaboratoryManagement must be used within a LaboratoryManagementProvider'
    );
  }
  return context;
}
