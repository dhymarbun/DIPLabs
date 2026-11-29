declare module 'midtrans-client' {
  export type MidtransConfig = {
    isProduction: boolean;
    serverKey: string;
    clientKey: string;
  };

  export type SnapTransactionResult = {
    token: string;
    redirect_url: string;
  };

  export class Snap {
    constructor(config: MidtransConfig);
    createTransaction(parameter: Record<string, unknown>): Promise<SnapTransactionResult>;
  }

  export class CoreApi {
    constructor(config: MidtransConfig);
    charge(parameter: Record<string, unknown>): Promise<Record<string, unknown>>;
  }

  const midtransClient: {
    Snap: typeof Snap;
    CoreApi: typeof CoreApi;
  };
  export default midtransClient;
}
