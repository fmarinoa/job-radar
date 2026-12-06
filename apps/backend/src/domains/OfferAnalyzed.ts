import { schemaOfferUpdates } from '@job-radar/contracts';
import { checkSchema } from '@job-radar/utils';

import { BadRequestError } from '../errors';

export class OfferAnalyzed {
  id: string;
  analyzed: boolean;
  updateDate?: number;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instance(data: unknown) {
    return checkSchema(schemaOfferUpdates, data, BadRequestError).map(
      (item) => new OfferAnalyzed(item),
    );
  }
}
