# Android app

The same app as on GitHub Pages, packed into an APK and installed on the phone like any other app. The whole page is inside the APK: it never needs the website, and it works with no network. Its data lives in the app (separate from Chrome's copy of the web version), so moving to it is a backup and restore once. The website stays as it is.

Built on 22 December 2026 at the owner's request ("fully installed and run locally on the mobile itself"). No Capacitor and no libraries: a small hand-written Android project plus the existing page.

## How it works

- **`android/`**: a Gradle project with one activity, `MainActivity.java`, a manifest, a light and a dark theme, and a vector launcher icon (the logo from tools/icons.js; a monochrome layer for themed icons). The only build dependency is the Android Gradle plugin; the app uses nothing but Android itself.
- **The page**: `tools/build.js` also writes `dist/android/www/`: the same `index.html` as the website, except that Archivo comes from files next to it (`fonts/`, copied from `src/fonts/` with its licence, SIL OFL 1.1), and there is no manifest, no service worker and no Google Fonts link. Its CSP has `font-src 'self'` and no `'unsafe-hashes'` (the font link's `onload` is gone). Gradle packs that folder into the APK as `assets/www`.
- **Address**: `MainActivity` serves the assets under `https://appassets.androidplatform.net/` (`shouldInterceptRequest`), a real https address, so localStorage, the CSP and the page behave as on the website. Unknown paths answer 404; no other address is served. **Never change this address**: localStorage belongs to it, so a new address would start with empty data.
- **Links** to any other `https` or `http` address open outside the app, in the browser or the matching app. Links with any other scheme (`file:`, `content:`, `intent:` …) do nothing, and a link that fails can't crash the app. This dates from 23 December 2026, after the security review. Today the page has no links out at all, so this guards later changes.
- **What goes through Android** (Android's built-in web view lacks these or handles them differently from Chrome):

| The page calls `window.TreningowniaAndroid.…` | Android does |
|---|---|
| `info()` | the app version and Android version (JSON), shown in Ustawienia → Aplikacja na telefonie |
| `voice()`, `speak(text, rate)`, `hush()` | Android's text-to-speech with a Polish voice, preferring one that works offline. The web view's `speechSynthesis` doesn't work on Android, so the page never uses it in the app. |
| `vibrate("90,70,90")` | the same pattern as `navigator.vibrate` (vibrate, pause, vibrate …) |
| `awake(true/false)` | keeps the screen on while the player is open (instead of the Wake Lock API) |
| `bars(dark)` | colours the status and navigation bars like the page; dark while the player is open |
| `save(name, text)` | "Zapisz kopię": Android's "Save as" window (Downloads, Google Drive …), then writes the file. A plain web view would silently drop the download. There is no "Wyślij kopię" in the app. |
| `ready()` | the page has started (at the end of trainer.js): Android sends the answers that waited for it |

| Android calls `window.__appNative.…` | When |
|---|---|
| `voice()` | the voice is ready (or not); the page asks `voice()` again |
| `saved(true / false / null, name)` | after the "Save as" window: saved (toast "Kopia zapisana: …"), failed ("Nie udało się zapisać kopii."), cancelled (nothing) |
| `opened(text / null)` | a backup file picked after Android restarted the app (below): Ustawienia opens with the usual "Wczytaj" step; null: "Nie udało się odczytać pliku." |
| `night(true/false)` | the phone switched dark mode while the app was open; "Jak w telefonie" follows it |
| `back()` | the phone's Back button (below); returns whether the page used it |

Answers wait in a queue until the page calls `ready()`, so none is lost while the page loads.

- **"Wczytaj kopię"** opens Android's file picker (any file type; the page checks the contents as on the website).
- **Android may close the app while a file window is open** (low memory; Xiaomi phones do it often) and start it again when the window closes, with a fresh page. Both backup windows survive that: "Zapisz kopię" keeps the backup in a private file (`kopia-do-zapisu.json`, not in Android's cloud backup) until it is written, and a file picked in "Wczytaj kopię" is read by Android and handed to the page (`opened`). Seen on the first install, 22 December 2026.
- **Back button**: closes the level-up window; in the player it does what Escape does ("Przerwać trening?", then back to the session; a finished session closes); on a page with a back button it goes there (Ustawienia → Więcej, the editor → Bloki); on another tab it goes to Dziś; on Dziś it sends the app to the background with its state kept.
- **The activity is never recreated** for rotation, the keyboard, dark mode or font size (`configChanges`), so a session keeps running. Android 11 and later: the app draws edge to edge and pads itself for the system bars and the keyboard; older versions let the system do it.
- **Text size**: the same as the website in Chrome. Android's web view would multiply the page's text by the phone's font size (Settings → Display → Font size), and at 1.33 the app looked bigger than the website (22 December 2026), so `MainActivity` sets the text zoom to 100%. Pinch zoom still works.
- **Light and dark**: the app's theme follows the phone, so the page's `prefers-color-scheme` does too; the theme choice in Ustawienia → Wygląd works as on the website (it stays in the app, outside the backup).
- **Debugging**: `adb logcat -s Treningownia` shows the page's console. Page inspection (`chrome://inspect` on the laptop, the page's DevTools) is **off in normal builds**: it can read and change all the app's data. It is on only in a build made with `--inspect` (below), whose version ends in `-inspect` (Ustawienia → Aplikacja na telefonie). Install a normal build again when done. Off since 23 December 2026; before that it was always on. To check a phone: `adb shell cat /proc/net/unix | grep webview_devtools_remote` lists nothing for a normal build.
- **Permissions**: internet (the web view needs it for https pages; the app itself works offline and sends nothing anywhere while sync is off) and vibration.

## Setup on the laptop (done on 22 December 2026)

Nothing for Android needs admin rights or Android Studio:

1. **Java 21**: Microsoft Build of OpenJDK, the zip unpacked into `%USERPROFILE%\.jdks\` (`jdk-21.0.13.1+2`). Download `https://aka.ms/download-jdk/microsoft-jdk-21-windows-x64.zip` and check it against the `.sha256sum.txt` next to it.
2. **Android SDK**: the command-line tools zip from Google (`commandlinetools-win-…_latest.zip`, listed with its SHA-1 in `https://dl.google.com/android/repository/repository2-3.xml`), unpacked so that `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat` exists. Then, with `JAVA_HOME` set to the JDK: install `platform-tools` (adb) and `platforms;android-36`. Pass the package names in a file (`sdkmanager --package_file=<file>`): cmd.exe splits `platforms;android-36` at the semicolon. The SDK licence is accepted on the first install (`Sdk\licenses\`). Gradle installs the build tools it needs.
3. **Gradle**: nothing to install; `android/gradlew` (the wrapper, in git) downloads Gradle 9.9.4 and checks its SHA-256 (`gradle-wrapper.properties`).
4. **Signing key**, once: `npm run android:key` creates `%USERPROFILE%\.treningownia\` with `treningownia.jks` and `keystore.properties` (a random password). It is outside the repository and must stay out of it. **Back up that folder** (Google Drive, a password manager): every version must be signed with the same key to install over the app. Without it the only way is backup → uninstall → install → restore.
   - **Encrypted copy** (made 23 December 2026): `%USERPROFILE%\Documents\treningownia-klucz-2026-12-23.tar.gpg`, both files in a tar, encrypted with gpg (AES-256) under a passphrase only the owner knows. It was checked to decrypt to the same two files, and it goes to Google Drive. Make it again with `tar -cf - -C ~ .treningownia | gpg --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 -o <file>.tar.gpg` in Git Bash (it asks for the passphrase).
   - **Restore** in Git Bash: `gpg -d treningownia-klucz-2026-12-23.tar.gpg | tar -x -C ~` brings back `~/.treningownia`. On another computer or user name, fix `storeFile` in `keystore.properties` to the new path.

`tools/android.js` finds Java (`JAVA_HOME`, then the newest JDK 17+ in `~/.jdks`, then Android Studio's) and the SDK (`ANDROID_HOME`, `ANDROID_SDK_ROOT`, then `%LOCALAPPDATA%\Android\Sdk`) by itself; nothing goes into the PATH.

## Build and install

```sh
npm run android           # web build, then the APK → dist/Treningownia.apk
npm run android:install   # the same, then install over USB (adb install -r) and start the app
npm run android:key       # once: the signing key (refuses to overwrite one)
npm run android:install -- --inspect   # a build for debugging: page inspection (chrome://inspect) on
```

- Gradle runs without a daemon, so nothing stays running after a build. The first build downloads Gradle and the Android plugin (a few minutes); later builds take about a minute.
- Version: the name is the date and the commit (`2026.12.22-a1b2c3d`, `-zm` when there are uncommitted changes, `-inspect` for a debugging build); the number is the minutes since 1 January 2026, so every build can install over the one before.
- Identity: `io.github.seti181.treningownia`. **Never change it**: another id is another app, with no data and no updates from this one.

### On the phone, once

1. Settings → About phone → tap "Build number" seven times (Developer options are on).
2. Settings → System → Developer options → turn on "USB debugging".
3. Connect the cable, unlock the phone and tap "Allow" on "Allow USB debugging?" (tick "Always allow from this computer").
4. Run `npm run android:install`. Some phones ask to confirm installing over USB, and Google Play Protect may offer to scan the app: allow the install.

Xiaomi and Redmi phones (HyperOS, MIUI) differ: tap "OS version" (or "MIUI version") seven times instead of "Build number"; Developer options are under Settings → Additional settings; besides "USB debugging", turn on "Install via USB" (it may ask for a Xiaomi account), and tap "Install" when the phone asks during each install. Settings search finds "USB debugging" on any phone.

### Moving the data (first install only)

1. In the old app (the web version from Chrome): Więcej → Ustawienia → Zapisz kopię.
2. In the new app: Więcej → Ustawienia → Wczytaj kopię, pick the file, "Wczytaj".
3. Set the theme and the sound again (they stay on each install, outside the backup).
4. From then on, use only the new app: the two don't sync. Keep the old icon for a couple of weeks as a fallback, then remove it.

### Updates

Run `npm run android:install` with the phone connected: the new version installs over the old one and the data stays. The app doesn't update itself; the website keeps updating on every push as before.

## Google's 2027 rules

Google requires apps installed from outside the Play Store to come from registered developers: enforced in four countries since 30 September 2026, worldwide from 2027. Installs from a computer over USB debugging (adb) are not affected, which is why the install goes through `npm run android:install`. Installing the APK file on the phone itself may later need Google's "advanced flow" (developer mode, a restart and a 24-hour wait) or a developer registration.

## Troubleshooting

- **"No phone found"**: check the cable (some only charge) and that USB debugging is on. Some phones need "File transfer" in the USB notification. If it still doesn't show, Windows may need the phone maker's USB driver (Samsung, for example). **"Not authorised"**: unlock the phone and tap "Allow"; the question shows only while adb is running on the laptop, so run the install again if it didn't appear.
- **`INSTALL_FAILED_USER_RESTRICTED`**: the phone refused the install. Allow it on the phone; some phones (Xiaomi, for example) also need Developer options → "Install via USB" turned on.
- **`INSTALL_FAILED_UPDATE_INCOMPATIBLE`**: the app on the phone has another signature (another key or laptop). Don't uninstall it before Zapisz kopię in that app; then uninstall, install, Wczytaj kopię.
- **No voice in the player**: Ustawienia shows "brak polskiego głosu na tym urządzeniu". Install the Polish voice in Android (Settings → System → Languages → Text-to-speech → the engine's settings → Install voice data → Polish), then reopen the app.
- **A look at what the page does**: `adb logcat -s Treningownia` (console messages). For DevTools, install a debugging build (`npm run android:install -- --inspect`), open `chrome://inspect` on the laptop with the phone connected, and install a normal build again when done.

## Tests

- `tests/test-android.js` serves `dist/android/www` at the app's address with a fake `TreningowniaAndroid`: nothing loads from outside, the fonts come from the files, the CSP, no service worker, the version in Ustawienia, the voice reported later, "Zapisz kopię" and its three answers, `ready()` once at the start, a backup handed over after a restart (`opened`: a backup, an unreadable file, another file), the Back button on pages, tabs, the level-up window and in the player, the screen kept on, Polish speech and vibration in the player, the bars' colour, dark mode switched on the phone, and that the website page exposes none of it. From the source of `MainActivity.java` and `build.gradle`: page inspection only through `BuildConfig.INSPECT` (false unless the build asks), and links out only for `https` and `http`, with errors caught. Screenshots `and-*.png`.
- Not covered: the Java side. Check it on the phone after a change to `MainActivity.java`: voice, vibration, the screen staying on, Zapisz and Wczytaj kopię, Back, light and dark, the keyboard over a form.
- The restart while a file window is open: with that window open, `adb shell am kill io.github.seti181.treningownia` closes the app as low memory does (it only works on an app in the background), then finish in the window. Without the cable: Developer options → "Don't keep activities" for the test, then off again.
