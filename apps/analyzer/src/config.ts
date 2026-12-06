import { z } from 'zod';

import { ConfigError } from './errors';

const schema = z.object({
  OFFERS_API_URL: z.string().min(1),
  API_TOKEN_PARAM: z.string().min(1),
  OFFER_ANALYSIS_TABLE: z.string().min(1),
  MODEL_ID: z
    .string()
    .min(1)
    .default('us.anthropic.claude-haiku-4-5-20251001-v1:0'),
  MATCH_THRESHOLD: z.coerce.number().int().min(0).max(100).default(70),
  LOOKBACK_DAYS: z.coerce.number().int().min(0).default(7),
});

export interface Config {
  offersApiUrl: string;
  apiTokenParam: string;
  offerAnalysisTable: string;
  modelId: string;
  matchThreshold: number;
  lookbackDays: number;
}

// Se llama al invocar (no al importar) para que los tests inyecten el entorno.
export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw ConfigError.fromIssues(
      'Invalid analyzer config',
      parsed.error.issues,
    );
  }
  const e = parsed.data;
  return {
    offersApiUrl: e.OFFERS_API_URL,
    apiTokenParam: e.API_TOKEN_PARAM,
    offerAnalysisTable: e.OFFER_ANALYSIS_TABLE,
    modelId: e.MODEL_ID,
    matchThreshold: e.MATCH_THRESHOLD,
    lookbackDays: e.LOOKBACK_DAYS,
  };
}
