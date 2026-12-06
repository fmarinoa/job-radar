import http from 'node:http';
import {
  schemaOfferPage,
  schemaOfferUpdateResult,
  schemaOfferUpdates,
  schemaResponse,
} from '@offers-api/contracts';

import { AWS_LAMBDA_HTTP_ENDPOINT } from '.';
import { controller } from './controllers';
import { schemaForCreate } from './domains/Offer';
import { schema as offerFilter } from './domains/OfferFilter';
import { NotFoundError } from './errors';
import { withAuth } from './middlewares/auth';
import { withErrors } from './middlewares/errors';
import { buildOpenApi, type RouteDoc } from './openapi';

type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => unknown;

const api: (RouteDoc & { handler: Handler })[] = [
  {
    route: 'POST /offers',
    handler: (req, res) => controller.createOffer(req, res),
    summary: 'Create offers',
    body: schemaForCreate,
    response: { status: 201, schema: schemaResponse },
  },
  {
    route: 'GET /offers',
    handler: (req, res) => controller.getOffers(req, res),
    summary: 'List offers',
    query: offerFilter,
    response: { status: 200, schema: schemaOfferPage },
  },
  {
    route: 'PATCH /offers',
    handler: (req, res) => controller.updateAnalyzed(req, res),
    summary: 'Mark offers as analyzed',
    body: schemaOfferUpdates,
    response: { status: 200, schema: schemaOfferUpdateResult },
    extraStatuses: [207],
  },
];

const openapi = JSON.stringify(buildOpenApi(api));

const routes: Record<string, Handler> = Object.fromEntries(
  api.map((r) => [r.route, r.handler]),
);

const serveOpenApi: Handler = (_req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(openapi);
};

const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
  const route = routes[`${req.method} ${req.url?.split('?')[0]}`];

  if (route) {
    return route(req, res);
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(new NotFoundError()));
};

const authed = withAuth(handler);
const server = http.createServer(
  withErrors((req, res) =>
    req.method === 'GET' && req.url?.split('?')[0] === '/openapi.json'
      ? serveOpenApi(req, res)
      : authed(req, res),
  ),
);
const [host, port] = (AWS_LAMBDA_HTTP_ENDPOINT ?? '0.0.0.0:3000').split(':');

server.listen(Number(port), host);
