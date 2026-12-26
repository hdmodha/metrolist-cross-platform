import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iosSource, SOURCE_FILE } from './ios-source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const source = iosSource({ tag: 'v1.2.3', ipa: { name: 'Metrolist-1.2.3-ios-unsigned.ipa', size: 42, sha256: 'ab' }, date: '2026-12-26' });
const [app] = source.apps;
const [version] = app.versions;

test('the feed has every field the stores require, for the app we ship', () => {
  for (const value of [source.name, source.identifier, app.name, app.developerName, app.localizedDescription]) assert.ok(value);
  assert.equal(app.bundleIdentifier, JSON.parse(read('capacitor.config.json')).appId);
  assert.ok(fs.existsSync(path.join(root, app.iconURL.split('/main/')[1])));
  assert.deepEqual([version.version, version.date, version.size], ['1.2.3', '2026-12-26', 42]);
  assert.equal(version.downloadURL, 'https://github.com/hdmodha/metrolist-cross-platform/releases/download/v1.2.3/Metrolist-1.2.3-ios-unsigned.ipa');
});

test('a tag suffix stays in the address but not in the app version', () => {
  const [beta] = iosSource({ tag: 'v2.0.0-beta.1', ipa: { name: 'a.ipa', size: 1, sha256: '' }, date: '2026-12-26' }).apps[0].versions;
  assert.equal(beta.version, '2.0.0');
  assert.ok(beta.downloadURL.includes('/v2.0.0-beta.1/'));
});

test('the iOS release job writes the feed after the .ipa, and the README gives its address', () => {
  const workflow = read('.github/workflows/release-native-builds.yml');
  const ipa = workflow.indexOf('zip -qry');
  assert.ok(ipa !== -1 && workflow.indexOf('node scripts/ios-source.mjs "$RELEASE_TAG"') > ipa);
  assert.ok(read('README.md').includes(`releases/latest/download/${SOURCE_FILE}`));
});
