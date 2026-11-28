export const { AWS_LAMBDA_HTTP_ENDPOINT, PROVIDER_DB, OFFERS_TABLE_NAME } =
  process.env;

export const IS_DYNALITE_ENABLED =
  PROVIDER_DB === 'dynamo' &&
  process.env.START_DYNALITE?.toLowerCase() === 'true';
export const DYNALITE_PORT = IS_DYNALITE_ENABLED ? 4567 : undefined;
export const DYNALITE_ENDPOINT = IS_DYNALITE_ENABLED
  ? `http://localhost:${DYNALITE_PORT}`
  : undefined;
