// Pushes an approved version, GitHub builds it (release.yml). This command can create a draft but never publishes it.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

import { plan, apply } from './prepare.mjs';
import { goOn, rememberStop } from './stop.mjs';
import {
  digest,
  downloadAsset,
  inventory,
  locked,
  tidy,
  stable,
  fingerprint,
  verifyDraft,
  verifyFeed,
  checkCI,
} from './workflow.mjs';

const repo = 'sebald/pigeon';
// GitHub itself gives up after 15 minutes. A build here takes about 5.
const PATIENCE = 10 * 60_000;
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
    'origin',
    'refs/heads/main',
    'refs/tags/v*',
  ).split('\n');
  const tags = {};
  let base;
  for (const line of refs) {
    const [sha, ref] = line.split('\t');
    if (ref === 'refs/heads/main') base = sha;
    // An annotated tag comes twice, the second time with ^{} and its commit.
    else tags[ref.slice('refs/tags/'.length).replace('^{}', '')] = sha;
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
  assert(notesPath && existsSync(notesPath), 'Expected a file with the notes');
  const state = remote();
  const retired = (process.env.PIGEON_RETIRED_TAGS || '')
    .split(',')
    .filter(Boolean);
  const { previous, floor } = inventory({ ...state, retired });
  assert(
    !git('diff', '--name-only', state.base, '--', '.github', '.githooks'),
    'The release scripts here are not the ones on main. Check out the current main first',
  );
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
  assert(
    state.tags[tag],
    tag + ' never arrived on GitHub. Start again with a preview',
  );
  assert.equal(state.tags[tag], saved.sha, 'Remote tag changed');
  assert.equal(
    state.tags[saved.previous],
    saved.previousSha,
    'Previous tag changed',
  );
  delete state.tags[tag];
  const drafts = state.releases.filter(r => r.draft);
  assert.equal(
    drafts.length,
    expectedDraft ? 1 : 0,
    expectedDraft
      ? 'Expected exactly one draft'
      : 'There is already a draft. If its upload was complete, run .github/release.sh download ' +
          tag,
  );
  if (expectedDraft) verifyDraft(saved, drafts[0]);
  state.releases = state.releases.filter(r => !r.draft);
  const { previous, floor } = inventory({ ...state, retired: saved.retired });
  assert.equal(previous, saved.previous, 'Another version was published');
  assert.equal(floor, saved.floor, 'A higher tag was pushed');
  assert.equal(
    api('/releases/latest').tag_name,
    saved.latest,
    'Delivery target changed',
  );
}

async function draft(saved) {
  assert.equal(process.platform, 'darwin', 'Building requires a Mac');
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
  try {
    git('worktree', 'add', '--detach', checkout, saved.sha);
    const build = (...args) =>
      execFileSync('.github/release.sh', args, {
        cwd: checkout,
        stdio: 'inherit',
      });
    await goOn();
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
    reconcile(saved);
    // Saved first, so that a draft whose upload got through is found again if the connection breaks.
    const uploading = {
      ...saved,
      id: undefined,
      download: undefined,
      assets: paths.map(path => ({
        name: basename(path),
        digest: digest(path),
      })),
    };
    save(uploading);
    await goOn();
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
    await goOn();
    downloadDraft(uploading);
  } finally {
    tidy(root, () => {
      // Something the build started may still write into it for a moment.
      rmSync(root, { recursive: true, force: true, maxRetries: 5 });
      // Git may have stopped before it knew the checkout. Twice: also if it was still being made.
      if (git('worktree', 'list', '--porcelain').includes(basename(root)))
        git('worktree', 'remove', '--force', '--force', checkout);
    });
  }
}

/** The draft on GitHub. If it was built here, it has to have exactly those files. */
function adopt(saved) {
  const matches = remote().releases.filter(r => r.tag_name === tag && r.draft);
  assert(
    matches.length,
    'There is no draft on GitHub. To build it here: .github/release.sh resume ' +
      tag,
  );
  assert.equal(matches.length, 1, 'Inspect draft before continuing');
  const [release] = matches;
  const files = saved.assets ?? [
    { name: 'Pigeon_' + tag.slice(1) + '_universal.dmg' },
    { name: 'Pigeon.app.tar.gz' },
    { name: 'Pigeon.app.tar.gz.sig' },
    { name: 'latest.json' },
  ];
  const assets = files.map(({ name, digest }) => {
    const found = release.assets.find(a => a.name === name);
    assert(found, 'Missing upload ' + name);
    return { name, id: found.id, digest: digest ?? found.digest };
  });
  return { ...saved, id: release.id, assets };
}

