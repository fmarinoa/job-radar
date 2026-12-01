import { z } from 'zod';

export const schema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  nextToken: z.string().optional(),
});

export class OfferFilter {
  limit: number;
  nextToken?: string;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instance(data: unknown) {
    const { success, data: parsed, error } = schema.safeParse(data);
    if (!success) {
      throw new Error(`Validation failed: ${error}`);
    }
    return new OfferFilter(parsed);
  }
}
