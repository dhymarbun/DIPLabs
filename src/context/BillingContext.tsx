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
  subscribeAllInvoices,
  subscribeInvoicesForStudent,
} from '../services/sprint4/invoices';
import {
  createPayment,
  pollPaymentStatus,
  subscribeTransactionsForStudent,
} from '../services/sprint4/payments';
import type {
  CreatePaymentResponse,
  FineInvoice,
  PaymentTransaction,
} from '../types/sprint4';

export type BillingContextValue = {
  myInvoices: FineInvoice[];
  myTransactions: PaymentTransaction[];
  invoiceLoading: boolean;
  invoiceError: string | null;
  startPayment: (invoiceId: string) => Promise<CreatePaymentResponse>;
  pollStatus: (transactionId: string) => Promise<PaymentTransaction>;
  refresh: () => void;
};

const BillingContext = createContext<BillingContextValue | undefined>(undefined);

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const { authUser } = useAuth();
  const [myInvoices, setMyInvoices] = useState<FineInvoice[]>([]);
  const [myTransactions, setMyTransactions] = useState<PaymentTransaction[]>([]);
  const [invoiceLoading, setInvoiceLoading] = useState<boolean>(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  useEffect(() => {
    if (!authUser) {
      setMyInvoices([]);
      setMyTransactions([]);
      setInvoiceLoading(false);
      setInvoiceError(null);
      return;
    }

    setInvoiceLoading(true);
    setInvoiceError(null);

    const onError = (error: Error) =>
      setInvoiceError(error.message || 'Gagal memuat data tagihan.');
    const onInvoices = (list: FineInvoice[]) => {
      setMyInvoices(list);
      setInvoiceLoading(false);
    };

    const unsubInvoices = isAslab(authUser.role)
      ? subscribeAllInvoices(onInvoices, (error) => {
          onError(error);
          setInvoiceLoading(false);
        })
      : subscribeInvoicesForStudent(authUser.uid, onInvoices, (error) => {
          onError(error);
          setInvoiceLoading(false);
        });

    const unsubTransactions = subscribeTransactionsForStudent(
      authUser.uid,
      (list) => setMyTransactions(list),
      onError
    );

    return () => {
      unsubInvoices();
      unsubTransactions();
    };
  }, [authUser, reloadToken]);

  const startPayment = useCallback(
    (invoiceId: string) => createPayment(invoiceId),
    []
  );

  const pollStatus = useCallback(
    (transactionId: string) => pollPaymentStatus(transactionId),
    []
  );

  const refresh = useCallback(() => setReloadToken((value) => value + 1), []);

  const value = useMemo<BillingContextValue>(
    () => ({
      myInvoices,
      myTransactions,
      invoiceLoading,
      invoiceError,
      startPayment,
      pollStatus,
      refresh,
    }),
    [
      myInvoices,
      myTransactions,
      invoiceLoading,
      invoiceError,
      startPayment,
      pollStatus,
      refresh,
    ]
  );

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

export function useBilling(): BillingContextValue {
  const context = useContext(BillingContext);
  if (!context) {
    throw new Error('useBilling must be used within a BillingProvider');
  }
  return context;
}
