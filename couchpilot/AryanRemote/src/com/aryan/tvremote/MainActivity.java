package com.aryan.tvremote;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Shows the shared web interface and gives it the things a page cannot do: UDP, speech and casting. */
public final class MainActivity extends Activity {
    private static final int PORT = 10030, REQUEST_VOICE = 1;

    private final ExecutorService sender = Executors.newSingleThreadExecutor();
    private DatagramSocket replies, out;
    private FrameLayout root;
    private WebView web;
    private boolean stopped;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(0, insets.getSystemWindowInsetTop(), 0, insets.getSystemWindowInsetBottom());
            return insets;
        });
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new WebViewClient() {
            // Only the bundled page may run here, because it can reach the bridge.
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
        });
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void post(String message) { runOnUiThread(() -> handle(message)); }
        }, "AndroidBridge");
        root.addView(web);
        setContentView(root);
        openSockets();
        web.loadUrl("file:///android_asset/index.html");
    }

    private void openSockets() {
        try {
            out = new DatagramSocket();
            out.setBroadcast(true);
        } catch (IOException e) {
            toast("No network. Check Wi-Fi.");
        }
        bindReplies();
    }

    /** The TV replies to port 10030 only. Retried on resume, in case the other app has been stopped. */
    private void bindReplies() {
        try {
            replies = new DatagramSocket(null);
            replies.setReuseAddress(true);
            replies.bind(new InetSocketAddress(PORT));
        } catch (IOException e) {
            replies = null; // another remote app holds the port; commands still go out
            return;
        }
        final DatagramSocket socket = replies;
        Thread receiver = new Thread(() -> {
            byte[] buffer = new byte[65535];
            while (!socket.isClosed()) {
                try {
                    DatagramPacket p = new DatagramPacket(buffer, buffer.length);
                    socket.receive(p);
                    emit("udp", "data", new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8),
                            "from", p.getAddress().getHostAddress());
                } catch (IOException ignored) {
                    // closed on exit
                }
            }
        });
        receiver.setDaemon(true);
        receiver.start();
    }

    private void handle(String text) {
        try {
            JSONObject m = new JSONObject(text);
            String type = m.getString("type");
            if (type.equals("ready")) {
                emit("port", "ok", replies != null);
                emit("resume");
            } else if (type.equals("send")) {
                byte[] data = m.getString("data").getBytes(StandardCharsets.UTF_8);
                sender.execute(() -> {
                    try {
                        out.send(new DatagramPacket(data, data.length, InetAddress.getByName("255.255.255.255"), PORT));
                    } catch (IOException | NullPointerException e) {
                        runOnUiThread(() -> toast("Could not send. Check Wi-Fi."));
                    }
                });
            } else if (type.equals("probe")) {
                String ip = m.getString("ip");
                sender.execute(() -> {
                    try (DatagramSocket probe = new DatagramSocket()) {
                        probe.connect(InetAddress.getByName(ip), PORT);
                        emit("phoneIp", "ip", probe.getLocalAddress().getHostAddress());
                    } catch (IOException e) {
                        runOnUiThread(() -> toast("No route to the TV. Check Wi-Fi."));
                    }
                });
            } else if (type.equals("otherapp")) {
                otherApp();
            } else if (type.equals("speak")) {
                speak();
            } else if (type.equals("cast")) {
                cast();
            } else if (type.equals("theme")) {
                theme(m.getBoolean("dark"));
            }
        } catch (JSONException e) {
            toast("Internal message error");
        }
    }

    /** Calls window.onNative in the page with {type, key: value, ...}. Safe from any thread. */
    private void emit(String type, Object... pairs) {
        try {
            JSONObject o = new JSONObject().put("type", type);
            for (int i = 0; i < pairs.length; i += 2) o.put((String) pairs[i], pairs[i + 1]);
            String script = "window.onNative && window.onNative(" + o + ")";
            web.post(() -> web.evaluateJavascript(script, null));
        } catch (JSONException ignored) {
            // keys and values here are always valid
        }
    }

    private void otherApp() {
        try {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:com.android.vs.wireless.remote")));
        } catch (ActivityNotFoundException e) {
            toast("Force stop WirelessRemote in your phone's app settings");
        }
    }

    private void speak() {
        try {
            startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM), REQUEST_VOICE);
        } catch (ActivityNotFoundException e) {
            toast("No speech recognition on this phone");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        if (request != REQUEST_VOICE || result != RESULT_OK || data == null) return;
        List<String> words = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (words != null && !words.isEmpty()) emit("speech", "text", words.get(0));
    }

    private void cast() {
        try {
            startActivity(new Intent(Settings.ACTION_CAST_SETTINGS));
        } catch (ActivityNotFoundException e) {
            toast("Use Smart View or Screen Cast in your quick settings");
        }
    }

    private void theme(boolean dark) {
        int color = dark ? 0xFF0B0B0E : 0xFFF4F4F7;
        root.setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0
                : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    @Override protected void onStart() {
        super.onStart();
        if (stopped) {
            if (replies == null) bindReplies();
            emit("port", "ok", replies != null);
            emit("resume");
        }
        stopped = false;
    }

    @Override protected void onStop() {
        stopped = true;
        emit("pause");
        super.onStop();
    }

    @Override protected void onDestroy() {
        if (replies != null) replies.close();
        if (out != null) out.close();
        sender.shutdown();
        super.onDestroy();
    }
}
