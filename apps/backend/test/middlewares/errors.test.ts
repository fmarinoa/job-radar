import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { before, describe, it, mock } from 'node:test';

import { BadRequestError } from '../../src/errors';
import { withErrors } from '../../src/middlewares/errors';

const res = (headersSent = false) => {
  const out = { status: 0, body: '', ended: false, headersSent };
  return Object.assign(out, {
    writeHead: (s: number) => {
      out.status = s;
    },
    end: (b = '') => {
      out.body = b;
      out.ended = true;
    },
  }) as typeof out & ServerResponse;
};

const run = async (fn: () => unknown, r = res()) => {
  await withErrors(fn)({} as IncomingMessage, r);
  return r;
};

describe('withErrors', () => {
  before(() => mock.method(console, 'error', () => {}));

  it('sin error no toca la respuesta', async () => {
    const r = await run(() => {});
    assert.equal(r.status, 0);
    assert.equal(r.ended, false);
  });

  it('error del catálogo -> su statusCode y body', async () => {
    const r = await run(() => {
      throw new BadRequestError({ message: 'x' });
    });
    assert.equal(r.status, 400);
    assert.deepEqual(JSON.parse(r.body), { message: 'x' });
  });

  it('error desconocido -> 500 sin filtrar el mensaje', async () => {
    const r = await run(async () => {
      throw new Error('secreto');
    });
    assert.equal(r.status, 500);
    assert.deepEqual(JSON.parse(r.body), { message: 'Internal Server Error' });
  });

  it('headers ya enviados: solo cierra la respuesta', async () => {
    const r = await run(() => {
      throw new Error('x');
    }, res(true));
    assert.equal(r.status, 0);
    assert.equal(r.ended, true);
  });
});
