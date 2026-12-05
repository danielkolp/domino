import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** The value of `__BUILD__` (src/build.ts), shared by the app and test builds. */
export function buildId(): string {
  const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
  let sha = process.env.GITHUB_SHA?.slice(0, 7);
  if (!sha) {
    try {
      sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      sha = 'dev';
    }
  }
  return `${version}+${sha}`;
}
