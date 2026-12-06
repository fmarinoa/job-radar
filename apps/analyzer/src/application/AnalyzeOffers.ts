import { CatalogError } from '@fmarinoa/error-catalog';
import { type Analysis, type Offer, startOfDay } from '@offers-api/contracts';
import { DateTime } from 'luxon';

import type { Match } from '../domain/Analysis';
import { AnalysisRunError, InvalidAnalysisError } from '../errors';
import type {
  EventPublisher,
  MatchStore,
  OfferAnalyzer,
  OffersSource,
} from './ports';

// ponytail: concurrencia fija de 5 en batches (sin lib); cada batch espera al mas lento
const CONCURRENCY = 5;

interface AnalyzeOffersProps {
  offers: OffersSource;
  analyzer: OfferAnalyzer;
  store: MatchStore;
  events: EventPublisher;
  threshold: number;
  lookbackDays: number;
}

export interface RunSummary {
  fetched: number;
  analyzed: number;
  matches: number;
  skipped: number;
  failed: number;
}

export class AnalyzeOffers {
  constructor(private readonly props: AnalyzeOffersProps) {}

  async run(): Promise<RunSummary> {
    const { offers, analyzer, store, events, threshold, lookbackDays } =
      this.props;

    const pending = await offers.getPending(
      startOfDay(DateTime.fromMillis(Date.now()), lookbackDays),
    );

    const analyzed: { offer: Offer; analysis: Analysis }[] = [];
    const skipped: Offer[] = [];
    let failed = 0;
    for (let i = 0; i < pending.length; i += CONCURRENCY) {
      const batch = pending.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(
        batch.map((o) => analyzer.analyze(o)),
      );
      results.forEach((r, j) => {
        const offer = batch[j];
        if (r.status === 'fulfilled') {
          analyzed.push({ offer, analysis: r.value });
          const { score, verdict, hardFilterViolated } = r.value;
          console.log({
            message: 'offer analyzed',
            offerId: offer.id,
            title: offer.title,
            score,
            verdict,
            hardFilterViolated,
          });
        } else if (r.reason instanceof InvalidAnalysisError) {
          // Permanente: se marca para no reintentarla nunca.
          console.error(
            `invalid analysis, skipping offer ${offer.id}`,
            plain(r.reason),
          );
          skipped.push(offer);
        } else {
          // Transitoria: no se marca, el run falla y la siguiente corrida reintenta.
          failed++;
          console.error(
            `analysis failed for offer ${offer.id}`,
            plain(r.reason),
          );
        }
      });
    }

    const matches: Match[] = analyzed
      .filter((r) => r.analysis.score >= threshold)
      .map(({ offer, analysis }) => ({ offerId: offer.id, analysis, offer }));

    // Orden at-least-once: guardar matches -> evento -> marcar analizadas.
    if (matches.length) {
      await store.save(matches);
      await events.publish(matches);
    }

    // Sin ofertas que marcar no se manda PATCH vacio (el API exige 1 a 50).
    const toMark = [
      ...analyzed.map((r) => r.offer.id),
      ...skipped.map((o) => o.id),
    ];
    const patchFailed = toMark.length ? await offers.markAnalyzed(toMark) : [];
    if (patchFailed.length) {
      console.error('PATCH reported failed ids', patchFailed);
    }

    const summary: RunSummary = {
      fetched: pending.length,
      analyzed: analyzed.length,
      matches: matches.length,
      skipped: skipped.length,
      failed: failed + patchFailed.length,
    };
    console.log(
      `analyzer run: fetched=${summary.fetched} analyzed=${summary.analyzed} matches=${summary.matches} skipped=${summary.skipped} failed=${summary.failed}`,
    );

    if (summary.failed) {
      throw new AnalysisRunError({ detail: { ...summary, patchFailed } });
    }
    return summary;
  }
}

// Objeto plano para logs: Lambda lo emite como JSON sin escapes (como withErrors del backend).
const plain = (error: unknown) =>
  error instanceof CatalogError ? JSON.parse(String(error)) : error;
