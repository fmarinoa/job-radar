import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import type * as lambda from 'aws-cdk-lib/aws-lambda';
import type { Construct } from 'constructs';

export interface AnalysisRuleProps {
  readonly target: lambda.IFunction;
}

// Bus por defecto: el analyzer publica OffersAnalyzed y el mailer lo consume.
export class AnalysisRule extends events.Rule {
  constructor(scope: Construct, id: string, props: AnalysisRuleProps) {
    super(scope, id, {
      eventPattern: {
        source: ['offers.analyzer'],
        detailType: ['OffersAnalyzed'],
      },
      targets: [new targets.LambdaFunction(props.target, { retryAttempts: 2 })],
    });
  }
}
