import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import clientsFile from '../../lib/config/clients.json' with { type: 'json' };

const path = '../../lib/config/clients';
const HASH = `sha256:${'a'.repeat(64)}`;
let n = 0;
const load = (scraperHash: string, analyzerHash = HASH) => {
  process.env.ENVIRONMENT = 'dev';
  process.env.API_KEY_HASH_SCRAPER = scraperHash;
  process.env.API_KEY_HASH_ANALYZER = analyzerHash;
  return import(`${path}?${n++}`);
};

describe('config/clients', () => {
  it('arma name/hash/expirationDate (epoch millis) desde clients.json', async () => {
    const { clients } = await load(HASH);
    assert.deepEqual(
      clients,
      clientsFile.map(({ name, expirationDate }) => ({
        name,
        hash: HASH,
        expirationDate: Date.parse(expirationDate),
      })),
    );
    assert.deepEqual(
      clients.map(({ name }) => name),
      ['scraper', 'analyzer'],
    );
  });

  for (const [name, bad] of [
    ['vacío', ''],
    ['sin prefijo sha256', 'a'.repeat(64)],
    ['hex corto', 'sha256:abc'],
    ['el token en claro', `ofk_${'a'.repeat(43)}`],
  ]) {
    it(`rechaza hash de scraper ${name}`, () =>
      assert.rejects(load(bad), /API_KEY_HASH_SCRAPER must be sha256/));
    it(`rechaza hash de analyzer ${name}`, () =>
      assert.rejects(load(HASH, bad), /API_KEY_HASH_ANALYZER must be sha256/));
  }
});
