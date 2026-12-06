import {
  type Offer,
  type OfferUpdates,
  schemaOfferPage,
  schemaOfferUpdateResult,
} from '@offers-api/contracts';

import type { FailedId, OffersSource } from '../application/ports';
import { OffersApiError } from '../errors';

interface OffersApiClientProps {
  baseUrl: string;
  getToken: () => Promise<string>;
  fetch?: typeof fetch;
}

const CHUNK = 50;

export class OffersApiClient implements OffersSource {
  constructor(private readonly props: OffersApiClientProps) {}

  private async request(
    path: string,
    init: RequestInit = {},
  ): Promise<Response> {
    const { baseUrl, getToken, fetch: doFetch = fetch } = this.props;
    const token = await getToken();
    return doFetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: {
        ...init.headers,
        Authorization: `Bearer ${token}`,
      },
    });
  }

  // ponytail: sin cap de paginas; el backend siempre termina con nextToken ausente
  async getPending(publishedFrom: number): Promise<Offer[]> {
    const offers: Offer[] = [];
    let nextToken: string | undefined;
    do {
      const query = new URLSearchParams({
        analyzed: 'false',
        publishedFrom: String(publishedFrom),
        limit: String(CHUNK),
      });
      if (nextToken) query.set('nextToken', nextToken);
      const res = await this.request(`/offers?${query}`);
      if (!res.ok) {
        throw new OffersApiError({
          detail: { operation: 'GET /offers', status: res.status },
        });
      }
      const parsed = schemaOfferPage.safeParse(await res.json());
      if (!parsed.success) {
        throw OffersApiError.fromIssues(
          'Invalid GET /offers response',
          parsed.error.issues,
        );
      }
      offers.push(...parsed.data.items);
      nextToken = parsed.data.nextToken;
    } while (nextToken);
    return offers;
  }

  async markAnalyzed(ids: string[]): Promise<FailedId[]> {
    const failed: FailedId[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const body: OfferUpdates = ids
        .slice(i, i + CHUNK)
        .map((id) => ({ id, analyzed: true }));
      const res = await this.request('/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status !== 200 && res.status !== 207) {
        throw new OffersApiError({
          detail: { operation: 'PATCH /offers', status: res.status },
        });
      }
      const parsed = schemaOfferUpdateResult.safeParse(await res.json());
      if (!parsed.success) {
        throw OffersApiError.fromIssues(
          'Invalid PATCH /offers response',
          parsed.error.issues,
        );
      }
      failed.push(...parsed.data.failed);
    }
    return failed;
  }
}
