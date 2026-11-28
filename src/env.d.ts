declare global {
  namespace NodeJS {
    interface ProcessEnv {
      AWS_LAMBDA_HTTP_ENDPOINT: string;
      PROVIDER_DB: 'file' | 'dynamo';
      OFFERS_TABLE_NAME: string;
      START_DYNALITE?: 'true' | 'false';
    }
  }
}

export {};
