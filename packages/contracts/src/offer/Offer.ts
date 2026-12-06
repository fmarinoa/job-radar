import { z } from 'zod';

const schemaBase = z.object({
  title: z.string(),
  description: z.string(),
  link: z.url(),
  location: z.string(),
  employer: z.object({
    name: z.string(),
    linkProfile: z.url(),
  }),
  recruiter: z
    .object({
      name: z.string().optional(),
      linkProfile: z.url().optional(),
    })
    .optional(),
});

export const offerInput = schemaBase.extend({
  publishedHowLongHours: z.number().min(0).max(23).optional().default(0),
});

export const schemaOffer = schemaBase.extend({
  id: z.string(),
  publishedDate: z.number(),
  publishedMonth: z.number(),
  creationDate: z.number(),
  analyzed: z.boolean(),
  updateDate: z.number().optional(),
});

export const schemaResponse = z.array(schemaOffer);

export const schemaOfferPage = z.object({
  items: z.array(schemaOffer),
  nextToken: z.string().optional(),
});

export type Offer = z.infer<typeof schemaOffer>;
export type OfferPage = z.infer<typeof schemaOfferPage>;
