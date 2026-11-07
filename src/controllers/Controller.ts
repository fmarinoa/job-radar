import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Service } from '../services/Service';

export interface ControllerProps {
  service: Service;
}
export class Controller {
  constructor(private readonly props: ControllerProps) {}

  sayHello(req: IncomingMessage, res: ServerResponse) {
    const {
      headers: { host },
    } = req;
    const result = this.props.service.hello(host ?? 'unknown');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}
