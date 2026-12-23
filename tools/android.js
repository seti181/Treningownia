// Aplikacja na Androida (docs/android.md): strona z tools/build.js zapakowana w APK przez Gradle (android/).
//   npm run android            → dist/Treningownia.apk, podpisany kluczem spoza repozytorium
//   npm run android:install    → to samo i instalacja na telefonie przez kabel USB (adb), dane w aplikacji zostają
//   … -- --inspect             → wersja do szukania błędów: podgląd strony przez kabel (chrome://inspect) włączony;
//                                potem zainstaluj zwykłą wersję, bo podgląd czyta i zmienia wszystkie dane
//   npm run android:key        → raz: nowy klucz podpisu w ~/.treningownia (zrób kopię tego folderu!)
// Szuka Javy 17+ (JAVA_HOME, ~/.jdks, Android Studio) i Android SDK (ANDROID_HOME, %LOCALAPPDATA%\Android\Sdk).
// Gradle startuje bez demona, więc po budowaniu nic nie zostaje w tle.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const ANDROID = path.join(ROOT, 'android');
const APK_OUT = path.join(ANDROID, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const APK = path.join(ROOT, 'dist', 'Treningownia.apk');
const PKG = 'io.github.seti181.treningownia';
const KEYDIR = process.env.TRENINGOWNIA_KEYS || path.join(os.homedir(), '.treningownia');
const KEYSTORE = path.join(KEYDIR, 'treningownia.jks');
const KEYPROPS = path.join(KEYDIR, 'keystore.properties');
const WIN = process.platform === 'win32';
const exe = name => (WIN ? name + '.exe' : name);

function die(msg) { console.error('\n' + msg); process.exit(1); }

// Java 17+ (Gradle i wtyczka Androida): JAVA_HOME, potem ~/.jdks (najnowsza), potem Java z Android Studio.
function javaHome() {
  const ok = d => d && fs.existsSync(path.join(d, 'bin', exe('java')));
  if (ok(process.env.JAVA_HOME)) return process.env.JAVA_HOME;
  const jdks = path.join(os.homedir(), '.jdks');
  if (fs.existsSync(jdks)) {
    const major = n => +((n.match(/(\d+)/) || [])[1] || 0);
    const found = fs.readdirSync(jdks).map(n => path.join(jdks, n)).filter(ok)
      .filter(d => major(path.basename(d)) >= 17).sort((a, b) => major(path.basename(b)) - major(path.basename(a)) || (a < b ? 1 : -1));
    if (found.length) return found[0];
  }
  const studio = WIN ? 'C:\\Program Files\\Android\\Android Studio\\jbr' : process.platform === 'darwin' ? '/Applications/Android Studio.app/Contents/jbr/Contents/Home' : '';
  if (ok(studio)) return studio;
  die('No Java 17+ found. Set JAVA_HOME or unpack a JDK into ' + jdks + ' (docs/android.md → Setup).');
}
function sdkHome() {
  const cands = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT,
    WIN ? path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk') : '',
    path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Android/sdk' : 'Android/Sdk')];
  const d = cands.find(c => c && fs.existsSync(path.join(c, 'platforms')));
  if (!d) die('No Android SDK found. Set ANDROID_HOME (docs/android.md → Setup).');
  return d;
}
const javaBin = (home, tool) => path.join(home, 'bin', exe(tool));
const adbPath = sdk => path.join(sdk, 'platform-tools', exe('adb'));

// ---------- klucz podpisu (raz) ----------
function makeKey() {
  if (fs.existsSync(KEYSTORE) || fs.existsSync(KEYPROPS)) die('A signing key already exists in ' + KEYDIR + '. Keep it: a new key cannot update the installed app.');
  const home = javaHome();
  fs.mkdirSync(KEYDIR, { recursive: true });
  const pw = crypto.randomBytes(24).toString('base64url');
  const r = cp.spawnSync(javaBin(home, 'keytool'), ['-genkeypair', '-keystore', KEYSTORE, '-storetype', 'PKCS12', '-alias', 'treningownia',
    '-keyalg', 'RSA', '-keysize', '4096', '-validity', '36500', '-dname', 'CN=Treningownia', '-storepass:env', 'TV_PW', '-keypass:env', 'TV_PW'],
  { stdio: 'inherit', env: Object.assign({}, process.env, { TV_PW: pw }) });
  if (r.status !== 0) die('keytool failed.');
  const fwd = p => p.replace(/\\/g, '/');
  fs.writeFileSync(KEYPROPS, ['# Treningownia: klucz podpisu APK. Bez tych dwóch plików nowa wersja nie zainstaluje się na starą.',
    'storeFile=' + fwd(KEYSTORE), 'storePassword=' + pw, 'keyAlias=treningownia', 'keyPassword=' + pw, ''].join('\n'));
  console.log('\nSigning key created in ' + KEYDIR);
  console.log('Back up this folder (both files), for example to your Google Drive or a password manager.');
  console.log('Without it, a new version cannot be installed over the app: you would need backup → uninstall → install → restore.');
}

// ---------- APK ----------
function versionOf(inspect) {
  const git = a => { try { return cp.execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return ''; } };
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  const sha = git(['rev-parse', '--short', 'HEAD']) || 'local';
  const dirty = git(['status', '--porcelain']) ? '-zm' : '';
  // versionCode musi rosnąć z każdą wersją: minuty od 1 stycznia 2026 (starczy na tysiące lat)
  return { code: Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000), name: d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + '-' + sha + dirty + (inspect ? '-inspect' : '') };
}
function buildApk(inspect) {
  if (!fs.existsSync(KEYPROPS)) die('No signing key in ' + KEYDIR + '. Create it once: npm run android:key (then back up that folder).');
  const home = javaHome(), sdk = sdkHome();
  console.log('Java: ' + home + '\nAndroid SDK: ' + sdk);
  let r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.js')], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) die('Web build failed.');
  if (!fs.existsSync(path.join(ROOT, 'dist', 'android', 'www', 'index.html'))) die('dist/android/www/index.html is missing.');
  const v = versionOf(inspect);
  console.log('Building the APK, version ' + v.name + ' (' + v.code + '). The first build downloads Gradle and the Android plugin, a few minutes.');
  try { fs.rmSync(APK_OUT, { force: true }); } catch (e) { /* brak */ }
  // jak gradlew: java -jar gradle/wrapper/gradle-wrapper.jar (bez .bat, więc bez kłopotów z cudzysłowami w cmd)
  r = cp.spawnSync(javaBin(home, 'java'), ['-Xmx64m', '-Xms64m', '-Dorg.gradle.appname=gradlew', '-jar', path.join(ANDROID, 'gradle', 'wrapper', 'gradle-wrapper.jar'),
    'assembleRelease', '--no-daemon', '--console=plain', '--warning-mode=summary',
    '-PtvCode=' + v.code, '-PtvName=' + v.name, '-PtvKeyProps=' + KEYPROPS, '-PtvInspect=' + (inspect ? 'true' : 'false')],
  { cwd: ANDROID, stdio: 'inherit', env: Object.assign({}, process.env, { JAVA_HOME: home, ANDROID_HOME: sdk }) });
  if (r.status !== 0) die('Gradle build failed (see above).');
  if (!fs.existsSync(APK_OUT)) die('No signed APK at ' + path.relative(ROOT, APK_OUT) + ': check the signing key properties.');
  fs.mkdirSync(path.dirname(APK), { recursive: true });
  fs.copyFileSync(APK_OUT, APK);
  console.log('\n' + path.relative(ROOT, APK) + '  ' + (fs.statSync(APK).size / 1024 / 1024).toFixed(1) + ' MB, version ' + v.name);
  if (inspect) console.log('Page inspection is ON in this build (chrome://inspect). When done, install a normal build: npm run android:install');
}

