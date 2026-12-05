import {pathToFileURL} from 'node:url';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {join} from 'node:path';

const root = process.env.GATE_ROOT || process.cwd();
const source = process.env.HEADSTART_SOURCE || process.cwd();
const {index, lexical, pack} = await import(pathToFileURL(join(source, 'prototype/early.mjs')).href);

const tasks = JSON.parse(readFileSync(join(root, 'tasks.json')));
const indexes = new Map();
for (const repo of new Set(tasks.map(task => task.repo))) indexes.set(repo, index(join(root, repo)));
const hookDir = mkdtempSync(join(root, '.headstart-gate2-hook-'));
const hookPath = join(hookDir, 'hook.mjs');
const settingsPath = join(hookDir, 'settings.json');
writeFileSync(hookPath, `import fs from 'node:fs';
const context = fs.readFileSync(process.env.HEADSTART_CONTEXT_FILE, 'utf8');
process.stdout.write(JSON.stringify({hookSpecificOutput: {hookEventName: 'UserPromptSubmit', additionalContext: context}}));
`);
writeFileSync(settingsPath, JSON.stringify({hooks: {UserPromptSubmit: [{hooks: [{type: 'command', command: `node ${hookPath}`}]}]}}));

const run = (task, prompt, contextFile) => new Promise(resolve => {
  const started = performance.now();
  let output = '';
  const args = ['-p', '--model', 'haiku', '--output-format', 'stream-json', '--verbose',
    '--include-partial-messages', '--tools', 'Read,Grep,Glob', '--allowedTools', 'Read,Grep,Glob',
    '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence'];
  if (contextFile) args.push('--settings', settingsPath);
  const child = spawn('claude', args, {
    cwd: join(root, task.repo),
    env: {...process.env, EVERETT_SEND: '1', ...(contextFile ? {HEADSTART_CONTEXT_FILE: contextFile} : {})},
  });
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += `\n#${chunk}`; });
  child.on('close', code => {
    const lines = output.split('\n').flatMap(line => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
    const result = lines.find(line => line.type === 'result') || {};
    const answer = result.result || output.slice(-400);
    const tools = lines.filter(line => line.type === 'assistant')
      .flatMap(line => line.message?.content || [])
      .filter(content => content.type === 'tool_use').length;
    const lower = answer.toLowerCase();
    const correct = lower.includes(task.need.toLowerCase()) && task.keys.every(key => lower.includes(key.toLowerCase()));
    resolve({code, seconds: +((performance.now() - started) / 1000).toFixed(1), tools,
      cost: result.total_cost_usd || 0, answer, correct});
  });
  child.stdin.end(prompt);
});

const rows = [];
for (let i = 0; i < tasks.length; i++) {
  const task = tasks[i];
  const prompt = `${task.q} Answer in at most 3 sentences, name the file and function, and describe the relevant behavior.`;
  const context = pack(lexical(indexes.get(task.repo), task.q).slice(0, 2), task.q);
  for (const arm of i % 2 === 0 ? ['normal', 'early'] : ['early', 'normal']) {
    let contextFile;
    if (arm === 'early') {
      contextFile = join(hookDir, `${task.id}.txt`);
      writeFileSync(contextFile, context);
    }
    const result = await run(task, prompt, contextFile);
    const row = {id: task.id, repo: task.repo, kind: task.kind || 'read', arm, contextChars: arm === 'early' ? context.length : 0, ...result};
    rows.push(row);
    writeFileSync(join(root, 'results.partial.json'), JSON.stringify(rows, null, 2));
    console.log(row.id, row.arm, `${row.seconds}s`, 'tools', row.tools, `$${row.cost.toFixed(4)}`, 'correct', row.correct, 'ctx', row.contextChars);
  }
}
writeFileSync(join(root, 'results.json'), JSON.stringify(rows, null, 2));
rmSync(hookDir, {recursive: true, force: true});
const byId = new Map();
for (const row of rows) (byId.get(row.id) || byId.set(row.id, []).get(row.id)).push(row);
const pairs = [...byId.values()];
const faster = pairs.filter(pair => pair.find(row => row.arm === 'early').seconds < pair.find(row => row.arm === 'normal').seconds).length;
const earlyCorrect = rows.filter(row => row.arm === 'early' && row.correct).length;
const normalCorrect = rows.filter(row => row.arm === 'normal' && row.correct).length;
const earlyCost = rows.filter(row => row.arm === 'early').reduce((sum, row) => sum + row.cost, 0);
const normalCost = rows.filter(row => row.arm === 'normal').reduce((sum, row) => sum + row.cost, 0);
console.log(JSON.stringify({tasks: tasks.length, edits: tasks.filter(task => task.kind === 'edit').length,
  faster, earlyCorrect, normalCorrect, earlyCost, normalCost, costDelta: (earlyCost / normalCost) - 1}, null, 2));
