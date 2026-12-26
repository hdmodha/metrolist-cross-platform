import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANDROID_RES,
  ANDROID_RES_SOURCE,
  ANDROID_STYLES,
  IOS_ARTWORK,
  IOS_PAGE,
  IOS_WEB_DIR,
  PREPARED_MARKER,
  addBackgroundAudioMode,
  capacitorDefaultMainActivity,
  checkAndroidManifest,
  classifyMainActivity,
  inlinePage,
  mainActivityPath,
  normalizeSource,
  planMainActivity,
  renderMainActivity,
  withLaunchScreen,
} from './prepare-native.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const template = fs.readFileSync(path.join(root, 'native/android-app/MainActivity.java'), 'utf8');
const APP_ID = 'com.metrolist.music';

/** Capacitor 6's ios-pods-template Info.plist (trimmed to its shape). */
const IOS_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>CFBundleDisplayName</key>
\t<string>Metrolist</string>
\t<key>UIViewControllerBasedStatusBarAppearance</key>
\t<true/>
</dict>
</plist>
`;

/** The part of Capacitor 6's styles.xml that matters here. */
const STOCK_STYLES = `<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
    </style>
</resources>
`;

describe('Android launch screen', () => {
  test('the launch theme shows ours instead of the stock one, once', () => {
    const prepared = withLaunchScreen(STOCK_STYLES);
    assert.ok(prepared.includes('<item name="android:background">@drawable/metrolist_splash</item>'));
    assert.ok(prepared.includes('<item name="windowSplashScreenBackground">#09090B</item>'));
    assert.ok(!prepared.includes('@drawable/splash'));
    assert.equal(withLaunchScreen(prepared), prepared, 'idempotent');
    assert.throws(() => withLaunchScreen('<resources/>'), /template changed/);
  });
});

describe('Android MainActivity', () => {
  test('Back goes one step back in the page, and at the first entry sends the app to the background', () => {
    // Capacitor's core has no Back handling: without this every Back press finished the activity (music stopped)
    assert.ok(template.includes('getOnBackPressedDispatcher()'));
    assert.ok(template.includes('new OnBackPressedCallback(true)'));
    const handler = template.slice(template.indexOf('handleOnBackPressed'));
    assert.ok(handler.indexOf('webView.canGoBack()') < handler.indexOf('webView.goBack()'));
    assert.ok(handler.indexOf('webView.goBack()') < handler.indexOf('moveTaskToBack(true)'));
    assert.ok(!template.includes('finish()'));
  });

  test('the template is ours: Capacitor\'s BridgeActivity with the plugin\'s layout swap', () => {
    assert.ok(template.startsWith('package com.metrolist.music;'));
    assert.match(template, /public class MainActivity extends BridgeActivity/);
    assert.match(template, /public void setContentView\(int layoutResID\)/);
    assert.ok(template.includes('com.getcapacitor.android.R.layout.bridge_layout_main'));
    assert.ok(template.includes(PREPARED_MARKER));
    // Falls back to Capacitor's layout rather than to "no WebView"
    assert.match(template, /catch \(RuntimeException e\)/);
  });

  test('the generated default is replaced, ours is left alone, anything else stops the script', () => {
    const generated = capacitorDefaultMainActivity(APP_ID);
    assert.equal(classifyMainActivity(generated, template, APP_ID), 'default');
    assert.equal(classifyMainActivity(generated.replace(/\n/g, '\r\n') + '  \n', template, APP_ID), 'default');
    const installed = planMainActivity(generated, template, APP_ID);
    assert.equal(installed, template);
    assert.equal(classifyMainActivity(installed!, template, APP_ID), 'prepared');
    assert.equal(planMainActivity(installed!, template, APP_ID), null, 'idempotent');

    const edited = generated.replace('{}', '{\n    // custom\n}');
    assert.equal(classifyMainActivity(edited, template, APP_ID), 'unexpected');
    assert.throws(() => planMainActivity(edited, template, APP_ID), /neither Capacitor's default MainActivity nor Metrolist's/);
    // A future Capacitor template (e.g. a Kotlin-style or annotated activity) is not overwritten
    assert.throws(() => planMainActivity(`package ${APP_ID};\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n  @Override public void onCreate(android.os.Bundle b) { super.onCreate(b); }\n}\n`, template, APP_ID));
    assert.throws(() => planMainActivity('', template, APP_ID));
  });

  test('another app id gets its own package and path', () => {
    assert.equal(mainActivityPath('org.example.app'), 'android/app/src/main/java/org/example/app/MainActivity.java');
    assert.ok(renderMainActivity(template, 'org.example.app').startsWith('package org.example.app;'));
    assert.equal(planMainActivity(capacitorDefaultMainActivity('org.example.app'), template, 'org.example.app'), renderMainActivity(template, 'org.example.app'));
    assert.throws(() => mainActivityPath('not an id'), /not a Java package name/);
    assert.throws(() => renderMainActivity('package other;', APP_ID), /must start with/);
  });

  test('the manifest must launch .MainActivity', () => {
    assert.doesNotThrow(() => checkAndroidManifest('<activity android:name=".MainActivity" android:exported="true">'));
    assert.throws(() => checkAndroidManifest('<activity android:name="com.other.Activity">'), /MainActivity/);
  });

  test('normalizeSource ignores line endings and trailing spaces only', () => {
    assert.equal(normalizeSource('a  \r\nb\r\n\n'), 'a\nb');
    assert.notEqual(normalizeSource('a b'), normalizeSource('ab'));
  });
});

describe('iOS Info.plist', () => {
  test('adds UIBackgroundModes audio before the root dict closes, once', () => {
    const prepared = addBackgroundAudioMode(IOS_PLIST);
    assert.notEqual(prepared, IOS_PLIST);
    assert.ok(prepared.includes('\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>audio</string>\n\t</array>\n</dict>\n</plist>'));
    assert.equal(addBackgroundAudioMode(prepared), prepared, 'idempotent');
    assert.equal(prepared.match(/UIBackgroundModes/g)?.length, 1);
  });

  test('adds audio to an existing UIBackgroundModes array, keeps other modes', () => {
    const withFetch = IOS_PLIST.replace('</dict>', '\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>fetch</string>\n\t</array>\n</dict>');
    const prepared = addBackgroundAudioMode(withFetch);
    assert.ok(prepared.includes('<array>\n\t\t<string>fetch</string>\n\t\t<string>audio</string>\n\t</array>'));
    assert.equal(addBackgroundAudioMode(prepared), prepared);
    const empty = IOS_PLIST.replace('</dict>', '\t<key>UIBackgroundModes</key>\n\t<array/>\n</dict>');
    assert.ok(addBackgroundAudioMode(empty).includes('<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>audio</string>\n\t</array>'));
  });

  test('refuses a plist it does not understand', () => {
    assert.throws(() => addBackgroundAudioMode('<plist></plist>'), /root <dict>/);
    assert.throws(() => addBackgroundAudioMode(IOS_PLIST.replace('</dict>', '<key>UIBackgroundModes</key><string>audio</string></dict>')), /not an array/);
  });
});

/** The shape of Vite's dist/index.html. */
const INDEX_HTML = `<!doctype html>
<html><head>
    <link rel="preconnect" href="https://www.youtube.com" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" type="image/svg+xml" href="/icons/favicon.svg" />
    <script type="module" crossorigin src="/assets/index-a.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-b.css">
