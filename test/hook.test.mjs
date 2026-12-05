import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

test('Claude hook emits bounded additional context', () => {
  const dir = mkdtempSync('/tmp/headstart-hook-');
  const state = join(dir, 'state.json');
  writeFileSync(state, JSON.stringify({context: 'x'.repeat(20_000)}));
  const output = execFileSync(process.execPath, ['src/hook.mjs'], {cwd: process.cwd(), env: {...process.env, HEADSTART_STATE_FILE: state}, encoding: 'utf8'});
  const parsed = JSON.parse(output);
  assert.equal(parsed.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.equal(parsed.hookSpecificOutput.additionalContext.length, 9_000);
});
