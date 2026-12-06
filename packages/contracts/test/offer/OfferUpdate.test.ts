import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { schemaOfferUpdateResult, schemaOfferUpdates } from '../../src/index';

describe('schemaOfferUpdates', () => {
  it('acepta de 1 a 50 updates', () => {
    assert.ok(
      schemaOfferUpdates.safeParse([{ id: 'a', analyzed: true }]).success,
    );
    assert.equal(schemaOfferUpdates.safeParse([]).success, false);
    const fifty = Array.from({ length: 50 }, (_, i) => ({
      id: `${i}`,
      analyzed: true,
    }));
    assert.ok(schemaOfferUpdates.safeParse(fifty).success);
    assert.equal(
      schemaOfferUpdates.safeParse([...fifty, { id: 'x', analyzed: true }])
        .success,
      false,
    );
  });

  it('falla si falta id o analyzed no es boolean', () => {
    assert.equal(
      schemaOfferUpdates.safeParse([{ analyzed: true }]).success,
      false,
    );
    assert.equal(
      schemaOfferUpdates.safeParse([{ id: 'a', analyzed: 'yes' }]).success,
      false,
    );
  });
});

describe('schemaOfferUpdateResult', () => {
  it('acepta un resultado valido con updated y failed', () => {
    const result = {
      updated: [{ id: 'a', analyzed: true, updateDate: 1 }],
      failed: [{ id: 'b', reason: 'Not Found' }],
    };
    assert.ok(schemaOfferUpdateResult.safeParse(result).success);
  });

  it('falla si falta updateDate en updated o reason en failed', () => {
    assert.equal(
      schemaOfferUpdateResult.safeParse({
        updated: [{ id: 'a', analyzed: true }],
        failed: [],
      }).success,
      false,
    );
    assert.equal(
      schemaOfferUpdateResult.safeParse({
        updated: [],
        failed: [{ id: 'b' }],
      }).success,
      false,
    );
  });

  it('falla si falta alguna de las listas', () => {
    assert.equal(
      schemaOfferUpdateResult.safeParse({ updated: [] }).success,
      false,
    );
  });
});
