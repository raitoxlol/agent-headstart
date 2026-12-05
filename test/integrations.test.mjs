import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, chmodSync} from 'node:fs';
import {join} from 'node:path';
import {scrapePromptUrls} from '../src/firecrawl.mjs';
import {suggestIntent} from '../src/intent1.mjs';

test('firecrawl adapter uses an optional local command', async () => {
  const dir = mkdtempSync('/tmp/headstart-firecrawl-');
  const command = join(dir, 'firecrawl-local');
  writeFileSync(command, '#!/bin/sh\nprintf "PUBLIC DOC DATA"\n');
  chmodSync(command, 0o755);
  const documents = await scrapePromptUrls('read https://docs.example.test/guide');
  assert.deepEqual(documents, []);
  process.env.HEADSTART_FIRECRAWL = command;
  const scraped = await scrapePromptUrls('read https://docs.example.test/guide');
  assert.equal(scraped[0].text, 'PUBLIC DOC DATA');
  delete process.env.HEADSTART_FIRECRAWL;
});

test('Intent-1 is disabled without a key and tolerates a fake server', async () => {
  let called = false;
  const fetchImpl = async () => { called = true; return new Response(JSON.stringify({file: 'src/retry.ts'}), {status: 200}); };
  assert.equal(await suggestIntent('fix retry', '', fetchImpl), null);
  assert.equal(called, false);
  assert.deepEqual(await suggestIntent('fix retry', 'pk_v1_test', fetchImpl), {file: 'src/retry.ts'});
});
