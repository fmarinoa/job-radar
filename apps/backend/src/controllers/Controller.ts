import type { IncomingMessage, ServerResponse } from 'node:http';

import { Offer } from '../domains/Offer';
import { OfferAnalyzed } from '../domains/OfferAnalyzed';
import { OfferFilter } from '../domains/OfferFilter';
import { BadRequestError } from '../errors';
import type { Service } from '../services/Service';

interface ControllerProps {
  service: Service;
}
export class Controller {
  constructor(private readonly props: ControllerProps) {}

  private getRequestBody(req: IncomingMessage): Promise<unknown> {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const data = JSON.parse(body);
          resolve(data);
        } catch (error) {
          reject(
            new BadRequestError({
              message: 'Invalid JSON body',
              detail: error,
            }),
          );
        }
      });
      req.on('error', (error) => {
        reject(error);
      });
    });
  }

  async createOffer(req: IncomingMessage, res: ServerResponse) {
    const body = await this.getRequestBody(req);

    if (!body) {
      throw new BadRequestError({ message: 'Invalid request body' });
    }

    console.log('createOffer: body', body);

    const result = await this.props.service.createOffers(
      Offer.instanceForCreate(body),
    );

    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }

  async getOffers(req: IncomingMessage, res: ServerResponse) {
    const filter = OfferFilter.instance(
      Object.fromEntries(
        new URL(req.url ?? '/', 'http://localhost').searchParams,
      ),
    );

    const result = await this.props.service.getOffers(filter);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }

  async updateAnalyzed(req: IncomingMessage, res: ServerResponse) {
    const items = OfferAnalyzed.instance(await this.getRequestBody(req));

    const result = await this.props.service.updateAnalyzed(items);

    // 207 si algún item no se pudo actualizar; el body siempre trae updated y failed
    res.writeHead(result.failed.length ? 207 : 200, {
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify(result));
  }
}
