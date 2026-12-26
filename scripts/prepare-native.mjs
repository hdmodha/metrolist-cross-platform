#!/usr/bin/env node
/**
 * `npm run native:prepare`: finishes the native projects that `npx cap add android|ios` +
 * `npx cap sync` generate (they are not committed): background play, and Metrolist's icon and launch
 * screen instead of Capacitor's stock ones.
 *
 * - Android: installs Metrolist's MainActivity (`native/android-app/MainActivity.java`) over the
 *   generated one. It swaps Capacitor's WebView layout for the background-playback plugin's, whose
 *   WebView keeps the page visible while music plays (see the template). The generated file must be
 *   exactly Capacitor's default (or already ours): anything else stops the script with an error, so
 *   a future Capacitor template change, or a hand edit, is never overwritten silently.
 * - iOS: adds `audio` to `UIBackgroundModes` in `ios/App/App/Info.plist` (without it iOS suspends
 *   the app, and its web view, when it leaves the foreground).
 * - iOS: writes the app as one self-contained page (`metrolist-page.html`, scripts, styles and fonts
 *   inlined) next to Capacitor's `index.html`. The plugin loads it as `https://localhost`: from Capacitor's
 *   own `capacitor://localhost` YouTube refuses every video (error 153, see `AppPage.swift`).
 * - Both: copies the icon and launch-screen files that `npm run icons` drew (`native/android-app/res`,
 *   `native/ios-app`); on Android the launch theme is pointed at our launch screen. A stock file that is
 *   no longer where Capacitor's template had it stops the script (the app would show the stock icon).
 *
 * Idempotent: running it again changes nothing. `--check` only verifies (exit 1 if a project is not
 * prepared). Platforms whose project does not exist are skipped; at least one must exist.
 * The pure parts are exported and unit-tested (`prepare-native.test.ts`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TEMPLATE_PACKAGE = 'com.metrolist.music';
export const MAIN_ACTIVITY_TEMPLATE = 'native/android-app/MainActivity.java';
/** What identifies our MainActivity (the template's layout swap). */
export const PREPARED_MARKER = 'com.metrolist.backgroundplayback.R.layout.metrolist_bridge_layout_main';
export const IOS_INFO_PLIST = 'ios/App/App/Info.plist';
export const ANDROID_MANIFEST = 'android/app/src/main/AndroidManifest.xml';

export const ANDROID_RES = 'android/app/src/main/res';
export const ANDROID_RES_SOURCE = 'native/android-app/res';
export const ANDROID_STYLES = `${ANDROID_RES}/values/styles.xml`;
const IOS_ASSETS = 'ios/App/App/Assets.xcassets';
/** iOS: our image -> the images of Capacitor's asset catalogue it replaces. */
export const IOS_ARTWORK = {
  'native/ios-app/AppIcon.png': [`${IOS_ASSETS}/AppIcon.appiconset/AppIcon-512@2x.png`],
  'native/ios-app/Splash.png': ['', '-1', '-2'].map((n) => `${IOS_ASSETS}/Splash.imageset/splash-2732x2732${n}.png`),
};

export const IOS_WEB_DIR = 'ios/App/App/public';
export const IOS_PAGE = `${IOS_WEB_DIR}/metrolist-page.html`;

/**
 * The built `index.html` with its script, styles and fonts inside, so it needs no request to the page's
 * own address. `readAsset('/assets/…')` returns a Buffer. Throws if a reference to a file is left.
 */
