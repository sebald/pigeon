// The whole way of a release, with the real scripts. GitHub is played by a small `gh` and by a repository beside it:
// Git reaches it through an `ssh` of its own, so nothing in here can get to the real one.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { fixture, git } from './release-fixture.mjs';

const here = new URL('.', import.meta.url).pathname;
const TAG = 'v0.10.0';

// GitHub: what is in github.json. Every call is written down in calls.
const GH = `#!${process.execPath}
const { readFileSync, writeFileSync, appendFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { basename } = require('node:path');
const file = process.env.FAKE + '/github.json';
const hub = JSON.parse(readFileSync(file));
const args = process.argv.slice(2);
appendFileSync(process.env.FAKE + '/calls', JSON.stringify(args) + '\\n');
const say = value => process.stdout.write(JSON.stringify(value));
if (args[0] === 'release' && args[1] === 'create') {
  const files = args.slice(args.indexOf('-') + 1);
  hub.releases.push({
    id: 7, tag_name: args[2], name: args[args.indexOf('--title') + 1], body: readFileSync(0, 'utf8'),
    draft: args.includes('--draft'), prerelease: false,
    assets: files.map((path, i) => {
      const bytes = readFileSync(path);
      writeFileSync(process.env.FAKE + '/asset-' + (70 + i), bytes);
      return { id: 70 + i, name: basename(path), state: 'uploaded', digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex') };
    }),
  });
  writeFileSync(file, JSON.stringify(hub));
  if (hub.breaksAfterUpload) process.exit(1);
} else if (args[0] === 'api') {
  const path = args[1].replace('repos/sebald/pigeon', '');
  if (path === '') say({ permissions: { push: true } });
  else if (path === '/releases/latest') say({ tag_name: hub.latest ?? 'v0.9.0' });
  else if (path.startsWith('/releases/assets/')) process.stdout.write(readFileSync(process.env.FAKE + '/asset-' + path.split('/').at(-1)));
  else if (path.startsWith('/releases?')) say([hub.releases]);
  else if (path.includes('/release.yml/')) {
    // Every look brings the run one step further.
    const run = hub.hosted?.[0];
    if (hub.hosted?.length > 1) { hub.hosted.shift(); writeFileSync(file, JSON.stringify(hub)); }
    const sha = require('node:child_process').execFileSync('git', ['-C', process.env.FAKE + '/sebald/pigeon.git', 'rev-parse', 'main'], { encoding: 'utf8' }).trim();
    const tagged = require('node:child_process').execFileSync('git', ['-C', process.env.FAKE + '/sebald/pigeon.git', 'tag', '-l', 'v0.10.0'], { encoding: 'utf8' }).trim();
    say([{ workflow_runs: run && tagged ? [{ id: 5, head_branch: 'v0.10.0', head_sha: sha, created_at: new Date().toISOString(), html_url: 'RUN', ...run }] : [] }]);
  }
  else if (path === '/actions/runs/5/cancel') {
    hub.hosted = [{ status: 'completed', conclusion: 'cancelled' }];
    writeFileSync(file, JSON.stringify(hub));
    say({});
  }
  else if (path === '/actions/runs/5/jobs') say({ jobs: [{ runner_id: hub.runner ?? 0 }] });
  else if (path.includes('/test.yml/')) say({ workflow_runs: hub.linux.filter(run => path.includes('head_sha=' + (run.sha ?? ''))) });
  else if (path.includes('/mac.yml/')) say({ workflow_runs: [] });
  else process.exit(1);
} else process.exit(1);
`;

// Until the test says so, or half a minute.
const WAIT =
  'for i in $(seq 600); do [ ! -e "$FAKE/go" ] || break; sleep 0.05; done';

