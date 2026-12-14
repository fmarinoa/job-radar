import assert from 'node:assert/strict';
import { it } from 'node:test';

import { Offer } from '../../src/domains/Offer';
import { marshalOffer, unmarshalOffer } from '../../src/repository/common';

const item = {
  id: '1',
  title: 't',
  link: 'https://x.com/o',
  employer: { name: 'e', linkProfile: 'https://e.com' },
};

it('unmarshalOffer: recruiter ausente queda undefined', () => {
  assert.equal(unmarshalOffer(item).recruiter, undefined);
});

it('unmarshalOffer: recruiter presente se reconstruye', () => {
  const recruiter = { name: 'r', linkProfile: 'https://r.com' };
  assert.deepEqual(unmarshalOffer({ ...item, recruiter }).recruiter, recruiter);
});

it('unmarshalOffer: analyzed ausente cuenta como false', () => {
  assert.equal(unmarshalOffer(item).analyzed, false);
});

it('unmarshalOffer: analyzed presente se respeta', () => {
  assert.equal(unmarshalOffer({ ...item, analyzed: true }).analyzed, true);
});

it('marshalOffer: la oferta nueva se guarda con analyzed false', () => {
  const offer = new Offer({ ...item, publishedHowLongHours: 0 });
  assert.equal(marshalOffer(offer).analyzed, false);
});

it('marshalOffer: el id depende solo del link', () => {
  const id = (link: string, title = 't') =>
    marshalOffer(new Offer({ ...item, link, title })).id;
  assert.equal(id('https://x.com/1'), id('https://x.com/1', 'otro'));
  assert.notEqual(id('https://x.com/1'), id('https://x.com/2'));
});

it('unmarshalOffer: updateDate se copia tal cual', () => {
  assert.equal(unmarshalOffer({ ...item, updateDate: 7 }).updateDate, 7);
  assert.equal(unmarshalOffer(item).updateDate, undefined);
});