export function inlinePage(html, readAsset) {
  const one = (pattern, what, replace) => {
    if ([...html.matchAll(new RegExp(pattern, 'g'))].length !== 1) throw new Error(`index.html: expected exactly one ${what}`);
    html = html.replace(pattern, (_, file) => replace(file));
  };
  // The manifest and icons are for browsers
  html = html.replace(/ *<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
  one(/<link rel="stylesheet"[^>]* href="(\/assets\/[^"]+\.css)">/, 'stylesheet', (file) => {
    const css = readAsset(file)
      .toString('utf8')
      .replace(/url\((\/assets\/[^)"']+\.woff2)\)/g, (_, font) => `url(data:font/woff2;base64,${readAsset(font).toString('base64')})`);
    if (/<\/style/i.test(css)) throw new Error(`${file} contains </style`);
    return `<style>${css}</style>`;
  });
  one(/<script type="module"[^>]* src="(\/assets\/[^"]+\.js)"><\/script>/, 'script', (file) => {
    // Inside a script element these two would be read as HTML; in JavaScript strings the escapes mean the same
    const js = readAsset(file).toString('utf8').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
    return `<script type="module">${js}</script>`;
  });
  const left = html.match(/\/assets\/[\w.-]+/);
  if (left) throw new Error(`the page still refers to ${left[0]}`);
  return html;
}

/** Line endings and trailing whitespace do not matter when the generated file is compared. */
export function normalizeSource(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

function assertAppId(appId) {
  const parts = typeof appId === 'string' ? appId.split('.') : [];
  if (parts.length < 2 || !parts.every((p) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(p))) {
    throw new Error(`capacitor.config.json appId ${JSON.stringify(appId)} is not a Java package name`);
  }
}

/** The MainActivity `npx cap add android` writes (Capacitor 6's template with the app's package). */
export function capacitorDefaultMainActivity(appId) {
  assertAppId(appId);
  return `package ${appId};\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n`;
}

export function mainActivityPath(appId) {
  assertAppId(appId);
  return `android/app/src/main/java/${appId.split('.').join('/')}/MainActivity.java`;
}

/** Our template with the app's package. */
export function renderMainActivity(template, appId) {
  assertAppId(appId);
  const packageLine = `package ${TEMPLATE_PACKAGE};`;
  if (!template.startsWith(packageLine)) throw new Error(`${MAIN_ACTIVITY_TEMPLATE} must start with "${packageLine}"`);
  if (!template.includes(PREPARED_MARKER)) throw new Error(`${MAIN_ACTIVITY_TEMPLATE} must use ${PREPARED_MARKER}`);
  return `package ${appId};${template.slice(packageLine.length)}`;
}

/**
 * `default`: the untouched Capacitor default (to be replaced); `prepared`: exactly our template;
 * `unexpected`: anything else (never overwritten).
 */
export function classifyMainActivity(current, template, appId) {
  const now = normalizeSource(current);
  if (now === normalizeSource(renderMainActivity(template, appId))) return 'prepared';
  if (now === normalizeSource(capacitorDefaultMainActivity(appId))) return 'default';
  return 'unexpected';
}

/** The new MainActivity, or `null` when it is already ours. Throws when the generated file is unexpected. */
export function planMainActivity(current, template, appId) {
  const kind = classifyMainActivity(current, template, appId);
  if (kind === 'prepared') return null;
  if (kind === 'default') return renderMainActivity(template, appId);
  throw new Error(
    `${mainActivityPath(appId)} is neither Capacitor's default MainActivity nor Metrolist's. ` +
      'Capacitor\'s template (or the file) changed: compare it with native/android-app/MainActivity.java, update the template ' +
      'and capacitorDefaultMainActivity() in scripts/prepare-native.mjs, then run npm run native:prepare again.'
  );
}

/** The generated manifest must launch `.MainActivity`, the class this script replaces. */
export function checkAndroidManifest(manifest) {
  if (!manifest.includes('android:name=".MainActivity"')) {
    throw new Error(`${ANDROID_MANIFEST} does not declare android:name=".MainActivity": Capacitor's template changed`);
  }
}

const STOCK_LAUNCH_BACKGROUND = '<item name="android:background">@drawable/splash</item>';
const LAUNCH_BACKGROUND =
  '<item name="android:background">@drawable/metrolist_splash</item>\n' +
  '        <item name="windowSplashScreenBackground">#09090B</item>';

/** `styles.xml` with our launch screen in the launch theme; the same string when it is already there. */
export function withLaunchScreen(styles) {
  if (styles.includes('@drawable/metrolist_splash')) return styles;
  if (!styles.includes(STOCK_LAUNCH_BACKGROUND)) {
    throw new Error(`${ANDROID_STYLES} has no ${STOCK_LAUNCH_BACKGROUND}: Capacitor's template changed`);
  }
  return styles.replace(STOCK_LAUNCH_BACKGROUND, LAUNCH_BACKGROUND);
}

const BACKGROUND_MODES_KEY = '<key>UIBackgroundModes</key>';

/**
 * `Info.plist` with `audio` in `UIBackgroundModes` (the key is added before the root dict closes,
 * or `audio` to its array). Returns the same string when it is already there. Throws on a plist it
 * does not understand.
 */
export function addBackgroundAudioMode(plist) {
  const text = plist.replace(/\r\n?/g, '\n');
  const keyAt = text.indexOf(BACKGROUND_MODES_KEY);
  if (keyAt === -1) {
    const close = text.lastIndexOf('</dict>');
    if (close === -1 || text.indexOf('</plist>', close) === -1 || text.indexOf('<dict>') === -1) {
      throw new Error(`${IOS_INFO_PLIST} has no root <dict>`);
    }
    const entry = `\t${BACKGROUND_MODES_KEY}\n\t<array>\n\t\t<string>audio</string>\n\t</array>\n`;
    return text.slice(0, close) + entry + text.slice(close);
  }
  const after = text.slice(keyAt + BACKGROUND_MODES_KEY.length);
  const trimmed = after.trimStart();
  if (trimmed.startsWith('<array/>')) {
    const at = keyAt + BACKGROUND_MODES_KEY.length + (after.length - trimmed.length);
    return `${text.slice(0, at)}<array>\n\t\t<string>audio</string>\n\t</array>${text.slice(at + '<array/>'.length)}`;
  }
  if (!trimmed.startsWith('<array>')) throw new Error(`${IOS_INFO_PLIST}: UIBackgroundModes is not an array`);
  const arrayStart = keyAt + BACKGROUND_MODES_KEY.length + (after.length - trimmed.length);
  const arrayEnd = text.indexOf('</array>', arrayStart);
  if (arrayEnd === -1) throw new Error(`${IOS_INFO_PLIST}: UIBackgroundModes array is not closed`);
  if (text.slice(arrayStart, arrayEnd).includes('<string>audio</string>')) return text;
  return `${text.slice(0, arrayEnd)}\t<string>audio</string>\n\t${text.slice(arrayEnd)}`;
}

/* ------------------------------------------- CLI -------------------------------------------- */

/** The files under `native/android-app/res`, each with its place in the generated project. */
function androidArtwork(root) {
  return fs
    .readdirSync(path.join(root, ANDROID_RES_SOURCE), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const relative = path.relative(path.join(root, ANDROID_RES_SOURCE), path.join(entry.parentPath, entry.name)).split(path.sep).join('/');
      // Only our own drawables are new files; the launcher icons replace Capacitor's
      return { source: `${ANDROID_RES_SOURCE}/${relative}`, target: `${ANDROID_RES}/${relative}`, replaces: !entry.name.startsWith('metrolist_') };
    });
}

