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
import { apiRequest, ApiError, getApiBaseUrl } from '../services/sprint4/apiClient';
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
  backendUnavailable: boolean;
  webhookUnavailable: boolean;
  startPayment: (invoiceId: string) => Promise<CreatePaymentResponse>;
  pollStatus: (transactionId: string) => Promise<PaymentTransaction>;
  refresh: () => void;
  checkBackendHealth: () => Promise<void>;
};

const BillingContext = createContext<BillingContextValue | undefined>(undefined);

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const { authUser } = useAuth();
  const [myInvoices, setMyInvoices] = useState<FineInvoice[]>([]);
  const [myTransactions, setMyTransactions] = useState<PaymentTransaction[]>([]);
  const [invoiceLoading, setInvoiceLoading] = useState<boolean>(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState<boolean>(false);
  const [webhookUnavailable, setWebhookUnavailable] = useState<boolean>(false);
  const [reloadToken, setReloadToken] = useState<number>(0);

  useEffect(() => {
    if (!authUser) {
      setMyInvoices([]);
      setMyTransactions([]);
      setInvoiceLoading(false);
      setInvoiceError(null);
      setBackendUnavailable(false);
      setWebhookUnavailable(false);
      return;
    }

    setInvoiceLoading(true);
    setInvoiceError(null);
    setBackendUnavailable(false);
    setWebhookUnavailable(false);

    const onError = (error: Error) => {
      setInvoiceError(error.message || 'Gagal memuat data tagihan.');
    };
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

  const checkBackendHealth = useCallback(async () => {
    const baseUrl = getApiBaseUrl();
    if (!baseUrl) {
      setBackendUnavailable(true);
      setWebhookUnavailable(true);
      return;
    }

    try {
      const response = await fetch(`${baseUrl}/api/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        setBackendUnavailable(true);
      } else {
        setBackendUnavailable(false);
      }
    } catch {
      setBackendUnavailable(true);
    }
  }, []);

  const startPayment = useCallback(
    async (invoiceId: string): Promise<CreatePaymentResponse> => {
      try {
        const result = await createPayment(invoiceId);
        return result;
      } catch (error) {
        if (error instanceof ApiError && error.code === 'not-configured') {
          setBackendUnavailable(true);
          setWebhookUnavailable(true);
        }
        throw error;
      }
    },
    []
  );

  const pollStatus = useCallback(
    async (transactionId: string): Promise<PaymentTransaction> => {
      try {
        const result = await pollPaymentStatus(transactionId, {
          maxAttempts: 1,
        });
        if (result.status === 'pending') {
          setWebhookUnavailable(true);
        } else {
          setWebhookUnavailable(false);
        }
        return result;
      } catch (error) {
        if (error instanceof ApiError && error.code === 'not-configured') {
          setBackendUnavailable(true);
          setWebhookUnavailable(true);
        }
        throw error;
      }
    },
    []
  );

  const refresh = useCallback(() => setReloadToken((value) => value + 1), []);

  const value = useMemo<BillingContextValue>(
    () => ({
      myInvoices,
      myTransactions,
      invoiceLoading,
      invoiceError,
      backendUnavailable,
      webhookUnavailable,
      startPayment,
      pollStatus,
      refresh,
      checkBackendHealth,
    }),
    [
      myInvoices,
      myTransactions,
      invoiceLoading,
      invoiceError,
      backendUnavailable,
      webhookUnavailable,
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
