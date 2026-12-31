import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  inventory,
  fingerprint,
  verifyDraft,
  checkCI,
  locked,
  tidy,
} from './workflow.mjs';

const old = { tag_name: 'v0.5.0', published_at: '2026-01-01', isLatest: true };
const current = { tag_name: 'v0.6.0', published_at: '2026-02-01' };
const state = {
  releases: [old, current],
  tags: { 'v0.5.0': 'a', 'v0.6.0': 'b', 'v0.7.0': 'c' },
  retired: ['v0.7.0'],
  runs: [],
};
test('redirecting Latest and retiring a failed version preserve the baseline and floor', () => {
  assert.deepEqual(inventory(state), { previous: 'v0.6.0', floor: 'v0.7.0' });
  for (const changes of [
    { tags: { ...state.tags, 'v0.8.0-beta.1': 'unknown' } },
    { retired: [] },
    { retired: ['v0.6.0'] },
    { runs: [{ status: 'queued' }] },
    { releases: [old, current, { draft: true }] },
  ]) {
    assert.throws(() => inventory({ ...state, ...changes }));
  }
});
test('0.10 is above 0.9, a prerelease is no baseline, and an old abandoned number needs no list', () => {
  const release = (tag_name, day, more) => ({
    tag_name,
    published_at: '2026-01-0' + day,
    ...more,
  });
  const releases = [
    release('v0.9.0', 1),
    release('v0.10.0', 2),
    release('v0.11.0-beta', 3, { prerelease: true }),
  ];
  const tags = {
    'v0.9.0': 'a',
    'v0.9.1': 'abandoned',
    'v0.10.0': 'b',
    'v0.11.0-beta': 'c',
  };
  const inbox = { releases, tags, retired: [], runs: [] };
  assert.deepEqual(inventory(inbox), { previous: 'v0.10.0', floor: 'v0.10.0' });
  assert.throws(
    () => inventory({ ...inbox, tags: { ...tags, 'v0.10.1': 'd' } }),
    /unpublished tag v0\.10\.1/,
  );
  assert.throws(
    () => inventory({ ...inbox, tags: { 'v0.9.0': 'a' } }),
    /Missing published tag v0\.10\.0/,
  );
});
test('approval binds notes and revision', () => {
  const plan = { base: 'a', notes: 'fix' };
  for (const change of [{ base: 'b' }, { notes: 'feature' }])
    assert.notEqual(fingerprint(plan), fingerprint({ ...plan, ...change }));
});
test('a concurrent local run cannot enter, and errors release the lock', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-lock-'));
  try {
    await assert.rejects(
      () => locked(dir, () => locked(dir, () => assert.fail('entered'))),
      /lock/i,
    );
    assert.equal(await locked(dir, () => true), true);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test('cleaning up gets a second try and never hides an error', () => {
  let tries = 0;
  const fail = () => {
    tries++;
    throw new Error('busy');
  };
  tidy('a folder', () => tries || fail());
  assert.equal(tries, 1);
  tidy('a folder', fail);
  assert.equal(tries, 3);
});
test('block absent or red Linux checks and failed Mac runs', () => {
  const pass = { status: 'completed', conclusion: 'success' };
  checkCI([pass], []);
  for (const linux of [
    [],
    [{ status: 'queued' }],
    [{ ...pass, conclusion: 'failure' }],
  ])
    assert.throws(() => checkCI(linux, []));
  assert.throws(() => checkCI([pass], [{ ...pass, conclusion: 'failure' }]));
  const cancelled = { ...pass, conclusion: 'cancelled' };
  assert.throws(() => checkCI([cancelled], []), /Re-run/);
  assert.throws(() => checkCI([pass], [cancelled]), /Re-run/);
});
test('draft identity, notes and uploaded bytes must still match', () => {
  const saved = {
    tag: 'v0.7.0',
    id: 1,
    notes: 'notes',
    assets: [{ name: 'a', id: 22, digest: 'sha256:abc' }],
  };
  const draft = {
    tag_name: saved.tag,
    name: 'Pigeon 0.7.0',
    id: 1,
    draft: true,
    body: 'notes',
    assets: [{ ...saved.assets[0], state: 'uploaded' }],
  };
  verifyDraft(saved, draft);
  for (const change of [
    { name: 'Other title' },
    { draft: false },
    { prerelease: true },
    { tag_name: 'v0.7.1' },
    { id: 2 },
    { body: 'changed' },
    { assets: [] },
    { assets: [{ ...draft.assets[0], id: 33 }] },
    { assets: [{ ...draft.assets[0], state: 'starter' }] },
    { assets: [...draft.assets, { ...draft.assets[0], name: 'more' }] },
    { assets: [{ ...draft.assets[0], digest: 'sha256:def' }] },
  ])
    assert.throws(() => verifyDraft(saved, { ...draft, ...change }));
});

test('both Darwin platforms must point at this signed archive', async () => {
  const { verifyFeed } = await import('./workflow.mjs');
  const item = {
    url: 'https://github.com/sebald/pigeon/releases/download/v0.7.0/Pigeon.app.tar.gz',
    signature: 'signed',
  };
  const feed = {
    version: '0.7.0',
    platforms: { 'darwin-aarch64': item, 'darwin-x86_64': item },
  };
  verifyFeed(feed, 'v0.7.0', 'signed');
  assert.throws(() => verifyFeed(feed, 'v0.7.1', 'signed'));
  assert.throws(() => verifyFeed(feed, 'v0.7.0', 'other'));
  assert.throws(() =>
    verifyFeed(
      {
        ...feed,
        platforms: {
          ...feed.platforms,
          'darwin-x86_64': { ...item, url: 'old' },
        },
      },
      'v0.7.0',
      'signed',
    ),
  );
});

test('asset download preserves binary bytes and refuses a digest mismatch', async t => {
  const { downloadAsset } = await import('./workflow.mjs');
  const { writeFileSync, readFileSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const root = mkdtempSync(join(tmpdir(), 'release-download-'));
  t.after(() => rmSync(root, { recursive: true }));
  const exe = join(root, 'fake-gh');
  writeFileSync(
    exe,
    `#!/bin/sh
test "$*" = "api repos/sebald/pigeon/releases/assets/123 -H Accept: application/octet-stream" || exit 1
printf '\\000\\377\\012'`,
    { mode: 0o755 },
  );
  const data = Buffer.from([0, 255, 10]);
  const asset = {
    name: 'one',
    id: 123,
    digest: 'sha256:' + createHash('sha256').update(data).digest('hex'),
  };
  downloadAsset(root, asset, exe);
  assert.deepEqual(readFileSync(join(root, 'one')), data);
  assert.throws(
    () => downloadAsset(root, { ...asset, name: 'two', digest: 'wrong' }, exe),
    /bytes differ/,
  );
});
