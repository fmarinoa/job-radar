import type { IncomingMessage, ServerResponse } from 'node:http';

import { Offer } from '../domains/Offer';
import { OfferFilter } from '../domains/OfferFilter';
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
          reject(error);
        }
      });
      req.on('error', (error) => {
        reject(error);
      });
    });
  }

  async createOffer(req: IncomingMessage, res: ServerResponse) {
    try {
      const body = await this.getRequestBody(req);

      if (!body) {
        throw new Error('Invalid request body');
      }

      const result = await this.props.service.createOffers(
        Offer.instanceForCreate(body),
      );

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (error) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: (error as Error).message }));
    }
  }

  async getOffers(req: IncomingMessage, res: ServerResponse) {
    try {
      const filter = OfferFilter.instance(
        Object.fromEntries(
          new URL(req.url ?? '/', 'http://localhost').searchParams,
        ),
      );

      const result = await this.props.service.getOffers(filter);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (error) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: (error as Error).message }));
    }
  }
}
