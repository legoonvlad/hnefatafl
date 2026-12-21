import test from 'node:test';
import assert from 'node:assert/strict';
import { PROC_TRACK_IDS, SOUNDTRACK_COUNT, pickNextTrackIndex } from '../src/soundtrack.js';

test('playlist includes mountain-pass plus 5 distinct calm Nordic melodies', () => {
  assert.equal(PROC_TRACK_IDS.length, 5);
  assert.equal(new Set(PROC_TRACK_IDS).size, 5);
  assert.equal(SOUNDTRACK_COUNT, 6);
});

test('pickNextTrackIndex shuffles randomly without immediate repeats', () => {
  const bag = [];
  let cur = 0;
  const seen = new Set();
  for (let i = 0; i < 30; i++) {
    const next = pickNextTrackIndex(SOUNDTRACK_COUNT, cur, bag);
    assert.notEqual(next, cur, `Immediate repeat at step ${i}: ${next}`);
    assert.ok(next >= 0 && next < SOUNDTRACK_COUNT);
    seen.add(next);
    cur = next;
  }
  assert.equal(seen.size, SOUNDTRACK_COUNT);
});
