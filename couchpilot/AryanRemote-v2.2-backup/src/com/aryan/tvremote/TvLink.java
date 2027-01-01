package com.aryan.tvremote;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Sends commands in order on one thread and listens for TV replies on another. No Android imports. */
final class TvLink {
    interface Listener {
        void onDevice(String name, String ip);
        void onApps(String json);
        void onError(String message);
    }

    private final ExecutorService sender = Executors.newSingleThreadExecutor();
    private final Listener listener;
    private DatagramSocket socket, out; // replies arrive on socket; commands leave from out, as the stock app does
    private volatile String tvIp;
    private volatile String phoneIp = "";
    volatile boolean broadcast = true;

    TvLink(Listener listener) { this.listener = listener; }

    /** False when another app holds the reply port. Commands can still be sent then. */
    boolean open() {
        try {
            out = new DatagramSocket();
            out.setBroadcast(true);
        } catch (IOException e) {
            listener.onError("No network. Check Wi-Fi.");
            return false;
        }
        try {
            DatagramSocket s = new DatagramSocket(null);
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(Protocol.PORT));
            socket = s;
        } catch (IOException e) {
            return false;
        }
        final DatagramSocket s = socket;
        Thread receiver = new Thread(() -> {
            byte[] buffer = new byte[65535];
            while (!s.isClosed()) {
                try {
                    DatagramPacket p = new DatagramPacket(buffer, buffer.length);
                    s.receive(p);
                    String message = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    String from = p.getAddress().getHostAddress();
                    String[] device = Protocol.parseDevice(message);
                    if (device != null) listener.onDevice(device[0], device[1]);
                    else if (from.equals(tvIp)) {
                        String apps = Protocol.parseApps(message, phoneIp);
                        if (apps != null) listener.onApps(apps);
                    }
                } catch (IOException e) {
                    if (!s.isClosed()) listener.onError(e.getMessage());
                }
            }
        });
        receiver.setDaemon(true);
        receiver.start();
        return true;
    }

    /** The TV only answers a connect that follows a discovery, so call this first. */
    void discover() {
        if (sender.isShutdown()) return;
        sender.execute(() -> {
            if (tvIp != null) transmit(Protocol.wrap(phoneIp, Protocol.BYE), broadcast ? "255.255.255.255" : tvIp);
            transmit(Protocol.DISCOVER, "255.255.255.255");
        });
    }

    void target(String ip) {
        tvIp = ip;
        if (sender.isShutdown()) return;
        sender.execute(() -> {
            try (DatagramSocket probe = new DatagramSocket()) {
                probe.connect(InetAddress.getByName(ip), Protocol.PORT);
                phoneIp = probe.getLocalAddress().getHostAddress();
            } catch (IOException e) {
                listener.onError("No route to the TV. Check Wi-Fi.");
            }
        });
    }

    void connect(String ip, String phoneName) {
        target(ip);
        send(Protocol.connect(ip, phoneName));
    }

    void send(String command) {
        if (sender.isShutdown()) return; // a held button can fire after close
        sender.execute(() -> {
            String ip = tvIp;
            if (ip == null) return;
            transmit(Protocol.wrap(phoneIp, command), broadcast ? "255.255.255.255" : ip);
        });
    }

    private void transmit(String text, String host) {
        if (out == null) return;
        try {
            byte[] data = text.getBytes(StandardCharsets.UTF_8);
            out.send(new DatagramPacket(data, data.length, InetAddress.getByName(host), Protocol.PORT));
        } catch (IOException e) {
            listener.onError("Send failed. Check Wi-Fi.");
        }
    }

    void close() {
        send(Protocol.BYE);
        sender.execute(() -> {
            if (socket != null) socket.close();
            if (out != null) out.close();
        });
        sender.shutdown();
    }
}
