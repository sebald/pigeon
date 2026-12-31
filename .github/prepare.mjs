// Plan and apply both start from the same immutable tree. Neither checks out,
// stages, commits or tags anything in the operator's working copy.
import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { goOn } from './stop.mjs';
import { tidy } from './workflow.mjs';

const discard = dir =>
  tidy(dir, () => rmSync(dir, { recursive: true, force: true }));

function requireThat(ok, why) {
  if (!ok) throw new Error(why);
}

function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  }).trimEnd();
}

function version(tag) {
  requireThat(
    typeof tag === 'string' &&
      /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag),
    'Expected vX.Y.Z',
  );
  return tag.slice(1).split('.').map(BigInt);
}

function above(a, b) {
  const x = version(a);
  const y = version(b);
  const i = x.findIndex((part, i) => part !== y[i]);
  return i !== -1 && x[i] > y[i];
}

function refs(url, { tag, previous }) {
  const result = git(
    '.',
    'ls-remote',
    url,
    'refs/heads/main',
    'refs/tags/' + tag,
    'refs/tags/' + previous,
    'refs/tags/' + previous + '^{}',
  );
  return new Map(result.split('\n').map(line => line.split('\t').reverse()));
}

function checkRemote(url, input) {
  const remote = refs(url, input);
  requireThat(
    remote.get('refs/heads/main') === input.base,
    'Remote main changed',
  );
  requireThat(!remote.has('refs/tags/' + input.tag), 'Tag already exists');
  const ref = 'refs/tags/' + input.previous;
  const sha = remote.get(ref + '^{}') ?? remote.get(ref);
  requireThat(
    sha && (!input.previousSha || sha === input.previousSha),
    'Previous release tag changed or missing',
  );
  return sha;
}

function bump(dir, { tag, floor }) {
  const read = file => {
    const path = join(dir, file);
    requireThat(lstatSync(path).isFile(), 'Expected regular file: ' + file);
    return readFileSync(path, 'utf8');
  };
  const manifest = read('package.json');
  const current = JSON.parse(manifest).version;
  requireThat(
    !above('v' + current, floor),
    'Source version exceeds release floor',
  );
  requireThat(
    JSON.parse(read('src-tauri/tauri.conf.json')).version === '../package.json',
    'tauri.conf.json must inherit package.json',
  );
  function edit(text, pattern, file) {
    const matches = [...text.matchAll(pattern)];
    requireThat(
      matches.length === 1 && matches[0][1] === current,
      'Unexpected version in ' + file,
    );
    return text.replace(pattern, match => match.replace(current, tag.slice(1)));
  }
  const pkg = edit(manifest, /^\s*"version"\s*:\s*"([^"]+)"/gm, 'package.json');
  requireThat(
    JSON.parse(pkg).version === tag.slice(1),
    'Check package.json version',
  );
  const cargo = edit(
    read('Cargo.toml'),
    /^\[workspace\.package\]\nversion = "([^"]+)"/gm,
    'Cargo.toml',
  );
  let lock = read('Cargo.lock');
  for (const [name, folder] of [
    ['app', 'src-tauri'],
    ['cli', 'crates/cli'],
    ['store', 'crates/store'],
  ]) {
    const member = folder + '/Cargo.toml';
    const entry = 'name = "pigeon-' + name + '"\n';
    requireThat(
      read(member).startsWith(
        '[package]\n' + entry + 'version.workspace = true\n',
      ),
      'Check version in ' + member,
    );
    lock = edit(
      lock,
      new RegExp('^' + entry + 'version = "([^"]+)"', 'gm'),
      'Cargo.lock',
    );
  }
  for (const [name, text] of Object.entries({
    'package.json': pkg,
    'Cargo.toml': cargo,
    'Cargo.lock': lock,
  })) {
    writeFileSync(join(dir, name), text);
  }
}

