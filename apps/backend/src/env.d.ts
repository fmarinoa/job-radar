declare global {
  namespace NodeJS {
    interface ProcessEnv {
      AWS_LAMBDA_HTTP_ENDPOINT: string;
      PROVIDER_DB: 'file' | 'dynamo';
      OFFERS_TABLE_NAME: string;
      /** JSON `[{"name":"<app>","hash":"sha256:<hex>","expirationDate":<epoch millis>}]`, una entrada por app. */
      API_CLIENTS: string;
    }
  }
}

export {};
