import assert from 'node:assert/strict';
import { it } from 'node:test';

import { unmarshalOffer } from '../../src/repository/common';

const item = {
  id: '1',
  title: 't',
  employer: { name: 'e', linkProfile: 'https://e.com' },
};

it('unmarshalOffer: recruiter ausente queda undefined', () => {
  assert.equal(unmarshalOffer(item).recruiter, undefined);
});

it('unmarshalOffer: recruiter presente se reconstruye', () => {
  const recruiter = { name: 'r', linkProfile: 'https://r.com' };
  assert.deepEqual(unmarshalOffer({ ...item, recruiter }).recruiter, recruiter);
});
