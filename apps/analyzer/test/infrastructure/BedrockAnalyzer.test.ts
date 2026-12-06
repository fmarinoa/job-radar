import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Offer } from '@offers-api/contracts';
import { ZodError } from 'zod';

import { InvalidAnalysisError, ModelError } from '../../src/errors';
import { BedrockAnalyzer } from '../../src/infrastructure/BedrockAnalyzer';

// biome-ignore lint/suspicious/noExplicitAny: input crudo del comando
type Command = { input: Record<string, any> };

const offer: Offer = {
  id: '1',
  title: 'Backend Engineer',
  description: 'Node y AWS',
  link: 'https://x.com/o',
  location: 'Lima',
  publishedDate: 1,
  publishedMonth: 202512,
  creationDate: 1,
  employer: { name: 'Acme', linkProfile: 'https://x.com/e' },
  analyzed: false,
};

const valid = {
  score: 80,
  verdict: 'apply',
  reasons: ['stack match'],
  missingSkills: [],
  redFlags: [],
  hardFilterViolated: false,
};

// Cliente falso: responde con un toolUse y registra el comando enviado.
const setup = (input: unknown) => {
  const sent: Command[] = [];
  const client = {
    send: async (cmd: Command) => {
      sent.push(cmd);
      return {
        output: {
          message: {
            role: 'assistant',
            content: [
              { toolUse: { toolUseId: 'u', name: 'report_analysis', input } },
            ],
          },
        },
      };
    },
  };
  const analyzer = (modelId = 'model') =>
    new BedrockAnalyzer({
      client: client as never,
      modelId,
      profile: 'PERFIL',
    });
  return { analyzer, sent };
};

describe('BedrockAnalyzer', () => {
  it('parsea el toolUse valido', async () => {
    const { analyzer } = setup(valid);

    const result = await analyzer().analyze(offer);

    assert.deepEqual(result, valid);
  });

  it('salida que no cumple el schema lanza InvalidAnalysisError', async () => {
    const { analyzer } = setup({ ...valid, score: 150 });

    await assert.rejects(analyzer().analyze(offer), (e) => {
      assert.ok(e instanceof InvalidAnalysisError);
      assert.ok(e.detail instanceof ZodError);
      return true;
    });
  });

  it('respuesta sin toolUse lanza ModelError (transitorio, no InvalidAnalysisError)', async () => {
    const client = {
      send: async () => ({
        output: { message: { role: 'assistant', content: [{ text: 'hola' }] } },
      }),
    };
    const analyzer = new BedrockAnalyzer({
      client: client as never,
      modelId: 'model',
      profile: 'PERFIL',
    });

    const error = await analyzer.analyze(offer).catch((e) => e);

    assert.ok(error instanceof ModelError);
    assert.equal(error instanceof InvalidAnalysisError, false);
  });

  it('envia toolChoice forzado, temperature 0 y el perfil en el system prompt', async () => {
    const { analyzer, sent } = setup(valid);

    await analyzer('model-x').analyze(offer);

    const input = sent[0].input;
    assert.equal(input.modelId, 'model-x');
    assert.deepEqual(input.toolConfig.toolChoice, {
      tool: { name: 'report_analysis' },
    });
    assert.equal(input.inferenceConfig.temperature, 0);
    assert.match(input.system[0].text, /^PERFIL/);
    assert.equal(input.toolConfig.tools[0].toolSpec.name, 'report_analysis');
    assert.equal(
      '$schema' in input.toolConfig.tools[0].toolSpec.inputSchema.json,
      false,
    );
  });
});
