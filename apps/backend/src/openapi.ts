import { z } from 'zod';

import { errors } from './errors';

export interface RouteDoc {
  route: string; // "METHOD /path"
  summary: string;
  query?: z.ZodObject;
  body?: z.ZodType;
  response: { status: number; schema: z.ZodType };
  extraStatuses?: number[]; // mismo schema que response
}

const json = (schema: z.ZodType, io: 'input' | 'output' = 'output') => {
  const { $schema, ...rest } = z.toJSONSchema(schema, { io });
  return rest;
};

const content = (schema: z.ZodType, io?: 'input') => ({
  'application/json': { schema: json(schema, io) },
});

const error = {
  description: 'Error',
  content: { 'application/json': { schema: errors.schema } },
};

/** Arma el spec OpenAPI 3.1 desde la metadata de las rutas . */
export const buildOpenApi = (docs: RouteDoc[]) => {
  const paths: Record<string, Record<string, unknown>> = {};

  for (const doc of docs) {
    const [method, path] = doc.route.split(' ');
    const query = doc.query && json(doc.query, 'input');
    const required = new Set<string>(query?.required ?? []);

    paths[path] ??= {};
    paths[path][method.toLowerCase()] = {
      summary: doc.summary,
      security: [{ bearer: [] }],
      parameters: Object.entries(query?.properties ?? {}).map(
        ([name, schema]) => ({
          name,
          in: 'query',
          required: required.has(name),
          schema,
        }),
      ),
      requestBody: doc.body && {
        required: true,
        content: content(doc.body, 'input'),
      },
      responses: {
        ...Object.fromEntries(
          [doc.response.status, ...(doc.extraStatuses ?? [])].map((status) => [
            status,
            { description: 'OK', content: content(doc.response.schema) },
          ]),
        ),
        '400': error,
        '401': error,
      },
    };
  }

  return {
    openapi: '3.1.0',
    info: { title: 'Offers API', version: '1.0.0' },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
    },
    paths,
  };
};