/** The version edits in a clone of their own. Whoever calls this deletes `dir`. */
function prepare({ tag, base, previous, floor }) {
  requireThat(/^[a-f0-9]{40}$/.test(base), 'Expected full main SHA');
  requireThat(
    above(tag, floor) && !above(previous, floor),
    'Check version against release floor',
  );
  requireThat(
    version(previous)[0] !== 0n || version(tag)[0] === 0n,
    'Reaching 1.0 requires a separate decision',
  );
  const input = { tag, base, previous, floor };
  const url = git('.', 'remote', 'get-url', '--push', '--all', 'origin');
  requireThat(url && !url.includes('\n'), 'Expected one push URL');
  const previousSha = checkRemote(url, input);
  git('.', 'merge-base', '--is-ancestor', previousSha, base);
  const range = previousSha + '..' + base;
  const history = git('.', 'log', '--format=%H %s', range);
  const changes = git('.', 'diff', '--stat=100', range);
  const dir = mkdtempSync(join(tmpdir(), 'pigeon-prepare-'));
  try {
    git('.', 'clone', '-q', '--local', '--shared', '--no-checkout', '.', dir);
    git(dir, 'remote', 'set-url', 'origin', url);
    git(dir, 'checkout', '--detach', '-q', base);
    git(dir, 'config', 'core.hooksPath', '.githooks');
    requireThat(!git(dir, 'status', '--porcelain'), 'Dirty release checkout');
    bump(dir, input);
    git(dir, 'add', '--', 'Cargo.lock', 'Cargo.toml', 'package.json');
    const diff = git(
      dir,
      'diff',
      '--cached',
      '--no-ext-diff',
      '--no-textconv',
      '--full-index',
    );
    const review = { ...input, previousSha, history, changes, diff };
    return { dir, url, review };
  } catch (error) {
    discard(dir);
    throw error;
  }
}

export function plan(input) {
  const { dir, review } = prepare(input);
  discard(dir);
  return review;
}

/** The notes go into the message of the commit, there GitHub finds them for the draft. */
export async function apply(approved, beforePush = () => {}, notes = '') {
  const { dir, url, review } = prepare(approved);
  try {
    requireThat(
      isDeepStrictEqual(approved, review),
      'Plan changed since approval',
    );
    const { tag, base } = review;
    for (const key of ['user.name', 'user.email'])
      git(dir, 'config', key, git('.', 'config', key));
    // Verbatim: the draft is compared with the approved notes, letter by letter.
    const message = ('Release ' + tag + '\n\n' + notes).trim();
    git(dir, 'commit', '-q', '--cleanup=verbatim', '-m', message);
    const sha = git(dir, 'rev-parse', 'HEAD');
    const clean = () =>
      !git(dir, 'status', '--porcelain') &&
      git(dir, 'rev-parse', 'HEAD') === sha &&
      git(dir, 'rev-parse', 'HEAD^') === base &&
      git(
        dir,
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--full-index',
        base,
        sha,
      ) === review.diff;
    requireThat(clean(), 'Unexpected version commit');
    // Run the tracked Mac guard first so inventory can be rechecked after
    // the long Rust tests. Git's actual hook checks its advertised old refs,
    // including rewinds of main and a tag created during the tests.
    const expected = `HEAD ${sha} refs/heads/main ${base}
HEAD ${sha} refs/tags/${tag} ${'0'.repeat(40)}
`;
    execFileSync('./.githooks/pre-push', ['origin', url], {
      cwd: dir,
      input: expected,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    requireThat(clean(), 'Checkout changed during pre-push');
    const hooks = join(dir, '.git', 'release-hooks');
    mkdirSync(hooks);
    writeFileSync(
      join(hooks, 'pre-push'),
      `#!/bin/sh
set -e
actual=$(sort)
expected=$(sort <<EOF
${expected}EOF
)
test "$actual" = "$expected"
`,
      { mode: 0o755 },
    );
    beforePush(sha);
    checkRemote(url, review);
    await goOn();
    let error;
    try {
      git(
        dir,
        '-c',
        'core.hooksPath=' + hooks,
        'push',
        '--atomic',
        '--no-follow-tags',
        'origin',
        'HEAD:refs/heads/main',
        'HEAD:refs/tags/' + tag,
      );
    } catch (e) {
      error = e;
    }
    const remote = refs(url, review);
    const main = remote.get('refs/heads/main');
    const target = remote.get('refs/tags/' + tag);
    if (main !== sha || target !== sha) {
      throw new Error(
        `Push unconfirmed. Expected ${sha}, found main=${main ?? 'absent'}, ${tag}=${target ?? 'absent'}. Reconcile before retrying.`,
        { cause: error },
      );
    }
    return sha;
  } finally {
    discard(dir);
  }
}
