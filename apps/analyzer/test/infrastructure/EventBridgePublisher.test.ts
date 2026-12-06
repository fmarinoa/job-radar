import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Match } from '../../src/domain/Analysis';
import { EventPublishError } from '../../src/errors';
import { EventBridgePublisher } from '../../src/infrastructure/EventBridgePublisher';

const match = (id: string): Match => ({
  offerId: id,
  analysis: {
    score: 90,
    verdict: 'apply',
    reasons: ['r'],
    missingSkills: [],
    redFlags: [],
    hardFilterViolated: false,
  },
  offer: {
    id,
    title: 't',
    description: 'd',
    link: 'https://x.com/o',
    location: 'Lima',
    publishedDate: 1,
    publishedMonth: 202512,
    creationDate: 1,
    employer: { name: 'Acme', linkProfile: 'https://x.com/e' },
    analyzed: false,
  },
});

// biome-ignore lint/suspicious/noExplicitAny: input crudo del comando
type Command = { input: any };

const setup = (response: object = { FailedEntryCount: 0 }) => {
  const sent: Command[] = [];
  const client = {
    send: async (cmd: Command) => {
      sent.push(cmd);
      return response;
    },
  };
  return {
    sent,
    publisher: new EventBridgePublisher({ client: client as never }),
  };
};

describe('EventBridgePublisher', () => {
  it('envia un PutEvents con una entrada OffersAnalyzed', async () => {
    const { sent, publisher } = setup();

    await publisher.publish([match('a'), match('b')]);

    assert.deepEqual(sent[0].input, {
      Entries: [
        {
          Source: 'offers.analyzer',
          DetailType: 'OffersAnalyzed',
          Detail: JSON.stringify({
            matches: [match('a'), match('b')].map(({ analysis, offer }) => ({
              analysis,
              offer,
            })),
          }),
        },
      ],
    });
  });

  it('Detail es un objeto JSON (EventBridge rechaza arrays)', async () => {
    const { sent, publisher } = setup();

    await publisher.publish([match('a')]);

    const detail = JSON.parse(sent[0].input.Entries[0].Detail);
    assert.equal(Array.isArray(detail), false);
    assert.equal(detail.matches.length, 1);
  });

  it('FailedEntryCount > 0 lanza con el ErrorCode de cada entrada', async () => {
    const { publisher } = setup({
      FailedEntryCount: 1,
      Entries: [
        { ErrorCode: 'MalformedDetail', ErrorMessage: 'Detail is malformed.' },
      ],
    });

    await assert.rejects(
      publisher.publish([match('a')]),
      (e) =>
        e instanceof EventPublishError &&
        JSON.stringify(e.detail).includes('MalformedDetail'),
    );
  });
});
