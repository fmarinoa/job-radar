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

export const suffix = environmentNameMap.get(environment);
