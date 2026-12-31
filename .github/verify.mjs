import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { tidy } from './workflow.mjs';

function tree(root) {
  const entries = new Map();
  function visit(path) {
    const file = join(root, path);
    const stat = lstatSync(file);
    if (stat.isSymbolicLink()) {
      entries.set(path, 'link ' + readlinkSync(file));
    } else if (stat.isDirectory()) {
      entries.set(path, 'directory');
      for (const name of readdirSync(file)) visit(join(path, name));
    } else if (stat.isFile()) {
      const digest = createHash('sha256')
        .update(readFileSync(file))
        .digest('hex');
      entries.set(path, `${stat.mode & 0o111} ${digest}`);
    } else throw new Error(`Unexpected file type: ${file}`);
  }
  if (!lstatSync(root).isDirectory())
    throw new Error(`Expected an app directory: ${root}`);
  visit('');
  return entries;
}

export function compareApps(original, packaged) {
  const a = tree(original);
  const b = tree(packaged);
  for (const path of new Set([...a.keys(), ...b.keys()])) {
    if (a.get(path) !== b.get(path))
      throw new Error(`Different app contents: ${join(packaged, path)}`);
  }
}

function execute(command, args) {
  return execFileSync(command, args, { encoding: 'utf8' }).trim();
}

function detach(mount, run) {
  try {
    run('hdiutil', ['detach', mount]);
  } catch {
    // Something on this Mac still looks into it, for example the search. It was mounted only to read.
    run('hdiutil', ['detach', '-force', mount]);
  }
}

export function verifyBundle(tag, bundle, previousKey, run = execute) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag) || !bundle || !previousKey)
    throw new Error(
      'Expected tag, bundle directory and previous updater public key',
    );
  const version = tag.slice(1);
  const app = resolve(bundle, 'macos/Pigeon.app');
  const archive = app + '.tar.gz';
  const dmgDir = resolve(bundle, 'dmg');
  const images = readdirSync(dmgDir).filter(name => name.endsWith('.dmg'));
  if (images.length !== 1) throw new Error('Expected exactly one DMG');
  run('cargo', [
    'run',
    '--quiet',
    '--locked',
    '--offline',
    '-p',
    'pigeon-store',
    '--example',
    'verify-update',
    '--',
    archive,
    previousKey,
    version,
  ]);
  const actual = run('plutil', [
    '-extract',
    'CFBundleShortVersionString',
    'raw',
    '-o',
    '-',
    join(app, 'Contents/Info.plist'),
  ]);
  if (actual !== version)
    throw new Error(`App version ${actual} does not match ${tag}`);

  const scratch = mkdtempSync(join(tmpdir(), 'pigeon-verify-'));
  const unpacked = join(scratch, 'archive');
  const mount = join(scratch, 'volume');
  let mounting = false;
  let mounted = false;
  try {
    mkdirSync(unpacked);
    run('tar', ['-xzf', archive, '-C', unpacked]);
    const roots = readdirSync(unpacked);
    if (roots.length !== 1 || roots[0] !== 'Pigeon.app')
      throw new Error('Expected only Pigeon.app in updater archive');
    compareApps(app, join(unpacked, 'Pigeon.app'));
    mkdirSync(mount);
    mounting = true;
    run('hdiutil', [
      'attach',
      '-readonly',
      '-nobrowse',
      '-mountpoint',
      mount,
      join(dmgDir, images[0]),
    ]);
    mounted = true;
    compareApps(app, join(mount, 'Pigeon.app'));
  } finally {
    if (mounted) tidy(mount, () => detach(mount, run));
    else if (mounting)
      try {
        detach(mount, run);
      } catch {
        // Broken off while mounting: there may be nothing to detach.
      }
    tidy(scratch, () => rmSync(scratch, { recursive: true, force: true }));
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  // Ctrl + C stops the program that runs right now. This one goes on to detach the image, ship.mjs doesn't upload then.
  process.on('SIGINT', () => {});
  const [tag, bundle, key] = process.argv.slice(2);
  verifyBundle(tag, bundle, key);
}
