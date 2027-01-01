package com.aryan.tvremote;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.Patterns;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class MainActivity extends Activity implements TvLink.Listener {
    private static final int BG = 0xFF0B0C10, TEXT = 0xFFEDEEF3, DIM = 0xFFC3C6DA,
            OFF = 0xFF8D90A8;
    private static final int REQUEST_VOICE = 1;

    private final Map<String, String> devices = new LinkedHashMap<>();
    private final List<String[]> apps = new ArrayList<>();
    private SharedPreferences prefs;
    private TvLink link;
    private TextView title, status, padTab, touchTab, typeTab;
    private View dpad, touchpad, typePanel, controls;
    private EditText message;
    private EditText input;
    private String typed = "";
    private boolean mouseOn;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("remote", MODE_PRIVATE);
        setContentView(buildScreen());
    }

    @Override protected void onStart() {
        super.onStart();
        devices.clear();
        link = new TvLink(this);
        link.broadcast = prefs.getBoolean("broadcast", false);
        link.open();
        String ip = prefs.getString("ip", null);
        if (ip != null) connect(prefs.getString("name", "TV"), ip);
        link.discover();
    }

    @Override protected void onStop() {
        setMouse(false);
        link.close();
        super.onStop();
    }

    // ---- layout ----

    private View buildScreen() {
        LinearLayout root = column();
        root.setBackground(new Glass.Backdrop());
        root.setPadding(dp(20), dp(12), dp(20), dp(16));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(dp(20), dp(12) + insets.getSystemWindowInsetTop(), dp(20), dp(16) + insets.getSystemWindowInsetBottom());
            return insets;
        });

        LinearLayout header = column();
        header.setPadding(dp(18), dp(12), dp(18), dp(12));
        header.setBackground(Glass.pane(dp(20), dp(1)));
        title = label("Choose a TV", 18, TEXT);
        status = label("Tap to search", 12, DIM);
        header.addView(title);
        header.addView(status);
        header.setOnClickListener(v -> chooseDevice());
        root.addView(header, wide(0));

        LinearLayout tabs = new LinearLayout(this);
        tabs.setPadding(dp(4), dp(4), dp(4), dp(4));
        tabs.setBackground(Glass.pane(dp(22), dp(1)));
        padTab = tab("Buttons", () -> showTouchpad(false));
        touchTab = tab("Touchpad", () -> showTouchpad(true));
        typeTab = tab("Type", this::showType);
        tabs.addView(padTab, new LinearLayout.LayoutParams(0, dp(36), 1));
        tabs.addView(touchTab, new LinearLayout.LayoutParams(0, dp(36), 1));
        tabs.addView(typeTab, new LinearLayout.LayoutParams(0, dp(36), 1));
        root.addView(tabs, wide(14));

        FrameLayout stage = new FrameLayout(this);
        dpad = new DPadView(this, this::key);
        touchpad = buildTouchpad();
        stage.addView(dpad);
        stage.addView(touchpad);
        typePanel = buildTypePanel();
        stage.addView(typePanel);
        LinearLayout.LayoutParams fill = new LinearLayout.LayoutParams(-1, 0, 1);
        fill.topMargin = dp(12);
        root.addView(stage, fill);

        LinearLayout rows = column();
        controls = rows;
        root.addView(rows, wide(0));

        rows.addView(row(
                button(R.drawable.ic_back, "Back", () -> key(Protocol.BACK)),
                button(R.drawable.ic_home, "Home", () -> key(Protocol.HOME)),
                button(R.drawable.ic_menu, "Menu", () -> key(Protocol.MENU)),
                button(R.drawable.ic_source, "Source", () -> key(Protocol.SOURCE))), wide(12));

        LinearLayout volume = row(
                repeating(text("\u2212", "Volume down"), () -> key(Protocol.VOL_DOWN)),
                button(R.drawable.ic_mute, "Mute", () -> key(Protocol.MUTE)),
                repeating(text("+", "Volume up"), () -> key(Protocol.VOL_UP)));
        rows.addView(volume, wide(10));

        TextView youtube = text("\u25b6  YouTube", "Open YouTube");
        youtube.setTextSize(15);
        youtube.setTextColor(0xFFFF5A5F);
        youtube.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            openYouTube();
        });
        rows.addView(row(
                youtube,
                button(R.drawable.ic_keyboard, "Keyboard", this::keyboard),
                button(R.drawable.ic_apps, "Apps", this::showApps)), wide(10));

        input = new EditText(this);
        input.setHint("Type to the TV");
        input.setTextColor(TEXT);
        input.setHintTextColor(OFF);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        input.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        input.setVisibility(View.GONE);
        input.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void afterTextChanged(Editable s) {
                for (String command : Protocol.diff(typed, s.toString())) link.send(command);
                typed = s.toString();
            }
        });
        input.setOnEditorActionListener((v, action, event) -> {
            link.send(String.valueOf(Protocol.ENTER));
            typed = "";
            input.getText().clear();
            input.setVisibility(View.GONE);
            return false;
        });
        root.addView(input, wide(8));
        selectTab(0);
        return root;
    }

    private View buildTouchpad() {
        TextView pad = label("Slide to move the pointer\nTap to click", 13, OFF);
        pad.setGravity(Gravity.CENTER);
        pad.setBackground(Glass.pane(dp(28), dp(1)));
        final float[] last = new float[2], start = new float[2];
        final int slop = ViewConfiguration.get(this).getScaledTouchSlop();
        final boolean[] moved = new boolean[1];
        pad.setOnTouchListener((v, e) -> {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    start[0] = last[0] = e.getX();
                    start[1] = last[1] = e.getY();
                    moved[0] = false;
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (Math.hypot(e.getX() - start[0], e.getY() - start[1]) > slop) moved[0] = true;
                    int dx = (int) (e.getX() - last[0]), dy = (int) (e.getY() - last[1]);
                    if (moved[0] && (dx != 0 || dy != 0)) {
                        link.send(Protocol.mouseMove(Math.max(-99, Math.min(99, dx)), Math.max(-99, Math.min(99, dy))));
                        last[0] += dx;
                        last[1] += dy;
                    }
                    break;
                case MotionEvent.ACTION_UP:
                    if (!moved[0]) {
                        v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
                        link.send(Protocol.mouseClick());
                    }
                    break;
                default:
                    break;
            }
            return true;
        });
        return pad;
    }

    private View buildTypePanel() {
        LinearLayout panel = column();
        message = new EditText(this);
        message.setHint("Type or speak, then send it to the TV");
        message.setTextColor(TEXT);
        message.setHintTextColor(OFF);
        message.setTextSize(18);
        message.setGravity(Gravity.TOP | Gravity.START);
        message.setPadding(dp(18), dp(16), dp(18), dp(16));
        message.setBackground(Glass.pane(dp(24), dp(1)));
        message.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        panel.addView(message, new LinearLayout.LayoutParams(-1, 0, 1));

        TextView search = action("Search on TV", () -> {
            String s = message.getText().toString().trim();
            if (!s.isEmpty()) send(Protocol.search(s), "Search sent");
        });
        search.setBackground(Glass.accent(dp(20)));
        search.setTextColor(BG);
        TextView type = action("Type into TV box", () -> {
            String s = message.getText().toString();
            for (int i = 0; i < s.length(); i++) link.send(Protocol.type(s.charAt(i)));
            if (!s.isEmpty()) toast("Text sent");
        });
        panel.addView(row(search, type), wide(10));
        panel.addView(row(
                button(R.drawable.ic_mic, "Speak", this::voice),
                action("\u232b", () -> key(Protocol.DEL)),
                action("Enter", () -> key(Protocol.ENTER)),
                action("Clear", () -> message.getText().clear())), wide(10));
        return panel;
    }

    private TextView action(String s, Runnable run) {
        TextView t = text(s, s);
        t.setTextSize(15);
        t.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            run.run();
        });
        return t;
    }

    private void send(String command, String note) {
        link.send(command);
        toast(note);
    }

    private void selectTab(int selected) {
        TextView[] tabs = {padTab, touchTab, typeTab};
        View[] pages = {dpad, touchpad, typePanel};
        for (int i = 0; i < tabs.length; i++) {
            pages[i].setVisibility(i == selected ? View.VISIBLE : View.INVISIBLE);
            tabs[i].setBackground(i == selected ? Glass.accent(dp(18)) : null);
            tabs[i].setTextColor(i == selected ? BG : DIM);
        }
        // The Type page needs the room that the on-screen keyboard leaves.
        controls.setVisibility(selected == 2 ? View.GONE : View.VISIBLE);
        if (selected == 2) input.setVisibility(View.GONE);
        else getSystemService(InputMethodManager.class).hideSoftInputFromWindow(message.getWindowToken(), 0);
    }

    private void showTouchpad(boolean on) {
        selectTab(on ? 1 : 0);
        setMouse(on);
    }

    private void showType() {
        setMouse(false);
        selectTab(2);
    }

    private void setMouse(boolean on) {
        if (on != mouseOn) link.send(Protocol.mouseMode(on));
        mouseOn = on;
    }

    private void openYouTube() {
        String pkg = "com.google.android.youtube.tv"; // used until the TV has sent its app list
        for (String[] app : apps) {
            if (app[0].toLowerCase(Locale.ROOT).contains("youtube")) {
                pkg = app[1];
                break;
            }
        }
        send(Protocol.openApp(pkg), "Opening YouTube");
    }

    // ---- actions ----

    private void key(int code) { link.send(String.valueOf(code)); }

    private void connect(String name, String ip) {
        prefs.edit().putString("ip", ip).putString("name", name).apply();
        apps.clear();
        link.connect(ip, Build.BRAND + " " + Build.MODEL);
        title.setText(name);
        status.setText(ip + "  \u00b7  waiting for the TV");
    }

    private void chooseDevice() {
        link.discover();
        status.setText("Searching\u2026");
        title.postDelayed(() -> {
            if (isFinishing()) return;
            List<String> ips = new ArrayList<>(devices.keySet());
            List<String> rows = new ArrayList<>();
            for (String ip : ips) rows.add(devices.get(ip) + "  (" + ip + ")");
            rows.add("Enter the IP address\u2026");
            rows.add(link.broadcast ? "Send to this TV only" : "Buttons not working? Send as broadcast");
            String saved = prefs.getString("ip", null);
            status.setText(saved == null ? "Tap to search" : saved);
            new AlertDialog.Builder(this).setTitle("Choose a TV")
                    .setItems(rows.toArray(new String[0]), (d, i) -> {
                        if (i < ips.size()) connect(devices.get(ips.get(i)), ips.get(i));
                        else if (i == ips.size()) enterIp();
                        else {
                            link.broadcast = !link.broadcast;
                            prefs.edit().putBoolean("broadcast", link.broadcast).apply();
                        }
                    }).show();
        }, 1200);
    }

    private void enterIp() {
        EditText field = new EditText(this);
        field.setHint("192.168.0.104");
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        field.setText(prefs.getString("ip", ""));
        new AlertDialog.Builder(this).setTitle("TV IP address").setView(field)
                .setPositiveButton("Connect", (d, w) -> {
                    String ip = field.getText().toString().trim();
                    if (Patterns.IP_ADDRESS.matcher(ip).matches()) connect("TV", ip);
                    else toast("That is not an IP address");
                })
                .setNegativeButton("Cancel", null).show();
    }

    private void keyboard() {
        input.setVisibility(View.VISIBLE);
        input.requestFocus();
        input.post(() -> getSystemService(InputMethodManager.class).showSoftInput(input, 0));
    }

    private void voice() {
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
        if (words == null || words.isEmpty()) return;
        String text = words.get(0);
        message.setText(text); // shown for checking before it is sent
        message.setSelection(message.length());
    }

    private void showApps() {
        if (apps.isEmpty()) {
            String ip = prefs.getString("ip", null);
            if (ip == null) {
                chooseDevice();
                return;
            }
            link.connect(ip, Build.BRAND + " " + Build.MODEL);
            toast("Asking the TV for its apps\u2026 tap again in a moment");
            return;
        }
        String[] names = new String[apps.size()];
        for (int i = 0; i < names.length; i++) names[i] = apps.get(i)[0];
        new AlertDialog.Builder(this).setTitle("Open on TV")
                .setItems(names, (d, i) -> link.send(Protocol.openApp(apps.get(i)[1]))).show();
    }

    // ---- TV replies (background thread) ----

    @Override public void onDevice(String name, String ip) {
        runOnUiThread(() -> {
            devices.put(ip, name);
            if (ip.equals(prefs.getString("ip", null))) {
                title.setText(name);
                status.setText(ip + "  \u00b7  found");
                prefs.edit().putString("name", name).apply();
            }
        });
    }

    @Override public void onApps(String json) {
        List<String[]> parsed = new ArrayList<>();
        try {
            JSONArray array = new JSONArray(json);
            for (int i = 0; i < array.length(); i++) {
                JSONObject app = array.optJSONObject(i);
                if (app == null) continue;
                String name = app.optString("name"), pkg = app.optString("pkg");
                if (!name.isEmpty() && !pkg.isEmpty()) parsed.add(new String[]{name, pkg});
            }
        } catch (JSONException e) {
            onError("The TV sent an app list that could not be read");
            return;
        }
        runOnUiThread(() -> {
            apps.clear();
            apps.addAll(parsed);
            status.setText(prefs.getString("ip", "") + "  \u00b7  connected, " + parsed.size() + " apps");
        });
    }

    @Override public void onError(String message) {
        runOnUiThread(() -> status.setText(message));
    }

    // ---- view helpers ----

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    private LinearLayout column() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private LinearLayout.LayoutParams wide(int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(top);
        return p;
    }

    private LinearLayout row(View... views) {
        LinearLayout row = new LinearLayout(this);
        for (int i = 0; i < views.length; i++) {
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, dp(58), 1);
            if (i > 0) p.leftMargin = dp(10);
            row.addView(views[i], p);
        }
        return row;
    }

    private TextView label(String s, int size, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        return t;
    }

    private TextView tab(String s, Runnable action) {
        TextView t = label(s, 14, DIM);
        t.setGravity(Gravity.CENTER);
        t.setOnClickListener(v -> action.run());
        return t;
    }

    private TextView text(String s, String description) {
        TextView t = label(s, 26, TEXT);
        t.setGravity(Gravity.CENTER);
        t.setContentDescription(description);
        t.setBackground(Glass.pane(dp(20), dp(1)));
        return t;
    }

    private View button(int icon, String description, Runnable action) {
        ImageButton b = new ImageButton(this);
        b.setImageResource(icon);
        b.setContentDescription(description);
        b.setBackground(Glass.pane(dp(20), dp(1)));
        b.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            action.run();
        });
        return b;
    }

    private View repeating(View view, Runnable action) {
        Runnable repeat = new Runnable() {
            @Override public void run() {
                action.run();
                view.postDelayed(this, 160);
            }
        };
        view.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                v.setPressed(true);
                v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
                action.run();
                v.postDelayed(repeat, 420);
            } else if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                v.setPressed(false);
                v.removeCallbacks(repeat);
            }
            return true;
        });
        view.setOnClickListener(v -> action.run()); // for accessibility services
        return view;
    }
}