// Only the build is played, it needs a Mac and the key.
const RELEASE = `#!/usr/bin/env bash
set -euo pipefail
echo "$1" >> "$FAKE/steps"
[ ! -e "$FAKE/fails-$1" ] || exit 1
[ "$1" = local-build ] || exit 0
echo "$3 $(git rev-parse HEAD)" > "$FAKE/built"
[ ! -e "$FAKE/slow" ] || { touch "$FAKE/building"; ${WAIT}; }
bundle=target/universal-apple-darwin/release/bundle
mkdir -p "$bundle/dmg" "$bundle/macos"
echo dmg > "$bundle/dmg/Pigeon_0.10.0_universal.dmg"
echo app > "$bundle/macos/Pigeon.app.tar.gz"
echo signed > "$bundle/macos/Pigeon.app.tar.gz.sig"
item='{"signature":"signed","url":"https://github.com/sebald/pigeon/releases/download/v0.10.0/Pigeon.app.tar.gz"}'
echo '{"version":"'"$(cat "$FAKE/feed" 2>/dev/null || echo 0.10.0)"'","platforms":{"darwin-aarch64":'"$item"',"darwin-x86_64":'"$item"'}}' > latest.json
`;

function pigeon(t, hook) {
  const made = fixture(t, hook);
  const root = process.cwd();
  const fake = join(root, '.git/fake');
  mkdirSync(join(fake, 'sebald'), { recursive: true });
  // The address is the real one, what answers there is the folder beside it.
  renameSync(made.remote, join(fake, 'sebald/pigeon.git'));
  git('remote', 'set-url', 'origin', 'git@github.com:sebald/pigeon.git');
  const put = (name, text) => writeFileSync(name, text, { mode: 0o755 });
  put(join(fake, 'gh'), GH);
  put(
    join(fake, 'ssh'),
    `#!/bin/sh
cd "$FAKE"
for command; do :; done
# The connection breaks as soon as the new tag is there.
if [ -e breaks ] && [ -n "$(git -C sebald/pigeon.git tag -l ${TAG})" ]; then exit 1; fi
eval "$command"
`,
  );
  mkdirSync(join(fake, 'tmp'));
  const env = {
    ...process.env,
    FAKE: fake,
    TMPDIR: join(fake, 'tmp'),
    PATH: fake + ':' + process.env.PATH,
    GIT_SSH: join(fake, 'ssh'),
    GIT_SSH_COMMAND: join(fake, 'ssh'),
    GIT_SSH_VARIANT: 'simple',
    PIGEON_RETIRED_TAGS: '',
    NOTES: join(root, '.git/notes.md'),
  };
  for (const name of ['ship', 'prepare', 'stop', 'workflow', 'verify'])
    cpSync(join(here, name + '.mjs'), '.github/' + name + '.mjs');
  put('.github/release.sh', RELEASE);
  writeFileSync('.git/notes.md', 'Pip has a new hat.\n');
  git('add', '.');
  git('commit', '-qm', 'The release scripts');
  const remote = (...args) =>
    git('-C', join(fake, 'sebald/pigeon.git'), ...args);
  const push = () => {
    // Straight into the folder, so also without `ssh`.
    git('push', '-q', join(fake, 'sebald/pigeon.git'), 'HEAD:main');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  };
  push();
  const hub = change => {
    const file = join(fake, 'github.json');
    const now = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    writeFileSync(file, JSON.stringify({ ...now, ...change(now) }));
  };
  hub(() => ({
    releases: [
      {
        id: 1,
        tag_name: 'v0.9.0',
        published_at: '2026-01-01',
        draft: false,
        prerelease: false,
      },
    ],
    linux: [{ status: 'completed', conclusion: 'success' }],
    // GitHub had no Mac, so it is built here.
    hosted: [{ status: 'completed', conclusion: 'cancelled' }],
  }));
  // A release is only made on a Mac. The tests also run elsewhere. And nobody waits 15 seconds for the next look.
  const mac =
    'data:text/javascript,' +
    encodeURIComponent(
      "Object.defineProperty(process, 'platform', { value: 'darwin' }); const later = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...more) => later(f, Math.min(ms, 20), ...more);",
    );
  const args = given => ['--import', mac, '.github/ship.mjs', ...given];
  const ship = (...given) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      args(given),
      { env, encoding: 'utf8' },
    );
    return { ok: status === 0, said: stdout + stderr };
  };
  const preview = () => ship('preview', TAG, '.git/notes.md');
  return {
    fake,
    hub,
    push,
    remote,
    ship,
    preview,
    prepare: digest =>
      ship(
        'prepare',
        TAG,
        '.git/notes.md',
        digest ?? /digest: (\w+)/.exec(preview().said)?.[1] ?? 'none',
      ),
    start: (...given) =>
      spawn(process.execPath, args(given), {
        env,
        detached: true,
        stdio: 'ignore',
      }),
    flag: name => writeFileSync(join(fake, name), ''),
    unflag: name => rmSync(join(fake, name)),
    calls: () =>
      readFileSync(join(fake, 'calls'), 'utf8')
        .trim()
        .split('\n')
        .map(line => JSON.parse(line)),
    clean: () => {
      assert.deepEqual(readdirSync(join(fake, 'tmp')), []);
      assert.equal(git('worktree', 'list').split('\n').length, 1);
      assert.ok(!existsSync('.git/pigeon-release.lock'));
    },
    tagged: () => remote('tag', '-l', TAG) === TAG,
    releases: () =>
      JSON.parse(readFileSync(join(fake, 'github.json'), 'utf8')).releases,
    drafts: () =>
      JSON.parse(
        readFileSync(join(fake, 'github.json'), 'utf8'),
      ).releases.filter(release => release.draft),
  };
}

