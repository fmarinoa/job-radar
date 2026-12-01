import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import { buildOpenApi } from '../src/openapi';

type Paths = {
  paths: Record<
    string,
    Record<
      string,
      {
        parameters: { required: boolean }[];
        requestBody: { content: Record<string, unknown> };
        responses: Record<string, unknown>;
      }
    >
  >;
};

test('buildOpenApi: query opcional, body y respuesta', () => {
  const spec = buildOpenApi([
    {
      route: 'GET /x',
      summary: 's',
      query: z.object({ limit: z.coerce.number().default(10) }),
      response: { status: 200, schema: z.object({ ok: z.boolean() }) },
    },
    {
      route: 'POST /x',
      summary: 's',
      body: z.object({ a: z.string() }),
      response: { status: 201, schema: z.object({}) },
    },
  ]) as unknown as Paths;

  assert.equal(spec.paths['/x'].get.parameters[0].required, false);
  assert.ok(spec.paths['/x'].post.requestBody.content['application/json']);
  assert.ok(spec.paths['/x'].post.responses['201']);
  assert.ok(!JSON.stringify(spec).includes('$schema'));
});
