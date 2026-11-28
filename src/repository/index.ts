import { IS_DYNALITE_ENABLED, OFFERS_TABLE_NAME, PROVIDER_DB } from '..';
import { createDbRepository } from './DbRepositoryFactory';

export const dbRepository = createDbRepository({
  provider: PROVIDER_DB,
  tableName: OFFERS_TABLE_NAME,
  dynaliteEnabled: IS_DYNALITE_ENABLED,
});
