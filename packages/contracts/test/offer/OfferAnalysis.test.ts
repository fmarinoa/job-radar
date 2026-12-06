import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { schemaAnalysis, schemaOfferAnalysis } from '../../src/index';

const analysis = {
  score: 80,
  verdict: 'apply',
  reasons: ['stack match'],
  missingSkills: [],
  redFlags: [],
  hardFilterViolated: false,
};

const stored = {
  ...analysis,
  id: '1',
  offerId: 'o1',
  creationDate: 1234,
};

describe('schemaAnalysis', () => {
  it('acepta un analisis valido', () => {
    assert.ok(schemaAnalysis.safeParse(analysis).success);
  });

  for (const key of Object.keys(analysis)) {
    it(`falla si falta ${key}`, () => {
      assert.equal(
        schemaAnalysis.safeParse({ ...analysis, [key]: undefined }).success,
        false,
      );
    });
  }

  it('score fuera de 0..100 o no entero falla', () => {
    assert.equal(
      schemaAnalysis.safeParse({ ...analysis, score: 101 }).success,
      false,
    );
    assert.equal(
      schemaAnalysis.safeParse({ ...analysis, score: 1.5 }).success,
      false,
    );
  });

  it('verdict distinto de apply|skip falla', () => {
    assert.equal(
      schemaAnalysis.safeParse({ ...analysis, verdict: 'maybe' }).success,
      false,
    );
  });
});

describe('schemaOfferAnalysis', () => {
  it('acepta un item almacenado valido', () => {
    assert.ok(schemaOfferAnalysis.safeParse(stored).success);
  });

  for (const key of ['id', 'offerId', 'creationDate']) {
    it(`falla si falta ${key}`, () => {
      assert.equal(
        schemaOfferAnalysis.safeParse({ ...stored, [key]: undefined }).success,
        false,
      );
    });
  }
});
