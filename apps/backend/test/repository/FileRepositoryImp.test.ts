import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { Offer } from '../../src/domains/Offer';
import { OfferFilter } from '../../src/domains/OfferFilter';
import { FileRepositoryImp } from '../../src/repository/FileRepositoryImp';

const person = { name: 'n', linkProfile: 'https://x.com/p' };
const offer = (publishedDate: number) =>
  new Offer({
    title: 't',
    description: 'd',
    link: 'https://x.com/o',
    location: 'Lima',
    publishedDate,
    publishedMonth: 202601,
    employer: person,
    recruiter: person,
  });

describe('FileRepositoryImp', () => {
  let dir: string;
  let repo: FileRepositoryImp;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'offers-'));
    repo = new FileRepositoryImp({ filePath: join(dir, 'sub/offers.jsonl') });
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('sin archivo devuelve página vacía', async () => {
    assert.deepEqual(await repo.getOffers(new OfferFilter({ limit: 5 })), {
      items: [],
      nextToken: undefined,
    });
  });

  it('createOffers asigna id y creationDate y persiste', async () => {
    const [created] = await repo.createOffers([offer(1)]);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(typeof created.creationDate, 'number');
    const { items } = await repo.getOffers(new OfferFilter({ limit: 5 }));
    assert.equal(items[0].id, created.id);
  });

  it('ordena por publishedDate desc y pagina con nextToken', async () => {
    await repo.createOffers([offer(1), offer(3), offer(2)]);

    const p1 = await repo.getOffers(new OfferFilter({ limit: 2 }));
    assert.deepEqual(
      p1.items.map((o) => o.publishedDate),
      [3, 2],
    );
    assert.ok(p1.nextToken);

    const p2 = await repo.getOffers(
      new OfferFilter({ limit: 2, nextToken: p1.nextToken }),
    );
    assert.deepEqual(
      p2.items.map((o) => o.publishedDate),
      [1],
    );
    assert.equal(p2.nextToken, undefined);
  });

  it('rechaza un nextToken inválido', async () => {
    const nextToken = Buffer.from('{"id":1}').toString('base64url');
    await assert.rejects(
      repo.getOffers(new OfferFilter({ limit: 1, nextToken })),
      /Invalid offers pagination token/,
    );
  });
});
