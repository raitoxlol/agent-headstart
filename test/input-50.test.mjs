import test from 'node:test';
import assert from 'node:assert/strict';
import {createInputTracker} from '../src/input.mjs';

test('captured prompt equals submitted prompt in 50 recorded sessions', () => {
  for (let session = 0; session < 50; session++) {
    const submitted = [];
    const tracker = createInputTracker({onSubmit: value => submitted.push(value)});
    const prompt = `explain retry path ${session} in src/retry.ts\ninclude the failure branch`;
    tracker.feed(`explain retry path ${session} in src/retrr`);
    tracker.feed(Buffer.from([127]));
    tracker.feed('y.ts');
    tracker.feed('\x1b[200~\ninclude the failure branch\x1b[201~');
    tracker.feed('\r');
    assert.deepEqual(submitted, [prompt]);
  }
});