test('from the preview to a checked draft, and it is never published', t => {
  const it = pigeon(t);
  const main = it.remote('rev-parse', 'main');
  assert.match(it.preview().said, /Pip has a new hat[^]*Plan digest: \w{64}/);
  assert.equal(it.remote('rev-parse', 'main'), main);
  assert.ok(!it.prepare('0'.repeat(64)).ok, 'without the approved digest');
  assert.ok(!it.tagged());

  const { ok, said } = it.prepare();
  assert.ok(ok, said);
  assert.ok(it.tagged());
  const [created, ...more] = it.calls().filter(call => call[0] === 'release');
  assert.deepEqual(more, []);
  assert.ok(created.includes('--draft') && created.includes('--verify-tag'));
  assert.equal(it.drafts().length, 1);
  assert.equal(git('worktree', 'list').split('\n').length, 1);
  assert.ok(!existsSync('.git/pigeon-release.lock'));

  const commit = it.remote('rev-parse', TAG);
  assert.equal(
    readFileSync(join(it.fake, 'built'), 'utf8'),
    'known ' + commit + '\n',
    'built from the tag, and checked against the key of the previous release',
  );

  assert.ok(it.ship('check', TAG).ok);
  const green = { status: 'completed', conclusion: 'success' };
  it.hub(() => ({ linux: [{ ...green, sha: main }] }));
  assert.match(it.ship('check', TAG).said, /Wait for green/, 'another commit');
  it.hub(() => ({ linux: [{ ...green, sha: commit }] }));
  assert.ok(it.ship('check', TAG).ok);
  it.remote('update-ref', 'refs/tags/' + TAG, main);
  assert.match(it.ship('check', TAG).said, /Remote tag changed/);
  it.remote('update-ref', 'refs/tags/' + TAG, commit);
  it.hub(() => ({ linux: [{ status: 'completed', conclusion: 'failure' }] }));
  assert.match(it.ship('check', TAG).said, /Wait for green/);
  it.hub(() => ({ linux: [{ status: 'completed', conclusion: 'success' }] }));
  it.hub(({ releases }) => ({
    releases: releases.map(r => (r.draft ? { ...r, body: 'Other notes' } : r)),
  }));
  assert.match(it.ship('check', TAG).said, /Notes changed/);
  it.hub(({ releases }) => ({
    releases: releases.map(r =>
      r.draft ? { ...r, body: 'Pip has a new hat.' } : r,
    ),
  }));
  assert.ok(it.ship('check', TAG).ok);
  it.hub(() => ({ latest: 'v0.8.0' }));
  assert.match(it.ship('check', TAG).said, /Delivery target changed/);
  it.hub(() => ({ latest: undefined }));
  const before = it.releases();
  it.remote('update-ref', 'refs/tags/v0.11.0', main);
  it.hub(() => ({
    releases: [
      ...before,
      {
        id: 9,
        tag_name: 'v0.11.0',
        published_at: '2026-02-01',
        draft: false,
        prerelease: false,
      },
    ],
  }));
  assert.match(it.ship('check', TAG).said, /Another version was published/);
  it.hub(() => ({ releases: before }));
  it.remote('update-ref', '-d', 'refs/tags/v0.11.0');
  assert.ok(it.ship('check', TAG).ok);

  const folder = join('.git/pigeon-releases', TAG);
  const download = readdirSync(folder).find(name => name.startsWith('down'));
  writeFileSync(join(folder, download, 'Pigeon.app.tar.gz'), 'something else');
  assert.ok(!it.ship('check', TAG).ok, 'a changed file on this Mac');
});

