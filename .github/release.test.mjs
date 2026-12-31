// The steps of the real release.sh. Every tool it calls only writes down that it was called, and what it could see of the key.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

const script = new URL('release.sh', import.meta.url).pathname;

function mac(t) {
  const root = mkdtempSync(join(tmpdir(), 'pigeon-release-'));
  t.after(() => rmSync(root, { recursive: true }));
  const bin = join(root, '.cargo/bin');
  const app = join(
    root,
    'target/universal-apple-darwin/release/bundle/macos/Pigeon.app/Contents',
  );
  mkdirSync(bin, { recursive: true });
  mkdirSync(join(app, 'MacOS'), { recursive: true });
  const texts = ['SKILL.md', 'text.md', 'parts.md', 'final.md'];
  for (const file of [
    'plugin/.claude-plugin/plugin.json',
    ...texts.map(text => 'codex/' + text),
    'antigravity/plugin.json',
    'antigravity/hooks.json',
    ...texts.map(text => 'antigravity/skills/pigeon/' + text),
  ]) {
    mkdirSync(dirname(join(app, 'Resources', file)), { recursive: true });
    writeFileSync(join(app, 'Resources', file), '');
  }
  const tool = (path, body = '') =>
    writeFileSync(path, '#!/bin/sh\n' + body + '\n', { mode: 0o755 });
  const note = name =>
    `echo "${name} $1 $2 key=\${TAURI_SIGNING_PRIVATE_KEY:+yes} password=$TAURI_SIGNING_PRIVATE_KEY_PASSWORD" >> "$HOME/steps"`;
  for (const name of ['pnpm', 'npx', 'codesign'])
    tool(join(bin, name), note(name));
  tool(
    join(bin, 'node'),
    note('node') +
      '\ncase $1 in *verify.mjs) echo "previous key: $4" >> "$HOME/steps";; esac',
  );
  for (const name of ['cargo', 'plutil', 'hdiutil']) tool(join(bin, name));
  tool(join(bin, 'security'), 'cat "$HOME/keychain" 2>/dev/null');
  writeFileSync(join(root, 'keychain'), 'secret\n');
  tool(join(bin, 'lipo'), 'echo x86_64 arm64');
  tool(join(bin, 'rustup'), 'cat "$HOME/targets"');
  tool(join(app, 'MacOS/pigeon'), 'echo pigeon 0.10.0');
  writeFileSync(
    join(root, 'targets'),
    'aarch64-apple-darwin\nx86_64-apple-darwin\n',
  );
  writeFileSync(join(root, 'key'), '');
  const runWith = (key, ...args) =>
    spawnSync(script, args, {
      cwd: root,
      encoding: 'utf8',
      env: {
        HOME: root,
        PATH: bin + ':/usr/bin:/bin',
        PIGEON_KEY: key,
        TAURI_SIGNING_PRIVATE_KEY_PASSWORD: 'left over',
      },
    });
  return {
    root,
    app,
    bin,
    tool,
    runWith,
    run: (...args) => runWith(join(root, 'key'), ...args),
    steps: () =>
      existsSync(join(root, 'steps'))
        ? readFileSync(join(root, 'steps'), 'utf8').trim().split('\n')
        : [],
  };
}

test('checks first, builds, checks the result, and only the build knows the password', t => {
  const { run, steps } = mac(t);
  const { status, stderr } = run('local-build', 'v0.10.0', 'previous');
  assert.equal(status, 0, stderr);
  assert.deepEqual(steps(), [
    'node .github/release.mjs check key=yes password=',
    'pnpm install --frozen-lockfile key=yes password=',
    'npx --yes @tauri-apps/cli@2.13.1 key=yes password=secret',
    'codesign --verify --deep key= password=',
    'node .github/verify.mjs v0.10.0 key= password=',
    'previous key: previous',
    'node .github/release.mjs latest key= password=',
  ]);
});

