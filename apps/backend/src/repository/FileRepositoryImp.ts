import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { OfferPage, OfferUpdateResult } from '@job-radar/contracts';

import type { Offer } from '../domains/Offer';
import type { OfferAnalyzed } from '../domains/OfferAnalyzed';
import type { OfferFilter } from '../domains/OfferFilter';
import { marshalOffer, unmarshalOffer } from './common';
import type { DbRepository } from './DbRepository';

interface FileRepositoryImpProps {
  filePath: string;
}

export class FileRepositoryImp implements DbRepository {
  private queue = Promise.resolve();

  constructor(private readonly props: FileRepositoryImpProps) {}

  private get filePath() {
    return this.props.filePath;
  }

  createOffers(offers: Offer[]): Promise<Offer[]> {
    return this.runExclusive(async () => {
      const fresh = new Map(
        offers.map((o) => {
          const item = marshalOffer(o) as Offer;
          return [item.id, item];
        }),
      );
      for (const { id } of await this.readOffers()) fresh.delete(id);
      const createdOffers = [...fresh.values()];
      if (!createdOffers.length) return [];
      await mkdir(dirname(this.filePath), { recursive: true });
      await appendFile(
        this.filePath,
        `${createdOffers.map((offer) => JSON.stringify(offer)).join('\n')}\n`,
        'utf8',
      );
      return createdOffers.map((item) => unmarshalOffer(item));
    });
  }

  updateAnalyzed(items: OfferAnalyzed[]): Promise<OfferUpdateResult> {
    return this.runExclusive(async () => {
      const contents = await readFile(this.filePath, 'utf8').catch((error) => {
        if (error.code === 'ENOENT') return '';
        throw error;
      });
      const updateDate = Date.now();
      const wanted = new Map(items.map(({ id, analyzed }) => [id, analyzed]));
      const updated = new Map<string, OfferUpdateResult['updated'][number]>();
      const lines = contents
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const offer = JSON.parse(line);
          if (!wanted.has(offer.id)) return line;
          const analyzed = wanted.get(offer.id) as boolean;
          updated.set(offer.id, { id: offer.id, analyzed, updateDate });
          return JSON.stringify({ ...offer, analyzed, updateDate });
        });
      if (updated.size) {
        await writeFile(this.filePath, `${lines.join('\n')}\n`, 'utf8');
      }
      return {
        updated: [...updated.values()],
        failed: items
          .filter(({ id }) => !updated.has(id))
          .map(({ id }) => ({ id, reason: 'Not Found' })),
      };
    });
  }

  getOffers({
    limit,
    nextToken,
    publishedFrom,
    analyzed,
  }: OfferFilter): Promise<OfferPage> {
    return this.runExclusive(async () => {
      const cursor = nextToken ? this.decodeToken(nextToken) : undefined;
      const offers = (await this.readOffers()).filter(
        (offer) =>
          (publishedFrom === undefined ||
            offer.publishedDate >= publishedFrom) &&
          (analyzed === undefined || offer.analyzed === analyzed),
      );
      offers.sort(
        (a, b) => b.publishedDate - a.publishedDate || b.id.localeCompare(a.id),
      );

      const matchingOffers = cursor
        ? offers.filter(
            (offer) =>
              offer.publishedDate < cursor.publishedDate ||
              (offer.publishedDate === cursor.publishedDate &&
                offer.id.localeCompare(cursor.id) < 0),
          )
        : offers;
      const items = matchingOffers.slice(0, limit);
      const lastItem = items.at(-1);

      return {
        items,
        nextToken:
          lastItem && matchingOffers.length > items.length
            ? Buffer.from(
                JSON.stringify({
                  publishedDate: lastItem.publishedDate,
                  id: lastItem.id,
                }),
              ).toString('base64url')
            : undefined,
      };
    });
  }

  private async readOffers(): Promise<Offer[]> {
    let contents: string;
    try {
      contents = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return [];
      }
      throw error;
    }

    return contents
      .split('\n')
      .filter(Boolean)
      .map((l) => unmarshalOffer(JSON.parse(l)));
  }

  private decodeToken(nextToken: string): {
    publishedDate: number;
    id: string;
  } {
    const cursor: unknown = JSON.parse(
      Buffer.from(nextToken, 'base64url').toString('utf8'),
    );
    if (
      typeof cursor !== 'object' ||
      cursor === null ||
      !('publishedDate' in cursor) ||
      typeof cursor.publishedDate !== 'number' ||
      !Number.isFinite(cursor.publishedDate) ||
      !('id' in cursor) ||
      typeof cursor.id !== 'string'
    ) {
      throw new Error('Invalid offers pagination token');
    }
    return { publishedDate: cursor.publishedDate, id: cursor.id };
  }

  private runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}
