import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  schemaAnalyzedOffer,
  schemaOffersAnalyzedEvent,
} from '../../src/index';

const item = {
  analysis: {
    score: 80,
    verdict: 'apply',
    reasons: ['stack match'],
    missingSkills: [],
    redFlags: [],
    hardFilterViolated: false,
  },
  offer: {
    id: '1',
    title: 't',
    description: 'd',
    link: 'https://x.com/o',
    location: 'Lima',
    employer: { name: 'Acme', linkProfile: 'https://x.com/e' },
    publishedDate: 1,
    publishedMonth: 1,
    creationDate: 1,
    analyzed: false,
  },
};

const event = {
  source: 'offers.analyzer',
  'detail-type': 'OffersAnalyzed',
  detail: { matches: [item] },
};

describe('schemaAnalyzedOffer', () => {
  it('acepta analysis + offer', () => {
    assert.ok(schemaAnalyzedOffer.safeParse(item).success);
  });

  it('falla si falta analysis u offer', () => {
    assert.equal(
      schemaAnalyzedOffer.safeParse({ offer: item.offer }).success,
      false,
    );
    assert.equal(
      schemaAnalyzedOffer.safeParse({ analysis: item.analysis }).success,
      false,
    );
  });
});

describe('schemaOffersAnalyzedEvent', () => {
  it('acepta un evento valido', () => {
    assert.ok(schemaOffersAnalyzedEvent.safeParse(event).success);
  });

  it('source y detail-type deben ser exactamente los literales', () => {
    assert.equal(
      schemaOffersAnalyzedEvent.safeParse({ ...event, source: 'otro' }).success,
      false,
    );
    assert.equal(
      schemaOffersAnalyzedEvent.safeParse({ ...event, 'detail-type': 'Otro' })
        .success,
      false,
    );
  });

  it('falla si falta detail, si es un array o tiene la forma vieja { ids }', () => {
    const { detail: _, ...noDetail } = event;
    assert.equal(schemaOffersAnalyzedEvent.safeParse(noDetail).success, false);
    assert.equal(
      schemaOffersAnalyzedEvent.safeParse({ ...event, detail: { ids: ['a'] } })
        .success,
      false,
    );
    assert.equal(
      schemaOffersAnalyzedEvent.safeParse({ ...event, detail: [item] }).success,
      false,
    );
  });
});
