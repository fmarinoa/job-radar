import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseEvent } from '../../src/application/parseEvent';
import { InvalidEventError } from '../../src/errors';

const item = {
  analysis: {
    score: 80,
    verdict: 'apply',
    reasons: [],
    missingSkills: [],
    redFlags: [],
    hardFilterViolated: false,
  },
  offer: {
    id: 'a',
    title: 't',
    description: '',
    link: 'https://jobs.test/a',
    location: 'Lima',
    employer: { name: 'Acme', linkProfile: 'https://jobs.test/acme' },
    publishedDate: 1,
    publishedMonth: 202612,
    creationDate: 1,
    analyzed: true,
  },
};

const event = (detail: unknown) => ({
  source: 'offers.analyzer',
  'detail-type': 'OffersAnalyzed',
  detail,
});

describe('parseEvent', () => {
  it('devuelve el detail (analysis + offer) de un evento valido', () => {
    assert.deepEqual(parseEvent(event({ matches: [item] })), [item]);
  });

  it('ignora campos extra de EventBridge', () => {
    assert.deepEqual(
      parseEvent({
        ...event({ matches: [item] }),
        id: 'evt-1',
        account: '123',
      }),
      [item],
    );
  });

  for (const [name, input] of [
    ['source distinto', { ...event({ matches: [item] }), source: 'otro' }],
    [
      'detail-type distinto',
      { ...event({ matches: [item] }), 'detail-type': 'Otro' },
    ],
    ['detail con la forma vieja { ids }', event({ ids: ['a'] })],
    ['detail como array (EventBridge lo rechaza)', event([item])],
    ['item sin offer', event({ matches: [{ analysis: item.analysis }] })],
    ['evento nulo', null],
  ] as const) {
    it(`rechaza ${name}`, () => {
      assert.throws(() => parseEvent(input), InvalidEventError);
    });
  }
});