test('nothing is pushed from another address, with other scripts or another key', t => {
  const it = pigeon(t);
  git('remote', 'set-url', 'origin', 'git@github.com:somebody/pigeon.git');
  assert.match(it.preview().said, /Unexpected origin/);
  git('remote', 'set-url', 'origin', 'git@github.com:sebald/pigeon.git');
  git(
    'remote',
    'set-url',
    '--push',
    'origin',
    'git@github.com:somebody/pigeon.git',
  );
  assert.match(it.preview().said, /Unexpected origin/);
  git('config', '--unset', 'remote.origin.pushurl');

  const script = readFileSync('.github/workflow.mjs', 'utf8');
  writeFileSync('.github/workflow.mjs', script + '\n');
  assert.match(it.preview().said, /not the ones on main/);
  writeFileSync('.github/workflow.mjs', script);

  assert.match(it.ship('preview', TAG).said, /file with the notes/);
  assert.match(it.ship('resume', TAG).said, /no record/);
  mkdirSync('.git/pigeon-release.lock');
  assert.match(it.prepare().said, /Another release is running/);
  assert.ok(existsSync('.git/pigeon-release.lock'));
  rmSync('.git/pigeon-release.lock', { recursive: true });

  const config = readFileSync('src-tauri/tauri.conf.json', 'utf8');
  writeFileSync(
    'src-tauri/tauri.conf.json',
    config.replace('known', 'another'),
  );
  git('commit', '-qam', 'Another key');
  it.push();
  assert.match(it.preview().said, /Review updater configuration/);
  assert.ok(!it.prepare().ok);
  writeFileSync(
    'src-tauri/tauri.conf.json',
    config.replace(
      '"requireSignedVersion":true',
      '"requireSignedVersion":false',
    ),
  );
  git('commit', '-qam', 'Versions are not signed');
  it.push();
  assert.match(it.preview().said, /Review updater configuration/);
  assert.ok(!it.tagged());
});

/** What release.yml uploads, with the notes out of the commit. */
function hostedDraft(it, notes = 'Pip has a new hat.') {
  const url =
    'https://github.com/sebald/pigeon/releases/download/' +
    TAG +
    '/Pigeon.app.tar.gz';
  const item = { signature: 'signed', url };
  const feed = {
    version: '0.10.0',
    platforms: { 'darwin-aarch64': item, 'darwin-x86_64': item },
  };
  const assets = Object.entries({
    'Pigeon_0.10.0_universal.dmg': 'dmg',
    'Pigeon.app.tar.gz': 'app',
    'Pigeon.app.tar.gz.sig': 'signed',
    'latest.json': JSON.stringify(feed),
  }).map(([name, text], i) => {
    writeFileSync(join(it.fake, 'asset-' + (70 + i)), text);
    const digest = 'sha256:' + createHash('sha256').update(text).digest('hex');
    return { id: 70 + i, name, state: 'uploaded', digest };
  });
  it.hub(({ releases }) => ({
    releases: [
      ...releases,
      {
        id: 7,
        tag_name: TAG,
        name: 'Pigeon 0.10.0',
        body: notes,
        draft: true,
        prerelease: false,
        assets,
      },
    ],
  }));
}
const built = it => existsSync(join(it.fake, 'built'));

