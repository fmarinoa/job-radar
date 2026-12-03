import { App } from 'aws-cdk-lib';

import { GithubDeployStack } from '../lib/GithubDeployStack';

// App aparte: así `cdk deploy` de CI sigue viendo un solo stack.
new GithubDeployStack(new App(), 'OffersGithubDeployStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'us-east-2',
  },
  roleName: 'offers-api-github-actions',
  subject: 'repo:fmarinoa@123432025/offers-api@1449555690',
  issuer: 'token.actions.githubusercontent.com',
});
