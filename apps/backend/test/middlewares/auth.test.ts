import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { before, describe, it, mock } from 'node:test';

const token = (c: string) => `ofk_${c.repeat(43)}`;
const hash = (t: string) =>
  `sha256:${createHash('sha256').update(t).digest('hex')}`;

// auth.ts lee API_CLIENTS al cargarse: fijarlo antes del import dinámico.
process.env.API_CLIENTS = JSON.stringify([
  { name: 'ok', hash: hash(token('a')), expirationDate: Date.now() + 60_000 },
  { name: 'old', hash: hash(token('b')), expirationDate: Date.now() - 1 },
]);

describe('withAuth', () => {
  let withAuth: typeof import('../../src/middlewares/auth').withAuth;
  before(async () => {
    mock.method(console, 'log', () => {});
    mock.method(console, 'warn', () => {});
    ({ withAuth } = await import('../../src/middlewares/auth'));
  });

  const run = (authorization?: string) => {
    const next = mock.fn();
    const out = { status: 0, body: '' };
    const res = {
      on: () => {},
      writeHead: (s: number) => {
        out.status = s;
      },
      end: (b: string) => {
        out.body = b;
      },
    } as unknown as ServerResponse;
    withAuth(next)({ headers: { authorization } } as IncomingMessage, res);
    return { next, out };
  };

  it('token válido delega en next', () => {
    const { next, out } = run(`Bearer ${token('a')}`);
    assert.equal(next.mock.callCount(), 1);
    assert.equal(out.status, 0);
  });

  for (const [name, header] of [
    ['sin header', undefined],
    ['token desconocido', `Bearer ${token('c')}`],
    ['token vencido', `Bearer ${token('b')}`],
    ['formato inválido', 'Bearer nope'],
    ['esquema distinto', `Basic ${token('a')}`],
  ] as const) {
    it(`401 ${name}`, () => {
      const { next, out } = run(header);
      assert.equal(next.mock.callCount(), 0);
      assert.equal(out.status, 401);
      assert.deepEqual(JSON.parse(out.body), { message: 'Unauthorized' });
    });
  }
});
