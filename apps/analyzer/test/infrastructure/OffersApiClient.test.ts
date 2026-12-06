import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { OffersApiError } from '../../src/errors';
import { OffersApiClient } from '../../src/infrastructure/OffersApiClient';

type Call = { url: string; init: RequestInit };

// Fake fetch: responde en orden y registra cada llamada.
const setup = (...responses: { status?: number; body: unknown }[]) => {
  const calls: Call[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = responses.shift() ?? { body: {} };
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
  }) as unknown as typeof globalThis.fetch;
  const api = new OffersApiClient({
    baseUrl: 'https://api.test/',
    getToken: async () => 'tok',
    fetch,
  });
  return { api, calls };
};

const offer = (id: string) => ({
  id,
  title: 't',
  description: 'd',
  link: 'https://x.com/o',
  location: 'Lima',
  publishedDate: 1,
  publishedMonth: 202512,
  creationDate: 1,
  analyzed: false,
  employer: { name: 'Acme', linkProfile: 'https://x.com/e' },
});

describe('OffersApiClient', () => {
  describe('getPending', () => {
    it('pide analyzed=false, publishedFrom y limit=50 con Bearer', async () => {
      const { api, calls } = setup({ body: { items: [] } });

      await api.getPending(123);

      assert.equal(
        calls[0].url,
        'https://api.test/offers?analyzed=false&publishedFrom=123&limit=50',
      );
      assert.deepEqual(calls[0].init.headers, { Authorization: 'Bearer tok' });
    });

    it('sigue nextToken hasta que no viene', async () => {
      const { api, calls } = setup(
        { body: { items: [offer('a')], nextToken: 't1' } },
        { body: { items: [offer('b')] } },
      );

      const items = await api.getPending(1);

      assert.deepEqual(
        items.map((i) => i.id),
        ['a', 'b'],
      );
      assert.equal(calls.length, 2);
      assert.match(calls[1].url, /[?&]nextToken=t1(&|$)/);
    });

    it('continua aunque una pagina venga vacia con nextToken', async () => {
      const { api } = setup(
        { body: { items: [], nextToken: 't1' } },
        { body: { items: [offer('a')] } },
      );

      const items = await api.getPending(1);

      assert.deepEqual(
        items.map((i) => i.id),
        ['a'],
      );
    });

    it('respuesta que no cumple el contrato lanza OffersApiError', async () => {
      const { api } = setup({ body: { items: [{ id: 'a' }] } });

      await assert.rejects(api.getPending(1), OffersApiError);
    });

    it('lanza si la respuesta no es 2xx', async () => {
      const { api } = setup({ status: 401, body: { message: 'Unauthorized' } });

      await assert.rejects(api.getPending(1), (e) => {
        assert.ok(e instanceof OffersApiError);
        assert.deepEqual(e.detail, { operation: 'GET /offers', status: 401 });
        return true;
      });
    });
  });

  describe('markAnalyzed', () => {
    it('parte en chunks de 50 y junta los failed de 200 y 207', async () => {
      const ids = Array.from({ length: 120 }, (_, i) => `id${i}`);
      const { api, calls } = setup(
        { body: { updated: [], failed: [] } },
        {
          status: 207,
          body: {
            updated: [],
            failed: [{ id: 'id55', reason: 'Not Found' }],
          },
        },
        { body: { updated: [], failed: [] } },
      );

      const failed = await api.markAnalyzed(ids);

      assert.deepEqual(
        calls.map((c) => JSON.parse(c.init.body as string).length),
        [50, 50, 20],
      );
      assert.equal(calls[0].init.method, 'PATCH');
      assert.deepEqual(JSON.parse(calls[0].init.body as string)[0], {
        id: 'id0',
        analyzed: true,
      });
      assert.deepEqual(failed, [{ id: 'id55', reason: 'Not Found' }]);
    });

    it('lanza ante cualquier status distinto de 200 o 207', async () => {
      const { api } = setup({ status: 500, body: {} });

      await assert.rejects(api.markAnalyzed(['a']), OffersApiError);
    });
  });

  it('respeta un path prefix en baseUrl', async () => {
    const calls: string[] = [];
    const api = new OffersApiClient({
      baseUrl: 'https://x.test/api/',
      getToken: async () => 't',
      fetch: (async (url: string) => {
        calls.push(url);
        return new Response('{"items":[]}');
      }) as unknown as typeof globalThis.fetch,
    });

    await api.getPending(1);

    assert.match(calls[0], /^https:\/\/x\.test\/api\/offers\?/);
  });
});
