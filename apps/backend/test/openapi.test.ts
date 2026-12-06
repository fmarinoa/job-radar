import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  schemaOfferUpdateResult,
  schemaOfferUpdates,
} from '@offers-api/contracts';
import { z } from 'zod';

import { schema as offerFilter } from '../src/domains/OfferFilter';
import { buildOpenApi } from '../src/openapi';

type Paths = {
  paths: Record<
    string,
    Record<
      string,
      {
        parameters: { name: string; required: boolean }[];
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

test('buildOpenApi: PATCH con body y 200 y GET con los query nuevos', () => {
  const spec = buildOpenApi([
    {
      route: 'GET /offers',
      summary: 's',
      query: offerFilter,
      response: { status: 200, schema: z.object({}) },
    },
    {
      route: 'PATCH /offers',
      summary: 's',
      body: schemaOfferUpdates,
      response: { status: 200, schema: schemaOfferUpdateResult },
      extraStatuses: [207],
    },
  ]) as unknown as Paths;

  const params = spec.paths['/offers'].get.parameters.map((p) => p.name);
  assert.deepEqual(params, ['limit', 'nextToken', 'publishedFrom', 'analyzed']);
  assert.ok(
    spec.paths['/offers'].patch.requestBody.content['application/json'],
  );
  assert.ok(spec.paths['/offers'].patch.responses['200']);
  assert.ok(spec.paths['/offers'].patch.responses['207']);
});
