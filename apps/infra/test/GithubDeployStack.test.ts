import { it } from 'node:test';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { GithubDeployStack } from '../lib/GithubDeployStack';

it('GithubDeployStack: solo los environments dev y prod asumen el rol', () => {
  const prefix = 'repo:owner/repo:environment';
  const stack = new GithubDeployStack(new App(), 'S', {
    roleName: 'deploy-role',
    subject: 'repo:owner/repo',
    issuer: 'token.actions.githubusercontent.com',
  });

  Template.fromStack(stack).hasResourceProperties('AWS::IAM::Role', {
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
