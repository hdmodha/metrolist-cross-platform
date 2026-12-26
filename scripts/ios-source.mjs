/**
 * Writes the update feed ("source") that SideStore and AltStore read, for the iPhone app of one release:
 * whoever adds it once installs Metrolist and every later version from inside that store, free and without
 * a computer. Run by the release workflow's iOS job; the feed is a release file, so its address
 * `releases/latest/download/metrolist-ios-source.json` always gives the newest published release.
 *
 *   node scripts/ios-source.mjs v1.2.3 release-mobile/Metrolist-1.2.3-ios-unsigned.ipa
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { versionFromTag } from './set-version.mjs';

export const SOURCE_FILE = 'metrolist-ios-source.json';
const REPO = 'hdmodha/metrolist-cross-platform';

/** `ipa`: { name, size, sha256 }; `date`: YYYY-MM-DD. `version` is the app's own (no suffix). */
export function iosSource({ tag, ipa, date }) {
  const version = versionFromTag(tag).split(/[-+]/)[0];
  const icon = `https://raw.githubusercontent.com/${REPO}/main/public/icons/apple-touch-icon.png`;
  return {
    name: 'Metrolist',
    identifier: 'com.metrolist.music.source',
    subtitle: 'Ad-free music player',
    website: `https://github.com/${REPO}`,
    iconURL: icon,
    apps: [
      {
        name: 'Metrolist',
        bundleIdentifier: 'com.metrolist.music',
        developerName: 'Metrolist contributors',
        subtitle: 'Ad-free music player',
        localizedDescription: 'A fast, ad-free music player with YouTube Music search and radio.',
        iconURL: icon,
        tintColor: '10b981',
        // The app asks for no entitlement and no permission; the stores compare this with the .ipa
        appPermissions: { entitlements: [], privacy: {} },
        versions: [
          {
            version,
            date,
            localizedDescription: `See https://github.com/${REPO}/releases/tag/${tag}`,
            downloadURL: `https://github.com/${REPO}/releases/download/${tag}/${ipa.name}`,
            size: ipa.size,
            sha256: ipa.sha256,
            minOSVersion: '13.0',
          },
        ],
      },
    ],
    news: [],
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [tag, file] = process.argv.slice(2);
  const bytes = fs.readFileSync(file);
  const source = iosSource({
    tag,
    ipa: { name: path.basename(file), size: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
    date: new Date().toISOString().slice(0, 10),
  });
  const out = path.join(path.dirname(file), SOURCE_FILE);
  fs.writeFileSync(out, `${JSON.stringify(source, null, 2)}\n`);
  console.log(`Wrote ${out}: ${source.apps[0].versions[0].downloadURL}`);
}
