import {mkdtempSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {buildIndex, displayNames, formatContext, rankFiles} from './indexer.mjs';
import {scrapePromptUrls} from './firecrawl.mjs';
import {suggestIntent} from './intent1.mjs';
import {rerankWithJev} from './jev.mjs';
import {createInputTracker} from './input.mjs';

function shellQuote(value) {
  return `'${String(value).replaceAll("'", "'\\''")}'`;
}

function commandLine(command, args) {
  return [command, ...args].map(shellQuote).join(' ');
}

function childCommand(agent, args, settingsPath) {
  const finalArgs = [...args, '--settings', settingsPath];
  return commandLine(agent, finalArgs);
}

function writeJsonAtomic(path, value) {
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value));
  renameSync(temporary, path);
}

export function createReadAhead(repo, stateFile, {onReady = () => {}} = {}) {
  const index = buildIndex(repo);
  let sequence = 0;
  let lastPrepared = '';
  let running = Promise.resolve();
  async function prepare(prompt) {
    const trimmed = prompt.trim();
    if (!trimmed || trimmed === lastPrepared) return;
    lastPrepared = trimmed;
    const current = ++sequence;
    const initial = rankFiles(index, trimmed, 6);
    const ranked = await rerankWithJev(initial, trimmed, process.env.TYPESAFE_API_KEY, 6);
    const documents = await scrapePromptUrls(trimmed);
    const intent = await suggestIntent(trimmed, process.env.INTENT1_API_KEY);
    if (current !== sequence) return;
    const intentFile = intent?.file || intent?.fields?.file;
    if (typeof intentFile === 'string') {
      const match = index.files.find(file => file.file === intentFile || file.file.endsWith(`/${intentFile}`));
      if (match && !ranked.some(entry => entry.file.file === match.file)) ranked.unshift({file: match, score: Number.POSITIVE_INFINITY});
    }
    const selected = ranked.slice(0, 3);
    const context = formatContext(selected, trimmed, documents, 9_000);
    writeJsonAtomic(stateFile, {context, files: selected.map(entry => entry.file.file), documents: documents.map(document => document.url), intent: Boolean(intent), updatedAt: new Date().toISOString()});
    onReady({files: selected.map(entry => entry.file.file), documents: documents.map(document => document.url), intent: Boolean(intent)});
  }
  function schedule(prompt) {
    running = running.then(() => prepare(prompt)).catch(() => {});
    return running;
  }
  return {schedule, prepare, getIndex: () => index};
}

function renderReady(state) {
  const names = [...state.files.slice(0, 3).map(file => file.split('/').at(-1)), ...state.documents.map(url => {
    try { return new URL(url).hostname; } catch { return url; }
  })];
  const label = names.length ? names.join(', ') : 'scanning worktree';
  process.stderr.write(`\r\x1b[2K\x1b[90mheadstart ready: ${label}\x1b[0m`);
}

function fallback(agent, args, reason) {
  if (reason) process.stderr.write(`\nheadstart: ${reason}. Running ${agent} directly.\n`);
  const child = spawn(agent, args, {stdio: 'inherit', env: process.env});
  child.on('exit', code => process.exit(code ?? 1));
  child.on('error', () => process.exit(1));
}

export async function runAgent(agent, args = []) {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.env.HEADSTART_PLAIN === '1') {
    fallback(agent, args, 'interactive terminal unavailable');
    return;
  }
  if (agent === 'codex') {
    fallback(agent, args, 'Codex prompt-hook delivery is unverified on this installation');
    return;
  }
  let commandAvailable = true;
  try {
    const probe = spawn('script', ['--version']);
    await new Promise(resolve => probe.on('close', resolve));
  } catch { commandAvailable = false; }
  if (!commandAvailable) {
    fallback(agent, args, 'PTY wrapper unavailable');
    return;
  }
  const temporary = mkdtempSync(join(tmpdir(), 'headstart-'));
  const stateFile = join(temporary, 'state.json');
  const hookPath = new URL('./hook.mjs', import.meta.url).pathname;
  const settingsPath = join(temporary, 'settings.json');
  const settings = {hooks: {UserPromptSubmit: [{hooks: [{type: 'command', command: `${shellQuote(process.execPath)} ${shellQuote(hookPath)}`, timeout: 3}]}]}};
  writeJsonAtomic(settingsPath, settings);
  writeJsonAtomic(stateFile, {context: '', files: [], documents: []});
  let readAhead;
  try {
    readAhead = createReadAhead(process.cwd(), stateFile, {onReady: renderReady});
  } catch (error) {
    rmSync(temporary, {recursive: true, force: true});
    fallback(agent, args, `read-ahead unavailable (${error.message})`);
    return;
  }
  let debounce;
  const tracker = createInputTracker({
    onChange: value => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { readAhead.schedule(value); }, 180);
    },
    onSubmit: value => { clearTimeout(debounce); readAhead.schedule(value); },
    onInterrupt: () => {},
  });
  const child = spawn('script', ['-qefc', childCommand(agent, args, settingsPath), '/dev/null'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {...process.env, HEADSTART_STATE_FILE: stateFile},
  });
  const cleanup = () => {
    clearTimeout(debounce);
    if (process.stdin.isTTY) process.stdin.setRawMode(false);
    process.stdin.pause();
    rmSync(temporary, {recursive: true, force: true});
  };
  child.stdout.on('data', data => process.stdout.write(data));
  child.stderr.on('data', data => process.stderr.write(data));
  child.on('error', error => {
    cleanup();
    fallback(agent, args, error.message);
  });
  child.on('close', code => {
    cleanup();
    process.stderr.write('\n');
    process.exit(code ?? 1);
  });
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('data', data => {
    tracker.feed(data);
    if (!child.stdin.destroyed) child.stdin.write(data);
  });
  process.once('SIGINT', () => child.kill('SIGINT'));
  process.once('SIGTERM', () => child.kill('SIGTERM'));
}
