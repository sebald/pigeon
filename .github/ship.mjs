// Local releases only. This command can create a draft but never publishes it.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { plan, apply } from './prepare.mjs';
import {
  digest,
  downloadAsset,
  inventory,
  locked,
  stable,
  fingerprint,
  verifyDraft,
  verifyFeed,
  checkCI,
} from './workflow.mjs';

const repo = 'sebald/pigeon';
const run = (bin, ...args) =>
  execFileSync(bin, args, {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
const git = (...args) => run('git', ...args);
const gh = (...args) => run('gh', ...args);
const api = (path, ...args) =>
  JSON.parse(gh('api', 'repos/' + repo + path, ...args));
const file = path => readFileSync(path, 'utf8');
const config = ref =>
  JSON.parse(git('show', ref + ':src-tauri/tauri.conf.json')).plugins.updater;
const [mode, tag, notesPath, approval, ...extra] = process.argv.slice(2);
const common = resolve(git('rev-parse', '--git-common-dir'));
const dir = join(common, 'pigeon-releases', tag ?? '');
const record = join(dir, 'draft.json');

function remote() {
  for (const flags of [[], ['--push']]) {
    const url = git('remote', 'get-url', ...flags, '--all', 'origin');
    assert(
      [
        'git@github.com:' + repo + '.git',
        'https://github.com/' + repo + '.git',
        'https://github.com/' + repo,
      ].includes(url),
      'Unexpected origin',
    );
  }
  assert(api('').permissions?.push, 'Need push access to inspect drafts');
  const refs = git(
    'ls-remote',
    '--refs',
    'origin',
    'refs/heads/main',
    'refs/tags/v*',
  ).split('\n');
  const tags = {};
  let base;
  for (const line of refs) {
    const [sha, ref] = line.split('\t');
    if (ref === 'refs/heads/main') base = sha;
    else tags[ref.slice('refs/tags/'.length)] = sha;
  }
  assert(base, 'No remote main');
  const releases = api(
    '/releases?per_page=100',
    '--paginate',
    '--slurp',
  ).flat();
  const runs = api(
    '/actions/workflows/release.yml/runs?per_page=100',
    '--paginate',
    '--slurp',
  ).flatMap(page => page.workflow_runs);
  return { base, tags, releases, runs };
}

function preview() {
  const state = remote();
  const retired = (process.env.PIGEON_RETIRED_TAGS || '')
    .split(',')
    .filter(Boolean);
  const { previous, floor } = inventory({ ...state, retired });
  const proposal = plan({ tag, base: state.base, previous, floor });
  assert.equal(
    proposal.previousSha,
    state.tags[previous],
    'Previous tag moved',
  );
  const key = config(proposal.previousSha).pubkey;
  const updater = config(state.base);
  assert(
    key && updater.pubkey === key && updater.requireSignedVersion,
    'Review updater configuration',
  );
  const notes = file(notesPath).replaceAll('\r\n', '\n').trim();
  assert(notes, 'Provide reviewed release notes');
  return {
    proposal,
    retired,
    notes,
    key,
    latest: api('/releases/latest').tag_name,
  };
}

function save(data) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(record + '.tmp', JSON.stringify(data, null, 2), {
    mode: 0o600,
  });
  renameSync(record + '.tmp', record);
}

function reconcile(saved, expectedDraft = false) {
  const state = remote();
  assert.equal(state.tags[tag], saved.sha, 'Remote tag changed');
  assert.equal(
    state.tags[saved.previous],
    saved.previousSha,
    'Previous tag changed',
  );
  delete state.tags[tag];
  const drafts = state.releases.filter(r => r.draft);
  assert.equal(drafts.length, expectedDraft ? 1 : 0, 'Unexpected drafts');
  if (expectedDraft) verifyDraft(saved, drafts[0]);
  state.releases = state.releases.filter(r => !r.draft);
  const { previous, floor } = inventory({ ...state, retired: saved.retired });
  assert.equal(previous, saved.previous);
  assert.equal(floor, saved.floor);
  assert.equal(
    api('/releases/latest').tag_name,
    saved.latest,
    'Delivery target changed',
  );
}

function draft(saved) {
  assert(
    process.platform === 'darwin' && process.stdin.isTTY,
    'Build in a private Mac terminal',
  );
  reconcile(saved);
  // The version commit was created and pushed in a disposable clone.
  git('fetch', '--no-tags', 'origin', 'refs/tags/' + tag);
  assert.equal(
    git('rev-parse', 'FETCH_HEAD'),
    saved.sha,
    'Fetched a different tag',
  );
  const root = mkdtempSync(join(tmpdir(), 'pigeon-build-'));
  const checkout = join(root, 'src');
  git('worktree', 'add', '--detach', checkout, saved.sha);
  try {
    const build = (...args) =>
      execFileSync('.github/release.sh', args, {
        cwd: checkout,
        stdio: 'inherit',
      });
    build('local-build', tag, saved.key);
    const bundle = join(
      checkout,
      'target/universal-apple-darwin/release/bundle',
    );
    const archive = join(bundle, 'macos/Pigeon.app.tar.gz');
    const dmg = 'Pigeon_' + tag.slice(1) + '_universal.dmg';
    const paths = [
      join(bundle, 'dmg', dmg),
      archive,
      archive + '.sig',
      join(checkout, 'latest.json'),
    ];
    verifyFeed(JSON.parse(file(paths[3])), tag, file(paths[2]).trim());
    const hashes = paths.map(digest);
    reconcile(saved);
    execFileSync(
      'gh',
      [
        'release',
        'create',
        tag,
        '-R',
        repo,
        '--draft',
        '--verify-tag',
        '--title',
        'Pigeon ' + tag.slice(1),
        '--notes-file',
        '-',
        ...paths,
      ],
      { input: saved.notes, stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const matches = remote().releases.filter(
      r => r.tag_name === tag && r.draft,
    );
    assert.equal(matches.length, 1, 'Inspect draft before continuing');
    const [release] = matches;
    const assets = paths.map((path, i) => {
      const name = path.split('/').at(-1);
      const id = release.assets.find(a => a.name === name)?.id;
      assert(id, 'Missing upload ' + name);
      return { name, id, digest: hashes[i] };
    });
    const receipt = { ...saved, id: release.id, assets, download: undefined };
    verifyDraft(receipt, release);
    save(receipt);
    downloadDraft(receipt);
  } finally {
    git('worktree', 'remove', '--force', checkout);
    rmdirSync(root);
  }
}

function downloadDraft(saved) {
  reconcile(saved, true);
  const download = mkdtempSync(join(dir, 'download-'));
  for (const asset of saved.assets) downloadAsset(download, asset);
  save({ ...saved, download });
  console.log(
    'Try the verified download:',
    join(download, saved.assets.find(a => a.name.endsWith('.dmg')).name),
  );
  console.log(
    'Check launch, CLI version and changed behavior. Then run .github/release.sh check',
    tag,
  );
}

function review(saved) {
  assert(saved.download, 'No verified download');
  for (const asset of saved.assets)
    assert.equal(digest(join(saved.download, asset.name)), asset.digest);
  const runs = name =>
    api(
      '/actions/workflows/' +
        name +
        '.yml/runs?branch=main&event=push&head_sha=' +
        saved.sha,
    ).workflow_runs;
  const linux = runs('test'),
    mac = runs('mac');
  console.log(
    'Test / Mac',
    ...[linux, mac].map(list => list.map(r => r.conclusion || r.status)),
  );
  checkCI(linux, mac);
  reconcile(saved, true);
  console.log(tag, saved.sha, 'draft', saved.id, saved.notes, saved.assets);
  console.log(
    'After a successful smoke test and explicit approval, publish only this draft as Latest.',
  );
  console.log('https://github.com/' + repo + '/releases');
}

function main() {
  assert(
    stable.test(tag) && !extra.length,
    'Expected a stable tag like v0.7.0',
  );
  process.env.GH_HOST = 'github.com';
  if (mode === 'preview' || mode === 'prepare') {
    const data = preview();
    const { proposal, notes, key, latest, retired } = data;
    const token = fingerprint(data);
    if (mode === 'preview') {
      console.log(
        [proposal.history, proposal.changes, proposal.diff, notes].join('\n\n'),
      );
      console.log({
        base: proposal.base,
        previous: proposal.previous,
        floor: proposal.floor,
        retired,
        latest,
        tag,
      });
      console.log(
        'Approve version edits, commit, tests, atomic main + tag push, signed draft upload and temporary cleanup. No publication.',
      );
      console.log('Plan digest:', token);
      return;
    }
    assert.equal(approval, token, 'Review a fresh preview before preparing');
    assert.equal(process.platform, 'darwin', 'Prepare requires a Mac');
    assert(
      process.stdin.isTTY,
      'Prepare in a private terminal for the signing prompt',
    );
    git('cat-file', '-e', proposal.base + ':.github/verify.mjs');
    const sha = apply(proposal, () =>
      assert.equal(fingerprint(preview()), token, 'Plan changed'),
    );
    const { previous, previousSha, floor } = proposal;
    const saved = {
      tag,
      sha,
      previous,
      previousSha,
      floor,
      notes,
      key,
      latest,
      retired,
    };
    save(saved);
    draft(saved);
  } else {
    assert(
      ['check', 'resume', 'download'].includes(mode) && !notesPath,
      'Expected preview, prepare, resume, download or check',
    );
    const saved = JSON.parse(file(record));
    assert.equal(saved.tag, tag);
    if (mode === 'check') review(saved);
    else if (mode === 'download') downloadDraft(saved);
    else draft(saved);
  }
}
try {
  if (mode === 'preview' || mode === 'check') main();
  else locked(common, main);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
