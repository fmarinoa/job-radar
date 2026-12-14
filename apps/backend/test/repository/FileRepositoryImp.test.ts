import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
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
    link: `https://x.com/o/${publishedDate}`,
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

  it('createOffers no guarda dos veces el mismo link', async () => {
    await repo.createOffers([offer(1)]);
    const created = await repo.createOffers([offer(1), offer(1), offer(2)]);
    assert.deepEqual(
      created.map((o) => o.publishedDate),
      [2],
    );
    const { items } = await repo.getOffers(new OfferFilter({ limit: 5 }));
    assert.equal(items.length, 2);
  });

  it('createOffers asigna id y creationDate y persiste', async () => {
    const [created] = await repo.createOffers([offer(1)]);
    assert.match(created.id, /^[0-9a-f]{64}$/);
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

  it('getOffers filtra por publishedFrom (inclusivo) y por analyzed', async () => {
    const [a, b, c] = await repo.createOffers([offer(1), offer(2), offer(3)]);
    await repo.updateAnalyzed([{ id: b.id, analyzed: true }]);

    const from2 = await repo.getOffers(
      new OfferFilter({ limit: 5, publishedFrom: 2 }),
    );
    assert.deepEqual(
      from2.items.map((o) => o.publishedDate),
      [3, 2],
    );

    const notAnalyzed = await repo.getOffers(
      new OfferFilter({ limit: 5, analyzed: false }),
    );
    assert.deepEqual(
      notAnalyzed.items.map((o) => o.id).sort(),
      [a.id, c.id].sort(),
    );

    const analyzed = await repo.getOffers(
      new OfferFilter({ limit: 5, analyzed: true }),
    );
    assert.deepEqual(
      analyzed.items.map((o) => o.id),
      [b.id],
    );
  });

  it('updateAnalyzed aplica el analyzed de cada item, fija updateDate y persiste', async () => {
    const [a, b, c] = await repo.createOffers([offer(1), offer(2), offer(3)]);

    const result = await repo.updateAnalyzed([
      { id: a.id, analyzed: true },
      { id: c.id, analyzed: true },
      { id: b.id, analyzed: false },
    ]);

    assert.deepEqual(
      result.updated.map((u) => [u.id, u.analyzed]),
      [
        [a.id, true],
        [b.id, false],
        [c.id, true],
      ],
    );
    assert.deepEqual(result.failed, []);
    const { items } = await repo.getOffers(new OfferFilter({ limit: 5 }));
    assert.deepEqual(
      items.map((o) => [o.id, o.analyzed]),
      [
        [c.id, true],
        [b.id, false],
        [a.id, true],
      ],
    );
    assert.equal(items[0].updateDate, result.updated[2].updateDate);
    assert.equal(typeof items[0].updateDate, 'number');
  });

  it('updateAnalyzed con ids mixtos actualiza los existentes y reporta Not Found', async () => {
    const [a] = await repo.createOffers([offer(1)]);

    const result = await repo.updateAnalyzed([
      { id: a.id, analyzed: true },
      { id: 'nope', analyzed: true },
    ]);

    assert.deepEqual(
      result.updated.map((u) => u.id),
      [a.id],
    );
    assert.deepEqual(result.failed, [{ id: 'nope', reason: 'Not Found' }]);
    const { items } = await repo.getOffers(new OfferFilter({ limit: 5 }));
    assert.equal(items[0].analyzed, true);
  });

  it('updateAnalyzed sin archivo marca todos como Not Found y no lo crea', async () => {
    const result = await repo.updateAnalyzed([{ id: 'x', analyzed: true }]);

    assert.deepEqual(result, {
      updated: [],
      failed: [{ id: 'x', reason: 'Not Found' }],
    });
    await assert.rejects(readFile(join(dir, 'sub/offers.jsonl'), 'utf8'));
  });
});
