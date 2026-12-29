/**
 * Builds the command `pigeon` and puts it where Tauri looks for it, see bundle.conf.json. Runs before the app is built.
 * Tauri wants one file per kind of Mac, and for the app that runs on both also one with both in it.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = (program, ...args) =>
  execFileSync(program, args, {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
    .toString()
    .trim();

const wanted =
  process.env.TAURI_ENV_TARGET_TRIPLE || run('rustc', '--print', 'host-tuple');
const both = wanted === 'universal-apple-darwin';
const file = target => `${root}src-tauri/binaries/pigeon-${target}`;

mkdirSync(`${root}src-tauri/binaries`, { recursive: true });
const targets = both
  ? ['aarch64-apple-darwin', 'x86_64-apple-darwin']
  : [wanted];
for (const target of targets) {
  run(
    'cargo',
    'build',
    '--release',
    '--locked',
    '-p',
    'pigeon-cli',
    '--target',
    target,
  );
  copyFileSync(`${root}target/${target}/release/pigeon`, file(target));
}
if (both) run('lipo', '-create', '-output', file(wanted), ...targets.map(file));
