import http from 'node:http';

import { AWS_LAMBDA_HTTP_ENDPOINT, OFFERS_TABLE_NAME } from '.';
import { controller } from './controllers';
import { startDynaliteServer } from './repository/DynaliteServer';

await startDynaliteServer({
  tableName: OFFERS_TABLE_NAME,
});

const routes: Record<
  string,
  (req: http.IncomingMessage, res: http.ServerResponse) => unknown
> = {
  'POST /offers': (req, res) => controller.createOffer(req, res),
  'GET /offers': (req, res) => controller.getOffers(req, res),
};

const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
  const route = routes[`${req.method} ${req.url?.split('?')[0]}`];

  if (route) {
    return route(req, res);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
};

const server = http.createServer(handler);
const [host, port] = (AWS_LAMBDA_HTTP_ENDPOINT ?? '0.0.0.0:3000').split(':');

server.listen(Number(port), host);
