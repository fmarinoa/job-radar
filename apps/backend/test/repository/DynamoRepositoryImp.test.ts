import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

import { Offer } from '../../src/domains/Offer';
import { OfferFilter } from '../../src/domains/OfferFilter';
import { DynamoRepositoryImp } from '../../src/repository/DynamoRepositoryImp';

// biome-ignore lint/suspicious/noExplicitAny: input crudo del comando
type Command = { constructor: { name: string }; input: any };

const TABLE = 'OffersTest';
const person = { name: 'n', linkProfile: 'https://x.com/p' };
const item = (id: string) => ({
  id,
  title: 't',
  description: 'd',
  link: `https://x.com/o/${id}`,
  location: 'Lima',
  publishedDate: 1,
  publishedMonth: 202601,
  creationDate: 2,
  employer: person,
  recruiter: person,
});

// Cliente falso: devuelve las respuestas en orden y registra cada comando.
const setup = (...responses: object[]) => {
  const sent: Command[] = [];
  const client = {
    send: async (cmd: Command) => {
      sent.push(cmd);
      return responses.shift() ?? {};
    },
  } as unknown as DynamoDBDocumentClient;
  return {
    sent,
    repo: new DynamoRepositoryImp({ client, tableName: TABLE }),
  };
};

const token = (v: object) =>
  Buffer.from(JSON.stringify(v)).toString('base64url');
const decode = (t?: string) =>
  JSON.parse(Buffer.from(t as string, 'base64url').toString());

