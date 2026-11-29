import { App } from 'aws-cdk-lib';

import { LambdaWebStack } from '../lib/lambda-web-stack';

const app = new App();

new LambdaWebStack(app, 'LambdaWebStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region:
      process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-2',
  },
  functionName: process.env.FUNCTION_NAME ?? 'hello-api-dev',
  offersTableName: process.env.OFFERS_TABLE_NAME ?? 'Offers',
});
