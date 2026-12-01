import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import clientsFile from '../../lib/config/clients.json' with { type: 'json' };

const path = '../../lib/config/clients';
const HASH = `sha256:${'a'.repeat(64)}`;
let n = 0;
const load = (hash: string) => {
  process.env.ENVIRONMENT = 'dev';
  process.env.API_KEY_HASH_SCRAPER = hash; // el shell tiene prioridad sobre .env.dev
  return import(`${path}?${n++}`);
};

describe('config/clients', () => {
  it('arma name/hash/expirationDate (epoch millis) desde clients.json', async () => {
    const { clients } = await load(HASH);
    assert.deepEqual(clients, [
      {
        name: clientsFile[0].name,
        hash: HASH,
        expirationDate: Date.parse(clientsFile[0].expirationDate),
      },
    ]);
  });

  for (const [name, bad] of [
    ['vacío', ''],
    ['sin prefijo sha256', 'a'.repeat(64)],
    ['hex corto', 'sha256:abc'],
    ['el token en claro', `ofk_${'a'.repeat(43)}`],
  ]) {
    it(`rechaza hash ${name}`, () =>
      assert.rejects(load(bad), /API_KEY_HASH_SCRAPER must be sha256/));
  }
});
