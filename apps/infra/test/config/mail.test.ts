import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const path = '../../lib/config/mail';
// ESM cachea el módulo: el query string fuerza una evaluación nueva por caso.
let n = 0;
const load = (email: string) => {
  process.env.ENVIRONMENT = 'dev';
  process.env.ALERT_EMAIL = email;
  return import(`${path}?${n++}`);
};

describe('config/mail', () => {
  it('ALERT_EMAIL válido y dominio por defecto', async () => {
    const m = await load('a@b.co');
    assert.equal(m.alertEmail, 'a@b.co');
    assert.equal(m.mailDomain, 'mail.francomarino.dev');
  });

  for (const bad of ['', 'no-es-email', 'a@b', 'a b@c.co']) {
    it(`ALERT_EMAIL='${bad}' lanza`, () =>
      assert.rejects(load(bad), /ALERT_EMAIL must be a valid email/));
  }
});
