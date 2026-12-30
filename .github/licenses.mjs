// Writes THIRD-PARTY-LICENSES.txt: whose work is built into Pigeon, and under which license.
// Run it when dependencies change: node .github/licenses.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const run = (command, ...args) =>
  JSON.parse(
    execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28 }),
  );

/** Every text a package brings along that says what one may do with it. */
const textsIn = folder =>
  readdirSync(folder)
    .filter(
      name =>
        /^(licen[sc]e|copying|notice|copyright|unlicense|ofl)/i.test(name) &&
        statSync(join(folder, name)).isFile(),
    )
    .sort()
    .map(name =>
      readFileSync(join(folder, name), 'utf8').replaceAll('\r\n', '\n').trim(),
    );

function fromNpm() {
  return Object.entries(run('pnpm', 'licenses', 'list', '--prod', '--json'))
    .flatMap(([license, packages]) =>
      packages.map(found => ({ ...found, license })),
    )
    // Only types, or what checks them (cva asks for TypeScript). Nothing of them is in the app.
    .filter(
      ({ name }) =>
        !/^@(types|typescript)\//.test(name) &&
        !['csstype', 'typescript'].includes(name),
    )
    .map(({ name, versions, license, homepage, paths }) => ({
      name,
      version: versions.join(', '),
      license,
      from: homepage,
      texts: textsIn(paths[0]),
    }));
}

function fromCargo() {
  const all = new Map();
  for (const target of ['aarch64-apple-darwin', 'x86_64-apple-darwin']) {
    const { packages, resolve, workspace_members } = run(
      'cargo',
      'metadata',
      '--format-version',
      '1',
      '--locked',
      '--filter-platform',
      target,
    );
    const nodes = new Map(resolve.nodes.map(node => [node.id, node]));
    const seen = new Set(workspace_members);
    // What only builds or tests Pigeon isn't in it. A Set also hands out what is added on the way.
    for (const id of seen)
      for (const { pkg, dep_kinds } of nodes.get(id).deps)
        if (dep_kinds.some(({ kind }) => kind === null)) seen.add(pkg);
    for (const found of packages)
      if (found.source && seen.has(found.id)) all.set(found.id, found);
  }
  return [...all.values()].map(
    ({ name, version, license, repository, manifest_path }) => ({
      name,
      version,
      license: license ?? 'see its text',
      from: repository ?? `https://crates.io/crates/${name}`,
      texts: textsIn(dirname(manifest_path)),
    }),
  );
}

const all = [...fromNpm(), ...fromCargo()].sort((a, b) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : 1,
);
// Many bring the very same text. It is there once, with everything it belongs to.
const texts = new Map();
for (const { name, version, texts: own } of all)
  for (const text of own)
    texts.set(text, [...(texts.get(text) ?? []), `${name} ${version}`]);

const line = '='.repeat(80);
writeFileSync(
  new URL('../THIRD-PARTY-LICENSES.txt', import.meta.url),
  [
    'Pigeon is built with the work of others. Thank you!',
    'Below: what it is, its license and where its source is. After that, the license texts.',
    "Written by .github/licenses.mjs, don't edit it by hand.",
    '',
    ...all.map(({ name, version, license, from }) =>
      `${name} ${version} | ${license} | ${from ?? ''}`.trimEnd(),
    ),
    ...[...texts].flatMap(([text, users]) => [
      '',
      line,
      users.join('\n'),
      line,
      '',
      text,
    ]),
    '',
  ].join('\n'),
);
const without = all.filter(found => !found.texts.length);
console.log(`${all.length} packages, ${texts.size} texts`);
if (without.length)
  console.log(
    `Without a text of their own: ${without.map(({ name, license }) => `${name} (${license})`).join(', ')}`,
  );
