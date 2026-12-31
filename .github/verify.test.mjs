import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { compareApps, verifyBundle } from './verify.mjs';

function fixture(t) {
  const bundle = mkdtempSync(join(tmpdir(), 'pigeon-test-'));
  t.after(() => rmSync(bundle, { recursive: true, force: true }));
  const app = join(bundle, 'macos/Pigeon.app');
  mkdirSync(join(app, 'Contents'), { recursive: true });
  writeFileSync(join(app, 'Contents/pigeon'), 'abc', { mode: 0o755 });
  symlinkSync('Contents/pigeon', join(app, 'link'));
  mkdirSync(join(bundle, 'dmg'));
  writeFileSync(join(bundle, 'dmg/Pigeon.dmg'), '');
  return { bundle, app };
}

test('compares bytes, permissions, symlink targets and all paths', t => {
  const { app } = fixture(t);
  const other = fixture(t).app;
  compareApps(app, other);
  const bin = join(other, 'Contents/pigeon');
  writeFileSync(bin, 'abd');
  assert.throws(() => compareApps(app, other), /Contents\/pigeon/);
  writeFileSync(bin, 'abc');
  chmodSync(bin, 0o644);
  assert.throws(() => compareApps(app, other), /Contents\/pigeon/);
  chmodSync(bin, 0o755);
  rmSync(join(other, 'link'));
  symlinkSync('./Contents/pigeon', join(other, 'link'));
  assert.throws(() => compareApps(app, other), /link/);
  rmSync(join(other, 'link'));
  symlinkSync('Contents/pigeon', join(other, 'link'));
  mkdirSync(join(other, '.hidden'));
  assert.throws(() => compareApps(app, other), /hidden/);
  assert.throws(() => compareApps(other, app), /hidden/);
});

test('rejects bad signatures before extraction or mounting', t => {
  const { bundle } = fixture(t);
  const calls = [];
  assert.throws(
    () =>
      verifyBundle('v2.0.0', bundle, 'previous', (cmd, args) => {
        calls.push(cmd);
        assert.ok(args.includes('previous'));
        throw new Error('bad signature');
      }),
    /bad signature/,
  );
  assert.deepEqual(calls, ['cargo']);
});

test('checks both packages against the build and always detaches after mounting', t => {
  const { bundle, app } = fixture(t);
  let mode = '';
  let detached = false;
  function run(command, args) {
    if (command === 'cargo') return;
    if (command === 'plutil') return mode === 'version' ? '1.0.0' : '2.0.0';
    if (command === 'tar') {
      cpSync(app, join(args.at(-1), 'Pigeon.app'), {
        recursive: true,
        verbatimSymlinks: true,
      });
      if (mode === 'updater')
        writeFileSync(join(args.at(-1), 'Pigeon.app/extra'), '');
      if (mode === 'beside') writeFileSync(join(args.at(-1), 'extra'), '');
      return;
    }
    assert.equal(command, 'hdiutil');
    if (args[0] === 'attach') {
      assert.ok(args.includes('-readonly'));
      const mounted = join(args[args.indexOf('-mountpoint') + 1], 'Pigeon.app');
      cpSync(app, mounted, { recursive: true, verbatimSymlinks: true });
      if (mode === 'dmg') writeFileSync(join(mounted, 'extra'), '');
    } else {
      assert.equal(args[0], 'detach');
      detached = true;
    }
  }
  const verify = () => verifyBundle('v2.0.0', bundle, 'previous', run);
  verify();
  assert.ok(detached);
  detached = false;
  mode = 'dmg';
  assert.throws(verify, /extra/);
  assert.ok(detached);
  mode = 'updater';
  assert.throws(verify, /archive\/Pigeon\.app\/extra/);
  mode = 'beside';
  assert.throws(verify, /Expected only/);
  mode = 'version';
  assert.throws(verify, /version/);
  mode = '';
  writeFileSync(join(bundle, 'dmg/Other.dmg'), '');
  assert.throws(verify, /exactly one DMG/);
});

test('a busy image is detached by force', t => {
  const { bundle, app } = fixture(t);
  const detached = [];
  verifyBundle('v2.0.0', bundle, 'previous', (command, args) => {
    if (command === 'plutil') return '2.0.0';
    const to =
      command === 'tar'
        ? args.at(-1)
        : args[0] === 'attach' && args[args.indexOf('-mountpoint') + 1];
    if (to)
      cpSync(app, join(to, 'Pigeon.app'), {
        recursive: true,
        verbatimSymlinks: true,
      });
    if (args[0] !== 'detach') return;
    detached.push(args.includes('-force'));
    if (detached.length === 1) throw new Error('Resource busy');
  });
  assert.deepEqual(detached, [false, true]);
});

test('an image that stays mounted does not hide what is wrong with it', t => {
  const { bundle, app } = fixture(t);
  assert.throws(
    () =>
      verifyBundle('v2.0.0', bundle, 'previous', (command, args) => {
        if (command === 'plutil') return '2.0.0';
        if (args[0] === 'detach') throw new Error('Resource busy');
        const to =
          command === 'tar'
            ? args.at(-1)
            : args[0] === 'attach' && args[args.indexOf('-mountpoint') + 1];
        if (!to) return;
        cpSync(app, join(to, 'Pigeon.app'), {
          recursive: true,
          verbatimSymlinks: true,
        });
        if (command === 'hdiutil')
          writeFileSync(join(to, 'Pigeon.app/evil'), '');
      }),
    /Different app contents.*evil/,
  );
});

test(
  'Ctrl + C while the image is mounted detaches it',
  { timeout: 30_000 },
  async t => {
    const { bundle, app } = fixture(t);
    const bin = join(bundle, 'bin');
    const scratch = join(bundle, 'scratch');
    mkdirSync(bin);
    mkdirSync(scratch);
    const tool = (name, body) =>
      writeFileSync(join(bin, name), '#!/bin/sh\n' + body + '\n', {
        mode: 0o755,
      });
    tool('cargo', '');
    tool('plutil', 'echo 2.0.0');
    tool('tar', 'for to; do :; done; cp -R "$APP" "$to/"');
    tool(
      'hdiutil',
      'echo "$1" >> "$CALLS"\n[ "$1" != attach ] || exec sleep 20',
    );
    const calls = join(bundle, 'calls');
    const running = spawn(
      process.execPath,
      [
        new URL('verify.mjs', import.meta.url).pathname,
        'v2.0.0',
        bundle,
        'key',
      ],
      {
        detached: true,
        stdio: 'ignore',
        env: {
          ...process.env,
          APP: app,
          CALLS: calls,
          TMPDIR: scratch,
          PATH: bin + ':' + process.env.PATH,
        },
      },
    );
    while (!existsSync(calls)) {
      assert.equal(running.exitCode, null, 'It ended too early');
      await new Promise(done => setTimeout(done, 50));
    }
    process.kill(-running.pid, 'SIGINT');
    const [code] = await once(running, 'exit');
    assert.notEqual(code, 0);
    assert.equal(readFileSync(calls, 'utf8'), 'attach\ndetach\n');
    assert.deepEqual(readdirSync(scratch), []);
  },
);

test('called from release.sh it really checks', () => {
  const { status, stderr } = spawnSync(
    process.execPath,
    [new URL('verify.mjs', import.meta.url).pathname, 'v2.0.0'],
    { encoding: 'utf8' },
  );
  assert.notEqual(status, 0);
  assert.match(stderr, /Expected tag, bundle directory/);
});
