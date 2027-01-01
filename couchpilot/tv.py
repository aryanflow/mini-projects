#!/usr/bin/env python3
"""Control the TV from the command line over its UDP remote service (port 10030).

  python tv.py status                 is the TV answering?
  python tv.py apps                   list installed apps
  python tv.py open netflix           open an app by name or package
  python tv.py key home               press a button (key up 3 presses it three times)
  python tv.py type "hello"           type into the selected text field
  python tv.py search "interstellar"  send a search
"""
import json, os, re, socket, sys, time

TV = os.environ.get("TV_IP", "192.168.0.104")
PORT = 10030
KEYS = {"up": 19, "down": 20, "left": 21, "right": 22, "ok": 23, "back": 4, "home": 3, "menu": 82, "input": 1001,
        "volup": 24, "voldown": 25, "mute": 164, "power": 26, "delete": 67, "enter": 66}


class Tv:
    def __enter__(self):
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.connect((TV, PORT))
        self.me = probe.getsockname()[0]
        probe.close()
        self.rx = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            self.rx.bind((self.me, PORT))
        except OSError:
            sys.exit("Port 10030 is busy: close the TV Remote app or web remote on this PC first.")
        self.rx.settimeout(0.3)
        self.tx = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.tx.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        self.tx.bind((self.me, 0))  # broadcasts must leave from the adapter that faces the TV
        self.connected = False
        return self

    def __exit__(self, *exc):
        if self.connected:
            self.send("i will disconnect")

    def raw(self, text):
        self.tx.sendto(text.encode(), ("255.255.255.255", PORT))

    def send(self, command):
        self.raw(f"{self.me}&{command}")
        time.sleep(0.25)

    def wait(self, wanted, seconds):
        end = time.time() + seconds
        while time.time() < end:
            try:
                data, address = self.rx.recvfrom(65535)
            except (socket.timeout, ConnectionResetError):
                continue
            text = data.decode("utf-8", "replace")
            if address[0] == TV and wanted in text:
                return text
        return None

    def connect(self, tries=10):
        """Returns the app list, or None. The TV often ignores a few messages, so retry."""
        for _ in range(tries):
            self.raw("POSTIP")
            self.wait("IP*:", 1.0)
            self.send(f"TVIP={TV}&Command line")
            reply = self.wait("ap*s=", 2.0)
            if reply:
                self.connected = True
                text = reply.split("ap*s=", 1)[1]
                return [a for a in json.loads(re.sub(r",\s*\]\s*$", "]", text)) if a]
        return None


def main(argv):
    if not argv or argv[0] not in ("status", "apps", "open", "key", "type", "search"):
        sys.exit(__doc__)
    action, args = argv[0], argv[1:]
    if action == "key" and (not args or args[0] not in KEYS):
        sys.exit("Keys: " + ", ".join(KEYS))
    if action in ("open", "type", "search") and not args:
        sys.exit(__doc__)
    with Tv() as tv:
        apps = tv.connect()
        if apps is None:
            sys.exit(f"The TV at {TV} did not answer. Is it on and on this Wi-Fi?")
        if action == "status":
            print(f"Connected to {TV} ({len(apps)} apps)")
        elif action == "apps":
            for a in apps:
                print(f"{a['name']:20} {a['pkg']}")
        elif action == "open":
            want = " ".join(args).lower()
            found = [a for a in apps if want == a["pkg"].lower() or want in a["name"].lower()]
            # Two apps are called Netflix; the .ninja build is the TV one.
            found.sort(key=lambda a: a["pkg"] != "com.netflix.ninja")
            pkg = found[0]["pkg"] if found else (args[0] if "." in args[0] else None)
            if not pkg:
                sys.exit(f"No app matches '{want}'. Run: python tv.py apps")
            tv.send(f"key=listopen;{pkg}")
            print("Sent: open", pkg)
        elif action == "key":
            for _ in range(int(args[1]) if len(args) > 1 else 1):
                tv.send(str(KEYS[args[0]]))
            print("Sent:", " ".join(args))
        elif action == "type":
            for c in " ".join(args):
                if "a" <= c <= "z":
                    tv.send(str(29 + ord(c) - ord("a")))
                elif "0" <= c <= "9":
                    tv.send(str(7 + int(c)))
                else:
                    tv.send("62" if c == " " else f"key=editText;{c}")
            print("Sent text")
        else:
            tv.send("key=search=" + " ".join(args))
            print("Sent search")


if __name__ == "__main__":
    main(sys.argv[1:])
