import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TokenError } from '../../src/errors';
import { SsmTokenProvider } from '../../src/infrastructure/SsmTokenProvider';

// biome-ignore lint/suspicious/noExplicitAny: input crudo del comando
type Command = { input: any };

// Cliente falso: cada llamada consume la siguiente respuesta (o error).
const setup = (...responses: (object | Error)[]) => {
  const sent: Command[] = [];
  const client = {
    send: async (cmd: Command) => {
      sent.push(cmd);
      const r = responses.shift() ?? {};
      if (r instanceof Error) throw r;
      return r;
    },
  };
  const provider = new SsmTokenProvider({
    client: client as never,
    paramName: '/p/token',
  });
  return { sent, provider };
};

describe('SsmTokenProvider', () => {
  it('pide el parametro descifrado y cachea el valor', async () => {
    const { sent, provider } = setup({ Parameter: { Value: 'tok' } });

    assert.equal(await provider.getToken(), 'tok');
    assert.equal(await provider.getToken(), 'tok');

    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].input, { Name: '/p/token', WithDecryption: true });
  });

  it('parametro vacio lanza y no se cachea', async () => {
    const { sent, provider } = setup(
      { Parameter: {} },
      { Parameter: { Value: 'tok' } },
    );

    await assert.rejects(provider.getToken(), TokenError);
    assert.equal(await provider.getToken(), 'tok');
    assert.equal(sent.length, 2);
  });

  it('un rechazo de SSM no queda cacheado', async () => {
    const { sent, provider } = setup(new Error('throttled'), {
      Parameter: { Value: 'tok' },
    });

    await assert.rejects(provider.getToken(), /throttled/);
    assert.equal(await provider.getToken(), 'tok');
    assert.equal(sent.length, 2);
  });
});
