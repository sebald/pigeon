// For the tests of a release.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// The Git settings of this Mac don't count in here: they could sign commits, or lead around the `ssh` of ship.test.mjs.
process.env.GIT_CONFIG_GLOBAL = '/dev/null';
process.env.GIT_CONFIG_NOSYSTEM = '1';
// Git tells its hooks which repository they are in. Then the tests would work in that one.
for (const name of git('rev-parse', '--local-env-vars').split('\n'))
  delete process.env[name];

export function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

/** A small Pigeon with a release 0.9.0 and one commit after it, and beside it the repository it is pushed to. */
export function fixture(t, hook = 'exit 0') {
  const root = mkdtempSync(join(tmpdir(), 'pigeon-fixture-'));
  const start = process.cwd();
  process.chdir(root);
  t.after(() => {
    process.chdir(start);
    rmSync(root, { recursive: true });
  });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.org');
  git('config', 'commit.gpgSign', 'false');
  git('config', 'core.hooksPath', '.git/hooks');
  const remote = join(root, '.git', 'origin');
  git('init', '--bare', '-q', remote);
  git('remote', 'add', 'origin', remote);
  function put(file, content) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, {
      mode:
        file.includes('pre-push') || file.endsWith('/update') ? 0o755 : 0o644,
    });
  }
  put('package.json', '{\n  "version": "0.9.0"\n}\n');
  put(
    'src-tauri/tauri.conf.json',
    '{"version":"../package.json","plugins":{"updater":{"pubkey":"known","requireSignedVersion":true}}}',
  );
  put('Cargo.toml', '[workspace.package]\nversion = "0.9.0"\n');
  let lock = '';
  for (const [dir, name] of [
    ['src-tauri', 'app'],
    ['crates/cli', 'cli'],
    ['crates/store', 'store'],
  ]) {
    put(
      dir + '/Cargo.toml',
      '[package]\nname = "pigeon-' + name + '"\nversion.workspace = true\n',
    );
    lock += '[[package]]\nname = "pigeon-' + name + '"\nversion = "0.9.0"\n';
  }
  put('Cargo.lock', lock);
  git('add', '.');
  git('commit', '-qm', 'previous');
  git('tag', 'v0.9.0');
  git('push', '-q', 'origin', 'main', 'refs/tags/v0.9.0');
  put('.githooks/pre-push', '#!/bin/sh\n' + hook + '\n');
  function advance() {
    git('add', '.');
    git('commit', '-qm', 'Add a feature');
    git('push', '-q', 'origin', 'main');
    return git('rev-parse', 'HEAD');
  }
  const input = {
    base: advance(),
    previous: 'v0.9.0',
    floor: 'v0.9.0',
    tag: 'v0.10.0',
  };
  return {
    input,
    advance,
    put,
    remote,
    ref: name => git('-C', remote, 'rev-parse', name),
  };
}
