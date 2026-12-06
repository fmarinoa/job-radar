import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import type { Analysis, Offer } from '@offers-api/contracts';

import { AnalyzeOffers } from '../../src/application/AnalyzeOffers';
import type {
  EventPublisher,
  MatchStore,
  OfferAnalyzer,
  OffersSource,
} from '../../src/application/ports';
import type { Match } from '../../src/domain/Analysis';
import { AnalysisRunError, InvalidAnalysisError } from '../../src/errors';

const offer = (id: string): Offer => ({
  id,
  title: 't',
  description: 'd',
  link: 'https://x.com/o',
  location: 'Lima',
  publishedDate: 1,
  publishedMonth: 202512,
  creationDate: 1,
  employer: { name: 'e', linkProfile: 'https://x.com/e' },
  analyzed: false,
});

const analysis = (score: number): Analysis => ({
  score,
  verdict: score >= 70 ? 'apply' : 'skip',
  reasons: [],
  missingSkills: [],
  redFlags: [],
  hardFilterViolated: false,
});

// 2026-12-02T12:00:00Z es 07:00 en Lima; 7 dias antes, inicio del dia: 2026-11-25 00:00 Lima = 05:00Z.
const NOW = Date.UTC(2026, 11, 2, 12);
const EXPECTED_FROM = Date.UTC(2026, 10, 25, 5);

type Outcome = number | 'throw' | 'invalid';

// Fakes que registran el orden de llamadas en `calls`.
const setup = (
  outcomes: Record<string, Outcome> = {},
  overrides: { offers?: OffersSource } = {},
) => {
  const calls: string[] = [];
  const offers: OffersSource = overrides.offers ?? {
    getPending: async (from) => {
      calls.push(`getPending:${from}`);
      return ['a', 'b', 'c'].map(offer);
    },
    markAnalyzed: async (ids) => {
      calls.push(`markAnalyzed:${ids.join(',')}`);
      return [];
    },
  };
  const analyzer: OfferAnalyzer = {
    analyze: async (o) => {
      calls.push(`analyze:${o.id}`);
      const outcome = outcomes[o.id] ?? 0;
      if (outcome === 'throw') throw new Error('bedrock down');
      if (outcome === 'invalid')
        throw new InvalidAnalysisError({ detail: 'bad shape' });
      return analysis(outcome);
    },
  };
  const store: MatchStore = {
    save: async (matches: Match[]) => {
      calls.push(`saveMatches:${matches.map((m) => m.offerId).join(',')}`);
    },
  };
  const events: EventPublisher = {
    publish: async (matches) => {
      calls.push(`publish:${matches.map((m) => m.offerId).join(',')}`);
    },
  };
  const usecase = new AnalyzeOffers({
    offers,
    analyzer,
    store,
    events,
    threshold: 70,
    lookbackDays: 7,
  });
  return { calls, usecase };
};

