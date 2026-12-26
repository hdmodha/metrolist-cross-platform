import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pngFiles, textFiles } from './generate-icons.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the committed SVG and Android drawables match the generator (else: npm run icons)', () => {
  for (const [file, text] of Object.entries(textFiles())) {
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'), text, file);
  }
});

test('every PNG exists with its size, and only where allowed with transparency', () => {
  for (const { file, size, transparent } of pngFiles()) {
    const png = fs.readFileSync(path.join(root, file));
    assert.equal(png.toString('latin1', 1, 4), 'PNG', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size], file);
    // PNG colour type 6 = RGBA, 2 = RGB. iOS rejects an app icon with an alpha channel.
    assert.equal(png[25], transparent ? 6 : 2, `${file}: colour type`);
  }
});

test('the web manifest names the icons with their real sizes', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.webmanifest'), 'utf8'));
  const sizes = new Map(pngFiles().map(({ file, size }) => [file, `${size}x${size}`]));
  for (const icon of manifest.icons) assert.equal(sizes.get(`public/${icon.src}`), icon.sizes, icon.src);
});
