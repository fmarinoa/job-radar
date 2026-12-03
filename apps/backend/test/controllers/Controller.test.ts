import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { describe, it, mock } from 'node:test';

import { Controller } from '../../src/controllers/Controller';
import { Offer } from '../../src/domains/Offer';
import { OfferAnalyzed } from '../../src/domains/OfferAnalyzed';
import { OfferFilter } from '../../src/domains/OfferFilter';
import { withErrors } from '../../src/middlewares/errors';
import type { Service } from '../../src/services/Service';

const person = { name: 'n', linkProfile: 'https://x.com/p' };
const validOffer = {
  title: 't',
  description: 'd',
  link: 'https://x.com/o',
  location: 'Lima',
  publishedHowLongHours: 1,
  employer: person,
  recruiter: person,
};

const req = (body?: string, url?: string) =>
  Object.assign(Readable.from(body === undefined ? [] : [body]), {
    url,
  }) as unknown as IncomingMessage;

const res = () => {
  const out = { status: 0, body: '' };
  return Object.assign(out, {
    writeHead: (s: number) => {
      out.status = s;
    },
    end: (b: string) => {
      out.body = b;
    },
  }) as typeof out & ServerResponse;
};

// Los errores los convierte withErrors: se prueban como los ve el cliente.
const make = (props: ConstructorParameters<typeof Controller>[0]) => {
  const c = new Controller(props);
  return {
    createOffer: withErrors((q, s) => c.createOffer(q, s)),
    getOffers: withErrors((q, s) => c.getOffers(q, s)),
    updateAnalyzed: withErrors((q, s) => c.updateAnalyzed(q, s)),
  };
};

