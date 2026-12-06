import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadConfig } from '../src/config';
import { ConfigError } from '../src/errors';

const required = {
  MAIL_FROM: 'from@test.dev',
  MAIL_TO: 'to@test.dev',
};

describe('loadConfig', () => {
  it('mapea las variables obligatorias', () => {
    assert.deepEqual(loadConfig(required), {
      mailFrom: 'from@test.dev',
      mailTo: 'to@test.dev',
    });
  });

  for (const name of Object.keys(required)) {
    it(`falta ${name}: ConfigError nombra la variable`, () => {
      const env = { ...required, [name]: undefined };

      assert.throws(
        () => loadConfig(env),
        (e) =>
          e instanceof ConfigError &&
          e.issues?.some((i) => i.path === name) === true,
      );
    });
  }
});
