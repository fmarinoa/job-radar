import { Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

import { ErrorsAlarms } from './constructs/alarms/ErrorsAlarms';
import { OfferAnalysisTable } from './constructs/dynamodb/OfferAnalysisTable';
import { AnalysisRule } from './constructs/events/AnalysisRule';
import { AnalyzerFunction } from './constructs/lambda/AnalyzerFunction';
import { MailerFunction } from './constructs/lambda/MailerFunction';
import { FunctionLogGroup } from './constructs/logs/FunctionLogGroup';
import { MailIdentities } from './constructs/ses/MailIdentities';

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

    const identities = new MailIdentities(this, 'MailIdentities', {
      mailDomain: props.mailDomain,
      alertEmail: props.alertEmail,
    });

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
      identities: [identities.domainIdentity, identities.recipientIdentity],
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
