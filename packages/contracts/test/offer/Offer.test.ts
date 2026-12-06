import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { schemaOffer, schemaOfferPage } from '../../src/index';

const offer = {
  id: '1',
  title: 'Backend Engineer',
  description: 'Node y AWS',
  link: 'https://x.com/o',
  location: 'Lima',
  publishedDate: 1,
  publishedMonth: 202612,
  creationDate: 2,
  analyzed: false,
  employer: { name: 'Acme', linkProfile: 'https://x.com/e' },
};

describe('schemaOffer', () => {
  it('acepta una oferta valida (updateDate y recruiter opcionales)', () => {
    assert.ok(schemaOffer.safeParse(offer).success);
    assert.ok(
      schemaOffer.safeParse({
        ...offer,
        updateDate: 3,
        recruiter: { name: 'R', linkProfile: 'https://x.com/r' },
      }).success,
    );
  });

  for (const key of [
    'id',
    'title',
    'description',
    'link',
    'location',
    'publishedDate',
    'publishedMonth',
    'creationDate',
    'analyzed',
    'employer',
  ]) {
    it(`falla si falta ${key}`, () => {
      assert.equal(
        schemaOffer.safeParse({ ...offer, [key]: undefined }).success,
        false,
      );
    });
  }

  it('falla con link o employer.linkProfile que no son URL', () => {
    assert.equal(
      schemaOffer.safeParse({ ...offer, link: 'no-url' }).success,
      false,
    );
    assert.equal(
      schemaOffer.safeParse({
        ...offer,
        employer: { name: 'Acme', linkProfile: 'no-url' },
      }).success,
      false,
    );
  });
});

describe('schemaOfferPage', () => {
  it('acepta una pagina con y sin nextToken', () => {
    assert.ok(schemaOfferPage.safeParse({ items: [offer] }).success);
    assert.ok(
      schemaOfferPage.safeParse({ items: [offer], nextToken: 't' }).success,
    );
  });

  it('falla si items no es un array de ofertas validas', () => {
    assert.equal(schemaOfferPage.safeParse({}).success, false);
    assert.equal(
      schemaOfferPage.safeParse({ items: [{ id: 'x' }] }).success,
      false,
    );
  });
});