test('GitHub builds it: the draft is downloaded and nothing is built here', t => {
  const it = pigeon(t);
  const digest = /digest: (\w+)/.exec(it.preview().said)[1];
  it.hub(() => ({
    hosted: [{ status: 'completed', conclusion: 'failure' }],
    runner: 3,
  }));
  const failed = it.prepare(digest);
  assert.ok(!failed.ok);
  assert.match(failed.said, /build on GitHub failed: RUN/);
  assert.equal(
    it.remote('log', '-1', '--format=%b', TAG),
    'Pip has a new hat.',
    'the notes are in the commit',
  );

  hostedDraft(it);
  it.hub(() => ({
    hosted: [
      { status: 'queued' },
      { status: 'in_progress' },
      { status: 'completed', conclusion: 'success' },
    ],
  }));
  const { ok, said } = it.ship('download', TAG);
  assert.ok(ok, said);
  assert.match(said, /Waiting for a Mac[^]*is building[^]*verified download/);
  assert.ok(it.ship('check', TAG).ok);
  assert.ok(!built(it));
});

test('a draft from GitHub with other notes is not taken', t => {
  const it = pigeon(t);
  it.hub(() => ({
    hosted: [{ status: 'completed', conclusion: 'failure' }],
    runner: 3,
  }));
  it.prepare();
  hostedDraft(it, 'Other notes');
  assert.match(it.ship('download', TAG).said, /Notes changed/);
});

test('if GitHub has no Mac for too long, its run is cancelled and it is built here', t => {
  const it = pigeon(t);
  const digest = /digest: (\w+)/.exec(it.preview().said)[1];
  // Even without being ready here, GitHub may still do it.
  it.flag('fails-ready');
  it.hub(() => ({
    hosted: [
      { status: 'queued' },
      { status: 'queued', created_at: '2026-01-01T00:00:00Z' },
    ],
  }));
  const { ok, said } = it.prepare(digest);
  assert.ok(ok, said);
  assert.match(said, /could not build it[^]*no Mac free/);
  const at = what =>
    it.calls().findIndex(call => call.join(' ').includes(what));
  assert.ok(
    at('/runs/5/cancel') > 0 && at('/runs/5/cancel') < at('release create'),
  );
  assert.ok(built(it));
  assert.ok(it.ship('check', TAG).ok);
});

test('nothing is pushed if the notes change while the long tests run', t => {
  const it = pigeon(t, 'echo More. >> "$NOTES"');
  assert.match(it.prepare().said, /Plan changed/);
  assert.ok(!it.tagged());
});

test('an annotated tag of the previous release is fine', t => {
  const it = pigeon(t);
  const commit = it.remote('rev-parse', 'v0.9.0');
  git('-c', 'tag.gpgSign=false', 'tag', '-fam', 'Release', 'v0.9.0', commit);
  git('push', '-qf', join(it.fake, 'sebald/pigeon.git'), 'refs/tags/v0.9.0');
  assert.equal(it.remote('cat-file', '-t', 'v0.9.0'), 'tag');
  const { ok, said } = it.prepare();
  assert.ok(ok, said);
});

test('if the connection breaks right after the push, resume goes on', t => {
  const it = pigeon(t);
  it.flag('breaks');
  assert.ok(!it.prepare().ok);
  assert.ok(it.tagged());
  assert.equal(it.drafts().length, 0);
  it.unflag('breaks');
  const { ok, said } = it.ship('resume', TAG);
  assert.ok(ok, said);
  assert.equal(it.drafts().length, 1);
  assert.ok(it.ship('check', TAG).ok);
});