describe('DynamoRepositoryImp', () => {
  beforeEach(() =>
    // Lima UTC-5: 2026-01-15 -> mes 202601
    mock.timers.enable({
      apis: ['Date'],
      now: new Date('2026-01-15T12:00:00Z'),
    }),
  );
  afterEach(() => mock.timers.reset());

  describe('createOffers', () => {
    it('envia un Put condicional por oferta', async () => {
      const { repo, sent } = setup();
      const offers = [
        new Offer({ ...item('x'), publishedHowLongHours: 3 }),
        new Offer({ ...item('y'), publishedHowLongHours: 5 }),
      ];

      const created = await repo.createOffers(offers);

      assert.equal(sent.length, 2);
      for (const cmd of sent) {
        const { input } = cmd;
        assert.equal(cmd.constructor.name, 'PutCommand');
        assert.equal(input.TableName, TABLE);
        assert.equal(input.ConditionExpression, 'attribute_not_exists(id)');
        assert.match(input.Item.id, /^[0-9a-f]{64}$/);
        assert.equal(input.Item.creationDate, Date.now());
        assert.equal('publishedHowLongHours' in input.Item, false);
      }
      assert.deepEqual(
        created.map((o) => o.id),
        sent.map((c) => c.input.Item.id),
      );
    });

    it('omite las ofertas que ya existen y relanza otros errores', async () => {
      const failWith = (error: Error) =>
        new DynamoRepositoryImp({
          tableName: TABLE,
          client: {
            send: async (cmd: Command) => {
              if (cmd.input.Item.link.endsWith('/dup')) throw error;
              return {};
            },
          } as unknown as DynamoDBDocumentClient,
        });
      const offers = [new Offer(item('new')), new Offer(item('dup'))];

      const created = await failWith(
        new ConditionalCheckFailedException({ message: 'x', $metadata: {} }),
      ).createOffers(offers);
      assert.deepEqual(
        created.map((o) => o.link),
        ['https://x.com/o/new'],
      );

      await assert.rejects(
        failWith(new Error('boom')).createOffers(offers),
        /boom/,
      );
    });
  });

  describe('getOffers', () => {
    it('consulta el GSI del mes actual, descendente y con Limit', async () => {
      const { repo, sent } = setup({ Items: [item('a')] });

      const page = await repo.getOffers(new OfferFilter({ limit: 5 }));

      assert.equal(sent[0].constructor.name, 'QueryCommand');
      assert.deepEqual(sent[0].input, {
        TableName: TABLE,
        IndexName: 'publishedMonthIndex',
        KeyConditionExpression: 'publishedMonth = :month',
        ExpressionAttributeValues: { ':month': 202601 },
        ScanIndexForward: false,
        Limit: 5,
        ExclusiveStartKey: undefined,
      });
      assert.equal(page.items.length, 1);
      assert.ok(page.items[0] instanceof Offer);
    });

    it('al agotar un mes sigue con el anterior (enero -> diciembre) y descuenta Limit', async () => {
      const { repo, sent } = setup(
        { Items: [item('a')] },
        { Items: [item('b'), item('c')] },
      );

      const page = await repo.getOffers(new OfferFilter({ limit: 3 }));

      assert.equal(sent.length, 2);
      assert.equal(sent[1].input.ExpressionAttributeValues[':month'], 202512);
      assert.equal(sent[1].input.Limit, 2);
      assert.deepEqual(
        page.items.map((o) => o.id),
        ['a', 'b', 'c'],
      );
      assert.deepEqual(decode(page.nextToken), { month: 202511 });
    });

    it('con LastEvaluatedKey y Limit cumplido se queda en el mes y devuelve nextToken', async () => {
      const key = { id: 'b' };
      const { repo, sent } = setup({
        Items: [item('a'), item('b')],
        LastEvaluatedKey: key,
      });

      const page = await repo.getOffers(new OfferFilter({ limit: 2 }));

      assert.equal(sent.length, 1);
      assert.deepEqual(decode(page.nextToken), { month: 202601, key });
    });

    it('retoma desde nextToken con mes y ExclusiveStartKey', async () => {
      const { repo, sent } = setup({ Items: [item('c')] });

      await repo.getOffers(
        new OfferFilter({
          limit: 2,
          nextToken: token({ month: 202511, key: { id: 'b' } }),
        }),
      );

      assert.equal(sent[0].input.ExpressionAttributeValues[':month'], 202511);
      assert.deepEqual(sent[0].input.ExclusiveStartKey, { id: 'b' });
    });

    it('un mes de token futuro se limita al mes actual', async () => {
      const { repo, sent } = setup({ Items: [] });

      await repo.getOffers(
        new OfferFilter({ limit: 1, nextToken: token({ month: 209912 }) }),
      );

      assert.equal(sent[0].input.ExpressionAttributeValues[':month'], 202601);
    });

    it('no consulta antes de 202503 y no devuelve nextToken', async () => {
      mock.timers.reset();
      mock.timers.enable({
        apis: ['Date'],
        now: new Date('2025-03-15T12:00:00Z'),
      });
      const { repo, sent } = setup({ Items: [item('a')] });

      const page = await repo.getOffers(new OfferFilter({ limit: 5 }));

      assert.equal(sent.length, 1);
      assert.equal(sent[0].input.ExpressionAttributeValues[':month'], 202503);
      assert.equal(page.nextToken, undefined);
    });
  });

  it('publishedFrom y analyzed=false agregan la condición y el FilterExpression', async () => {
    const { repo, sent } = setup({ Items: [] });
    const publishedFrom = Date.parse('2026-01-10T05:00:00Z');

    await repo.getOffers(
      new OfferFilter({ limit: 5, publishedFrom, analyzed: false }),
    );

    assert.deepEqual(sent[0].input, {
      TableName: TABLE,
      IndexName: 'publishedMonthIndex',
      KeyConditionExpression:
        'publishedMonth = :month AND publishedDate >= :from',
      ExpressionAttributeValues: {
        ':month': 202601,
        ':from': publishedFrom,
        ':analyzed': false,
      },
      FilterExpression:
        'attribute_not_exists(analyzed) OR analyzed = :analyzed',
      ScanIndexForward: false,
      Limit: 5,
      ExclusiveStartKey: undefined,
    });
  });

  it('analyzed=true usa solo la igualdad', async () => {
    const { repo, sent } = setup({ Items: [] });

    await repo.getOffers(new OfferFilter({ limit: 5, analyzed: true }));

    assert.equal(sent[0].input.FilterExpression, 'analyzed = :analyzed');
    assert.equal(sent[0].input.ExpressionAttributeValues[':analyzed'], true);
  });

  it('publishedFrom recorta el bucle de meses al mes de publishedFrom', async () => {
    const { repo, sent } = setup({ Items: [] }, { Items: [] }, { Items: [] });
    // 2025-12-20 en Lima -> 202512 es el piso; 202601 y 202512 se consultan
    const publishedFrom = Date.parse('2025-12-20T05:00:00Z');

    const page = await repo.getOffers(
      new OfferFilter({ limit: 5, publishedFrom }),
    );

    assert.deepEqual(
      sent.map((c) => c.input.ExpressionAttributeValues[':month']),
      [202601, 202512],
    );
    assert.equal(page.nextToken, undefined);
  });

  describe('updateAnalyzed', () => {
    const okAttrs = (analyzed: boolean) => ({
      Attributes: { analyzed, updateDate: Date.now() },
    });

    it('envía un UpdateCommand por item con su analyzed y updateDate, pidiendo UPDATED_NEW', async () => {
      const { repo, sent } = setup(okAttrs(true), okAttrs(false));

      await repo.updateAnalyzed([
        { id: 'a', analyzed: true },
        { id: 'b', analyzed: false },
      ]);

      assert.equal(sent.length, 2);
      assert.deepEqual(
        sent.map((c) => c.constructor.name),
        ['UpdateCommand', 'UpdateCommand'],
      );
      assert.deepEqual(sent[1].input, {
        TableName: TABLE,
        Key: { id: 'b' },
        UpdateExpression: 'SET analyzed = :a, updateDate = :u',
        ExpressionAttributeValues: { ':a': false, ':u': Date.now() },
        ConditionExpression: 'attribute_exists(id)',
        ReturnValues: 'UPDATED_NEW',
      });
    });

    it('devuelve updated con id de la key y analyzed/updateDate de Attributes', async () => {
      const { repo } = setup(okAttrs(true), okAttrs(false));

      const result = await repo.updateAnalyzed([
        { id: 'a', analyzed: true },
        { id: 'b', analyzed: false },
      ]);

      assert.deepEqual(result, {
        updated: [
          { id: 'a', analyzed: true, updateDate: Date.now() },
          { id: 'b', analyzed: false, updateDate: Date.now() },
        ],
        failed: [],
      });
    });

    it('un id inexistente no corta el resto: los demás quedan en updated', async () => {
      const sent: Command[] = [];
      const client = {
        send: async (cmd: Command) => {
          sent.push(cmd);
          if (cmd.input.Key.id === 'b') {
            throw new ConditionalCheckFailedException({
              message: 'no existe',
              $metadata: {},
            });
          }
          return okAttrs(true);
        },
      } as unknown as DynamoDBDocumentClient;
      const repo = new DynamoRepositoryImp({ client, tableName: TABLE });

      const result = await repo.updateAnalyzed(
        ['a', 'b', 'c'].map((id) => ({ id, analyzed: true })),
      );

      assert.deepEqual(
        sent.map((c) => c.input.Key.id),
        ['a', 'b', 'c'],
      );
      assert.deepEqual(
        result.updated.map((u) => u.id),
        ['a', 'c'],
      );
      assert.deepEqual(result.failed, [{ id: 'b', reason: 'Not Found' }]);
    });

    it('otro error se reporta como Internal Server Error sin filtrar el detalle', async () => {
      const error = mock.method(console, 'error', () => {});
      const client = {
        send: async () => {
          throw new Error('boom');
        },
      } as unknown as DynamoDBDocumentClient;
      const repo = new DynamoRepositoryImp({ client, tableName: TABLE });

      const result = await repo.updateAnalyzed([{ id: 'x', analyzed: true }]);

      assert.deepEqual(result, {
        updated: [],
        failed: [{ id: 'x', reason: 'Internal Server Error' }],
      });
      assert.equal(error.mock.callCount(), 1);
      error.mock.restore();
    });
  });
});
