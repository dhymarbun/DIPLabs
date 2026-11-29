import assert from 'node:assert/strict';
import test from 'node:test';
import { computeTiming } from '../lib/time';

test('on-time when checked in before start + grace', () => {
  const result = computeTiming(
    '2026-03-01T09:10:00+07:00',
    { date: '2026-03-01', startTime: '09:00' },
    15
  );
  assert.ok(result);
  assert.equal(result?.timing, 'on-time');
  assert.equal(result?.lateMinutes, 0);
});

test('late when checked in after start + grace', () => {
  const result = computeTiming(
    '2026-03-01T09:20:00+07:00',
    { date: '2026-03-01', startTime: '09:00' },
    15
  );
  assert.ok(result);
  assert.equal(result?.timing, 'late');
  assert.equal(result?.lateMinutes, 5);
});

test('grace period of zero makes any delay late', () => {
  const result = computeTiming(
    '2026-03-01T09:01:00+07:00',
    { date: '2026-03-01', startTime: '09:00' },
    0
  );
  assert.ok(result);
  assert.equal(result?.timing, 'late');
  assert.equal(result?.lateMinutes, 1);
});

test('invalid timestamps return null', () => {
  assert.equal(computeTiming('not-a-date', { date: '2026-03-01', startTime: '09:00' }, 10), null);
});
