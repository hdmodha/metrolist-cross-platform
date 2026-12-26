# Metrolist — Cross-Platform Ad-Free Music Player

A fast, Spotify-inspired open-source music player for **macOS, Windows, Linux, iOS, Android, and Web**, powered by **YouTube Music (`InnerTube WEB_REMIX`)** and **YouTube Radio (`RDAMVM`) recommendations**.

---

## Download and install

Download the latest builds from the **[GitHub Releases](../../releases)** page:
- **macOS** (Apple Silicon and Intel, one download): `Metrolist-<version>-mac-universal.dmg`
- **Windows** (64-bit Intel / AMD): `Metrolist-<version>-win-x64-setup.exe`; Windows on ARM (Snapdragon): `Metrolist-<version>-win-arm64-setup.exe`
- **Linux**: `Metrolist-<version>-linux-x86_64.AppImage` or `-linux-arm64.AppImage` (any distribution), `Metrolist-<version>-linux-amd64.deb` or `-linux-arm64.deb` (Debian, Ubuntu, Mint, …)
- **Android**: `Metrolist-<version>-android.apk` (signed release: installs over the previous version) or `Metrolist-<version>-android-debug.apk` (throw-away key: uninstall the previous version first). The `.aab` is for Google Play.
- **iOS / iPadOS**: `Metrolist-<version>-ios-unsigned.ipa`, unsigned, for the [free install](#iphone-and-ipad-free-install) with your own Apple ID (untested on a real device yet). The prepared Xcode project is `metrolist-ios-xcode-project.zip`.
- **Portable Web & Server** (any OS with [Node.js](https://nodejs.org) 20.19 or newer): `metrolist-portable-web-and-server.zip`. Unzip it, open a terminal in the folder and run `npm start` (or `node dist-server/server.mjs`), then open http://localhost:3000. No `npm install` is needed: the server is a single bundled file. Set `PORT` to use another port. Every device on your network can reach it; set `HOST=127.0.0.1` to keep it to your own computer.

The macOS, Windows and Linux apps need no Node.js, terminal or browser: the whole app, including its small server, runs inside them.

### iPhone and iPad (free install)

Apple allows apps from outside the App Store only when they are signed. [SideStore](https://sidestore.io) does that for free with your own Apple ID, on the phone itself. Everyone who wants the app does this once, on their own phone. You need iOS 15 or newer, a passcode, Wi-Fi, and a Mac, Windows or Linux computer with a cable **for the first installation only**.

1. On the iPhone, install **LocalDevVPN** from the App Store and connect it once.
2. On the computer, install [iloader](https://iloader.app), connect the iPhone with the cable, sign in with your Apple ID and choose **Install SideStore (Stable)**. (iOS 26.4 or newer: if SideStore later fails with error 27, its documentation says to use the nightly version.)
3. On the iPhone, open Settings → General → VPN & Device Management and trust your Apple ID; then turn on Settings → Privacy & Security → **Developer Mode** (iOS 16 or newer; the phone restarts).
4. With LocalDevVPN connected, open SideStore, sign in, and tap the **7 DAYS** counter next to SideStore in **My Apps** once.
5. In SideStore, add this source, then install Metrolist from it:

   ```
   https://github.com/hdmodha/metrolist-cross-platform/releases/latest/download/metrolist-ios-source.json
   ```

New versions then appear in SideStore. SideStore's own steps, with pictures of what can go wrong: [docs.sidestore.io](https://docs.sidestore.io).

What the free way costs you: Apple's free signature lasts **7 days**. SideStore renews it on the phone, on Wi-Fi with LocalDevVPN connected; if it runs out, Metrolist does not open until you renew it there (your library stays). A free Apple ID can have 3 such apps at a time, SideStore included. An iOS update or a reset can make the one-time computer step necessary again.

### macOS

1. Open the `.dmg` and drag **Metrolist** onto **Applications**.
2. Open Metrolist from Applications or Launchpad.

The app is not notarized by Apple (the project has no Apple Developer account), so the first launch is blocked once:
- **macOS 15 (Sequoia) and newer**: macOS says *"Apple could not verify 'Metrolist' is free of malware…"*. Click **Done**, open **System Settings → Privacy & Security**, scroll down to the message about Metrolist and click **Open Anyway**, then confirm with your password.
- **Older macOS**: right-click (or Control-click) Metrolist in Applications, choose **Open**, then **Open** again.
- **Alternative** (Terminal): `xattr -dr com.apple.quarantine /Applications/Metrolist.app`

Closing the window keeps the music playing (like Music or Spotify); click the Dock icon to bring it back and press **Cmd+Q** to quit. Media keys and Control Center work.

### Windows

1. Run `Metrolist-<version>-win-x64-setup.exe` (or `-win-arm64-setup.exe` on a Windows on ARM PC). It installs for your user only (no administrator rights) and adds Start-menu and desktop shortcuts.
2. The installer is not code-signed, so **Microsoft Defender SmartScreen** may say *"Windows protected your PC"*: click **More info → Run anyway**.

To uninstall: **Settings → Apps → Installed apps → Metrolist → Uninstall**.

### Linux

- **AppImage** (any distribution): make the file executable (`chmod +x Metrolist-<version>-linux-x86_64.AppImage`) and run it. If it does not start, try `--no-sandbox`.
- **Debian / Ubuntu / Mint**: `sudo apt install ./Metrolist-<version>-linux-amd64.deb` (use `-arm64` on ARM).

The packages are built and smoke-tested on x64 only; the arm64 builds have not been run on a device.

### Updating

Download the newer installer from Releases and install it over the old version (on macOS, replace the app in Applications). Your library is kept.

### Where your data lives

Liked songs, downloads, history, the queue, preferences and the window size and position are stored in the app's user-data folder:
- macOS: `~/Library/Application Support/Metrolist`
- Windows: `%APPDATA%\Metrolist`
- Linux (from source): `~/.config/Metrolist`

Uninstalling keeps this folder; delete it to start fresh. The library belongs to the app's local address, `http://localhost:47823`. Earlier versions used 127.0.0.1; your saved library is moved over once on the first start. If another program holds that port, Metrolist starts on a fallback port and tells you that your saved music is not shown in that session.

---

## Key Features

- **Simple, Spotify-style navigation**: Home, Search and Library tabs along the bottom on phones and tablets, a sidebar on desktop. Every page has a real address (`#/search?q=…`, `#/library/liked`, …), so links, reloads and the Back button just work.
- **Tabs remember where you were**: switching tabs returns to the same search (results shown at once, no new request), the same Library page and the same scroll position, Home's shelves included; Back and reloads restore it too. Tapping the tab you are on goes to its top (Search also focuses the box).
- **Home**: a greeting, a grid with Liked Songs, Downloads and your last songs one tap away, the songs you played before those ("Jump back in"), recommendations based on the last song you played ("Because you listened to …"; "Popular right now" on a fresh install) and artists to explore.
- **Search**: live YouTube Music search as you type, recent searches, and a Browse grid of genres and moods.
- **Library**: Liked Songs and Downloads (newest first, with Play and Shuffle) and your recently played songs.
- **Mini player → Now Playing**: the playing song is docked above the tabs; tap it for a full-screen player with large artwork, seek bar, shuffle / repeat, the "⋮" menu and the Up next queue (reorder, remove, clear). Close it with the chevron, Escape, Back or a swipe down.
- **Full-length streaming** through YouTube Music (ad and tracking requests blocked in the desktop, Android and iOS apps, see below), with **endless radio**: "Autoplay similar songs" keeps the music going with YouTube Music's own recommendations (`RDAMVM`) when your queue runs low, without ever dropping songs you queued.
- **Smooth and minimal**: a small motion system (Now Playing and the queue slide in and out and follow your finger when you swipe down, pages fade in, buttons respond to presses, covers fade in, loading shows skeleton rows) and three quiet surface levels under one green accent. Only transforms and opacity are animated; with the system's "reduce motion" setting nothing moves.
- **Fewer unplayable songs**: some uploads can't be played outside youtube.com (their owner turned that off). The app checks the playing song and the next three with YouTube's public oEmbed endpoint and swaps a blocked upload for another upload of the same song *before* it is reached — scored on title, artist and length, never a cover, remix, live or sped-up version, and never anything that does not match well enough. A song with no good upload is skipped without being loaded, with a notice that says why; player errors get their own honest messages (removed or private, the owner's choice, a player error that is retried once, …).
- **Ad blocking (desktop, Android and iOS apps)**: like Brave, the apps cancel the YouTube player's ad and tracking requests (DoubleClick, Google ad / analytics hosts, YouTube's ad and telemetry endpoints) while the video itself plays through the official YouTube player. See [Ad blocking per platform](#ad-blocking-per-platform).
- **Background play on Android and iOS**: the music keeps playing with the screen off, after pressing Home or with another app in front, with a media notification (cover, previous / play-pause / next, seek bar), lock-screen and Bluetooth / headset controls. See [Android: background play](#android-background-play) and [iOS: background play](#ios-background-play-untested-on-a-device). The desktop app keeps playing when minimised; mobile browsers cannot (see [Platform differences](#platform-differences)).
- **Downloads, honestly**: "Download" adds a song to your Downloads list; the audio is not stored on the device, so those songs still need an internet connection to play.
- **Remembers you**: liked songs, downloads, history, recent searches, the queue (resumed paused where you left off), volume and preferences are saved on the device. Data from older versions is upgraded automatically.
- **Native OS media keys**: macOS Control Center, Windows media controls and browsers' media controls (`MediaSession API`); in the Android and iOS apps the app's own media session drives the notification / lock screen / Control Center and Bluetooth / headset buttons; Space / ← / → on desktop.

## How It Works on Each Device

- **Phones and tablets** (narrower than 1024 px): bottom tabs, a docked mini player, full-screen Now Playing with swipe-down to close. Landscape phones get a compact two-column Now Playing.
- **Desktop and large windows** (1024 px and wider): a sidebar with shortcuts to Liked Songs and Downloads, and a full-width player bar with volume and a queue button.
- **Packaged Android / iOS app**: searches YouTube Music directly from the device through Capacitor's native HTTP bridge — no server needed. The Android Back button follows the app's navigation (closes Now Playing, steps back through pages); on the first screen it sends the app to the background like Home, so the music keeps playing. Both apps keep playing in the background and block ads (below; iOS is not yet tested on a device).
- **Desktop app (Electron)**: the same app in its own window; the server runs inside the app on `127.0.0.1` only, and the app's page is at `localhost` (earlier versions used 127.0.0.1; your saved library is moved over once on the first start). Closing the window on macOS keeps the music playing (Cmd+Q quits); media keys work through the OS media controls.
- **Web / portable bundle**: talk to the bundled Express server (`dist-server/server.mjs`, built from `server.ts`), or to any deployed one via `VITE_API_BASE_URL`.

### Ad blocking per platform

Playback always uses the official YouTube IFrame player. What differs is who controls the network:

| Platform | Ads and tracking |
|---|---|
| **Desktop app** (macOS, Windows, Linux) | Blocked by the app: every request (the YouTube player's included) is checked against a conservative list in `src/shared/adBlock.ts` and ad / tracking requests are cancelled. Video streams, artwork, the player scripts and playback statistics are never blocked. |
| **Web browser** (any build served to a browser) | The app cannot block requests the YouTube player makes from its own frame (browsers do not let a page block another site's requests). Use your browser's blocker: Brave Shields, uBlock Origin, or your browser's built-in protection. |
| **Android app** | Blocked by the app, with the same rules: the app's WebView answers ad / tracking requests (the YouTube player's included) with an empty response before they leave the phone. The rules ship with the app (`metrolist-ad-block-rules.json`, generated from `src/shared/adBlock.ts` by `npm run adblock:rules`). |
| **iOS app** | Blocked by the app with the same rules, as a WebKit content-blocker list (`metrolist-content-blocker.json`, generated from `src/shared/adBlock.ts` by `npm run adblock:rules`). Two documented differences: an ad address opened as the whole page would be blocked too (the app never does that), and addresses with a user name in them are not matched. Not yet tested on a device. |

### Android: background play

When the Android app goes to the background, Android hides its web page, and the YouTube player is paused (by YouTube's own script, and by Android's web engine, which pauses video players on hidden pages). The first phone test showed exactly that: the music survived the screen turning off (the app's window stays "visible" then) but stopped on Home. The app now does what Brave does, while the music still plays through YouTube's official player:

1. **The page stays "visible" while music plays.** The app's WebView (`BackgroundPlaybackWebView`) keeps telling Android's web engine that its window is visible as long as you want music (playing or loading the next song). Once you pause, it reports the real state again, so a paused app in the background stops rendering and saves battery. Resuming from the notification or a headset makes the page visible again before it plays.
2. **The YouTube player believes it is still visible.** A small script (`metrolist-page-visibility.js`) runs inside YouTube's player frames only and keeps reporting the page as visible and focused.
3. **A media notification keeps the app alive.** While music plays, a foreground service shows a notification with the cover, previous / play-pause / next and a seek bar; the same controls work on the lock screen and from Bluetooth / headset buttons. Pausing keeps the notification so you can resume from it; unplugging headphones pauses; swiping the app away from recents stops the music.
4. **A safety net.** If the player still pauses itself within 2.5 seconds of the app going to the background, the app resumes it once. It never fights a pause you asked for (in the app, from the notification, the lock screen or a headset).
5. **Ads are blocked** (see the table above).

The app saves where you are when it goes to the background (the page no longer gets the browser's "hidden" signal while music plays, so the app tells it).

**Notification permission (Android 13 and newer):** the first time you play a song, the app asks once to show notifications. Saying no is fine: music still plays in the background, there is just no visible notification (and no notification controls). You can turn it on later in **Settings → Apps → Metrolist → Notifications**.

Requirements: Android 5.1 or newer; the visibility script needs an up-to-date **Android System WebView** (on an old WebView the app logs it and still keeps the notification and ad blocking).

Building it yourself: the generated Android project needs Metrolist's `MainActivity` (it swaps in the WebView above): run `npm run native:prepare` after `npx cap add android` (see [CONTRIBUTING](CONTRIBUTING.md)). Without it the app works but stops on Home as before, and its debug log says so.

**What to check on a phone** (the Android app was confirmed on a phone in release v1.0.0; repeat this list after native changes):
- Play a song, **press Home**, open another app, come back after a few songs: the music never stopped and the next song started on its own. Also with the screen off, and switching apps from the recents screen.
- **Back button / back gesture**: with Now Playing open it closes Now Playing; on Search or a Library page it returns to the previous page; on the first screen the app goes to the background and the music keeps playing (earlier builds closed the app and stopped the music on every Back press).
- The notification and lock screen show the title, artist and cover; play / pause / next / previous and dragging the seek bar work; so do Bluetooth headset buttons.
- Pause from the notification while the app is in the background: it stays paused (it is not resumed by the safety net); resume from the notification after a minute: it plays again.
- Unplug wired headphones (or disconnect Bluetooth audio): playback pauses.
- Swipe the app away from recents: the music stops and the notification disappears.
- Android 13+: the permission prompt appears once at the first play; with "Don't allow" music still plays.
- No video ads before or between songs.
- Then open the debug log (below) and send it along with what happened.

### iOS: background play (untested on a device)

The iOS app has the same plugin, written for iOS: the app declares background audio (`UIBackgroundModes: audio`, added by `npm run native:prepare`), activates a playback audio session at the first play, shows the song on the lock screen and in Control Center (title, artist, album, cover, position) with play / pause / next / previous / seek, pauses when headphones are unplugged, runs the same visibility script in YouTube's frames, blocks ads with a WebKit content-blocker list, and resumes once if iOS pauses the player right after the app leaves the foreground (never after a pause you asked for, or a phone call). CI compiles it for the iOS Simulator; it has **not been run on an iPhone** yet. Things that may still not work on a device: WebKit may keep pausing video players in the background.

**What to check on an iPhone:** play, press Home / lock the phone: does the music continue to the next song? Do the lock screen and Control Center show the song and control it? Do AirPods / headset buttons work? Does a phone call pause it, and does it stay paused afterwards until you press play? Then send the debug log.

### The debug log

For device tests there is a hidden log of the last 100 player, page and plugin events, with timestamps, plus the Android / iOS plugin's own lines (window visibility, what the page reported, commands, the foreground service). Open **Library**, scroll to the bottom and **press and hold the version line ("Metrolist 1.x.y") for about a second**. **Copy** puts the whole log on the clipboard (paste it into a message); **Refresh** reloads the plugin's lines; **Clear** empties it. It is kept in memory only and never sent anywhere. It also records the stream quality the YouTube player picked for each song (for example `stream quality: medium`); it also says how big the hidden player was and whether the app asked for low quality (`mode low, player 107x60 css, dpr 3, asked small`). Only the audio is used, so by default the hidden player is small and asks for low video quality; the debug page has a **Video quality of the hidden player** switch (Low (default) / Auto, YouTube decides) that applies after restarting the app. On the Android phone it was tested on, this did not lower the quality (the log still said `large`). The app now also passes two more low-quality hints to the player (the line then ends with `hints vq+suggestedQuality …`). On the Android phone this was tested on, none of it changed what YouTube sends: the logs show 480p whatever the app asks for (one log showed 360p, which did not happen again). The setting is kept because it costs nothing, but do not expect it to save data. It also times what you wait for, without ever logging a search text: `start-up: app ready in 412 ms` (once per page load), `time to sound: 840 ms (new song)` (or `resume`: from asking for sound until the stream plays) and `search: 20 results in 812 ms` (searches that went to the network; `search failed after 812 ms` when one fails). In a browser it is also at `#/debug`. With a computer, `adb logcat -s Metrolist` shows the Android plugin's lines live.

### Platform differences

| | Keeps playing in the background | Lock screen / media keys | Ad blocking |
|---|---|---|---|
| **Android app** | Yes: screen off, Home, other apps (see above; confirmed on an Android phone, v1.0.0) | Notification, lock screen, Bluetooth / headset | Yes |
| **iOS app** | Intended (background audio); untested on a device | Lock screen, Control Center, headset | Yes (WebKit content blocker) |
| **Desktop app** (macOS, Windows, Linux) | Yes, also minimised or hidden (macOS: closing the window hides it) | OS media keys / controls | Yes |
| **Desktop browsers** | Yes while the tab stays open (a background tab keeps playing) | Browser media controls | Use the browser's blocker |
| **Mobile browsers** | **No**: when you switch apps or lock the phone, the browser and YouTube pause a background tab, and a web page cannot prevent it. Install the Android / iOS app for background play. | While the tab is in front | Use the browser's blocker |

---

## Release signing (Android)

The release workflow signs the APK and `.aab` only when these repository secrets exist (GitHub → Settings → Secrets and variables → Actions); without them it ships a debug APK. Create the keystore once:

```bash
keytool -genkeypair -v -keystore metrolist-release.keystore -alias metrolist -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 metrolist-release.keystore     # macOS: base64 -i metrolist-release.keystore
```

Save the base64 output as the secret `ANDROID_KEYSTORE_BASE64`; the passwords and alias go into `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Keep the keystore file and its passwords safe and backed up: losing them means users must uninstall Metrolist before they can install a new release. Never commit the keystore.

---

## Local Development

```bash
# Install dependencies
npm install

# Run all unit tests (player core, router, InnerTube, persistence & migration, security checks)
npm test

# End-to-end browser tests (Playwright + Chromium; builds the app and starts its servers itself).
# Hermetic: YouTube, the API and artwork are simulated, no internet needed.
npx playwright install chromium   # once per machine
npm run test:e2e

# Start development server (Express + Vite on http://localhost:3000)
npm run dev

# Build for production (dist/ = frontend, dist-server/server.mjs = bundled server)
npm run build

# Check the size budget (JS, CSS, fonts; no Google Fonts reference)
npm run check:budget

# Run the production server (serves dist/ + the API on http://localhost:3000)
npm start
```

Server settings (environment variables, all optional; see `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `HOST` | all interfaces (`npm run dev`: this computer only) | IP address to listen on. To open the dev server from a phone on your network: `HOST=0.0.0.0 npm run dev` |
| `RATE_LIMIT_PER_MINUTE` | `240` | Requests per visitor per minute |
| `TRUST_PROXY` | none | Number of reverse proxies in front of the server. Set it behind nginx, Cloud Run and the like, or all visitors share one limit; never higher than the real number |

The Docker image (`docker build -t metrolist .`) contains only the built app and the bundled server and does not run as root.

The web server compresses its responses (gzip / brotli) and caches the hashed files under `/assets/` for a year; `index.html` is revalidated on every visit. The desktop app's server is loopback only and does not compress. The app loads its fonts from its own server, not from Google Fonts.

### Hosting the frontend without the bundled server

Static web hosts cannot call YouTube Music directly (browsers block it), so point the build at a deployed backend:

```bash
VITE_API_BASE_URL="https://your-metrolist-backend.example.com" npm run build
```

The packaged Android / iOS app does not need this.

---

## Third-party notices

The bundled fonts (DM Sans and Plus Jakarta Sans) are licensed under the SIL Open Font License 1.1. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Contributing

Contributions are welcome! Please read **[CONTRIBUTING.md](./CONTRIBUTING.md)** for local setup, testing, and native build instructions.
