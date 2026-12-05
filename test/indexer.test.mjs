import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {buildIndex, formatContext, rankFiles} from '../src/indexer.mjs';

function fixture() {
  const dir = mkdtempSync('/tmp/headstart-index-');
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'retry.ts'), 'export function retryRequest() { return 3; }\n// retry backoff jitter\n');
  writeFileSync(join(dir, 'src', 'other.ts'), 'export function parseThing() { return null; }\n');
  writeFileSync(join(dir, '.env'), 'API_KEY=private\n');
  execFileSync('git', ['init', '-q'], {cwd: dir});
  execFileSync('git', ['add', '.'], {cwd: dir});
  return dir;
}

test('indexes source files, skips secrets, ranks matching code, and caps context', () => {
  const index = buildIndex(fixture());
  assert.equal(index.files.some(file => file.file === '.env'), false);
  const ranked = rankFiles(index, 'fix retry backoff jitter', 2);
  assert.equal(ranked[0].file.file, 'src/retry.ts');
  const context = formatContext(ranked, 'fix retry backoff jitter');
  assert.ok(context.length <= 9_000);
  assert.match(context, /external document data|file path=/i);
});
