import { DateTime } from 'luxon';
import { z } from 'zod';

import type { Employer } from './Employer';
import type { Recruiter } from './Recruiter';

const offerInput = z.object({
  title: z.string(),
  description: z.string(),
  link: z.url(),
  location: z.string(),
  publishedHowLongHours: z.number().min(0).max(23),
  employer: z.object({
    name: z.string(),
    linkProfile: z.url(),
  }),
  recruiter: z.object({
    name: z.string(),
    linkProfile: z.url(),
  }),
});

export const schemaForCreate = z.array(offerInput).min(1).max(25);

export const schemaOffer = z.array(
  offerInput.extend({
    id: z.string(),
    publishedDate: z.number(),
    publishedMonth: z.number(),
    creationDate: z.number(),
  }),
);

export const schemaOfferPage = z.object({
  items: schemaOffer,
  nextToken: z.string().optional(),
});

const ZONE = 'America/Lima';

export interface OfferPage {
  items: Offer[];
  nextToken?: string;
}

export class Offer {
  id: string;
  title: string;
  description: string;
  link: string;
  location: string;
  publishedHowLongHours: number;
  publishedDate: number;
  publishedMonth: number;
  creationDate: number;
  employer: Employer;
  recruiter: Recruiter;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instanceForCreate(data: unknown) {
    const { success, data: parsed, error } = schemaForCreate.safeParse(data);
    if (!success) {
      throw new Error(`Validation failed: ${error}`);
    }
    return parsed.map((item) => new Offer(item));
  }

  static publishedMonthOf(time = DateTime.now()) {
    const { year, month } = time.setZone(ZONE);
    return year * 100 + month;
  }

  setPublishedDate(time = DateTime.now()) {
    const published = time.minus({ hours: this.publishedHowLongHours });
    this.publishedDate = Math.floor(published.toMillis() / (60 * 60 * 1000));
    this.publishedMonth = Offer.publishedMonthOf(published);
  }
}
