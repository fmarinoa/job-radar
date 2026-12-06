import { defineErrors } from '@fmarinoa/error-catalog';

// statusCode no es HTTP aqui: es el codigo semantico mas cercano (el mailer no responde requests).
export const errors = defineErrors({
  ConfigError: { statusCode: 500, message: 'Invalid config' },
  InvalidEventError: { statusCode: 400, message: 'Invalid event' },
  AnalysisSourceError: { statusCode: 502, message: 'Analysis source failed' },
  MailError: { statusCode: 502, message: 'Mail send failed' },
});

export const {
  ConfigError,
  InvalidEventError,
  AnalysisSourceError,
  MailError,
} = errors;
