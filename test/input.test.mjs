import test from 'node:test';
import assert from 'node:assert/strict';
import {createInputTracker} from '../src/input.mjs';

test('captures editing, paste, backspace, history, and multiline input', () => {
  const submitted = [];
  const tracker = createInputTracker({onSubmit: value => submitted.push(value)});
  tracker.feed('fix retrr');
  tracker.feed(Buffer.from([127]));
  tracker.feed('y in ');
  tracker.feed('\x1b[200~src/a.ts\nsecond line\x1b[201~');
  tracker.feed('\r');
  tracker.feed('next\r');
  tracker.feed('\x1b[A\r');
  assert.deepEqual(submitted, ['fix retry in src/a.ts\nsecond line', 'next', 'next']);
});

test('supports cursor movement and word erase', () => {
  const changes = [];
  const tracker = createInputTracker({onChange: value => changes.push(value)});
  tracker.feed('one two three');
  tracker.feed(Buffer.from([23]));
  tracker.feed('\r');
  assert.equal(changes.at(-2), 'one two ');
});