function iosArtwork() {
  return Object.entries(IOS_ARTWORK).flatMap(([source, targets]) => targets.map((target) => ({ source, target, replaces: true })));
}

function installArtwork(root, platform, files, check, pending) {
  let changed = 0;
  for (const { source, target, replaces } of files) {
    const from = fs.readFileSync(path.join(root, source));
    const to = path.join(root, target);
    const exists = fs.existsSync(to);
    if (replaces && !exists) throw new Error(`${target} is missing: Capacitor's template changed`);
    if (exists && fs.readFileSync(to).equals(from)) continue;
    changed += 1;
    if (!check) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, from);
    }
  }
  if (changed > 0 && check) pending.push(`${platform}: ${changed} icon / launch-screen files are not Metrolist's`);
  else console.log(`${platform}: ${changed > 0 ? 'installed' : 'has'} Metrolist's icon and launch screen`);
}

function run(root, { check }) {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
  const appId = config.appId;
  const hasAndroid = fs.existsSync(path.join(root, 'android'));
  const hasIos = fs.existsSync(path.join(root, 'ios'));
  if (!hasAndroid && !hasIos) {
    throw new Error('No android/ or ios/ project: run `npx cap add android` / `npx cap add ios` and `npx cap sync` first');
  }
  const pending = [];

  if (hasAndroid) {
    checkAndroidManifest(fs.readFileSync(path.join(root, ANDROID_MANIFEST), 'utf8'));
    const target = path.join(root, mainActivityPath(appId));
    if (!fs.existsSync(target)) throw new Error(`${mainActivityPath(appId)} is missing: run \`npx cap add android\``);
    const template = fs.readFileSync(path.join(root, MAIN_ACTIVITY_TEMPLATE), 'utf8');
    const next = planMainActivity(fs.readFileSync(target, 'utf8'), template, appId);
    if (next === null) {
      console.log(`Android: ${mainActivityPath(appId)} is Metrolist's (background-playback WebView)`);
    } else if (check) {
      pending.push(`Android: ${mainActivityPath(appId)} is still Capacitor's default`);
    } else {
      fs.writeFileSync(target, next);
      console.log(`Android: installed ${MAIN_ACTIVITY_TEMPLATE} as ${mainActivityPath(appId)}`);
    }
    installArtwork(root, 'Android', androidArtwork(root), check, pending);
    const stylesPath = path.join(root, ANDROID_STYLES);
    const styles = fs.readFileSync(stylesPath, 'utf8');
    const nextStyles = withLaunchScreen(styles);
    if (nextStyles !== styles) {
      if (check) pending.push(`Android: ${ANDROID_STYLES} still shows Capacitor's launch screen`);
      else fs.writeFileSync(stylesPath, nextStyles);
    }
  } else {
    console.log('Android: no android/ project, skipped');
  }

  if (hasIos) {
    const plistPath = path.join(root, IOS_INFO_PLIST);
    if (!fs.existsSync(plistPath)) throw new Error(`${IOS_INFO_PLIST} is missing: run \`npx cap add ios\``);
    const plist = fs.readFileSync(plistPath, 'utf8');
    const next = addBackgroundAudioMode(plist);
    if (next === plist) {
      console.log(`iOS: ${IOS_INFO_PLIST} has UIBackgroundModes audio`);
    } else if (check) {
      pending.push(`iOS: ${IOS_INFO_PLIST} lacks UIBackgroundModes audio`);
    } else {
      fs.writeFileSync(plistPath, next);
      console.log(`iOS: added UIBackgroundModes audio to ${IOS_INFO_PLIST}`);
    }
    installArtwork(root, 'iOS', iosArtwork(), check, pending);

    const web = path.join(root, IOS_WEB_DIR);
    if (!fs.existsSync(path.join(web, 'index.html'))) throw new Error(`${IOS_WEB_DIR}/index.html is missing: run \`npx cap sync ios\``);
    const page = inlinePage(fs.readFileSync(path.join(web, 'index.html'), 'utf8'), (file) => fs.readFileSync(path.join(web, file)));
    const pagePath = path.join(root, IOS_PAGE);
    if (fs.existsSync(pagePath) && fs.readFileSync(pagePath, 'utf8') === page) {
      console.log(`iOS: ${IOS_PAGE} is up to date`);
    } else if (check) {
      pending.push(`iOS: ${IOS_PAGE} is missing or older than index.html`);
    } else {
      fs.writeFileSync(pagePath, page);
      console.log(`iOS: wrote ${IOS_PAGE} (${Math.round(page.length / 1024)} KB)`);
    }
  } else {
    console.log('iOS: no ios/ project, skipped');
  }

  if (pending.length > 0) {
    throw new Error(`Not prepared (run npm run native:prepare):\n- ${pending.join('\n- ')}`);
  }
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    run(root, { check: process.argv.includes('--check') });
  } catch (error) {
    console.error(`native:prepare failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
