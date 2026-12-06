import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { SSMClient } from '@aws-sdk/client-ssm';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { CatalogError } from '@fmarinoa/error-catalog';

import { AnalyzeOffers } from './application/AnalyzeOffers';
import profile from './assets/profile.md';
import { loadConfig } from './config';
import { BedrockAnalyzer } from './infrastructure/BedrockAnalyzer';
import { DynamoMatchStore } from './infrastructure/DynamoMatchStore';
import { EventBridgePublisher } from './infrastructure/EventBridgePublisher';
import { OffersApiClient } from './infrastructure/OffersApiClient';
import { SsmTokenProvider } from './infrastructure/SsmTokenProvider';

// Clientes y token a nivel de modulo: el token sobrevive entre invocaciones calientes.
const ssm = new SSMClient({});
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));
// Adaptive: el SDK limita su propio ritmo ante 429 de Bedrock (cuota on-demand baja).
const bedrock = new BedrockRuntimeClient({
  retryMode: 'adaptive',
  maxAttempts: 6,
});
const events = new EventBridgeClient({});

let tokens: SsmTokenProvider | undefined;
const tokenProviderFor = (paramName: string) => {
  if (tokens?.paramName !== paramName) {
    tokens = new SsmTokenProvider({ client: ssm, paramName });
  }
  return tokens;
};

export const handler = async () => {
  try {
    const config = loadConfig();
    const tokenProvider = tokenProviderFor(config.apiTokenParam);

    await new AnalyzeOffers({
      offers: new OffersApiClient({
        baseUrl: config.offersApiUrl,
        getToken: () => tokenProvider.getToken(),
      }),
      analyzer: new BedrockAnalyzer({
        client: bedrock,
        modelId: config.modelId,
        profile,
      }),
      store: new DynamoMatchStore({
        client: dynamo,
        tableName: config.offerAnalysisTable,
      }),
      events: new EventBridgePublisher({ client: events }),
      threshold: config.matchThreshold,
      lookbackDays: config.lookbackDays,
    }).run();
  } catch (error) {
    // Una línea: toString() del catálogo es JSON en una línea (un objeto se vería multilínea en CloudWatch).
    if (error instanceof CatalogError) console.error(String(error));
    throw error;
  }
};