for (const [what, breakIt] of [
  ['the build fails', it => it.tool(join(it.bin, 'npx'), 'exit 1')],
  [
    'it is built for one kind of Mac',
    it => it.tool(join(it.bin, 'lipo'), 'echo arm64'),
  ],
  [
    'the command has another version',
    it => it.tool(join(it.app, 'MacOS/pigeon'), 'echo pigeon 0.9.0'),
  ],
  [
    'the skill is missing',
    it => rmSync(join(it.app, 'Resources/plugin'), { recursive: true }),
  ],
  [
    'the hook for Antigravity is missing',
    it => rmSync(join(it.app, 'Resources/antigravity/hooks.json')),
  ],
  ['it is not signed', it => it.tool(join(it.bin, 'codesign'), 'exit 1')],
  [
    'the home folder is in it',
    it => writeFileSync(join(it.app, 'MacOS/more'), it.root + '/secret'),
  ],
  [
    'verify.mjs finds something',
    it =>
      it.tool(join(it.bin, 'node'), 'case $1 in *verify.mjs) exit 1;; esac'),
  ],
])
  test('stops if ' + what, t => {
    const it = mac(t);
    breakIt(it);
    assert.notEqual(it.run('local-build', 'v0.10.0', 'previous').status, 0);
    assert.ok(!it.steps().some(step => step.includes('release.mjs latest')));
  });

test('without the password in the Keychain and nobody there to type it, nothing is built', t => {
  const { root, run, steps } = mac(t);
  rmSync(join(root, 'keychain'));
  for (const args of [['ready'], ['local-build', 'v0.10.0', 'previous']]) {
    const { status, stderr } = run(...args);
    assert.notEqual(status, 0);
    assert.match(stderr, /isn't in the Keychain/);
  }
  assert.ok(!steps().some(step => step.startsWith('npx')));
});

test("GitHub's Mac only builds a commit on main with notes, and drafts exactly those", t => {
  const { root, bin, tool, run } = mac(t);
  const git = (...args) => {
    const { status, stdout, stderr } = spawnSync(
      'git',
      ['-c', 'user.name=T', '-c', 'user.email=t@example.org', ...args],
      {
        cwd: root,
        encoding: 'utf8',
        env: { PATH: process.env.PATH, HOME: root },
      },
    );
    assert.equal(status, 0, stderr);
    return stdout.trim();
  };
  git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'Release v0.10.0');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.match(run('tagged', 'v0.10.0').stderr, /no release notes/);
  const notes = '# New\n\n- A hat';
  git(
    'commit',
    '-q',
    '--allow-empty',
    '--cleanup=verbatim',
    '-m',
    'Release v0.10.0\n\n' + notes,
  );
  assert.match(run('tagged', 'v0.10.0').stderr, /isn't on main/);
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(run('tagged', 'v0.10.0').status, 0);

  tool(
    join(bin, 'gh'),
    '[ "$2" = create ] || exit 1\necho "$@" > "$HOME/created"; cat > "$HOME/notes"',
  );
  const { status, stderr } = spawnSync(script, ['draft', 'v0.10.0'], {
    cwd: root,
    encoding: 'utf8',
    env: { HOME: root, PATH: bin + ':/usr/bin:/bin' },
  });
  assert.equal(status, 0, stderr);
  assert.equal(readFileSync(join(root, 'notes'), 'utf8').trim(), notes);
  assert.match(readFileSync(join(root, 'created'), 'utf8'), /--draft/);
});

test('not ready with a relative path to the key, the build runs in another folder', t => {
  const { runWith } = mac(t);
  const { status, stderr } = runWith('key', 'ready');
  assert.notEqual(status, 0);
  assert.match(stderr, /absolute path/);
});

test('not ready without the key, a tool or one of the two Macs', t => {
  const { root, run, steps } = mac(t);
  assert.equal(run('ready').status, 0);
  writeFileSync(join(root, 'targets'), 'aarch64-apple-darwin\n');
  assert.match(run('ready').stderr, /rustup target add x86_64-apple-darwin/);
  rmSync(join(root, '.cargo/bin/pnpm'));
  assert.match(run('ready').stderr, /pnpm is missing/);
  rmSync(join(root, 'key'));
  assert.match(run('ready').stderr, /No key at/);
  assert.notEqual(run('local-build', 'v0.10.0', 'previous').status, 0);
  assert.deepEqual(steps(), []);
});
