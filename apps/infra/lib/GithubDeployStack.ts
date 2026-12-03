import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import {
  OpenIdConnectPrincipal,
  OpenIdConnectProvider,
  PolicyStatement,
  Role,
} from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

interface GithubDeployStackProps extends StackProps {
  readonly roleName: string;
  readonly subject: string;
  readonly issuer: string;
}

// Rol OIDC que asume GitHub Actions. Se despliega a mano: CI no administra su propio rol.
export class GithubDeployStack extends Stack {
  constructor(scope: Construct, id: string, props: GithubDeployStackProps) {
    super(scope, id, props);

    // El provider OIDC es único por cuenta y ya existe: solo se referencia.
    const provider = OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      this,
      'GithubProvider',
      this.formatArn({
        service: 'iam',
        region: '',
        resource: 'oidc-provider',
        resourceName: props.issuer,
      }),
    );

    const role = new Role(this, 'DeployRole', {
      roleName: props.roleName,
      assumedBy: new OpenIdConnectPrincipal(provider, {
        StringEquals: {
          [`${props.issuer}:aud`]: 'sts.amazonaws.com',
          [`${props.issuer}:sub`]: ['dev', 'prod'].map(
            (environment) => `${props.subject}:environment:${environment}`,
          ),
        },
      }),
    });

    role.addToPolicy(
      new PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: [
          this.formatArn({
            service: 'iam',
            region: '',
            resource: 'role',
            resourceName: 'cdk-*',
          }),
        ],
      }),
    );

    new CfnOutput(this, 'DeployRoleArn', { value: role.roleArn });
  }
}
