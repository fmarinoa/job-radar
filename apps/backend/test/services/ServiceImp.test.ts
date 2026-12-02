import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { Offer, type OfferPage } from '../../src/domains/Offer';
import { OfferFilter } from '../../src/domains/OfferFilter';
import type { DbRepository } from '../../src/repository/DbRepository';
import { ServiceImp } from '../../src/services/ServiceImp';

const NOW = new Date('2026-01-15T12:00:00Z'); // 07:00 en Lima
// publishedDate es la medianoche de Lima (UTC-5) del día publicado
const LIMA_JAN_15 = Date.parse('2026-01-15T05:00:00Z');
const LIMA_JAN_14 = Date.parse('2026-01-14T05:00:00Z');

describe('ServiceImp', () => {
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: NOW }));
  afterEach(() => mock.timers.reset());

  it('createOffers calcula publishedDate/Month antes de guardar y devuelve solo ids', async () => {
    let received: Offer[] = [];
    const db = {
      createOffers: async (offers: Offer[]) => {
        received = offers;
        return offers.map((o, i) => new Offer({ ...o, id: `id-${i}` }));
      },
    } as unknown as DbRepository;
    const service = new ServiceImp({ db });

    const res = await service.createOffers([
      new Offer({ publishedHowLongHours: 2 }),
    ]);

    // 2026-01-15 07:00 Lima - 2h: medianoche de Lima del 15
    assert.equal(received[0].publishedDate, LIMA_JAN_15);
    assert.equal(received[0].publishedMonth, 202601);
    assert.deepEqual(res, [new Offer({ id: 'id-0' })]);
  });

  it('createOffers con varias ofertas: calcula la fecha de cada una y devuelve los ids en orden', async () => {
    let received: Offer[] = [];
    const db = {
      createOffers: async (offers: Offer[]) => {
        received = offers;
        return offers.map((o, i) => new Offer({ ...o, id: `id-${i}` }));
      },
    } as unknown as DbRepository;

    const res = await new ServiceImp({ db }).createOffers(
      [1, 5, 30].map((h) => new Offer({ publishedHowLongHours: h })),
    );

    assert.deepEqual(
      received.map((o) => o.publishedDate),
      [LIMA_JAN_15, LIMA_JAN_15, LIMA_JAN_14],
    );
    assert.deepEqual(res, [
      new Offer({ id: 'id-0' }),
      new Offer({ id: 'id-1' }),
      new Offer({ id: 'id-2' }),
    ]);
  });

  it('getOffers delega el filtro al repositorio', async () => {
    const page: OfferPage = { items: [], nextToken: 'n' };
    const filter = new OfferFilter({ limit: 3 });
    const getOffers = mock.fn(async (_: OfferFilter) => page);
    const service = new ServiceImp({
      db: { getOffers } as unknown as DbRepository,
    });

    assert.equal(await service.getOffers(filter), page);
    assert.equal(getOffers.mock.calls[0].arguments[0], filter);
  });
});
