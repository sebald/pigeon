import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  openSync,
  closeSync,
  readFileSync,
  mkdirSync,
  rmdirSync,
} from 'node:fs';
import { join } from 'node:path';

export const stable = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const fingerprint = value =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

/**
 * Cleaning up. It gets a second try, because Ctrl + C may have hit the first. If that fails too it is only said:
 * it must not hide why the release stopped.
 */
export function tidy(what, clean) {
  try {
    try {
      clean();
    } catch {
      clean();
    }
  } catch (error) {
    console.error('Left behind: ' + what + '. ' + error.message);
  }
}

export async function locked(dir, run) {
  const path = join(dir, 'pigeon-release.lock');
  try {
    mkdirSync(path);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(
      'Another release is running, or one was killed. See "Lock left behind" in .github/RELEASING.md',
    );
  }
  try {
    return await run();
  } finally {
    tidy(path, () => rmdirSync(path));
  }
}

/** The stable releases that are out, the newest first. */
export function publishedReleases(releases) {
  return releases
    .filter(r => !r.draft && !r.prerelease && stable.test(r.tag_name))
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
}

// Latest controls delivery. It may have been redirected to an older version.
export function inventory({ releases, tags, retired, runs }) {
  assert(
    runs.every(run => run.status === 'completed'),
    'A hosted release may still be running',
  );
  assert(!releases.some(r => r.draft), 'Review the existing draft first');
  const published = publishedReleases(releases);
  assert(published.length, 'No stable release');
  const names = published.map(r => r.tag_name);
  const versions = Object.keys(tags).filter(t => stable.test(t));
  for (const tag of Object.keys(tags))
    assert(
      stable.test(tag) || releases.some(r => r.tag_name === tag),
      'Resolve nonstandard tag ' + tag,
    );
  for (const name of names) assert(tags[name], 'Missing published tag ' + name);
  for (const tag of retired)
    assert(
      versions.includes(tag) && !names.includes(tag),
      'Invalid retired tag ' + tag,
    );
  const highest = tags =>
    tags.toSorted((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
  // Below the highest published version an abandoned number can't come back.
  for (const tag of versions)
    assert(
      names.includes(tag) ||
        retired.includes(tag) ||
        highest([tag, ...names]) !== tag,
      'Resolve unpublished tag ' + tag,
    );
  return { previous: names[0], floor: highest(versions) };
}

export function checkCI(linux, mac) {
  // GitHub drops a waiting run when main moves on. Waiting doesn't bring it back.
  assert(
    ![...linux, ...mac].some(run => run.conclusion === 'cancelled'),
    'A run on this commit was cancelled. Start it again on GitHub: Re-run all jobs',
  );
  assert(
    linux.length &&
      linux.every(
        run => run.status === 'completed' && run.conclusion === 'success',
      ),
    'Wait for green Test results on this commit',
  );
  assert(
    mac.every(
      run => run.status !== 'completed' || run.conclusion === 'success',
    ),
    'Investigate the Mac result before publishing',
  );
}

export function verifyDraft(saved, draft) {
  assert(
    draft.draft &&
      !draft.prerelease &&
      draft.id === saved.id &&
      draft.tag_name === saved.tag &&
      draft.name === 'Pigeon ' + saved.tag.slice(1),
    'Draft changed',
  );
  assert.equal(
    draft.body.replaceAll('\r\n', '\n').trim(),
    saved.notes,
    'Notes changed',
  );
  assert.equal(draft.assets.length, saved.assets.length);
  for (const { id, name, digest } of saved.assets) {
    const file = draft.assets.find(a => a.name === name);
    assert(
      file &&
        file.id === id &&
        file.digest === digest &&
        file.state === 'uploaded',
      'Asset changed: ' + name,
    );
  }
}

export function verifyFeed(feed, tag, signature) {
  assert.equal(feed.version, tag.slice(1));
  const item = {
    url:
      'https://github.com/sebald/pigeon/releases/download/' +
      tag +
      '/Pigeon.app.tar.gz',
    signature,
  };
  assert.deepEqual(feed.platforms, {
    'darwin-aarch64': item,
    'darwin-x86_64': item,
  });
}

export const digest = path =>
  'sha256:' + createHash('sha256').update(readFileSync(path)).digest('hex');

export function downloadAsset(dir, asset, cli = 'gh') {
  const path = join(dir, asset.name);
  const fd = openSync(path, 'wx', 0o600);
  try {
    execFileSync(
      cli,
      [
        'api',
        'repos/sebald/pigeon/releases/assets/' + asset.id,
        '-H',
        'Accept: application/octet-stream',
      ],
      { stdio: ['ignore', fd, 'inherit'] },
    );
  } finally {
    closeSync(fd);
  }
  assert.equal(digest(path), asset.digest, 'Downloaded bytes differ');
}
