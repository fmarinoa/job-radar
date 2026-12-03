import { DateTime } from 'luxon';
import { z } from 'zod';

import type { Employer } from './Employer';
import { parse } from './parse';
import type { Recruiter } from './Recruiter';

const offerInput = z.object({
  title: z.string(),
  description: z.string(),
  link: z.url(),
  location: z.string(),
  publishedHowLongHours: z.number().min(0).max(23).optional().default(0),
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

export const schemaForCreate = z.array(offerInput).min(1).max(25);

export const schemaOffer = z.array(
  offerInput.extend({
    id: z.string(),
    publishedDate: z.number(),
    publishedMonth: z.number(),
    creationDate: z.number(),
    analyzed: z.boolean(),
    updateDate: z.number().optional(),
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
  analyzed: boolean;
  updateDate?: number;
  employer: Employer;
  recruiter: Recruiter;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instanceForCreate(data: unknown) {
    return parse(schemaForCreate, data).map((item) => new Offer(item));
  }

  static publishedMonthOf(time: DateTime = DateTime.now()) {
    const { year, month } = time.setZone(ZONE);
    return year * 100 + month;
  }

  setPublishedDate(time = DateTime.now()) {
    const published = time.minus({ hours: this.publishedHowLongHours });
    this.publishedDate = published.setZone(ZONE).startOf('day').toMillis();
    this.publishedMonth = Offer.publishedMonthOf(published);
  }
}