describe('Controller', () => {
  it('createOffer: 201 con el resultado del servicio', async () => {
    let received: Offer[] = [];
    const service = {
      createOffers: async (o: Offer[]) => {
        received = o;
        return [new Offer({ id: '1' })];
      },
    } as unknown as Service;
    const r = res();

    await make({ service }).createOffer(req(JSON.stringify([validOffer])), r);

    assert.equal(r.status, 201);
    assert.deepEqual(JSON.parse(r.body), [{ id: '1' }]);
    assert.ok(received[0] instanceof Offer);
  });

  it('createOffer: 400 con JSON inválido o validación fallida', async () => {
    const c = make({ service: {} as Service });
    for (const body of ['{no', '[]']) {
      const r = res();
      await c.createOffer(req(body), r);
      assert.equal(r.status, 400);
      assert.ok(JSON.parse(r.body).message);
    }
  });

  it('createOffer: array de varios objetos -> 201 y el servicio recibe todos en orden', async () => {
    let received: Offer[] = [];
    const service = {
      createOffers: async (o: Offer[]) => {
        received = o;
        return o.map((_, i) => new Offer({ id: `id-${i}` }));
      },
    } as unknown as Service;
    const body = ['a', 'b', 'c'].map((title) => ({ ...validOffer, title }));
    const r = res();

    await make({ service }).createOffer(req(JSON.stringify(body)), r);

    assert.equal(r.status, 201);
    assert.deepEqual(JSON.parse(r.body), [
      { id: 'id-0' },
      { id: 'id-1' },
      { id: 'id-2' },
    ]);
    assert.deepEqual(
      received.map((o) => o.title),
      ['a', 'b', 'c'],
    );
    assert.ok(received.every((o) => o instanceof Offer));
  });

  it('createOffer: un objeto inválido entre varios -> 400 y no llama al servicio', async () => {
    const createOffers = mock.fn();
    const service = { createOffers } as unknown as Service;
    const body = [validOffer, { ...validOffer, link: 'no-es-url' }, validOffer];
    const r = res();

    await make({ service }).createOffer(req(JSON.stringify(body)), r);

    assert.equal(r.status, 400);
    assert.deepEqual(JSON.parse(r.body), {
      message: 'Validation failed',
      issues: [{ path: '1.link', message: 'Invalid URL' }],
    });
    assert.equal(createOffers.mock.callCount(), 0);
  });

  it('createOffer: límite de 25 objetos (25 ok, 26 -> 400)', async () => {
    const service = {
      createOffers: async (o: Offer[]) => o,
    } as unknown as Service;
    const c = make({ service });
    for (const [n, status] of [
      [25, 201],
      [26, 400],
    ]) {
      const r = res();
      await c.createOffer(req(JSON.stringify(Array(n).fill(validOffer))), r);
      assert.equal(r.status, status, `n=${n}`);
    }
  });

  it('getOffers: parsea el query string y responde 200', async () => {
    let filter: OfferFilter | undefined;
    const service = {
      getOffers: async (f: OfferFilter) => {
        filter = f;
        return { items: [] };
      },
    } as unknown as Service;
    const r = res();

    await make({ service }).getOffers(
      req('', '/offers?limit=7&nextToken=abc'),
      r,
    );

    assert.equal(r.status, 200);
    assert.deepEqual(filter, new OfferFilter({ limit: 7, nextToken: 'abc' }));
  });

  it('getOffers: parsea publishedFrom y analyzed', async () => {
    let filter: OfferFilter | undefined;
    const service = {
      getOffers: async (f: OfferFilter) => {
        filter = f;
        return { items: [] };
      },
    } as unknown as Service;
    const r = res();

    await make({ service }).getOffers(
      req('', '/offers?analyzed=false&publishedFrom=1767225600000'),
      r,
    );

    assert.equal(r.status, 200);
    assert.deepEqual(
      filter,
      new OfferFilter({
        limit: 10,
        publishedFrom: 1767225600000,
        analyzed: false,
      }),
    );
  });

  it('getOffers: 400 si analyzed no es true/false', async () => {
    const r = res();
    await make({ service: {} as Service }).getOffers(
      req('', '/offers?analyzed=yes'),
      r,
    );
    assert.equal(r.status, 400);
  });

  it('getOffers: 400 si limit está fuera de rango', async () => {
    const r = res();
    await make({ service: {} as Service }).getOffers(
      req('', '/offers?limit=0'),
      r,
    );
    assert.equal(r.status, 400);
  });

  it('updateAnalyzed: 200 con el resultado y el servicio recibe los items', async () => {
    let received: unknown[] = [];
    const result = {
      updated: [{ id: 'a', analyzed: true, updateDate: 5 }],
      failed: [],
    };
    const service = {
      updateAnalyzed: async (items: unknown[]) => {
        received = items;
        return result;
      },
    } as unknown as Service;
    const r = res();

    await make({ service }).updateAnalyzed(
      req(JSON.stringify([{ id: 'a', analyzed: true }])),
      r,
    );

    assert.equal(r.status, 200);
    assert.deepEqual(JSON.parse(r.body), result);
    assert.deepEqual(received, [
      new OfferAnalyzed({ id: 'a', analyzed: true }),
    ]);
  });

  it('updateAnalyzed: un fallo parcial viaja en failed con 200', async () => {
    const service = {
      updateAnalyzed: async () => ({
        updated: [],
        failed: [{ id: 'x', reason: 'Not Found' }],
      }),
    } as unknown as Service;
    const r = res();

    await make({ service }).updateAnalyzed(
      req(JSON.stringify([{ id: 'x', analyzed: true }])),
      r,
    );

    assert.equal(r.status, 207);
    assert.deepEqual(JSON.parse(r.body).failed, [
      { id: 'x', reason: 'Not Found' },
    ]);
  });

  it('updateAnalyzed: todo fallido -> 207 con updated vacío', async () => {
    const service = {
      updateAnalyzed: async () => ({
        updated: [],
        failed: [{ id: 'x', reason: 'Not Found' }],
      }),
    } as unknown as Service;
    const r = res();

    await make({ service }).updateAnalyzed(
      req(JSON.stringify([{ id: 'x', analyzed: true }])),
      r,
    );

    assert.equal(r.status, 207);
    assert.deepEqual(JSON.parse(r.body), {
      updated: [],
      failed: [{ id: 'x', reason: 'Not Found' }],
    });
  });

  it('updateAnalyzed: 400 con body inválido y no llama al servicio', async () => {
    const updateAnalyzed = mock.fn();
    const service = { updateAnalyzed } as unknown as Service;
    const c = make({ service });
    const bodies = [
      '{no',
      JSON.stringify({ id: 'a', analyzed: true }),
      JSON.stringify([]),
      JSON.stringify(
        Array.from({ length: 51 }, (_, i) => ({ id: `${i}`, analyzed: true })),
      ),
      JSON.stringify([{ id: 'a', analyzed: 'true' }]),
      JSON.stringify([{ analyzed: true }]),
      JSON.stringify([{ id: 'a' }]),
    ];
    for (const body of bodies) {
      const r = res();
      await c.updateAnalyzed(req(body), r);
      assert.equal(r.status, 400);
    }
    assert.equal(updateAnalyzed.mock.callCount(), 0);
  });
});
