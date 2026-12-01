import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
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
  link: 'https://x.com/o',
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
    it('envia un BatchWrite con un PutRequest por oferta', async () => {
      const { repo, sent } = setup({});
      const offers = [
        new Offer({ ...item('x'), publishedHowLongHours: 3 }),
        new Offer({ ...item('y'), publishedHowLongHours: 5 }),
      ];

      const created = await repo.createOffers(offers);

      assert.equal(sent.length, 1);
      assert.equal(sent[0].constructor.name, 'BatchWriteCommand');
      const requests = sent[0].input.RequestItems[TABLE];
      assert.equal(requests.length, 2);
      for (const { PutRequest } of requests) {
        assert.equal(Object.keys(PutRequest).join(), 'Item');
        assert.match(PutRequest.Item.id, /^[0-9a-f-]{36}$/);
        assert.equal(PutRequest.Item.creationDate, Date.now());
        assert.equal('publishedHowLongHours' in PutRequest.Item, false);
      }
      assert.deepEqual(
        created.map((o) => o.id),
        requests.map(
          (r: { PutRequest: { Item: { id: string } } }) => r.PutRequest.Item.id,
        ),
      );
    });

    it('reintenta solo los UnprocessedItems', async () => {
      const unprocessed = { [TABLE]: [{ PutRequest: { Item: item('z') } }] };
      const { repo, sent } = setup({ UnprocessedItems: unprocessed }, {});

      await repo.createOffers([new Offer(item('x'))]);

      assert.equal(sent.length, 2);
      assert.deepEqual(sent[1].input.RequestItems, unprocessed);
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
});
