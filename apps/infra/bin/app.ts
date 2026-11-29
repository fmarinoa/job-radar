import { App } from 'aws-cdk-lib';

import { LambdaWebStack } from '../lib/LambdaWebStack';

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

const environment = process.env.ENVIRONMENT;
if (!isValidEnvironment(environment)) {
  throw new Error(
    `ENVIRONMENT must be: ${Object.values(Environments).join(', ')}, got '${environment}'`,
  );
}

const suffix = environmentNameMap.get(environment);

new LambdaWebStack(new App(), `LambdaWebStack${suffix}`, {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region:
      process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-2',
  },
  functionName: `OffersLambda${suffix}`,
  offersTableName: `Offers${suffix}`,
  endpointName: environment,
});
