import {readFileSync} from 'node:fs';

const stateFile = process.env.HEADSTART_STATE_FILE;
if (!stateFile) process.exit(0);
try {
  const state = JSON.parse(readFileSync(stateFile, 'utf8'));
  const context = String(state.context || '').slice(0, 9_000);
  if (!context) process.exit(0);
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: context,
    },
  }));
} catch {
  process.exit(0);
}
