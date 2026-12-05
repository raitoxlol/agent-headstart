#!/usr/bin/env node
import {runAgent} from '../src/runner.mjs';

const [command, ...args] = process.argv.slice(2);
if (command === 'claude' || command === 'codex') {
  await runAgent(command, args);
} else {
  process.stderr.write('Usage: headstart claude [claude options]\n       headstart codex [codex options]\n');
  process.exitCode = command ? 1 : 0;
}
