package com.quizmela.hindi;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.*;
import java.util.Locale;

/** Shows the Hindi app from files inside the APK and lends it the phone's own voice. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.local";
    private static final String LIVE = "https://quizmela-pzy4.onrender.com";
    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ready;
    private String[] waiting;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // no lambdas in this file: the dex tool turns them into calls Android does not have
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                ready = status == TextToSpeech.SUCCESS;
                if (ready && waiting != null) say(waiting[0], waiting[1], Float.parseFloat(waiting[2]));
            }
        });
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Voice(), "HindiAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath().substring(1);
                try {
                    String type = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "application/javascript"
                            : path.endsWith(".css") ? "text/css" : path.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
                    return new WebResourceResponse(type, "utf-8", getAssets().open(path));
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
                }
            }

            // links that leave the app open the live website in the phone's browser
            // newer than the SDK jar we compile against, so no @Override; Android 7+ still calls it
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost()) && "/index.html".equals(u.getPath())) return false;
                String to = HOST.equals(u.getHost()) ? LIVE + u.getPath() : u.toString();
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(to))); } catch (Exception ignored) { }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private void say(String text, String lang, float rate) {
        tts.setLanguage(Locale.forLanguageTag(lang));
        tts.setSpeechRate(rate);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hindi");
    }

    private class Voice {
        @JavascriptInterface
        public void speak(String text, String lang, float rate) {
            if (ready) say(text, lang, rate);
            else waiting = new String[] {text, lang, String.valueOf(rate)};
        }

        @JavascriptInterface
        public void stop() { if (ready) tts.stop(); }

        /** Until the voice engine has started we don't know, so don't warn yet. */
        @JavascriptInterface
        public boolean hasHindi() { return !ready || tts.isLanguageAvailable(Locale.forLanguageTag("hi-IN")) >= TextToSpeech.LANG_AVAILABLE; }
    }

    @Override
    public void onBackPressed() { moveTaskToBack(true); }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); if (ready) tts.stop(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onDestroy() { tts.shutdown(); web.destroy(); super.onDestroy(); }
}
