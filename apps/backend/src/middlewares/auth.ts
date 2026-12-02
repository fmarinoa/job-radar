import { createHash, timingSafeEqual } from 'node:crypto';
import type http from 'node:http';
import { z } from 'zod';

import { API_CLIENTS } from '..';
import { UnauthorizedError } from '../errors';

type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => unknown;

const sha256 = (value: string) => createHash('sha256').update(value).digest();

// [{"name":"client","hash":"sha256:<hex del token>","expirationDate":<epoch millis>}]
// Inválido: falla al arrancar. Vacío: todo 401.
const clients = z
  .array(
    z.object({
      name: z.string().min(1),
      hash: z.string().regex(/^sha256:[0-9a-f]{64}$/),
      expirationDate: z.number().int().positive(),
    }),
  )
  .parse(JSON.parse(API_CLIENTS ?? '[]'))
  .map(({ hash, ...client }) => ({
    ...client,
    hash: Buffer.from(hash.slice('sha256:'.length), 'hex'),
  }));

// Devuelve la app dueña del token, o undefined.
const authenticate = (req: http.IncomingMessage) => {
  const token = req.headers.authorization?.match(
    /^Bearer (ofk_[A-Za-z0-9_-]{43})$/,
  )?.[1];
  if (!token) return;
  const digest = sha256(token);
  const client = clients.find((c) => timingSafeEqual(digest, c.hash));
  if (client && Date.now() >= client.expirationDate) {
    console.warn(`client='${client.name}' | token expired`);
    return;
  }
  return client?.name;
};

/** Responde 401 si el Bearer no corresponde a ninguna app; si no, delega en `next`. */
export const withAuth =
  (next: Handler): Handler =>
  (req, res) => {
    const client = authenticate(req);
    if (!client) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(new UnauthorizedError()));
    }

    const label = `client='${client}' | ${req.method} ${req.url}`;
    const start = Date.now();

    console.log(label);
    res.on('close', () =>
      console.log(`${label} | ${res.statusCode} | ${Date.now() - start}ms`),
    );

    return next(req, res);
  };
