import { z } from 'zod';

import { ConfigError } from './errors';

const schema = z.object({
  MAIL_FROM: z.string().min(1),
  MAIL_TO: z.string().min(1),
});

export interface Config {
  mailFrom: string;
  mailTo: string;
}

// Se llama al invocar (no al importar) para que los tests inyecten el entorno.
export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw ConfigError.fromIssues('Invalid mailer config', parsed.error.issues);
  }
  const e = parsed.data;
  return {
    mailFrom: e.MAIL_FROM,
    mailTo: e.MAIL_TO,
  };
}