function downloadDraft(saved) {
  if (!saved.id) saved = adopt(saved);
  reconcile(saved, true);
  const download = mkdtempSync(join(dir, 'download-'));
  for (const asset of saved.assets) downloadAsset(download, asset);
  const downloaded = name => file(join(download, name));
  verifyFeed(
    JSON.parse(downloaded('latest.json')),
    tag,
    downloaded('Pigeon.app.tar.gz.sig').trim(),
  );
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

/** Waits for the draft from GitHub. If GitHub has no Mac free, it is built here. */
async function finish(saved) {
  const began = Date.now();
  let cancelled = false;
  let told;
  const tell = what => {
    if (what !== told) console.log(what);
    told = what;
  };
  for (;;) {
    await goOn();
    const state = remote();
    const [run] = state.runs
      .filter(r => r.head_branch === tag && r.head_sha === saved.sha)
      .sort((a, b) => b.id - a.id);
    const uploaded = state.releases.some(r => r.draft && r.tag_name === tag);
    if (uploaded && (!run || run.status === 'completed'))
      return downloadDraft(saved);
    if (!run || run.status !== 'completed') {
      const waited = Date.now() - (run ? Date.parse(run.created_at) : began);
      if (run?.status === 'in_progress') {
        tell('GitHub is building: ' + run.html_url);
      } else if (cancelled || waited < PATIENCE) {
        tell('Waiting for a Mac on GitHub.');
      } else if (run) {
        tell('GitHub has no Mac free. Building here instead.');
        try {
          api(`/actions/runs/${run.id}/cancel`, '-X', 'POST');
          cancelled = true;
        } catch {
          // It got a Mac or ended just now. The next look says which.
        }
      } else return draft(saved);
      await new Promise(done => setTimeout(done, 15_000));
      continue;
    }
    // Without a Mac nothing of it ever ran. Everything else has a reason that somebody should look at.
    const { jobs } = api(`/actions/runs/${run.id}/jobs`);
    assert(
      cancelled || jobs.every(job => !job.runner_id),
      'The build on GitHub failed: ' + run.html_url,
    );
    return draft(saved);
  }
}

function review(saved) {
  assert(saved.download, 'No verified download');
  for (const asset of saved.assets)
    assert.equal(
      digest(join(saved.download, asset.name)),
      asset.digest,
      'The download on this Mac changed: ' + asset.name,
    );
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

async function main() {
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
        'Approve version edits, commit with these notes, tests, atomic main + tag push, and that GitHub, or this Mac if GitHub has none free, builds, signs and uploads a draft. No publication.',
      );
      console.log('Plan digest:', token);
      return;
    }
    assert.equal(approval, token, 'Review a fresh preview before preparing');
    assert.equal(process.platform, 'darwin', 'Prepare requires a Mac');
    try {
      execFileSync('.github/release.sh', ['ready'], { stdio: 'inherit' });
    } catch {
      console.log('So this Mac could not build it if GitHub has none free.');
    }
    const { previous, previousSha, floor } = proposal;
    // The record comes before the push: whatever stops this afterwards, download and resume can go on.
    let saved;
    const beforePush = sha => {
      assert.equal(fingerprint(preview()), token, 'Plan changed');
      saved = {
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
    };
    await apply(proposal, beforePush, notes);
    await finish(saved);
  } else {
    assert(
      ['check', 'resume', 'download'].includes(mode) && !notesPath,
      'Expected preview, prepare, resume, download or check',
    );
    assert(
      existsSync(record),
      'There is no record of ' + tag + ' on this Mac. Start with a preview',
    );
    const saved = JSON.parse(file(record));
    assert.equal(saved.tag, tag);
    if (mode === 'check') review(saved);
    else if (mode === 'download') await finish(saved);
    else await draft(saved);
  }
}
rememberStop();
try {
  if (mode === 'preview' || mode === 'check') await main();
  else await locked(common, main);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
