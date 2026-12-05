import {index, lexical, pack} from './early.mjs';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const ix = index('fc');
const out = [];
const hookDir = mkdtempSync(join(tmpdir(), 'headstart-gate-hook-'));
const hookPath = join(hookDir, 'hook.mjs');
const settingsPath = join(hookDir, 'settings.json');

writeFileSync(hookPath, `import fs from 'node:fs';
const context = fs.readFileSync(process.env.HEADSTART_CONTEXT_FILE, 'utf8');
process.stdout.write(JSON.stringify({hookSpecificOutput: {hookEventName: 'UserPromptSubmit', additionalContext: context}}));
`);
writeFileSync(settingsPath, JSON.stringify({
  hooks: {UserPromptSubmit: [{hooks: [{type: 'command', command: `node ${hookPath}`}]}]},
}));

const run = (prompt, contextFile) => new Promise(resolve => {
  const started = performance.now();
  let output = '';
  const args = ['-p', '--model', 'sonnet', '--output-format', 'stream-json', '--verbose',
    '--include-partial-messages', '--tools', 'Read,Grep,Glob', '--allowedTools', 'Read,Grep,Glob',
    '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence'];
  if (contextFile) args.push('--settings', settingsPath);
  const child = spawn('claude', args, {
    cwd: 'fc',
    env: {...process.env, EVERETT_SEND: '1', ...(contextFile ? {HEADSTART_CONTEXT_FILE: contextFile} : {})},
  });
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += `\n#${chunk}`; });
  child.on('close', () => {
    const lines = output.split('\n').flatMap(line => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
    const result = lines.find(line => line.type === 'result') || {};
    const tools = lines.filter(line => line.type === 'assistant')
      .flatMap(line => line.message.content)
      .filter(content => content.type === 'tool_use').length;
    resolve({
      s: +((performance.now() - started) / 1000).toFixed(1),
      tools,
      cost: result.total_cost_usd,
      ans: result.result || output.slice(-400),
    });
  });
  child.stdin.end(prompt);
});

for (const task of JSON.parse(readFileSync('tasks.json'))) {
  const prompt = task.q + ' Answer in at most 3 sentences and name the file.';
  const context = pack(lexical(ix, task.q).slice(0, 2), task.q);
  for (let rep = 0; rep < 2; rep++) {
    for (const arm of rep ? ['early', 'normal'] : ['normal', 'early']) {
      let contextFile;
      if (arm === 'early') {
        contextFile = join(hookDir, `${task.id}-${rep}.txt`);
        writeFileSync(contextFile, context);
      }
      const result = await run(prompt, contextFile);
      out.push({id: task.id, arm, rep, contextChars: arm === 'early' ? context.length : 0, ...result});
      console.log(task.id, arm, `${result.s}s`, 'tools', result.tools,
        `$${(result.cost || 0).toFixed(3)}`, 'ctx', arm === 'early' ? context.length : 0);
    }
  }
}

writeFileSync('ab.json', JSON.stringify(out, null, 1));
rmSync(hookDir, {recursive: true, force: true});
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};
for (const arm of ['normal', 'early']) {
  const rows = out.filter(row => row.arm === arm);
  console.log(arm, 'median s', median(rows.map(row => row.s)),
    'total tools', rows.reduce((sum, row) => sum + row.tools, 0),
    'total $', rows.reduce((sum, row) => sum + (row.cost || 0), 0).toFixed(3));
}
for (const row of out.filter(row => row.rep === 0)) console.log(`\n[${row.id} ${row.arm}]`, row.ans);
