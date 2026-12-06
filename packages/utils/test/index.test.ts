import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { defineErrors } from '@fmarinoa/error-catalog';
import { z } from 'zod';

import { checkSchema } from '../src/index';

const { BadRequestError } = defineErrors({
  BadRequestError: { statusCode: 400 },
});
const schema = z.object({ id: z.string(), n: z.coerce.number() });

describe('checkSchema', () => {
  it('devuelve el output del schema', () => {
    assert.deepEqual(
      checkSchema(schema, { id: 'a', n: '2' }, BadRequestError),
      {
        id: 'a',
        n: 2,
      },
    );
  });

  it('lanza la clase recibida con los issues', () => {
    assert.throws(
      () => checkSchema(schema, { n: 1 }, BadRequestError),
      (e) =>
        e instanceof BadRequestError &&
        e.statusCode === 400 &&
        e.message === 'Validation failed' &&
        e.issues?.[0]?.path === 'id',
    );
  });
});
