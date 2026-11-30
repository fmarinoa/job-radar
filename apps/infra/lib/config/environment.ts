// Valida ENVIRONMENT al importarse (y carga su .env): falla en el synth, no en runtime.
import { existsSync } from 'node:fs';

const Environments = {
  DEV: 'dev',
  PROD: 'prod',
} as const;
type Environment = (typeof Environments)[keyof typeof Environments];
const isValidEnvironment = (environment?: string): environment is Environment =>
  Object.values(Environments).includes(environment as Environment);
const environmentNameMap: Map<Environment, string> = new Map([
  [Environments.DEV, 'Dev'],
  [Environments.PROD, 'Prod'],
]);

const rawEnvironment = process.env.ENVIRONMENT;
if (!isValidEnvironment(rawEnvironment)) {
  throw new Error(
    `ENVIRONMENT must be: ${Object.values(Environments).join(', ')}, got '${rawEnvironment}'`,
  );
}

export const environment: Environment = rawEnvironment;

// Local: apps/infra/.env.<environment> (gitignored). Lo ya exportado en el shell/CI tiene prioridad.
const envFile = new URL(`../../.env.${environment}`, import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const suffix = environmentNameMap.get(environment);
