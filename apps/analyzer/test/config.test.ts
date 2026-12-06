import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadConfig } from '../src/config';
import { ConfigError } from '../src/errors';

const required = {
  OFFERS_API_URL: 'https://api.test',
  API_TOKEN_PARAM: '/p/token',
  OFFER_ANALYSIS_TABLE: 'Matches',
};

describe('loadConfig', () => {
  it('aplica defaults cuando solo hay variables obligatorias', () => {
    assert.deepEqual(loadConfig(required), {
      offersApiUrl: 'https://api.test',
      apiTokenParam: '/p/token',
      offerAnalysisTable: 'Matches',
      modelId: 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
      matchThreshold: 70,
      lookbackDays: 7,
    });
  });

  it('coerciona MATCH_THRESHOLD y LOOKBACK_DAYS a numero', () => {
    const config = loadConfig({
      ...required,
      MATCH_THRESHOLD: '80',
      LOOKBACK_DAYS: '3',
      MODEL_ID: 'otro-modelo',
    });

    assert.equal(config.matchThreshold, 80);
    assert.equal(config.lookbackDays, 3);
    assert.equal(config.modelId, 'otro-modelo');
  });

  for (const name of Object.keys(required)) {
    it(`falta ${name}: ConfigError nombra la variable`, () => {
      const env = { ...required, [name]: undefined };

      assert.throws(
        () => loadConfig(env),
        (e) => {
          assert.ok(e instanceof ConfigError);
          assert.ok(e.issues?.some((i) => i.path === name));
          assert.match(String(e), new RegExp(name));
          return true;
        },
      );
    });
  }

  it('MATCH_THRESHOLD no numerico: ConfigError nombra la variable', () => {
    assert.throws(
      () => loadConfig({ ...required, MATCH_THRESHOLD: 'abc' }),
      (e) =>
        e instanceof ConfigError &&
        e.issues?.some((i) => i.path === 'MATCH_THRESHOLD') === true,
    );
  });
});
