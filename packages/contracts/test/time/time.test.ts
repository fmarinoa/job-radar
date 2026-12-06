import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DateTime } from 'luxon';

import { startOfDay, yearMonthOf } from '../../src/index';

// 2026-02-01 03:00 UTC = 2026-01-31 22:00 en Lima (UTC-5)
const T = DateTime.fromISO('2026-02-01T03:00:00Z');

describe('startOfDay', () => {
  it('devuelve la medianoche de Lima, no la de UTC', () => {
    assert.equal(startOfDay(T), Date.parse('2026-01-31T05:00:00Z'));
  });

  it('resta dias en Lima', () => {
    assert.equal(startOfDay(T, 2), Date.parse('2026-01-29T05:00:00Z'));
  });
});

describe('yearMonthOf', () => {
  it('usa el mes de Lima, no el de UTC', () => {
    assert.equal(yearMonthOf(T), 202601);
  });
});
