import test from 'node:test';
import assert from 'node:assert/strict';
import {childCommand, createReadAhead, shortNames, statusLine} from '../src/runner.mjs';

test('child command sets the PTY size before starting the agent', () => {
  const command = childCommand('claude', ['--model', 'haiku'], '/tmp/s.json', {columns: 100, rows: 30});
  assert.equal(command, "stty cols 100 rows 30 2>/dev/null; exec 'claude' '--model' 'haiku' '--settings' '/tmp/s.json'");
});

test('child command skips stty when the size is unknown', () => {
  assert.equal(childCommand('claude', [], '/tmp/s.json'), "exec 'claude' '--settings' '/tmp/s.json'");
});

test('status names keep a parent folder only when file names clash', () => {
  assert.deepEqual(shortNames(['lib/utils.js', 'test/support/utils.js', 'lib/response.js']), ['lib/utils.js', 'support/utils.js', 'response.js']);
});

test('slash commands do not trigger read-ahead', async () => {
  const {mkdtempSync, readFileSync, writeFileSync} = await import('node:fs');
  const dir = mkdtempSync('/tmp/headstart-runner-');
  writeFileSync(`${dir}/a.js`, 'export const exit = 1;\n');
  (await import('node:child_process')).execFileSync('git', ['init', '-q'], {cwd: dir});
  const state = `${dir}/state.json`;
  writeFileSync(state, '{"files":[]}');
  await createReadAhead(dir, state).prepare('/exit');
  assert.deepEqual(JSON.parse(readFileSync(state, 'utf8')).files, []);
});

test('status line draws on the bottom row and restores the cursor', () => {
  const line = statusLine(['retry.ts'], 30, 100);
  assert.ok(line.startsWith('\x1b7\x1b[30;1H\x1b[2K'));
  assert.ok(line.endsWith('\x1b8'));
  assert.ok(line.includes('headstart ready: retry.ts'));
  assert.ok(!line.startsWith('\r'));
});
