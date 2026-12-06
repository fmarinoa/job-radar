import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { schemaOfferAnalysis } from '@offers-api/contracts';

import type { Match } from '../../src/domain/Analysis';
import { DynamoMatchStore } from '../../src/infrastructure/DynamoMatchStore';

// biome-ignore lint/suspicious/noExplicitAny: input crudo del comando
type Command = { constructor: { name: string }; input: any };

const TABLE = 'MatchesTest';

const match = (id: string): Match => ({
  offerId: id,
  analysis: {
    score: 90,
    verdict: 'apply',
    reasons: ['r'],
    missingSkills: [],
    redFlags: [],
    hardFilterViolated: false,
  },
  offer: {
    id,
    title: 't',
    description: 'd',
    link: 'https://x.com/o',
    location: 'Lima',
    publishedDate: 1,
    publishedMonth: 202512,
    creationDate: 1,
    employer: { name: 'Acme', linkProfile: 'https://x.com/e' },
    analyzed: false,
  },
});

// Cliente falso: devuelve las respuestas en orden y registra cada comando.
const setup = (...responses: object[]) => {
  const sent: Command[] = [];
  const sleeps: number[] = [];
  const client = {
    send: async (cmd: Command) => {
      sent.push(cmd);
      return responses.shift() ?? {};
    },
  } as unknown as DynamoDBDocumentClient;
  const store = new DynamoMatchStore({
    client,
    tableName: TABLE,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
  return { sent, sleeps, store };
};

describe('DynamoMatchStore', () => {
  it('envia un BatchWrite con PK offerId, SK id (uuid) y el analisis', async () => {
    const { sent, store } = setup({});

    await store.save([match('a')]);

    assert.equal(sent.length, 1);
    assert.equal(sent[0].constructor.name, 'BatchWriteCommand');
    const [{ PutRequest }] = sent[0].input.RequestItems[TABLE];
    assert.equal(PutRequest.Item.offerId, 'a');
    assert.match(PutRequest.Item.id, /^[0-9a-f-]{36}$/);
    assert.equal(PutRequest.Item.score, 90);
    assert.equal('offer' in PutRequest.Item, false);
  });

  it('el item escrito cumple el contrato OfferAnalysis', async () => {
    const { sent, store } = setup({});

    await store.save([match('a')]);

    const item = sent[0].input.RequestItems[TABLE][0].PutRequest.Item;
    assert.ok(schemaOfferAnalysis.safeParse(item).success);
  });

  it('parte en chunks de 25', async () => {
    const matches = Array.from({ length: 30 }, (_, i) => match(`m${i}`));
    const { sent, store } = setup({}, {});

    await store.save(matches);

    assert.deepEqual(
      sent.map((c) => c.input.RequestItems[TABLE].length),
      [25, 5],
    );
  });

  it('reintenta solo los UnprocessedItems con backoff', async () => {
    const unprocessed = { [TABLE]: [{ PutRequest: { Item: match('z') } }] };
    const { sent, sleeps, store } = setup(
      { UnprocessedItems: unprocessed },
      {},
    );

    await store.save([match('a')]);

    assert.equal(sent.length, 2);
    assert.deepEqual(sent[1].input.RequestItems, unprocessed);
    assert.deepEqual(sleeps, [100]);
  });

  it('no envia nada si no hay matches', async () => {
    const { sent, store } = setup();

    await store.save([]);

    assert.equal(sent.length, 0);
  });
});
