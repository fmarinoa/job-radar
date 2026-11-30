import http from 'node:http';

import { AWS_LAMBDA_HTTP_ENDPOINT } from '.';
import { controller } from './controllers';
import { withAuth } from './middlewares/auth';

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

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Resource Not Found' }));
};

const server = http.createServer(withAuth(handler));
const [host, port] = (AWS_LAMBDA_HTTP_ENDPOINT ?? '0.0.0.0:3000').split(':');

server.listen(Number(port), host);