describe('AnalyzeOffers', () => {
  beforeEach(() => {
    mock.timers.enable({ apis: ['Date'], now: NOW });
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});
  });
  afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
  });

  it('separa matches de no matches y marca todas las analizadas', async () => {
    const { calls, usecase } = setup({ a: 90, b: 50, c: 70 });

    const summary = await usecase.run();

    assert.deepEqual(summary, {
      fetched: 3,
      analyzed: 3,
      matches: 2,
      skipped: 0,
      failed: 0,
    });
    assert.ok(calls.includes('saveMatches:a,c'));
    assert.ok(calls.includes('publish:a,c'));
    assert.ok(calls.includes('markAnalyzed:a,b,c'));
  });

  it('loguea score, verdict y hardFilterViolated de cada oferta analizada', async () => {
    const { usecase } = setup({ a: 90, b: 50 });
    const log = console.log as unknown as ReturnType<typeof mock.fn>;

    await usecase.run();

    // Una línea de JSON por oferta (consultable con Logs Insights).
    const logged = log.mock.calls
      .map((c) => String(c.arguments[0]))
      .filter((line) => line.includes('"offer analyzed"'))
      .map(
        (line) =>
          JSON.parse(line) as {
            message: string;
            offerId: string;
            score: number;
          },
      );
    assert.deepEqual(logged[0], {
      message: 'offer analyzed',
      offerId: 'a',
      title: 't',
      score: 90,
      verdict: 'apply',
      hardFilterViolated: false,
    });
    assert.deepEqual(
      logged.map((l) => [l.offerId, l.score]),
      [
        ['a', 90],
        ['b', 50],
        ['c', 0],
      ],
    );
  });

  it('calcula publishedFrom como inicio del dia en America/Lima', async () => {
    const { calls, usecase } = setup();

    await usecase.run();

    assert.equal(calls[0], `getPending:${EXPECTED_FROM}`);
  });

  it('respeta el orden: analyze -> saveMatches -> publish -> markAnalyzed', async () => {
    const { calls, usecase } = setup({ a: 90, b: 10, c: 10 });

    await usecase.run();

    assert.deepEqual(calls, [
      `getPending:${EXPECTED_FROM}`,
      'analyze:a',
      'analyze:b',
      'analyze:c',
      'saveMatches:a',
      'publish:a',
      'markAnalyzed:a,b,c',
    ]);
  });

  it('no publica evento ni guarda cuando no hay matches', async () => {
    const { calls, usecase } = setup({ a: 10, b: 20, c: 30 });

    await usecase.run();

    assert.equal(
      calls.some((c) => c.startsWith('saveMatches')),
      false,
    );
    assert.equal(
      calls.some((c) => c.startsWith('publish')),
      false,
    );
  });

  it('error transitorio: no se marca, el resto sigue y el run lanza al final', async () => {
    const { calls, usecase } = setup({ a: 90, b: 'throw', c: 10 });

    await assert.rejects(usecase.run(), (e: { detail: unknown }) => {
      assert.deepEqual(e.detail, {
        fetched: 3,
        analyzed: 2,
        matches: 1,
        skipped: 0,
        failed: 1,
        patchFailed: [],
      });
      return e instanceof AnalysisRunError;
    });

    assert.ok(calls.includes('saveMatches:a'));
    assert.ok(calls.includes('markAnalyzed:a,c'));
  });

  it('salida invalida (permanente): se marca, cuenta como skipped y no lanza', async () => {
    const { calls, usecase } = setup({ a: 90, b: 'invalid', c: 10 });

    const summary = await usecase.run();

    assert.deepEqual(summary, {
      fetched: 3,
      analyzed: 2,
      matches: 1,
      skipped: 1,
      failed: 0,
    });
    assert.ok(calls.includes('markAnalyzed:a,c,b'));
    assert.ok(calls.includes('saveMatches:a'));
  });

  it('una oferta invalida nunca es match aunque el score no llegue', async () => {
    const { calls, usecase } = setup({
      a: 'invalid',
      b: 'invalid',
      c: 'invalid',
    });

    const summary = await usecase.run();

    assert.equal(summary.matches, 0);
    assert.equal(
      calls.some((c) => c.startsWith('saveMatches')),
      false,
    );
    assert.ok(calls.includes('markAnalyzed:a,b,c'));
  });

  it('no manda PATCH ni evento si ninguna oferta se analizo ni se marco', async () => {
    const { calls, usecase } = setup({ a: 'throw', b: 'throw', c: 'throw' });

    await assert.rejects(usecase.run(), AnalysisRunError);

    assert.equal(
      calls.some((c) => c.startsWith('markAnalyzed')),
      false,
    );
    assert.equal(
      calls.some((c) => c.startsWith('publish')),
      false,
    );
  });

  it('sin ofertas pendientes no llama a nada mas', async () => {
    const calls: string[] = [];
    const { usecase } = setup(
      {},
      {
        offers: {
          getPending: async (from) => {
            calls.push(`getPending:${from}`);
            return [];
          },
          markAnalyzed: async () => {
            calls.push('markAnalyzed');
            return [];
          },
        },
      },
    );

    const summary = await usecase.run();

    assert.deepEqual(summary, {
      fetched: 0,
      analyzed: 0,
      matches: 0,
      skipped: 0,
      failed: 0,
    });
    assert.deepEqual(calls, [`getPending:${EXPECTED_FROM}`]);
  });

  it('si el PATCH reporta ids fallidos, lanza', async () => {
    const { usecase } = setup(
      {},
      {
        offers: {
          getPending: async () => [offer('a')],
          markAnalyzed: async () => [{ id: 'a', reason: 'Not Found' }],
        },
      },
    );

    await assert.rejects(usecase.run(), AnalysisRunError);
  });
});
