/**
 * The two steps of a release that must not go wrong, see release.yml.
 *   node .github/release.mjs check v0.2.0     before the build
 *   node .github/release.mjs latest v0.2.0 <Pigeon.app.tar.gz>    writes latest.json, what installed Pigeons look at
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const [step, tag, archive] = process.argv.slice(2);
const read = file =>
  readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const stop = why => {
  console.error(why);
  process.exit(1);
};

const config = JSON.parse(read('src-tauri/tauri.conf.json'));
const { pubkey } = config.plugins.updater;
const version = JSON.parse(read('package.json')).version;

if (step === 'check') {
  const versions = {
    'the tag': tag.replace(/^v/, ''),
    'package.json': version,
    // It may point to package.json.
    'tauri.conf.json':
      config.version === '../package.json' ? version : config.version,
    'Cargo.toml': /^\[workspace\.package\]\nversion = "(.+)"/m.exec(
      read('Cargo.toml'),
    )?.[1],
    'Cargo.lock': /name = "pigeon-app"\nversion = "(.+)"/.exec(
      read('Cargo.lock'),
    )?.[1],
    'antigravity/plugin.json': JSON.parse(read('antigravity/plugin.json'))
      .version,
  };
  if (new Set(Object.values(versions)).size > 1)
    stop(`The versions differ: ${JSON.stringify(versions, null, 2)}`);
  if (pubkey.startsWith('PLACEHOLDER'))
    stop(
      'There is no public key in tauri.conf.json. Whoever installs this could never update it. See README.md.',
    );
  if (!process.env.TAURI_SIGNING_PRIVATE_KEY)
    stop('The secret TAURI_SIGNING_PRIVATE_KEY is missing. See README.md.');
} else if (step === 'latest') {
  const signature = readFileSync(`${archive}.sig`, 'utf8').trim();
  // Both name their key in the 8 bytes after the first two.
  const keyOf = text =>
    Buffer.from(Buffer.from(text, 'base64').toString().split('\n')[1], 'base64')
      .subarray(2, 10)
      .toString('hex');
  if (keyOf(signature) !== keyOf(pubkey))
    stop(
      "The private key doesn't belong to the public key in tauri.conf.json. No Pigeon would take this update.",
    );
  const file = {
    signature,
    url: `https://github.com/${process.env.GITHUB_REPOSITORY}/releases/download/${tag}/${basename(archive)}`,
  };
  const latest = {
    version,
    pub_date: new Date().toISOString(),
    platforms: { 'darwin-aarch64': file, 'darwin-x86_64': file },
  };
  writeFileSync('latest.json', JSON.stringify(latest, null, 2));
} else stop('check or latest?');