test('if it breaks right after the upload, download finds the draft again, but no other one', t => {
  const it = pigeon(t);
  it.hub(() => ({ breaksAfterUpload: true }));
  assert.ok(!it.prepare().ok);
  assert.equal(it.drafts().length, 1);
  assert.match(it.ship('resume', TAG).said, /already a draft.*download/);

  const [draft] = it.drafts();
  const asset = { ...draft.assets[1], digest: 'sha256:other' };
  const swap = changed =>
    it.hub(({ releases }) => ({
      releases: [...releases.filter(r => !r.draft), changed],
    }));
  swap({ ...draft, assets: draft.assets.with(1, asset) });
  assert.match(it.ship('download', TAG).said, /Asset changed/);
  swap(draft);
  const { ok, said } = it.ship('download', TAG);
  assert.ok(ok, said);
  assert.ok(it.ship('check', TAG).ok);
});

test('no draft if the build failed or wrote a wrong feed', t => {
  const it = pigeon(t);
  writeFileSync(join(it.fake, 'feed'), '0.9.0');
  assert.ok(!it.prepare().ok);
  it.flag('fails-local-build');
  assert.ok(!it.ship('resume', TAG).ok);
  assert.equal(it.drafts().length, 0);
  assert.equal(git('worktree', 'list').split('\n').length, 1);
  it.unflag('fails-local-build');
  it.unflag('feed');
  assert.ok(it.ship('resume', TAG).ok);
});

test('if the checkout for the build fails, nothing of it stays', t => {
  const it = pigeon(t);
  mkdirSync('.git/hooks', { recursive: true });
  writeFileSync('.git/hooks/post-checkout', '#!/bin/sh\nexit 1\n', {
    mode: 0o755,
  });
  assert.match(it.prepare().said, /worktree add/);
  it.clean();
  rmSync('.git/hooks/post-checkout');
  assert.ok(it.ship('resume', TAG).ok);
  it.clean();
});

async function until(running, file) {
  while (!existsSync(file)) {
    assert.equal(running.exitCode, null, 'It ended too early');
    await new Promise(done => setTimeout(done, 50));
  }
}

// The program that runs at that moment gets nothing of it and ends well. It counts all the same.
for (const [when, tagged, built] of [
  ['tests', false, false],
  ['push', true, false],
  ['build', true, true],
]) {
  test(
    'Ctrl + C that only ship.mjs hears, during the ' + when,
    { timeout: 60_000 },
    async t => {
      const wait = 'touch "$FAKE/now"; ' + WAIT;
      const it = pigeon(t, when === 'tests' ? wait : undefined);
      const digest = /digest: (\w+)/.exec(it.preview().said)[1];
      if (when === 'push') {
        const hooks = join(it.fake, 'sebald/pigeon.git/hooks');
        mkdirSync(hooks, { recursive: true });
        it.remote('config', 'core.hooksPath', hooks);
        writeFileSync(
          join(hooks, 'post-receive'),
          '#!/bin/sh\nFAKE="' + it.fake + '"\n' + wait + '\n',
          { mode: 0o755 },
        );
      }
      if (when === 'build') it.flag('slow');
      const running = it.start('prepare', TAG, '.git/notes.md', digest);
      await until(
        running,
        join(it.fake, when === 'build' ? 'building' : 'now'),
      );
      running.kill('SIGINT');
      it.flag('go');
      const [code] = await once(running, 'exit');
      assert.equal(code, 1);
      assert.equal(it.tagged(), tagged);
      assert.equal(existsSync(join(it.fake, 'built')), built);
      assert.equal(it.drafts().length, 0);
      it.clean();
    },
  );
}

test('Ctrl + C during the build cleans up', { timeout: 60_000 }, async t => {
  const it = pigeon(t);
  const digest = /digest: (\w+)/.exec(it.preview().said)[1];
  it.flag('slow');
  const running = it.start('prepare', TAG, '.git/notes.md', digest);
  await until(running, join(it.fake, 'building'));
  process.kill(-running.pid, 'SIGINT');
  const [code] = await once(running, 'exit');
  assert.equal(code, 1);
  it.clean();
  it.unflag('slow');
  assert.ok(it.ship('resume', TAG).ok);
});
