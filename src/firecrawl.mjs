import {execFile, execFileSync} from 'node:child_process';

const URL_PATTERN = /https?:\/\/[^\s)>\]}]+/gi;

function commandPath() {
  if (process.env.HEADSTART_FIRECRAWL) return process.env.HEADSTART_FIRECRAWL;
  try { return execFileSync('sh', ['-lc', 'command -v firecrawl-local'], {encoding: 'utf8'}).trim() || null; } catch { return null; }
}

export function urlsInPrompt(prompt) {
  return [...new Set((prompt.match(URL_PATTERN) || []).map(url => url.replace(/[.,;:]+$/, '')))].slice(0, 3);
}

export async function scrapePromptUrls(prompt) {
  const command = commandPath();
  if (!command) return [];
  const documents = [];
  for (const url of urlsInPrompt(prompt)) {
    const text = await new Promise(resolve => {
      execFile(command, ['scrape', '--markdown', url], {timeout: 8_000, maxBuffer: 500_000}, (error, stdout) => {
        if (error) return resolve(null);
        resolve(stdout.trim() || null);
      });
    });
    if (text) documents.push({url, text});
  }
  return documents;
}
