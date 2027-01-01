package com.aryan.tvremote;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Wire format of the TV's UDP remote service, as read from the stock WirelessRemote app. No Android imports. */
final class Protocol {
    static final int PORT = 10030;
    static final String DISCOVER = "POSTIP";
    static final String BYE = "i will disconnect";

    static final int UP = 19, DOWN = 20, LEFT = 21, RIGHT = 22, OK = 23, BACK = 4, HOME = 3, MENU = 82,
            VOL_UP = 24, VOL_DOWN = 25, MUTE = 164, DEL = 67, ENTER = 66, SPACE = 62, SOURCE = 1001;

    static String wrap(String phoneIp, String command) { return phoneIp + "&" + command; }
    static String connect(String tvIp, String phone) { return "TVIP=" + tvIp + "&" + phone; }
    static String mouseMode(boolean on) { return "mousemode=" + on; }
    static String mouseMove(int dx, int dy) { return "key=mouseaction;" + dx + "=" + dy; }
    static String mouseClick() { return "key=clickmouse"; }
    static String openApp(String pkg) { return "key=listopen;" + pkg; }
    static String search(String text) { return "key=search=" + text; }

    /** Lower-case letters, digits and space are key codes; everything else is sent as literal text. */
    static String type(char c) {
        if (c >= 'a' && c <= 'z') return String.valueOf(29 + c - 'a');
        if (c >= '0' && c <= '9') return String.valueOf(7 + c - '0');
        if (c == ' ') return String.valueOf(SPACE);
        if (c == '\n') return String.valueOf(ENTER);
        return "key=editText;" + c;
    }

    /** Discovery reply "NAME IP*: 1.2.3.4" gives {name, ip}; anything else gives null. */
    static String[] parseDevice(String message) {
        if (message.startsWith("tv status")) return null; // sent once the TV is taken by a phone
        Matcher m = Pattern.compile("^(.*?)\\s*IP\\*:\\s*(\\d{1,3}(?:\\.\\d{1,3}){3})").matcher(message);
        return m.find() ? new String[]{m.group(1).trim(), m.group(2)} : null;
    }

    /** App list reply "[phoneIp&]apps=[{name,pkg},...]" gives the JSON, or null if it is not for this phone. */
    static String parseApps(String message, String phoneIp) {
        int at = message.indexOf("apps=");
        if (at < 0) at = message.indexOf("ap*s=");
        if (at < 0) return null;
        int amp = message.indexOf('&');
        if (amp >= 0 && amp < at && !message.substring(0, amp).equals(phoneIp)) return null;
        return message.substring(at + 5);
    }

    /** What a changed text field means for the TV: deletes first, then the new characters. */
    static List<String> diff(String before, String after) {
        int same = 0;
        while (same < before.length() && same < after.length() && before.charAt(same) == after.charAt(same)) same++;
        List<String> out = new ArrayList<>();
        for (int i = same; i < before.length(); i++) out.add(String.valueOf(DEL));
        for (int i = same; i < after.length(); i++) out.add(type(after.charAt(i)));
        return out;
    }
}
