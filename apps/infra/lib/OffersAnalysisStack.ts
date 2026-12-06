import { Stack, type StackProps } from 'aws-cdk-lib';
import * as ses from 'aws-cdk-lib/aws-ses';
import type { Construct } from 'constructs';

import { ErrorsAlarms } from './constructs/alarms/ErrorsAlarms';
import { OfferAnalysisTable } from './constructs/dynamodb/OfferAnalysisTable';
import { AnalysisRule } from './constructs/events/AnalysisRule';
import { AnalyzerFunction } from './constructs/lambda/AnalyzerFunction';
import { MailerFunction } from './constructs/lambda/MailerFunction';
import { FunctionLogGroup } from './constructs/logs/FunctionLogGroup';

export interface OffersAnalysisStackProps extends StackProps {
  readonly analyzerFunctionName: string;
  readonly mailerFunctionName: string;
  readonly analysisTableName: string;
  readonly endpointName: string;
  readonly offersApiUrl: string;
  readonly alertEmail: string;
  readonly mailDomain: string;
}

export class OffersAnalysisStack extends Stack {
  constructor(scope: Construct, id: string, props: OffersAnalysisStackProps) {
    super(scope, id, props);

    const table = new OfferAnalysisTable(this, 'OfferAnalysisTable', {
      tableName: props.analysisTableName,
    });

    // Las crea OffersMailStack (compartido por dev y prod); aquí solo se referencian.
    const identities = [props.mailDomain, props.alertEmail].map((name, i) =>
      ses.EmailIdentity.fromEmailIdentityName(this, `MailIdentity${i}`, name),
    );

    const analyzer = new AnalyzerFunction(this, 'AnalyzerFunction', {
      functionName: props.analyzerFunctionName,
      offersApiUrl: props.offersApiUrl,
      apiTokenParam: `/offers-api/${props.endpointName}/analyzer-token`,
      table,
      logGroup: new FunctionLogGroup(this, 'AnalyzerLogs', {
        functionName: props.analyzerFunctionName,
      }),
    });

    const mailer = new MailerFunction(this, 'MailerFunction', {
      functionName: props.mailerFunctionName,
      mailFrom: `ofertas@${props.mailDomain}`,
      mailTo: props.alertEmail,
      identities,
      logGroup: new FunctionLogGroup(this, 'MailerLogs', {
        functionName: props.mailerFunctionName,
      }),
    });

    new AnalysisRule(this, 'AnalysisRule', { target: mailer });
    new ErrorsAlarms(this, 'ErrorsAlarms', {
      alertEmail: props.alertEmail,
      functions: [analyzer, mailer],
    });
  }
}
