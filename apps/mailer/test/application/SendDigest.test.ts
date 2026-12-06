import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import type { AnalyzedOffer } from '@offers-api/contracts';

import type { Digest } from '../../src/application/ports';
import { SendDigest } from '../../src/application/SendDigest';

const item = (id: string, score: number): AnalyzedOffer => ({
  analysis: {
    score,
    verdict: 'apply',
    reasons: [],
    missingSkills: [],
    redFlags: [],
    hardFilterViolated: false,
  },
  offer: {
    id,
    title: `Oferta ${id}`,
    description: '',
    link: `https://jobs.test/${id}`,
    location: 'Lima',
    employer: { name: 'Acme', linkProfile: 'https://jobs.test/acme' },
    publishedDate: 1,
    publishedMonth: 202612,
    creationDate: 1,
    analyzed: true,
  },
});

const setup = () => {
  const sent: Digest[] = [];
  const job = new SendDigest({
    mailer: {
      send: async (digest) => {
        sent.push(digest);
      },
    },
  });
  return { job, sent };
};

describe('SendDigest', () => {
  beforeEach(() => mock.method(console, 'info', () => {}));
  afterEach(() => mock.restoreAll());

  it('envia una vez con el digest renderizado desde el evento', async () => {
    const { job, sent } = setup();

    await job.run([item('a', 80)]);

    assert.equal(sent.length, 1);
    assert.ok(sent[0].html.includes('Oferta a'));
    assert.ok(sent[0].text.includes('Oferta a'));
  });

  it('dedupea por offer.id', async () => {
    const { job, sent } = setup();

    await job.run([item('a', 80), item('a', 80)]);

    assert.match(sent[0].subject, /1 coincidencia /);
  });

  it('sin items no envia nada', async () => {
    const { job, sent } = setup();

    await job.run([]);

    assert.equal(sent.length, 0);
  });
});
