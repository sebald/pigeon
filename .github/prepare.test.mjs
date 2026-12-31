import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { apply, plan } from './prepare.mjs';
import { fixture, git } from './release-fixture.mjs';

test('preview and approved push leave local edits and branches alone', async t => {
  const { input, put, ref } = fixture(
    t,
    'git diff --exit-code && cat > "$2/tested"',
  );
  put('package.json', 'dirty');
  const review = plan(input);
  assert.match(review.history, /Add a feature/);
  assert.equal(review.diff.match(/^\+.*0\.10\.0/gm).length, 5);
  assert.equal(ref('main'), input.base);
  const commit = await apply(JSON.parse(JSON.stringify(review)), () => {
    assert.match(
      readFileSync('.git/origin/tested', 'utf8'),
      /refs\/heads\/main/,
    );
  });
  assert.equal(ref('main'), commit);
  assert.equal(ref('refs/tags/v0.10.0'), commit);
  assert.equal(git('rev-parse', 'HEAD'), input.base);
  assert.equal(readFileSync('package.json', 'utf8'), 'dirty');
  await assert.rejects(() => apply(review));
});

test('reject invalid, reserved and automatic 1.0 versions, stale or edited approval', async t => {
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
  await assert.rejects(() => apply({ ...review, diff: '' }));
  put('file', 'new');
  advance();
  await assert.rejects(() => apply(review));
});

test('refuse inconsistent lock entries and independent Tauri version', async t => {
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
  test('stop when pre-push fails or dirties checkout: ' + hook, async t => {
    const { input, ref } = fixture(t, hook);
    const review = plan(input);
    await assert.rejects(() => apply(review), /pre-push/);
    assert.equal(ref('main'), input.base);
  });
}

test('server rejecting just the tag also prevents main advancing', async t => {
  const { input, ref, remote, put } = fixture(t);
  git('-C', remote, 'config', 'core.hooksPath', join(remote, 'hooks'));
  put(
    join(remote, 'hooks/update'),
    '#!/bin/sh\ntest "$1" != refs/tags/v0.10.0\n',
  );
  await assert.rejects(() => apply(plan(input)), /Push unconfirmed/);
  assert.equal(ref('main'), input.base);
});

test('report both observed refs even if the server hides the rejected tag', async t => {
  const { input, ref, remote } = fixture(t);
  git('-C', remote, 'config', 'receive.hideRefs', 'refs/tags/v0.10.0');
  // Some Git versions still advance main for a hidden tag despite --atomic.
  await assert.rejects(
    () => apply(plan(input)),
    error => {
      assert.ok(
        error.message.includes('main=' + ref('main') + ', v0.10.0=absent'),
      );
      return true;
    },
  );
});

for (const [what, hook] of [
  ['main moved', 'git -C "$2" update-ref refs/heads/main v0.9.0'],
  ['the tag appeared', 'git -C "$2" tag v0.10.0 v0.9.0'],
  ['the previous tag moved', 'git -C "$2" update-ref refs/tags/v0.9.0 main'],
]) {
  test('stop when, during the long tests, ' + what, async t => {
    const { input, ref } = fixture(t, hook);
    await assert.rejects(
      () => apply(plan(input)),
      /Remote main changed|Tag already|Previous release tag/,
    );
    assert.notEqual(ref('main^{tree}'), '');
    assert.equal(git('ls-remote', 'origin').match(/Release/), null);
    assert.ok([input.base, ref('v0.9.0')].includes(ref('main')));
  });
}

test('the last look before the push can still stop it, and knows the commit', async t => {
  const { input, ref } = fixture(t);
  await assert.rejects(
    () =>
      apply(plan(input), sha => {
        assert.match(sha, /^[a-f0-9]{40}$/);
        throw new Error('no');
      }),
    /^Error: no$/,
  );
  assert.equal(ref('main'), input.base);
});
