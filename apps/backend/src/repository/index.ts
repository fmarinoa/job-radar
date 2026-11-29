import { OFFERS_TABLE_NAME, PROVIDER_DB } from '..';
import { createDbRepository } from './DbRepositoryFactory';

export const dbRepository = createDbRepository({
  provider: PROVIDER_DB,
  tableName: OFFERS_TABLE_NAME,
});
