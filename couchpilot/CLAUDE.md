# TV project (Celebration / Felivision "AryanTV")

Read this before doing anything with the TV.

## The TV
- IP `192.168.0.104`, Wi-Fi MAC `6C:22:1A:12:4D:35`, PC is `192.168.0.102` (IPs can change).
- PiscesOS, reports Android 12, 2 GB RAM, 16 GB storage, MT9255L / MT5862.
- **No ADB.** No Developer options found on any screen; a full TCP scan found no open ports.
- Only control channel: the vendor remote service on **UDP 10030** (no authentication).

## Doing things on the TV
Run from this folder. Close the remote apps and web server on the PC first (they share port 10030).

    python tv.py status
    python tv.py apps
    python tv.py open youtube
    python tv.py key home          # up down left right ok back home menu input volup voldown mute power delete enter
    python tv.py key down 3
    python tv.py type "hello"
    python tv.py search "interstellar"

- The TV does not confirm key presses, and you cannot see its screen. Say what was *sent*, and ask the user what they see (or for a photo).
- It sometimes ignores several messages in a row. Retry before concluding it is off.

## Safety rules
- Never press keys blindly inside Settings: it contains factory reset. Ask for a photo before each step.
- No factory reset, firmware flashing or recovery/bootloader changes without explicit approval.
- Do not uninstall or disable system apps, or the stock launcher.
- `key power` is untested and may need the physical remote to undo. Ask first.
- No factory/service menu codes. No DRM or certification bypass.

## Protocol
Commands are UDP broadcasts to port 10030, sent from any port; the TV replies to port 10030.
1. `POSTIP` -> `AryanTV   IP*: 192.168.0.104`
2. `<myIp>&TVIP=<tvIp>&<name>` -> `<myIp>&ap*s=[{"name","pkg"},...,]` (note the trailing comma). Only answered after step 1.
3. `<myIp>&<command>`: an Android key code, `key=listopen;<pkg>`, `key=editText;<char>`, `key=search=<text>`,
   `mousemode=true|false`, `key=mouseaction;<dx>=<dy>`, `key=clickmouse`, `1001` (input source)
4. `<myIp>&i will disconnect`

## Apps in AryanRemote/
| App | Build | Output |
|---|---|---|
| Android | `./build.sh` | `TvRemote.apk` (keep `remote.keystore`; updates must be signed with it) |
| Windows | `windows/build.sh` | `windows/dist/TvRemote.exe` (needs the files beside it) |
| Web | `web/build-exe.sh` | `web/dist/TvRemoteWeb.exe`, serves port 8765, no PIN by the user's choice |

- Shared interface: `ui/App.jsx`, `ui/protocol.js`; design source `aryantv-remote (1).jsx`.
- Bump `versionCode` in `AndroidManifest.xml` for each Android change.
- Build from Git Bash. Android SDK: `%LOCALAPPDATA%\Android\Sdk`. adb is installed but unusable with this TV.
- Port 8080 on this PC belongs to another program.

## Open items
- Netflix "Can't Connect" and JioHotstar security error (check TV date/time first, then try another network).
- Lightweight launcher: might be installable via Aptoide TV or FileBrowser; never remove the stock one.
