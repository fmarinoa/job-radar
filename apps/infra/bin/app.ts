import { App } from 'aws-cdk-lib';

import { clients, environment, suffix } from '../lib/config';
import { LambdaWebStack } from '../lib/LambdaWebStack';

new LambdaWebStack(new App(), `LambdaWebStack${suffix}`, {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region:
      process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-2',
  },
  functionName: `OffersLambda${suffix}`,
  offersTableName: `Offers${suffix}`,
  endpointName: environment,
  apiClients: JSON.stringify(clients),
});
