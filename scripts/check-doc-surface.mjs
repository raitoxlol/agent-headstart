import {existsSync} from 'node:fs';

const forbidden = [
  'AGENTS.md',
  'SPEC.md',
  '.agents/skills/drive-headstart/SKILL.md',
  '.claude/skills/drive-headstart/SKILL.md',
];

const present = forbidden.filter(existsSync);
if (present.length) {
  throw new Error(`agent-facing prose must be encoded in tests or code: ${present.join(', ')}`);
}
