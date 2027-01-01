package com.aryan.tvremote;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.text.InputType;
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
    private static final int REQUEST_VOICE = 1;

    private final Map<String, String> devices = new LinkedHashMap<>();
    private final List<String[]> apps = new ArrayList<>();
    private SharedPreferences prefs;
    private TvLink link;
    private TextView title, status;
    private final View[] pages = new View[3];
    private final TextView[] nav = new TextView[4];
    private View dot;
    private EditText message;
    private Theme theme;
    private boolean mouseOn, listening;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("remote", MODE_PRIVATE);
        int mode = prefs.getInt("theme", 0); // 0 follows the phone, 1 light, 2 dark
        boolean systemDark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        theme = new Theme(mode == 2 || (mode == 0 && systemDark), getResources().getDisplayMetrics().density);
        setTheme(theme.dark ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        getWindow().setStatusBarColor(theme.bg);
        getWindow().setNavigationBarColor(theme.bg);
        setContentView(buildScreen());
        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        getWindow().getDecorView().setSystemUiVisibility(theme.dark ? 0 : light);
    }

    @Override protected void onStart() {
        super.onStart();
        devices.clear();
        link = new TvLink(this);
        link.broadcast = !prefs.getBoolean("direct", false);
        listening = link.open();
        apps.clear();
        String ip = prefs.getString("ip", null);
        if (ip != null) connect(prefs.getString("name", "TV"), ip);
        else link.discover();
    }

    @Override protected void onStop() {
        setMouse(false);
        link.close();
        super.onStop();
    }

    // ---- layout ----

    private View buildScreen() {
        LinearLayout root = column();
        root.setBackground(theme.backdrop());
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(dp(20), dp(8) + insets.getSystemWindowInsetTop(), dp(20), dp(8) + insets.getSystemWindowInsetBottom());
            return insets;
        });

        LinearLayout header = new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        dot = new View(this);
        setDot(false);
        header.addView(dot, new LinearLayout.LayoutParams(dp(10), dp(10)));
        LinearLayout names = column();
        names.setPadding(dp(12), dp(6), dp(12), dp(6));
        title = label("Choose a TV", 22, theme.text);
        title.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        status = label("Tap to search", 13, theme.dim);
        names.addView(title);
        names.addView(status);
        names.setOnClickListener(v -> chooseDevice());
        header.addView(names, new LinearLayout.LayoutParams(0, -2, 1));
        LinearLayout.LayoutParams castSize = new LinearLayout.LayoutParams(dp(48), dp(48));
        castSize.rightMargin = dp(8);
        header.addView(iconButton(R.drawable.ic_cast, "Screen cast", this::cast), castSize);
        header.addView(iconButton(R.drawable.ic_theme, "Change theme", this::changeTheme), new LinearLayout.LayoutParams(dp(48), dp(48)));
        root.addView(header, wide(4));

        FrameLayout stage = new FrameLayout(this);
        pages[0] = buildRemotePage();
        pages[1] = buildTouchPage();
        pages[2] = buildTypePage();
        for (View page : pages) stage.addView(page);
        LinearLayout.LayoutParams fill = new LinearLayout.LayoutParams(-1, 0, 1);
        fill.topMargin = dp(12);
        root.addView(stage, fill);

        LinearLayout bar = new LinearLayout(this);
        bar.setPadding(dp(6), dp(6), dp(6), dp(6));
        bar.setBackground(theme.surface(30));
        bar.setElevation(dp(theme.dark ? 0 : 3));
        String[] names4 = {"Remote", "Touchpad", "Type", "Apps"};
        int[] icons = {R.drawable.ic_remote, R.drawable.ic_touch, R.drawable.ic_keyboard, R.drawable.ic_apps};
        for (int i = 0; i < 4; i++) {
            final int page = i;
            nav[i] = tile(icons[i], names4[i], () -> {
                if (page == 3) showApps();
                else showPage(page);
            });
            bar.addView(nav[i], new LinearLayout.LayoutParams(0, dp(54), 1));
        }
        root.addView(bar, wide(14));
        selectTab(0);
        return root;
    }

    private View buildRemotePage() {
        LinearLayout page = column();
        page.addView(row(48,
                app("YouTube", 0xFFFF3B45, "youtube", "com.google.android.youtube.tv"),
                app("Netflix", 0xFFE50914, "netflix", "com.netflix.ninja"),
                app("Prime", 0xFF1AA7E8, "prime", "com.amazon.amazonvideo.livingroom"),
                app("Hotstar", 0xFF2E7BF6, "hotstar", "in.startv.hotstar")), wide(0));

        LinearLayout.LayoutParams fill = new LinearLayout.LayoutParams(-1, 0, 1);
        fill.topMargin = dp(8);
        fill.bottomMargin = dp(8);
        page.addView(new DPadView(this, theme, this::key), fill);

        page.addView(row(64,
                control(R.drawable.ic_back, "Back", () -> key(Protocol.BACK)),
                control(R.drawable.ic_home, "Home", () -> key(Protocol.HOME)),
                control(R.drawable.ic_menu, "Menu", () -> key(Protocol.MENU)),
                control(R.drawable.ic_source, "Input", () -> key(Protocol.SOURCE))), wide(0));

        LinearLayout volume = new LinearLayout(this);
        volume.setBackground(theme.surface(30));
        volume.setElevation(dp(theme.dark ? 0 : 2));
        TextView down = plain("\u2212", 28, "Volume down"), up = plain("+", 28, "Volume up");
        TextView mute = plain("Mute", 14, "Mute");
        mute.setTextColor(theme.dim);
        mute.setOnClickListener(v -> tap(v, () -> key(Protocol.MUTE)));
        volume.addView(repeating(down, () -> key(Protocol.VOL_DOWN)), new LinearLayout.LayoutParams(0, -1, 1));
        volume.addView(mute, new LinearLayout.LayoutParams(0, -1, 1));
        volume.addView(repeating(up, () -> key(Protocol.VOL_UP)), new LinearLayout.LayoutParams(0, -1, 1));
        LinearLayout.LayoutParams v = new LinearLayout.LayoutParams(-1, dp(60));
        v.topMargin = dp(10);
        page.addView(volume, v);
        return page;
    }

    private View buildTouchPage() {
        LinearLayout page = column();
        page.addView(buildTouchpad(), new LinearLayout.LayoutParams(-1, 0, 1));
        page.addView(row(64,
                control(R.drawable.ic_back, "Back", () -> key(Protocol.BACK)),
                control(R.drawable.ic_home, "Home", () -> key(Protocol.HOME))), wide(10));
        return page;
    }

    private View buildTouchpad() {
        TextView pad = label("Slide to move the pointer\nTap to click", 15, theme.dim);
        pad.setGravity(Gravity.CENTER);
        pad.setBackground(theme.surface(32));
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

    private View buildTypePage() {
        LinearLayout page = column();
        message = new EditText(this);
        message.setHint("What do you want to watch?");
        message.setTextColor(theme.text);
        message.setHintTextColor(theme.dim);
        message.setTextSize(22);
        message.setGravity(Gravity.TOP | Gravity.START);
        message.setPadding(dp(22), dp(22), dp(22), dp(22));
        message.setBackground(theme.surface(28));
        message.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        page.addView(message, new LinearLayout.LayoutParams(-1, 0, 1));

        page.addView(row(56,
                control(R.drawable.ic_mic, "Speak", this::voice),
                words("Delete", () -> key(Protocol.DEL)),
                words("Enter", () -> key(Protocol.ENTER)),
                words("Clear", () -> message.getText().clear())), wide(10));

        TextView type = words("Type on TV", () -> {
            String s = message.getText().toString();
            for (int i = 0; i < s.length(); i++) link.send(Protocol.type(s.charAt(i)));
            if (!s.isEmpty()) toast("Text sent");
        });
        TextView search = words("Search", () -> {
            String s = message.getText().toString().trim();
            if (s.isEmpty()) return;
            link.send(Protocol.search(s));
            toast("Search sent");
        });
        search.setBackground(theme.accent(20));
        search.setTextColor(0xFFFFFFFF);
        page.addView(row(56, type, search), wide(10));
        return page;
    }

    private void selectTab(int selected) {
        for (int i = 0; i < pages.length; i++) pages[i].setVisibility(i == selected ? View.VISIBLE : View.INVISIBLE);
        for (int i = 0; i < nav.length; i++) {
            boolean on = i == selected;
            nav[i].setBackground(on ? theme.accent(24) : null);
            tint(nav[i], on ? 0xFFFFFFFF : theme.dim);
        }
        if (selected != 2) getSystemService(InputMethodManager.class).hideSoftInputFromWindow(message.getWindowToken(), 0);
    }

    private void showPage(int page) {
        setMouse(page == 1);
        selectTab(page);
    }

    private void setMouse(boolean on) {
        if (on != mouseOn) link.send(Protocol.mouseMode(on));
        mouseOn = on;
    }

    private void openApp(String word, String fallback, String shown) {
        String pkg = fallback; // used until the TV has sent its app list
        // The TV lists phone and TV builds under one name (two "Netflix"), so the known TV package wins.
        boolean exact = false;
        for (String[] a : apps) exact |= a[1].equals(fallback);
        for (String[] a : apps) {
            if (exact) break;
            String name = a[0].toLowerCase(Locale.ROOT);
            if (name.contains(word) || (word.equals("hotstar") && name.contains("disney"))) {
                pkg = a[1];
                break;
            }
        }
        link.send(Protocol.openApp(pkg));
        toast("Opening " + shown);
    }

    /** Mirroring is done by the phone and the TV; this opens both ends. */
    private void cast() {
        String receiver = null;
        for (String[] a : apps) {
            String name = a[0].toLowerCase(Locale.ROOT);
            if (name.matches(".*(miracast|mirror|screen ?(cast|share)|wireless display|e-?share).*")) {
                receiver = a[1];
                break;
            }
        }
        if (receiver != null) link.send(Protocol.openApp(receiver));
        toast(receiver != null ? "Now pick your TV on the phone" : "Open Miracast or Screen Share on the TV, then pick it here");
        try {
            startActivity(new Intent(Settings.ACTION_CAST_SETTINGS));
        } catch (ActivityNotFoundException e) {
            toast("Use Smart View, Screen Cast or Wireless display in your phone's quick settings");
        }
    }

    private void changeTheme() {
        int next = (prefs.getInt("theme", 0) + 1) % 3;
        prefs.edit().putInt("theme", next).apply();
        toast(new String[]{"Theme follows your phone", "Light theme", "Dark theme"}[next]);
        recreate();
    }

    // ---- actions ----

    private void key(int code) { link.send(String.valueOf(code)); }

    private static final String BLOCKED = "Another remote app is blocking replies. Force stop WirelessRemote.";

    private void connect(String name, String ip) {
        prefs.edit().putString("ip", ip).putString("name", name).apply();
        apps.clear();
        title.setText(name);
        status.setText(listening ? ip + "  \u00b7  looking for the TV" : BLOCKED);
        setDot(false);
        link.target(ip);
        link.discover();
        TvLink current = link;
        // Connect even if no reply arrives, so the buttons still work.
        title.postDelayed(() -> {
            if (current == link && apps.isEmpty()) hello(ip);
        }, 1500);
    }

    private void hello(String ip) { link.connect(ip, Build.BRAND + " " + Build.MODEL); }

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
            status.setText(!listening ? BLOCKED : saved == null ? "Tap to search" : saved);
            new AlertDialog.Builder(this).setTitle("Choose a TV")
                    .setItems(rows.toArray(new String[0]), (d, i) -> {
                        if (i < ips.size()) connect(devices.get(ips.get(i)), ips.get(i));
                        else if (i == ips.size()) enterIp();
                        else {
                            link.broadcast = !link.broadcast;
                            prefs.edit().putBoolean("direct", !link.broadcast).apply();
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
            connect(prefs.getString("name", "TV"), ip);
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
            String saved = prefs.getString("ip", null);
            if (saved == null) {
                connect(name, ip);
            } else if (ip.equals(saved)) {
                title.setText(name);
                prefs.edit().putString("name", name).apply();
                if (apps.isEmpty()) {
                    status.setText(ip + "  \u00b7  found");
                    setDot(true);
                    hello(ip);
                }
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
            setDot(true);
            status.setText(prefs.getString("ip", "") + "  \u00b7  connected, " + parsed.size() + " apps");
        });
    }

    @Override public void onError(String message) {
        runOnUiThread(() -> status.setText(message));
    }

    // ---- view helpers ----

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    private void setDot(boolean seen) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(seen ? 0xFF2FBF71 : 0xFFF2A93B); // green only once the TV has replied
        dot.setBackground(g);
    }

    private void tap(View v, Runnable action) {
        v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
        action.run();
    }

    private void tint(TextView t, int color) {
        t.setTextColor(color);
        t.setCompoundDrawableTintList(ColorStateList.valueOf(color));
    }

    /** Icon above a short label. */
    private TextView tile(int icon, String name, Runnable action) {
        TextView t = label(name, 12, theme.dim);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(7), 0, 0);
        t.setCompoundDrawablesWithIntrinsicBounds(0, icon, 0, 0);
        tint(t, theme.dim);
        t.setOnClickListener(v -> tap(v, action));
        return t;
    }

    private TextView control(int icon, String name, Runnable action) {
        TextView t = tile(icon, name, action);
        t.setBackground(theme.surface(20));
        t.setElevation(dp(theme.dark ? 0 : 2));
        tint(t, theme.text);
        return t;
    }

    private TextView plain(String s, int size, String description) {
        TextView t = label(s, size, theme.text);
        t.setGravity(Gravity.CENTER);
        t.setContentDescription(description);
        t.setBackground(theme.clear(30));
        return t;
    }

    private TextView words(String s, Runnable action) {
        TextView t = label(s, 15, theme.text);
        t.setGravity(Gravity.CENTER);
        t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        t.setBackground(theme.surface(20));
        t.setOnClickListener(v -> tap(v, action));
        return t;
    }

    private TextView app(String shown, int brand, String word, String fallback) {
        TextView t = words(shown, () -> openApp(word, fallback, shown));
        t.setTextSize(14);
        t.setTextColor(brand);
        t.setElevation(dp(theme.dark ? 0 : 2));
        return t;
    }

    private ImageButton iconButton(int icon, String description, Runnable action) {
        ImageButton b = new ImageButton(this);
        b.setImageResource(icon);
        b.setImageTintList(ColorStateList.valueOf(theme.text));
        b.setContentDescription(description);
        b.setBackground(theme.surface(24));
        b.setOnClickListener(v -> tap(v, action));
        return b;
    }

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

    private LinearLayout row(int height, View... views) {
        LinearLayout row = new LinearLayout(this);
        row.setClipToPadding(false);
        for (int i = 0; i < views.length; i++) {
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, dp(height), 1);
            if (i > 0) p.leftMargin = dp(8);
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