// ---------- instalacja przez kabel ----------
// Telefon sprawdzany przed budową: bez niego szkoda czekać na Gradle.
function phone(sdk) {
  const adb = adbPath(sdk);
  if (!fs.existsSync(adb)) die('adb is missing: install "platform-tools" with the SDK manager (docs/android.md → Setup).');
  const list = (cp.spawnSync(adb, ['devices'], { encoding: 'utf8' }).stdout || '').split(/\r?\n/).slice(1).map(l => l.trim().split(/\s+/)).filter(p => p.length >= 2);
  const ready = list.filter(p => p[1] === 'device');
  if (!ready.length) {
    if (list.some(p => p[1] === 'unauthorized')) die('The phone is connected but not authorised: unlock it and tap "Allow" on the USB debugging prompt, then run this again.');
    die('No phone found. Connect it with a USB cable and turn on USB debugging (docs/android.md → On the phone, once; Troubleshooting).');
  }
  if (ready.length > 1) die('More than one device connected: ' + ready.map(p => p[0]).join(', ') + '. Leave one connected.');
  return { adb, serial: ready[0][0] };
}

function install(p) {
  const run = a => cp.spawnSync(p.adb, ['-s', p.serial].concat(a), { encoding: 'utf8' });
  console.log('Installing on ' + p.serial + ' … If the phone asks, allow the install.');
  const r = run(['install', '-r', APK]);
  const out = ((r.stdout || '') + (r.stderr || '')).trim();
  if (r.status !== 0 || !/Success/.test(out)) {
    if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(out)) die(out + '\n\nThe app on the phone was signed with another key. Do NOT uninstall it before saving a backup (Ustawienia → Zapisz kopię); see docs/android.md → Troubleshooting.');
    if (/INSTALL_FAILED_VERSION_DOWNGRADE/.test(out)) die(out + '\n\nThe phone has a newer version. Build again (the version number comes from the clock).');
    if (/INSTALL_FAILED_USER_RESTRICTED|INSTALL_CANCELED_BY_USER/.test(out)) die(out + '\n\nThe phone refused the install: allow it on the phone (Developer options → "Install via USB" on some phones) and try again.');
    die('Install failed:\n' + out);
  }
  console.log('Installed. Starting the app …');
  run(['shell', 'am', 'start', '-n', PKG + '/.MainActivity']);
}

const args = process.argv.slice(2);
if (args.includes('--key')) makeKey();
else {
  const p = args.includes('--install') ? phone(sdkHome()) : null;
  buildApk(args.includes('--inspect'));
  if (p) install(p);
}
