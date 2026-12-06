import { App } from 'aws-cdk-lib';

import {
  alertEmail,
  clients,
  environment,
  mailDomain,
  suffix,
} from '../lib/config';
import { OffersAnalysisStack } from '../lib/OffersAnalysisStack';
import { OffersApiStack } from '../lib/OffersApiStack';
import { OffersMailStack } from '../lib/OffersMailStack';

const app = new App();
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region:
    process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-2',
};

// El id es el nombre del stack desplegado (dev/prod): no cambiarlo, o CDK crea un stack nuevo.
const web = new OffersApiStack(app, `LambdaWebStack${suffix}`, {
  env,
  functionName: `OffersLambda${suffix}`,
  offersTableName: `Offers${suffix}`,
  endpointName: environment,
  apiClients: JSON.stringify(clients),
});

// Compartido por dev y prod (sin sufijo): exige el mismo ALERT_EMAIL en ambos.
const mail = new OffersMailStack(app, 'OffersMailStack', {
  env,
  mailDomain,
  alertEmail,
});

const analysis = new OffersAnalysisStack(app, `OffersAnalysisStack${suffix}`, {
  env,
  analyzerFunctionName: `OffersAnalyzer${suffix}`,
  mailerFunctionName: `OffersMailer${suffix}`,
  analysisTableName: `OfferAnalysis${suffix}`,
  endpointName: environment,
  offersApiUrl: web.endpointUrl,
  alertEmail,
  mailDomain,
});
analysis.addStackDependency(mail);
