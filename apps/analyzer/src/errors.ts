import { defineErrors } from '@fmarinoa/error-catalog';

// statusCode no es HTTP aqui: es el codigo semantico mas cercano (el analyzer no responde requests).
export const errors = defineErrors({
  ConfigError: { statusCode: 500, message: 'Invalid config' },
  TokenError: { statusCode: 500, message: 'Token unavailable' },
  OffersApiError: { statusCode: 502, message: 'Offers API failed' },
  ModelError: { statusCode: 502, message: 'Model returned no analysis' },
  EventPublishError: { statusCode: 502, message: 'Event publish failed' },
  InvalidAnalysisError: { statusCode: 422, message: 'Invalid analysis' },
  AnalysisRunError: { statusCode: 500, message: 'Analysis run failed' },
});

export const {
  ConfigError,
  TokenError,
  OffersApiError,
  ModelError,
  EventPublishError,
  InvalidAnalysisError,
  AnalysisRunError,
} = errors;
