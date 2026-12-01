import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const path = '../../lib/config/environment';
// ESM cachea el módulo: el query string fuerza una evaluación nueva por caso.
let n = 0;
const load = (env?: string) => {
  if (env === undefined) delete process.env.ENVIRONMENT;
  else process.env.ENVIRONMENT = env;
  return import(`${path}?${n++}`);
};

describe('config/environment', () => {
  it('dev -> suffix Dev', async () => {
    const m = await load('dev');
    assert.equal(m.environment, 'dev');
    assert.equal(m.suffix, 'Dev');
  });

  it('prod -> suffix Prod', async () => {
    const m = await load('prod');
    assert.equal(m.environment, 'prod');
    assert.equal(m.suffix, 'Prod');
  });

  for (const bad of [undefined, '', 'staging']) {
    it(`ENVIRONMENT=${bad} lanza`, () =>
      assert.rejects(load(bad), /ENVIRONMENT must be: dev, prod/));
  }
});
