import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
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

test('called from release.sh it really checks', () => {
  const { status, stderr } = spawnSync(
    process.execPath,
    [new URL('verify.mjs', import.meta.url).pathname, 'v2.0.0'],
    { encoding: 'utf8' },
  );
  assert.notEqual(status, 0);
  assert.match(stderr, /Expected tag, bundle directory/);
});
