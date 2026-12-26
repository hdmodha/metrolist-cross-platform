#!/usr/bin/env node
/**
 * `node scripts/set-version.mjs vX.Y.Z`: writes the release tag's version into package.json, where the
 * web bundle (the version line in Library, the debug log) and electron-builder read it. Every build job
 * of the release workflow runs it before `npm run build`; nothing is committed.
 *
 * `node scripts/set-version.mjs --check vX.Y.Z`: fails unless the built frontend (dist/) carries that version.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function versionFromTag(tag) {
  const version = typeof tag === 'string' && tag.startsWith('v') ? tag.slice(1) : tag;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`Release tag ${JSON.stringify(tag)} is not vX.Y.Z`);
  }
  return version;
}

export function withVersion(packageJson, version) {
  return `${JSON.stringify({ ...JSON.parse(packageJson), version }, null, 2)}\n`;
}

function run(root, args) {
  const check = args[0] === '--check';
  const version = versionFromTag(args[check ? 1 : 0]);
  if (!check) {
    const file = path.join(root, 'package.json');
    fs.writeFileSync(file, withVersion(fs.readFileSync(file, 'utf8'), version));
    console.log(`Building Metrolist ${version}`);
    return;
  }
  const assets = path.join(root, 'dist/assets');
  const scripts = fs.readdirSync(assets).filter((name) => name.endsWith('.js'));
  if (!scripts.some((name) => fs.readFileSync(path.join(assets, name), 'utf8').includes(version))) {
    throw new Error(`dist/ does not show version ${version}: set the version before the build`);
  }
  console.log(`dist/ shows version ${version}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    run(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), process.argv.slice(2));
  } catch (error) {
    console.error(`set-version failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
