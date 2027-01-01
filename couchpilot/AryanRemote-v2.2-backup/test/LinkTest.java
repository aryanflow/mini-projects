package com.aryan.tvremote;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** Runs the real Protocol and TvLink against a fake TV on 127.0.0.2. */
public final class LinkTest {
    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
        System.out.println("ok  " + what);
    }

    public static void main(String[] args) throws Exception {
        check(Protocol.type('a').equals("29") && Protocol.type('z').equals("54") && Protocol.type('0').equals("7"), "key codes");
        check(Protocol.type('A').equals("key=editText;A"), "capital sent as text");
        check(Protocol.diff("ab", "ac").equals(Arrays.asList("67", "31")), "edit becomes delete then type");
        String[] d = Protocol.parseDevice("AryanTV IP*: 192.168.0.104");
        check(d != null && d[0].equals("AryanTV") && d[1].equals("192.168.0.104"), "discovery reply");
        check(Protocol.parseDevice("tv status=disonline&AryanTV   IP*: 192.168.0.104") == null, "status notice is not a TV");
        check(Protocol.parseApps("10.0.0.8&ap*s=[{},]", "10.0.0.8").equals("[{},]"), "TV app list format");
        check(Protocol.parseApps("10.0.0.9&apps=[]", "10.0.0.8") == null, "app list for another phone ignored");

        DatagramSocket tv = new DatagramSocket(Protocol.PORT, InetAddress.getByName("127.0.0.2"));
        tv.setSoTimeout(3000);
        final String[] apps = new String[1];
        TvLink link = new TvLink(new TvLink.Listener() {
            public void onDevice(String name, String ip) { }
            public void onApps(String json) { synchronized (apps) { apps[0] = json; apps.notifyAll(); } }
            public void onError(String message) { System.out.println("error: " + message); }
        });
        check(link.open(), "reply port opened");
        link.broadcast = false;
        link.connect("127.0.0.2", "Test Phone");
        DatagramPacket in = new DatagramPacket(new byte[2048], 2048);
        tv.receive(in);
        String hello = new String(in.getData(), 0, in.getLength(), StandardCharsets.UTF_8);
        String phone = hello.substring(0, hello.indexOf('&'));
        check(hello.endsWith("&TVIP=127.0.0.2&Test Phone"), "connect message: " + hello);
        byte[] reply = (phone + "&apps=[{\"name\":\"YouTube\",\"pkg\":\"yt\"}]").getBytes(StandardCharsets.UTF_8);
        tv.send(new DatagramPacket(reply, reply.length, in.getAddress(), Protocol.PORT));
        synchronized (apps) { if (apps[0] == null) apps.wait(3000); }
        check(apps[0] != null && apps[0].contains("YouTube"), "app list received");
        link.send(String.valueOf(Protocol.HOME));
        in = new DatagramPacket(new byte[2048], 2048);
        tv.receive(in);
        check(new String(in.getData(), 0, in.getLength()).equals(phone + "&3"), "Home key sent");
        link.close();
        tv.close();
    }
}
