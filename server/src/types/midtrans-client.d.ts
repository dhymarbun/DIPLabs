declare module 'midtrans-client' {
  export type MidtransConfig = {
    isProduction: boolean;
    serverKey: string;
    clientKey: string;
  };

  export type ChargeResponse = {
    token?: string;
    redirect_url?: string;
    [key: string]: unknown;
  };

  export class Snap {
    constructor(config: MidtransConfig);
    createTransaction(transaction: {
      transaction_details: { order_id: string; gross_amount: number };
      item_details?: Array<{ id: string; price: number; quantity: number; name: string }>;
      customer_details?: Record<string, unknown>;
    }): Promise<ChargeResponse>;
  }

  export class CoreApi {
    constructor(config: MidtransConfig);
    status(orderId: string): Promise<Record<string, unknown>>;
  }
}