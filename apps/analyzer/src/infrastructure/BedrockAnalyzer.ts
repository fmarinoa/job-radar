import {
  type BedrockRuntimeClient,
  ConverseCommand,
  type ToolInputSchema,
} from '@aws-sdk/client-bedrock-runtime';
import {
  type Analysis,
  type Offer,
  schemaAnalysis,
} from '@offers-api/contracts';
import { z } from 'zod';

import type { OfferAnalyzer } from '../application/ports';
import { InvalidAnalysisError, ModelError } from '../errors';

const TOOL_NAME = 'report_analysis';

type JsonDocument = Extract<ToolInputSchema, { json: unknown }>['json'];

const jsonSchema = (() => {
  const { $schema, ...rest } = z.toJSONSchema(schemaAnalysis);
  return rest as JsonDocument;
})();

interface BedrockAnalyzerProps {
  client: Pick<BedrockRuntimeClient, 'send'>;
  modelId: string;
  profile: string;
}

// ponytail: sin reintentos por oferta; el run completo reintenta en la siguiente ejecucion
export class BedrockAnalyzer implements OfferAnalyzer {
  constructor(private readonly props: BedrockAnalyzerProps) {}

  async analyze(offer: Offer): Promise<Analysis> {
    const { client, modelId, profile } = this.props;
    const response = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: buildSystemPrompt(profile) }],
        messages: [
          { role: 'user', content: [{ text: buildUserMessage(offer) }] },
        ],
        inferenceConfig: { temperature: 0, maxTokens: 1024 },
        toolConfig: {
          tools: [
            {
              toolSpec: {
                name: TOOL_NAME,
                description:
                  'Reporta el analisis de compatibilidad de la oferta.',
                inputSchema: { json: jsonSchema },
              },
            },
          ],
          toolChoice: { tool: { name: TOOL_NAME } },
        },
      }),
    );

    const blocks = response.output?.message?.content ?? [];
    const toolUse = blocks.find((b) => b.toolUse)?.toolUse;
    if (!toolUse)
      throw new ModelError({ detail: { stopReason: response.stopReason } });

    const parsed = schemaAnalysis.safeParse(toolUse.input);
    if (!parsed.success) {
      throw new InvalidAnalysisError({ detail: parsed.error });
    }
    return parsed.data;
  }
}

const buildSystemPrompt = (profile: string) =>
  `Eres un asistente que filtra ofertas de trabajo según un perfil profesional
Analizar cuáles son las empresas más importantes en la región y darles prioridad según el siguiente perfil:
${profile}

Reglas fijas:
- Si se viola un filtro duro del perfil, responde hardFilterViolated: true y score <= 30.
- Nunca inventes skills que el perfil no liste.
- Responde en español.
- reasons, missingSkills y redFlags son listas de strings cortos.
- Responde usando la herramienta ${TOOL_NAME}.`;

const buildUserMessage = (offer: Offer) =>
  [
    `Titulo: ${offer.title}`,
    `Empresa: ${offer.employer.name}`,
    `Ubicacion: ${offer.location}`,
    `Descripcion:\n${offer.description}`,
  ].join('\n');
