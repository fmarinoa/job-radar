import { join } from 'node:path';
import { Duration, Stack } from 'aws-cdk-lib';
import type * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import type * as logs from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

export interface AnalyzerFunctionProps {
  readonly functionName: string;
  readonly offersApiUrl: string;
  readonly apiTokenParam: string;
  readonly table: dynamodb.ITable;
  readonly logGroup: logs.ILogGroup;
}

const MODEL_ID = 'us.anthropic.claude-haiku-4-5-20251001-v1:0';
// Regiones a las que enruta el perfil us.* (GetInferenceProfile, verificado).
const FOUNDATION_MODEL_ARNS = [
  'arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0',
  'arn:aws:bedrock:us-east-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0',
  'arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0',
];

export class AnalyzerFunction extends lambda.Function {
  constructor(scope: Construct, id: string, props: AnalyzerFunctionProps) {
    super(scope, id, {
      functionName: props.functionName,
      runtime: lambda.Runtime.NODEJS_24_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(
        join(process.env.INIT_CWD ?? process.cwd(), 'apps/analyzer/dist'),
      ),
      timeout: Duration.minutes(5),
      memorySize: 256,
      logGroup: props.logGroup,
      environment: {
        OFFERS_API_URL: props.offersApiUrl,
        API_TOKEN_PARAM: props.apiTokenParam,
        OFFER_ANALYSIS_TABLE: props.table.tableName,
        MODEL_ID,
        NODE_OPTIONS: '--enable-source-maps',
      },
    });

    const stack = Stack.of(this);
    this.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: [
          stack.formatArn({
            service: 'bedrock',
            resource: 'inference-profile',
            resourceName: MODEL_ID,
          }),
          ...FOUNDATION_MODEL_ARNS,
        ],
      }),
    );
    this.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParameter'],
        resources: [
          stack.formatArn({
            service: 'ssm',
            resource: 'parameter',
            resourceName: props.apiTokenParam.replace(/^\//, ''),
          }),
        ],
      }),
    );
    events.EventBus.fromEventBusName(
      this,
      'DefaultBus',
      'default',
    ).grantPutEventsTo(this);
    props.table.grantWriteData(this);
  }
}
