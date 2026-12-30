import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { apply, plan } from './prepare.mjs';

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function fixture(t, hook = 'exit 0') {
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
  put('src-tauri/tauri.conf.json', '{"version":"../package.json"}');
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

test('preview and approved push leave local edits and branches alone', t => {
  const { input, put, ref } = fixture(
    t,
    'git diff --exit-code && cat > "$2/tested"',
  );
  put('package.json', 'dirty');
  const review = plan(input);
  assert.match(review.history, /Add a feature/);
  assert.equal(review.diff.match(/^\+.*0\.10\.0/gm).length, 5);
  assert.equal(ref('main'), input.base);
  const commit = apply(JSON.parse(JSON.stringify(review)), () => {
    assert.match(
      readFileSync('.git/origin/tested', 'utf8'),
      /refs\/heads\/main/,
    );
  });
  assert.equal(ref('main'), commit);
  assert.equal(ref('refs/tags/v0.10.0'), commit);
  assert.equal(git('rev-parse', 'HEAD'), input.base);
  assert.equal(readFileSync('package.json', 'utf8'), 'dirty');
  assert.throws(() => apply(review));
});

test('reject invalid, reserved and automatic 1.0 versions, stale or edited approval', t => {
  const { input, advance, put } = fixture(t);
  for (const tag of [
    'v0.09.1',
    'v0.8.0',
    'v0.9.0',
    'v1.0.0',
    'v2.0.0',
    '../main',
  ]) {
    assert.throws(() => plan({ ...input, tag }));
  }
  assert.throws(() => plan({ ...input, floor: 'v0.11.0' }));
  const review = plan(input);
  assert.throws(() => apply({ ...review, diff: '' }));
  put('file', 'new');
  advance();
  assert.throws(() => apply(review));
});

test('refuse inconsistent lock entries and independent Tauri version', t => {
  const { input, advance, put } = fixture(t);
  put('src-tauri/tauri.conf.json', '{"version":"0.9.0"}');
  assert.throws(() => plan({ ...input, base: advance() }), /tauri/);
  put('src-tauri/tauri.conf.json', '{"version":"../package.json"}');
  put(
    'Cargo.lock',
    readFileSync('Cargo.lock', 'utf8').replace(
      'store"\nversion = "0.9',
      'store"\nversion = "0.8',
    ),
  );
  assert.throws(() => plan({ ...input, base: advance() }), /Cargo.lock/);
});

for (const hook of ['exit 1', 'touch stray']) {
  test('stop when pre-push fails or dirties checkout: ' + hook, t => {
    const { input, ref } = fixture(t, hook);
    const review = plan(input);
    assert.throws(() => apply(review), /pre-push/);
    assert.equal(ref('main'), input.base);
  });
}

test('server rejecting just the tag also prevents main advancing', t => {
  const { input, ref, remote, put } = fixture(t);
  git('-C', remote, 'config', 'core.hooksPath', join(remote, 'hooks'));
  put(
    join(remote, 'hooks/update'),
    '#!/bin/sh\ntest "$1" != refs/tags/v0.10.0\n',
  );
  assert.throws(() => apply(plan(input)), /Push unconfirmed/);
  assert.equal(ref('main'), input.base);
});

test('report both observed refs even if the server hides the rejected tag', t => {
  const { input, ref, remote } = fixture(t);
  git('-C', remote, 'config', 'receive.hideRefs', 'refs/tags/v0.10.0');
  // Some Git versions still advance main for a hidden tag despite --atomic.
  assert.throws(
    () => apply(plan(input)),
    error => {
      assert.ok(
        error.message.includes('main=' + ref('main') + ', v0.10.0=absent'),
      );
      return true;
    },
  );
});
