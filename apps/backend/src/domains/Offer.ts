import { offerInput, startOfDay, yearMonthOf } from '@offers-api/contracts';
import { checkSchema } from '@offers-api/utils';
import { DateTime } from 'luxon';
import { z } from 'zod';

import { BadRequestError } from '../errors';
import type { Employer } from './Employer';
import type { Recruiter } from './Recruiter';

export const schemaForCreate = z.array(offerInput).min(1).max(25);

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
  recruiter?: Recruiter;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instanceForCreate(data: unknown) {
    return checkSchema(schemaForCreate, data, BadRequestError).map(
      (item) => new Offer(item),
    );
  }

  setPublishedDate(time = DateTime.now()) {
    const published = time.minus({ hours: this.publishedHowLongHours });
    this.publishedDate = startOfDay(published);
    this.publishedMonth = yearMonthOf(published);
  }
}
