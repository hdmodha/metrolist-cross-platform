import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { versionFromTag, withVersion } from './set-version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('versionFromTag takes vX.Y.Z (with a suffix too) and refuses anything else', () => {
  assert.equal(versionFromTag('v1.1.3'), '1.1.3');
  assert.equal(versionFromTag('2.0.0-beta.1'), '2.0.0-beta.1');
  for (const bad of ['v1.1', 'main', '', undefined, 'v1.2.3; rm -rf /', 'vv1.2.3']) {
    assert.throws(() => versionFromTag(bad), /is not vX\.Y\.Z/);
  }
});

test('withVersion changes only the version', () => {
  const text = fs.readFileSync(path.join(root, 'package.json'), 'utf8');
  const changed = JSON.parse(withVersion(text, '9.8.7'));
  assert.equal(changed.version, '9.8.7');
  assert.deepEqual({ ...changed, version: JSON.parse(text).version }, JSON.parse(text));
});

test('every release job that builds the frontend sets the version first and checks it after', () => {
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/release-native-builds.yml'), 'utf8');
  const jobs = workflow.split(/\n  (?=[a-z-]+:\n    )/).filter((job) => /npm run build\n/.test(job));
  assert.equal(jobs.length, 4, 'web, desktop, Android, iOS');
  for (const job of jobs) {
    const [name] = job.split(':');
    const set = job.indexOf('node scripts/set-version.mjs "$RELEASE_TAG"');
    const build = job.indexOf('npm run build\n');
    const check = job.indexOf('node scripts/set-version.mjs --check "$RELEASE_TAG"');
    assert.ok(set !== -1 && set < build && build < check, name);
  }
});
