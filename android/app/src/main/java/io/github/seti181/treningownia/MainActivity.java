package io.github.seti181.treningownia;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.OpenableColumns;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Treningownia na Androida: ta sama strona co na GitHub Pages, ładowana z plików w APK (assets/www),
 * i to, czego WebView sam nie umie: głos (polski syntezator Androida), zapis kopii przez okno „Zapisz jako”,
 * ekran włączony w treningu, wibracje, kolor pasków telefonu i przycisk Wstecz. Opis: docs/android.md.
 * Strona woła window.TreningowniaAndroid (Bridge), odpowiedzi idą do window.__appNative (src/trainer.js).
 */
public class MainActivity extends Activity {
    // Adres strony w WebView. Od niego zależy localStorage, czyli wszystkie dane w aplikacji: NIGDY go nie zmieniaj.
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";
    static final String TAG = "Treningownia";
    static final int LIGHT = 0xFFF2F3F1, DARK = 0xFF0B0C0E; // tło strony (page.css: --bg)
    static final int REQ_OPEN = 1, REQ_SAVE = 2;
    static final int MAX_FILE = 20 << 20; // plik kopii do wczytania: najwyżej 20 MB

    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private TextToSpeech tts;
    private volatile boolean voiceOk;
    private boolean dark, night;
    private ValueCallback<Uri[]> pick;   // wybór pliku kopii (Wczytaj kopię)
    private String saveName, saveText;   // kopia czekająca na okno „Zapisz jako”
    // Odpowiedzi do strony, zanim ta się wczyta: czekają na Bridge.ready (tylko w wątku main). Tak bywa po starcie od nowa,
    // gdy Android zamknął aplikację przy otwartym oknie plików (mało pamięci; na Xiaomi często).
    private final List<String> waiting = new ArrayList<>();
    private boolean pageReady;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setVolumeControlStream(AudioManager.STREAM_MUSIC); // przyciski głośności: dźwięk treningu
        night = dark = phoneDark();
        root = new FrameLayout(this);
        setContentView(root);
        edgeToEdge();
        paintBars();
        // Podgląd strony przez kabel (chrome://inspect na komputerze) czyta i zmienia wszystkie dane, więc tylko w wersji
        // zbudowanej z --inspect (npm run android:install -- --inspect); zwykła wersja ma go wyłączony.
        WebView.setWebContentsDebuggingEnabled(BuildConfig.INSPECT);
        makeWeb();
        tts = new TextToSpeech(this, this::ttsReady);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
    }

    private void makeWeb() {
        pageReady = false; // nowa strona: odpowiedzi czekają, aż zgłosi gotowość
        web = new WebView(this);
        web.setBackgroundColor(dark ? DARK : LIGHT);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // localStorage: tu są wszystkie dane
        // Tekst w rozmiarach strony, jak w Chrome. Domyślnie WebView mnoży go przez rozmiar czcionki telefonu
        // (Ustawienia → Wyświetlacz → Rozmiar czcionki; przy 1,33 tekst 16 px miał 21 px i aplikacja była większa niż strona).
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setSupportZoom(true);       // przybliżanie dwoma palcami, jak w Chrome
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        web.addJavascriptInterface(new Bridge(web), "TreningowniaAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        web.loadUrl(HOME);
    }

    // ---------- paski telefonu ----------
    // Android 11+: aplikacja sama zostawia miejsce na paski i klawiaturę (odstępy w root), kolor pod paskami daje paintBars.
    // Starsze: system trzyma stronę między paskami i zmniejsza ją przy klawiaturze (adjustResize).
    @SuppressWarnings("deprecation")
    private void edgeToEdge() {
        if (Build.VERSION.SDK_INT < 30) return;
        Window w = getWindow();
        w.setDecorFitsSystemWindows(false);
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        w.setNavigationBarContrastEnforced(false);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets ime = in.getInsets(WindowInsets.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return WindowInsets.CONSUMED;
        });
    }

    @SuppressWarnings("deprecation")
    private void paintBars() {
        int bg = dark ? DARK : LIGHT;
        root.setBackgroundColor(bg);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(dark ? 0 : light, light);
        } else {
            w.setStatusBarColor(bg);
            w.setNavigationBarColor(bg);
            View d = w.getDecorView();
            int f = d.getSystemUiVisibility(), light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(dark ? f & ~light : f | light);
        }
    }

    private boolean phoneDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        // tryb ciemny przełączony przy otwartej aplikacji: strona zostaje (trening trwa), motyw „jak w telefonie” dostaje znać
        boolean n = phoneDark();
        if (n != night) { night = n; js("night", n ? "true" : "false"); }
    }

    // ---------- przycisk Wstecz ----------
    // Najpierw strona (okno awansu, odtwarzacz, podstrona, inna zakładka); gdy nie ma czego cofnąć, aplikacja idzie w tło.
    private void back() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("(function(){try{return !!(window.__appNative&&window.__appNative.back())}catch(e){return false}})()",
            r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() { back(); } // Android 12 i starsze

    // ---------- cykl życia ----------
    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause(); // strona dostaje visibilitychange, jak w Chrome
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.shutdown(); tts = null; }
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    // Odpowiedź do strony: window.__appNative.<fn>(args). fn to stała z tego pliku, args gotowy JSON (true/false/null, JSONObject.quote).
    // Póki strona się wczytuje, odpowiedź czeka w kolejce (wysyła ją Bridge.ready).
    private void js(String fn, String args) {
        String code = "window.__appNative&&window.__appNative." + fn + "&&window.__appNative." + fn + "(" + args + ")";
        main.post(() -> {
            if (pageReady && web != null) web.evaluateJavascript(code, null);
            else waiting.add(code);
        });
    }

    private String version() {
        try {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            return p.versionName == null ? "" : p.versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "";
        }
    }

    // ---------- głos ----------
    // Syntezator gotowy: polski głos, najlepiej działający bez sieci (jak localService w przeglądarce).
    private void ttsReady(int status) {
        boolean ok = false;
        TextToSpeech t = tts;
        if (status == TextToSpeech.SUCCESS && t != null) {
            Voice best = null;
            try {
                Set<Voice> vs = t.getVoices();
                if (vs != null) for (Voice v : vs) {
                    if (v.getLocale() == null || !"pl".equals(v.getLocale().getLanguage())) continue;
                    Set<String> f = v.getFeatures();
                    if (f != null && f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    if (best == null || better(v, best)) best = v;
                }
            } catch (RuntimeException e) {
                best = null;
            }
            if (best != null) ok = t.setVoice(best) == TextToSpeech.SUCCESS;
            if (!ok) ok = t.setLanguage(Locale.forLanguageTag("pl-PL")) >= TextToSpeech.LANG_AVAILABLE;
        }
        voiceOk = ok;
        js("voice", ok ? "true" : "false");
    }

    private static boolean better(Voice a, Voice b) {
        if (a.isNetworkConnectionRequired() != b.isNetworkConnectionRequired()) return !a.isNetworkConnectionRequired();
        return a.getQuality() > b.getQuality();
    }

    // ---------- wibracje ----------
    // "260" albo "90,70,90": wibracja, przerwa, wibracja… (jak navigator.vibrate)
    void vibrate(String pattern) {
        if (pattern == null || pattern.isEmpty() || pattern.length() > 200) return;
        String[] p = pattern.split(",");
        long[] t = new long[p.length + 1]; // przebieg zaczyna od przerwy 0 ms
        try {
            for (int i = 0; i < p.length; i++) t[i + 1] = Math.max(0, Math.min(5000, Long.parseLong(p[i].trim())));
        } catch (NumberFormatException e) {
            return;
        }
        Vibrator v;
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager m = getSystemService(VibratorManager.class);
            v = m == null ? null : m.getDefaultVibrator();
        } else {
            v = getSystemService(Vibrator.class);
        }
        if (v == null || !v.hasVibrator()) return;
        try {
            v.vibrate(VibrationEffect.createWaveform(t, -1));
        } catch (RuntimeException e) {
            Log.w(TAG, "wibracja", e);
        }
    }

    // ---------- kopia zapasowa ----------
    // Zapisz kopię: systemowe okno „Zapisz jako” (Pobrane, Dysk Google…), potem zapis i odpowiedź do strony.
    // Android może zamknąć aplikację, gdy to okno jest otwarte (mało pamięci); po powrocie zaczyna od nowa, bez pól tej klasy.
    // Dlatego kopia czeka też w pliku (pendingSave), poza kopią Androida na Dysku Google (getNoBackupFilesDir).
    private File pendingSave() {
        return new File(getNoBackupFilesDir(), "kopia-do-zapisu.json");
    }

    private void saveFile(String name, String text) {
        if (text == null) return;
        saveName = name == null || name.isEmpty() ? "treningownia-kopia.json" : name;
        saveText = text;
        try {
            JSONObject o = new JSONObject().put("name", saveName).put("text", text);
            Files.write(pendingSave().toPath(), o.toString().getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            Log.w(TAG, "kopia w pliku", e); // bez pliku zapis też działa, póki Android nie zamknie aplikacji
        }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, saveName);
        try {
            startActivityForResult(i, REQ_SAVE);
        } catch (ActivityNotFoundException e) {
            saveText = null;
            pendingSave().delete();
            js("saved", "false," + JSONObject.quote(saveName));
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        Uri uri = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == REQ_OPEN) {
            ValueCallback<Uri[]> cb = pick;
            pick = null;
            if (cb != null) cb.onReceiveValue(uri == null ? null : new Uri[] { uri });
            else if (uri != null) readPicked(uri); // aplikacja zaczęła od nowa: WebView już nie czeka na plik
        } else if (req == REQ_SAVE) {
            String text = saveText, name = saveName;
            saveText = null;
            saveName = null;
            if (text == null) { // aplikacja zaczęła od nowa: kopia z pliku
                try {
                    JSONObject o = new JSONObject(new String(Files.readAllBytes(pendingSave().toPath()), StandardCharsets.UTF_8));
                    text = o.getString("text");
                    name = o.optString("name", "");
                } catch (Exception e) {
                    Log.w(TAG, "kopia z pliku", e);
                }
            }
            pendingSave().delete();
            if (name == null) name = "";
            if (uri == null) js("saved", "null," + JSONObject.quote(name));            // okno zamknięte bez zapisu
            else if (text == null) js("saved", "false," + JSONObject.quote(name));     // kopii już nie ma: strona powie, że się nie udało
            else writeFile(uri, text, name);
        } else {
            super.onActivityResult(req, res, data);
        }
    }

    // Zapis poza wątkiem main: plik na Dysku Google może się chwilę zapisywać.
    private void writeFile(Uri uri, String text, String name) {
        new Thread(() -> {
            boolean ok;
            try (OutputStream o = getContentResolver().openOutputStream(uri, "w")) {
                if (o == null) throw new IOException("brak strumienia");
                o.write(text.getBytes(StandardCharsets.UTF_8));
                ok = true;
            } catch (Exception e) { // także błąd przy zamykaniu pliku: wtedy kopia nie jest zapisana
                Log.w(TAG, "zapis kopii", e);
                ok = false;
            }
            js("saved", ok + "," + JSONObject.quote(nameOf(uri, name)));
        }, "zapis-kopii").start();
    }

    // Wczytaj kopię po starcie od nowa: plik czyta Android, treść idzie do strony (__appNative.opened), null gdy się nie da.
    private void readPicked(Uri uri) {
        new Thread(() -> {
            String text = null;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IOException("brak strumienia");
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[1 << 16];
                for (int n; (n = in.read(buf)) != -1; ) {
                    b.write(buf, 0, n);
                    if (b.size() > MAX_FILE) throw new IOException("plik za duży");
                }
                text = new String(b.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception e) {
                Log.w(TAG, "odczyt kopii", e);
            }
            js("opened", text == null ? "null" : JSONObject.quote(text));
        }, "odczyt-kopii").start();
    }

    // Nazwa zapisanego pliku (można ją zmienić w oknie zapisu).
    private String nameOf(Uri uri, String fallback) {
        try (Cursor c = getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) {
                String n = c.getString(0);
                if (n != null && !n.isEmpty()) return n;
            }
        } catch (Exception e) {
            Log.w(TAG, "nazwa pliku", e);
        }
        return fallback == null ? "" : fallback;
    }

    // ---------- pliki strony ----------
    // Pliki z APK (assets/www) pod https://appassets.androidplatform.net/: prawdziwy adres https, więc localStorage i CSP działają jak na stronie.
    private WebResourceResponse asset(Uri u) {
        if (!"https".equals(u.getScheme()) || !HOST.equals(u.getHost())) return null; // obce adresy: zwykła sieć, ogranicza je CSP strony
        String p = u.getPath();
        if (p == null || p.isEmpty() || "/".equals(p)) p = "/index.html";
        if (p.contains("..")) return missing();
        try {
            InputStream in = getAssets().open("www" + p);
            String type = typeOf(p);
            return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, in);
        } catch (IOException e) {
            return missing();
        }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String typeOf(String p) {
        switch (p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "woff2": return "font/woff2";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            return asset(r.getUrl());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
            if ("https".equals(scheme) && HOST.equals(u.getHost())) return false;
            // Inny adres https lub http (plan rehabilitacji, linki) otwiera się poza aplikacją, strona zostaje.
            // Inne schematy (file:, content:, intent:, javascript: …) nigdzie nie idą: file:// zamknąłby aplikację błędem.
            if (!"https".equals(scheme) && !"http".equals(scheme)) {
                Log.w(TAG, "link pominięty, schemat: " + scheme);
                return true;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException e) {
                Log.w(TAG, "brak aplikacji do linku");
            } catch (RuntimeException e) { // na przykład SecurityException: link nie zamyka aplikacji
                Log.w(TAG, "link nie otwarty", e);
            }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // proces strony padł (np. brak pamięci): nowy WebView i strona od nowa; dane są w localStorage
            if (v == web) {
                root.removeView(web);
                web.destroy();
                web = null;
                makeWeb();
            }
            return true;
        }
    }

    final class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
            // Wczytaj kopię: systemowy wybór pliku; każdy typ, bo kopie z Chrome czy z Dysku różnie się opisują (treść sprawdza strona)
            if (pick != null) pick.onReceiveValue(null);
            pick = cb;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try {
                startActivityForResult(i, REQ_OPEN);
                return true;
            } catch (ActivityNotFoundException e) {
                pick = null;
                return false;
            }
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            Log.d(TAG, m.messageLevel() + " " + m.message() + " @" + m.lineNumber()); // adb logcat -s Treningownia
            return true;
        }
    }

    /** window.TreningowniaAndroid na stronie. Wołany z wątku JavaBridge: okno i inne aktywności tylko przez main. */
    final class Bridge {
        private final WebView owner; // WebView tego mostu (po padnięciu strony powstaje nowy, z nowym mostem)

        Bridge(WebView w) {
            owner = w;
        }

        // Strona gotowa (window.__appNative już jest): dostaje odpowiedzi, które czekały.
        @JavascriptInterface
        public void ready() {
            main.post(() -> {
                if (owner != web || web == null) return;
                pageReady = true;
                for (String c : waiting) web.evaluateJavascript(c, null);
                waiting.clear();
            });
        }

        @JavascriptInterface
        public String info() {
            try {
                JSONObject o = new JSONObject();
                o.put("version", version());
                o.put("android", Build.VERSION.RELEASE);
                o.put("sdk", Build.VERSION.SDK_INT);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public boolean voice() {
            return voiceOk;
        }

        @JavascriptInterface
        public void speak(String text, double rate) {
            TextToSpeech t = tts;
            if (!voiceOk || t == null || text == null || text.isEmpty()) return;
            t.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));
            t.speak(text.length() > 1000 ? text.substring(0, 1000) : text, TextToSpeech.QUEUE_FLUSH, null, "treningownia");
        }

        @JavascriptInterface
        public void hush() {
            TextToSpeech t = tts;
            if (t != null) t.stop();
        }

        @JavascriptInterface
        public void vibrate(String pattern) {
            MainActivity.this.vibrate(pattern);
        }

        @JavascriptInterface
        public void awake(boolean on) {
            main.post(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void bars(boolean d) {
            main.post(() -> { dark = d; paintBars(); });
        }

        @JavascriptInterface
        public void save(String name, String text) {
            main.post(() -> saveFile(name, text));
        }
    }
}
