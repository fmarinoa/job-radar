import { it } from 'node:test';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { GithubDeployStack } from '../lib/GithubDeployStack';

it('GithubDeployStack: solo los environments dev y prod asumen el rol', () => {
  const prefix = 'repo:fmarinoa@123432025/offers-api@1449555690:environment';

  Template.fromStack(
    new GithubDeployStack(new App(), 'S'),
  ).hasResourceProperties('AWS::IAM::Role', {
    AssumeRolePolicyDocument: {
      Statement: [
        Match.objectLike({
          Condition: {
            StringEquals: {
              'token.actions.githubusercontent.com:sub': [
                `${prefix}:dev`,
                `${prefix}:prod`,
              ],
            },
          },
        }),
      ],
    },
  });
});
