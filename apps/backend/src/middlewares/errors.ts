import type http from 'node:http';
import { CatalogError } from '@fmarinoa/error-catalog';

import { InternalError } from '../errors';

type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => unknown;

/** Convierte cualquier error lanzado por `next` en la respuesta del catálogo y lo loguea. */
export const withErrors =
  (next: Handler): Handler =>
  async (req, res) => {
    try {
      await next(req, res);
    } catch (error) {
      const e =
        error instanceof CatalogError
          ? error
          : new InternalError({ detail: error });
      // Objeto plano: Lambda lo emite como JSON en los logs, sin escapes.
      console.error(JSON.parse(String(e)));
      if (res.headersSent) return res.end();
      res.writeHead(e.statusCode, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(e));
    }
  };