</head><body><div id="root"></div></body></html>
`;
const ASSETS: Record<string, string> = {
  '/assets/index-a.js': 'const a = "$& </script> <!-- $1"; export {};',
  '/assets/index-b.css': '@font-face{src:url(/assets/f.woff2) format("woff2")}',
  '/assets/f.woff2': 'font',
};

describe('the iOS page', () => {
  const read = (file: string) => Buffer.from(ASSETS[file]);

  test('has script, styles and fonts inside and asks its own address for nothing', () => {
    const page = inlinePage(INDEX_HTML, read);
    assert.ok(page.includes('<script type="module">const a = "$& <\\/script> <\\!-- $1"; export {};</script>'));
    assert.ok(page.includes(`<style>@font-face{src:url(data:font/woff2;base64,${Buffer.from('font').toString('base64')}) format("woff2")}</style>`));
    assert.ok(page.includes('href="https://www.youtube.com"'));
    assert.doesNotMatch(page, /(?:src|href)="\/|url\(\//);
  });

  test('stops when the build has another shape', () => {
    assert.throws(() => inlinePage(INDEX_HTML.replace(' src="/assets/index-a.js"', ''), read), /exactly one script/);
    assert.throws(() => inlinePage(INDEX_HTML.replace('</head>', '<link rel="modulepreload" href="/assets/chunk-c.js"></head>'), read), /still refers to/);
  });
});

describe('the CLI', () => {
  function project(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'metrolist-native-'));
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.copyFileSync(path.join(root, 'scripts/prepare-native.mjs'), path.join(dir, 'scripts/prepare-native.mjs'));
    fs.mkdirSync(path.join(dir, 'native/android-app'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'native/android-app/MainActivity.java'), template);
    fs.writeFileSync(path.join(dir, 'capacitor.config.json'), JSON.stringify({ appId: APP_ID }));
    for (const source of ['native/android-app/res', 'native/ios-app']) fs.cpSync(path.join(root, source), path.join(dir, source), { recursive: true });
    return dir;
  }
  const put = (dir: string, file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  /** The stock icon and launch-screen files `cap add` writes, at their Capacitor 6 paths. */
  function stockArtwork(dir: string) {
    put(dir, ANDROID_STYLES, STOCK_STYLES);
    for (const file of ['ic_launcher', 'ic_launcher_round']) {
      put(dir, `${ANDROID_RES}/mipmap-anydpi-v26/${file}.xml`, 'stock');
      for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) put(dir, `${ANDROID_RES}/mipmap-${density}/${file}.png`, 'stock');
    }
    for (const file of Object.values(IOS_ARTWORK).flat()) put(dir, file, 'stock');
  }
  const cli = (dir: string, ...args: string[]) =>
    execFileSync(process.execPath, [path.join(dir, 'scripts/prepare-native.mjs'), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  test('prepares both projects, is idempotent, and --check fails before / passes after', () => {
    const dir = project();
    try {
      fs.mkdirSync(path.join(dir, path.dirname(mainActivityPath(APP_ID))), { recursive: true });
      fs.writeFileSync(path.join(dir, mainActivityPath(APP_ID)), capacitorDefaultMainActivity(APP_ID));
      fs.writeFileSync(path.join(dir, 'android/app/src/main/AndroidManifest.xml'), '<activity android:name=".MainActivity"/>');
      fs.mkdirSync(path.join(dir, 'ios/App/App'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'ios/App/App/Info.plist'), IOS_PLIST);
      stockArtwork(dir);
      put(dir, `${IOS_WEB_DIR}/index.html`, INDEX_HTML);
      for (const [file, text] of Object.entries(ASSETS)) put(dir, `${IOS_WEB_DIR}${file}`, text);

      assert.throws(() => cli(dir, '--check'), /Not prepared/);
      cli(dir);
      assert.equal(fs.readFileSync(path.join(dir, mainActivityPath(APP_ID)), 'utf8'), template);
      assert.match(fs.readFileSync(path.join(dir, 'ios/App/App/Info.plist'), 'utf8'), /<string>audio<\/string>/);
      const same = (source: string, target: string) =>
        assert.ok(fs.readFileSync(path.join(root, source)).equals(fs.readFileSync(path.join(dir, target))), target);
      for (const file of ['mipmap-anydpi-v26/ic_launcher.xml', 'mipmap-xxhdpi/ic_launcher_round.png', 'drawable/metrolist_splash.xml']) {
        same(`${ANDROID_RES_SOURCE}/${file}`, `${ANDROID_RES}/${file}`);
      }
      for (const [source, targets] of Object.entries(IOS_ARTWORK)) for (const target of targets) same(source, target);
      assert.match(fs.readFileSync(path.join(dir, ANDROID_STYLES), 'utf8'), /metrolist_splash/);
      assert.match(fs.readFileSync(path.join(dir, IOS_PAGE), 'utf8'), /<style>@font-face/);
      const again = cli(dir);
      assert.match(again, /is Metrolist's/);
      assert.match(again, /has UIBackgroundModes audio/);
      cli(dir, '--check');

      // A stock icon that came back (a new `cap add`) is noticed; one that moved stops the script
      const [iosIcon] = IOS_ARTWORK['native/ios-app/AppIcon.png'];
      put(dir, iosIcon, 'stock');
      assert.throws(() => cli(dir, '--check'), /iOS: 1 icon/);
      fs.rmSync(path.join(dir, iosIcon));
      assert.throws(() => cli(dir), /template changed/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('stops loudly on an unexpected MainActivity and without any native project', () => {
    const dir = project();
    try {
      assert.throws(() => cli(dir), /No android\/ or ios\/ project/);
      fs.mkdirSync(path.join(dir, path.dirname(mainActivityPath(APP_ID))), { recursive: true });
      fs.writeFileSync(path.join(dir, 'android/app/src/main/AndroidManifest.xml'), '<activity android:name=".MainActivity"/>');
      const custom = capacitorDefaultMainActivity(APP_ID).replace('{}', '{ /* mine */ }');
      fs.writeFileSync(path.join(dir, mainActivityPath(APP_ID)), custom);
      assert.throws(() => cli(dir), /neither Capacitor's default MainActivity nor Metrolist's/);
      assert.equal(fs.readFileSync(path.join(dir, mainActivityPath(APP_ID)), 'utf8'), custom, 'left untouched');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
