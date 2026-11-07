import http from 'node:http';
import { controller } from './controllers';

const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
  if (req.url === '/hello' && req.method === 'GET') {
    return controller.sayHello(req, res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
};

const server = http.createServer(handler);

const [host, port] = (
  process.env.AWS_LAMBDA_HTTP_ENDPOINT ?? '0.0.0.0:3000'
).split(':');
server.listen(Number(port), host);
