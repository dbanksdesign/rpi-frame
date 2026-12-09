# Hardware acceptance checklist

Everything that could be tested off-device has been (unit tests, installer dry runs, containers).
This list covers what only a real Raspberry Pi 5, a real LCD, a router, a phone and two Tailscale
accounts can prove. Run it on a **spare** Pi before giving a frame away. The facts it relies on
are in `pi/README.md` and the scripts it names.

## How to use this checklist

- Use a **spare Pi 5, a spare SD card and the LCD** (or a similar one). **Never run it on the
  frame in daily use.** Several steps are destructive: re-flashing, deleting WiFi profiles,
  `echo c > /proc/sysrq-trigger`, wiping Tailscale. Those are marked **SPARE PI ONLY**.
- Allow about half a day of hands-on work, plus a 24 h soak and a 3-day soak (section 9).
- Sections are in risk order: if section 1 fails, stop and fix it. Nothing later is meaningful.
- Each step is a checkbox. Write the observed value next to it when it is a number. A step that
  says "verify" is one where the exact command or output could not be confirmed off-device.
- Needed: an SSH key pair (the owner key, `~/owner.pub`), a phone (iPhone and Android if you can),
  a laptop, a keyboard for the Pi, an Ethernet cable (used to keep a session when WiFi is
  removed; unplug it whenever a step needs the setup screen, because a cable counts as online),
  two Tailscale accounts (the "brother" tailnet and the owner's), the router's admin
  page, and the repo cloned on the Pi.
- In this document `<user>` is the login user who ran the installer, `<tag>` a release such as
  `v0.1.0`, and `slateframe` the default hostname.

## Contents

1. [Overlay filesystem and data partition](#1-overlay-filesystem-and-data-partition)
2. [Kiosk, Node and sharp](#2-kiosk-node-and-sharp)
3. [Tailscale and remote access](#3-tailscale-and-remote-access)
4. [WiFi setup hotspot](#4-wifi-setup-hotspot)
5. [Admin page on port 80](#5-admin-page-on-port-80)
6. [WiFi loss behaviour](#6-wifi-loss-behaviour)
7. [Updates and rollback](#7-updates-and-rollback)
8. [Power cuts and the watchdog](#8-power-cuts-and-the-watchdog)
9. [Power supply, soak and memory](#9-power-supply-soak-and-memory)
10. [End-user run-through](#10-end-user-run-through)
11. [Handoff](#11-handoff)
12. [Record results](#12-record-results)

---

## 1. Overlay filesystem and data partition

Why first: with the overlay on, `/` lives in RAM. If `/data` or the WiFi/Tailscale bind mounts are
also in RAM, everything is lost at the next power cut. The installer sets
`overlayroot=tmpfs:recurse=0` for this; it was checked against the scripts, never on a device.

### 1.1 Prepare the card (SPARE CARD ONLY)

- [ ] Flash Raspberry Pi OS **64-bit with desktop, trixie** with Raspberry Pi Imager. In Imager
  set a user and your WiFi. Do not enable SSH there.
- [ ] **Before the first boot**: take the card out and put it back in, open `cmdline.txt` on the
  `bootfs` volume, delete the word `resize` (one long line; change nothing else), save, eject
  (`pi/README.md`, "One-time manual step"). Do not create any partition: the installer's
  grow-root and create-partition paths are what gets tested.
- [ ] Boot. On the Pi, `lsblk` shows the root partition at about 5 GiB, `df -h /` shows it
  nearly full, and `sudo sfdisk -F /dev/mmcblk0` shows the rest of the card unallocated after
  it. `cat /proc/cmdline` has no `resize`. No `FRAMEDATA` partition yet.
- [ ] Note what Imager left, for 1.2: `ls /etc/netplan` (expect `90-NM-*.yaml` files),
  `nmcli -f NAME,FILENAME connection show` (WiFi loaded from `/run/NetworkManager/...netplan-*`),
  `ls /boot/firmware/{user-data,network-config,meta-data}`.

### 1.2 Install

- [ ] Get a release to install from. Section 7.1 publishes `v0.1.0`; use that tag. For the offline
  path, on another machine run `gh release download <tag> -R phthalo-dev/slate-frame -D ~/rel/<tag>`
  and copy `~/rel` to the Pi.
- [ ] From the **LAN**, not over Tailscale:
  `curl -fsSLO https://github.com/phthalo-dev/slate-frame/releases/download/<tag>/bootstrap.sh`
  (and `bootstrap.sh.sha256`; `sha256sum -c bootstrap.sh.sha256` says OK). To test an unreleased
  branch instead, `git clone https://github.com/phthalo-dev/slate-frame && cd slate-frame` on that
  branch and use `./pi/install.sh` (without `--tag` unless you pass `--release-dir`) wherever
  this checklist says `bash bootstrap.sh`, and `./pi/` wherever it says `/usr/local/lib/slate-frame/installer/current/pi/`.
- [ ] `bash bootstrap.sh --owner-key ~/owner.pub --name slateframe --dry-run` prints "verified
  sha256 ...", then 14 steps, and changes nothing (`/usr/local/lib/slate-frame/installer` does
  not exist yet).
- [ ] `bash bootstrap.sh --owner-key ~/owner.pub --name slateframe --release-dir ~/rel` (or
  without `--release-dir` to download the app too) runs to the end.
  `ls -l /usr/local/lib/slate-frame/installer` shows `current -> <tag>` and a root-owned `<tag>/`.
  The last lines print the handoff command as `sudo /usr/local/lib/slate-frame/installer/current/pi/prepare-handoff.sh ...`. Step 2 first prints "growing the root partition ... from ~5000 MiB to 16384
  MiB" and "ok: root filesystem is now ... MiB", then "creating a partition on ...", and the
  card still works afterwards (`df -h /` shows about 16 GiB). Step 3's apt run has room.
  Step 13 ends with "the server passed its health check". The last line says to reboot; the
  installer never reboots by itself.
- [ ] No `WARNING` about a kept WiFi or Tailscale file. If there is one, delete that file by hand.
- [ ] Step 6 printed "netplan profile netplan-wlan0-... -> /etc/NetworkManager/system-connections/..."
  and "ok: no netplan profiles left". The SSH session (over WiFi or Ethernet) did **not** drop.
  `ls /etc/netplan` is empty. `nmcli -f NAME,FILENAME connection show` lists the WiFi with a
  file under `/etc/NetworkManager/system-connections` (that is `/data/system/NetworkManager`).
- [ ] Where do **new** profiles go? `sudo nmcli connection add type dummy ifname dummy9 con-name
  acceptance-probe autoconnect no`, then `nmcli -f NAME,FILENAME connection show acceptance-probe`:
  the file is under `/etc/NetworkManager/system-connections`, and `ls /etc/netplan` is still
  empty. `sudo nmcli connection delete acceptance-probe`. (If it lands in `/etc/netplan`, the
  setup page's WiFi and the Hotspot would not survive a reboot with the overlay on: stop and fix
  `migrate_netplan` first.)
- [ ] Step 10 printed **no** "another sshd setting overrides PasswordAuthentication" warning.
  `sudo sshd -T | grep -E '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin)'`
  says `no` for all three (Imager leaves `50-cloud-init.conf` with `PasswordAuthentication yes`;
  the installer's `00-slate-frame.conf` must sort before it). From the laptop,
  `ssh -o PubkeyAuthentication=no pi@slateframe.local` is refused without a password prompt.
- [ ] Step 12: `/etc/cloud/cloud-init.disabled` exists and
  `ls /boot/firmware/{user-data,network-config,meta-data}` finds none of them.
- [ ] `cat /etc/rpi/swap.conf.d/slate-frame.conf` says `Mechanism=zram`. After the reboot in 1.3,
  `swapon --show` lists only `/dev/zram0` (no loop device / `/var/swap`).
- [ ] `lsblk -f` shows an ext4 partition labelled `FRAMEDATA`.
- [ ] `ls -l /boot/firmware/cmdline.txt.slate-frame.orig` exists and `head -1` of it is the
  pre-overlay command line: no `overlayroot=` token, has `root=`, and otherwise the same as the
  first line of `/boot/firmware/cmdline.txt` without its `overlayroot=tmpfs:recurse=0` token. It
  is the installer's backup from before step 14 changed anything (before raspi-config adds its
  token); restoring it boots writable with the overlay off. A re-run leaves it alone (a backup
  with a token, from an earlier installer version, is cleaned and the old file kept as
  `cmdline.txt.slate-frame.orig.old`).
- [ ] Re-run the same command. It finishes again without errors, without growing root again and
  without a second partition (idempotent). Fail: `pi/install.sh`, functions
  `step_data_partition`, `grow_root`, `create_partition` and `migrate_netplan`.

### 1.3 Overlay and persistence

- [ ] `sudo reboot`, then log in over SSH: `ssh <user>@slateframe.local`.
- [ ] `cat /proc/cmdline` contains `overlayroot=tmpfs:recurse=0`, exactly once.
- [ ] `findmnt -no FSTYPE /` prints `overlay` (verify: it may print `overlayroot` on some images;
  what matters is that `/` is not the SD card's ext4 any more).
- [ ] `findmnt -no SOURCE,FSTYPE,OPTIONS /data` shows the `FRAMEDATA` partition (a
  `/dev/mmcblk0p3`-style device), `ext4`, options include `rw`. It is **not** `overlay`.
- [ ] `findmnt /etc/NetworkManager/system-connections` and `findmnt /var/lib/tailscale` show bind
  mounts whose source is under `/data/system/`.
- [ ] Persistence test, then reboot:
  ```
  echo ok | sudo tee /data/acceptance-test.txt
  echo ok | sudo tee /etc/NetworkManager/system-connections/acceptance-test.txt
  echo ok | sudo tee /etc/acceptance-root-test.txt
  sudo reboot
  ```
- [ ] After the reboot, `hostnamectl hostname` is still `slateframe` (cloud-init would have put
  Imager's name back) and `ls /etc/netplan` is still empty.
- [ ] After the reboot: `/data/acceptance-test.txt` and
  `/etc/NetworkManager/system-connections/acceptance-test.txt` **exist**. `/etc/acceptance-root-test.txt`
  **does not** (the root really is in RAM). Remove the first two with `sudo rm`.
- [ ] `systemctl --failed` is empty. `systemctl list-units --type=mount | grep -i fail` is empty.
- [ ] Round trip **with the installer, never the raspi-config menu** (its disable does not match
  the `recurse=0` token): `/usr/local/lib/slate-frame/installer/current/pi/install.sh --owner-key ~/owner.pub --writable`, `sudo reboot`:
  `/proc/cmdline` has no `overlayroot=` token and `echo x | sudo tee /etc/writable-test` still
  exists after another reboot. Remove it. Then re-run `/usr/local/lib/slate-frame/installer/current/pi/install.sh --owner-key ~/owner.pub`
  and `sudo reboot` to turn the overlay back on (README, "Maintaining a frame"): `/proc/cmdline`
  has `overlayroot=tmpfs:recurse=0` exactly once again. A normal run with the overlay on must
  **refuse** (preflight): confirm that message once.

> **If this fails:** `/data` shows `overlay` or the files vanish: `pi/install.sh`,
> `cmdline_overlay_enable` and `step_overlay`; `/boot/firmware/cmdline.txt` (first line);
> `raspi-config nonint enable_overlayfs` (verify what it wrote). To get the card writable again,
> use `/usr/local/lib/slate-frame/installer/current/pi/install.sh --owner-key ~/owner.pub --writable` and reboot. If you cannot log in, edit
> `/boot/firmware/cmdline.txt` on another machine and remove every `overlayroot=tmpfs...` token,
> or copy `cmdline.txt.slate-frame.orig` over it: that backup has no `overlayroot=` token, so the
> frame boots writable with the overlay off (check its first line has `root=` first).

### 1.4 Boot ordering after a power cut

Do this with the overlay on, WiFi saved and Tailscale logged in (section 3 first on a first pass;
come back here after it).

- [ ] Pull the plug (not `reboot`) three times, a minute apart, then let it boot.
- [ ] After each boot: the frame rejoins WiFi **without** showing the `SlateFrame-Setup` screen,
  `nmcli -t -f NAME,TYPE connection show` lists the saved WiFi, `tailscale status` shows it logged in
  and `systemctl --failed` is empty.
- [ ] `journalctl -b -u NetworkManager -u tailscaled --no-pager | head -60`: the bind-mounted
  directories appear before NetworkManager reads profiles and before tailscaled starts (no
  "state file not found" or "starting from scratch"). `systemd-analyze critical-chain
  NetworkManager.service` lists the bind mount units ahead of NetworkManager (verify).
- [ ] `date` is sane after boot (fake-hwclock restores from `/data/system`, drop-in
  `pi/templates/fake-hwclock-slate-frame.conf`).

> **If this fails:** `/etc/fstab` lines for the two bind mounts (they carry
> `x-systemd.before=NetworkManager.service` / `tailscaled.service`), `pi/install.sh`
> `step_persistence`, `journalctl -b -u data.mount`.

### 1.5 No-partition fallback (SPARE CARD, re-flash)

- [ ] Re-flash a card (or use a second spare) and boot it **with** `resize` left in `cmdline.txt`,
  so the card is expanded: no unallocated space and no `FRAMEDATA`.
  Run `bash bootstrap.sh --owner-key ~/owner.pub --release-dir ~/rel` (bootstrap.sh from section 1.2).
- [ ] Step 2 says "not growing the root partition: it is already ... MiB" (or "no unallocated
  space"). It installs, prints the manual partition steps (re-flash without `resize`, or shrink
  on another machine), and `/data` is a plain directory
  (`findmnt /data` prints nothing). After a reboot `/proc/cmdline` has **no** `overlayroot` and
  the root is writable. The slideshow works.
- [ ] Optional: `--data-partition /dev/<new partition>` on an empty partition formats and uses it;
  on a partition with another filesystem it refuses.

---

## 2. Kiosk, Node and sharp

- [ ] `node --version` prints `v26.x`. `apt-cache policy nodejs | head -5` shows the `node_26.x`
  NodeSource repo. `tailscale version`, `chromium --version` work. `apt-cache policy tailscale`
  shows the `pkgs.tailscale.com/stable/debian trixie` repo.
- [ ] `getent passwd frame`; `id frame` includes `netdev`; `sudo -u frame tailscale status` does not
  say "access denied" (operator set).
- [ ] On the LCD, after boot, with nothing touched: Chromium shows the slideshow (or the setup
  screen) full screen. **No** desktop panel, wallpaper, taskbar or mouse cursor appears (move a
  mouse over it: the cursor hides within a second).
- [ ] `sudo -u frame env DISPLAY=:0 XAUTHORITY=/home/frame/.Xauthority xset q | grep -iE 'timeout|DPMS|Monitor'`: screen saver
  `timeout: 0` and DPMS timeouts all 0 (verify the auth works; otherwise read it from a keyboard
  session). Leave the frame an hour and confirm the screen never blanks.
- [ ] `loginctl list-sessions` shows `frame` in an X11 session; `cat /etc/lightdm/lightdm.conf.d/50-slate-frame.conf`
  names `rpd-x` (no `@XSESSION@` left). `grep -E '^(user|autologin|greeter)-session' /etc/lightdm/lightdm.conf`
  shows `rpd-x` and `pi-greeter-x` (raspi-config's W1), not `rpd-labwc`. `pgrep -a labwc` prints
  nothing. `pgrep -a unclutter` and `pgrep -a chromium | head -1` show them running.
- [ ] Kill Chromium (`sudo pkill chromium`): it comes back within about 10 s (`start.sh` loops).
- [ ] **Display Off/On** (verify on hardware): on the admin page press the monitor button in the
  header ("Turn display off", green). The LCD goes dark, no "Failed to toggle display" alert
  appears, the button turns red, and
  `sudo -u frame env DISPLAY=:0 XAUTHORITY=/home/frame/.Xauthority xset q | grep -i monitor`
  says "Monitor is Off". Press it again ("Turn display on"): the picture returns and `xset q`
  says "Monitor is On". Reload the admin page: the button colour still matches. A 500 / alert here means the server
  cannot read the X cookie: check `ProtectHome=read-only` and `XAUTHORITY` in
  `pi/units/slate-frame-server.service` and that `/home/frame/.Xauthority` exists.
- [ ] **Screen orientation**: on the admin page, Slideshow Settings → Screen Orientation →
  "Portrait". Within a couple of seconds the LCD turns and Chromium fills the tall screen (no
  black band, nothing cut off at the edge, no orange message under the control). If the picture is
  upside down, "Portrait (turned the other way)" fixes it. `cat /data/data/display.json` shows the
  choice. `sudo reboot`: the frame comes back in the same orientation (start.sh applies it before
  Chromium starts). Back to "Landscape" restores it. If Chromium keeps its old size after a live
  change, note it: the fallback is restarting Chromium after `xrandr` (server/routes/display.ts).
- [ ] **Photo fit**: with a landscape and a portrait photo in the slideshow, on a landscape screen
  the landscape photo fills the screen and the portrait one is shown whole over a blurred copy
  of itself (no black bars). Turn the screen to portrait: now the portrait photo fills it and
  the landscape one is shown whole. Crossfades stay smooth (watch for stutter from the blur).
- [ ] Open the admin page from a phone (`http://slateframe.local`) and upload a **large** JPEG
  (more than 3000 px wide). It appears and shows on the frame.
- [ ] `identify -format '%wx%h\n' /data/uploads/<newest file>` (or `file`) reports at most 1920 px
  on the long side. `sharp` runs on the Pi, which proves the arm64 build in the tarball.
- [ ] `ls /data/current/node_modules | head -3` exists and `which npm` is not needed: the
  production tarball runs without running `npm` on the frame.

> **If this fails:** `pi/install.sh` `step_kiosk`; `/home/frame/.config/lxsession/rpd-x/autostart`
> (should be one line pointing to `/usr/local/lib/slate-frame/start.sh`); `journalctl -u slate-frame-server -b`;
> `/etc/lightdm/lightdm.conf` (autologin lines).

---

## 3. Tailscale and remote access

Tailscale is optional: setup never waits for it. It is connected from the admin page.

- [ ] Starting state: WiFi is up, Tailscale not logged in. After boot the frame goes straight to
  the slideshow (or the "You're all set" card); there is **no** Tailscale screen. On the admin
  page, **Remote Access** says it is optional and shows "Connect to Tailscale". (To redo it later:
  `sudo tailscale logout`; the panel shows the button again after a page reload.)
- [ ] Operator survives a logout (SPARE PI ONLY): `sudo tailscale logout`, then
  `sudo systemctl restart slate-frame-server`. `tailscale debug prefs | grep -i operator` still
  shows `frame` (verify the key name), `journalctl -u slate-frame-server -b | grep tailscale-operator`
  shows "operator is frame" (the unit's `ExecStartPre` helper re-sets it on every start), and
  **Connect to Tailscale** on the admin page shows a sign-in link and QR within about 15 s.
- [ ] Open the link (or scan the QR with another device) and sign in to the **brother** tailnet.
  Within a few seconds the panel says "Connected to Tailscale" with the frame's Tailscale name
  and address, without a page reload. The slideshow on the LCD was never interrupted.
- [ ] The panel's text "Afterwards, share the frame: Tailscale admin console → Machines → this
  frame → Share." is visible while waiting for the sign-in.
- [ ] In the **brother's** admin console (`https://login.tailscale.com/admin/machines`) share the
  machine with the owner's account. The owner accepts the invite in the owner tailnet.
- [ ] From the owner's laptop: `tailscale status` lists the shared machine. `ssh <user>@<tailscale name>`
  logs in with the owner key (plain OpenSSH, key only). `ssh -o PreferredAuthentications=password
  <user>@slateframe.local` is refused.
- [ ] `tailscale debug prefs | grep -i runssh` shows `false` (Tailscale SSH is not in use; verify
  the key name).
- [ ] From the owner's laptop, `http://<tailscale name>` loads the admin page.
- [ ] If either the SSH or the admin page fails over the shared node, write down which, and the
  fallback: invite the owner as a user of the brother's tailnet, or add an ACL granting the owner
  access to the frame's ports 22 and 80. Record it in section 12.

> **If this fails:** the sign-in link never appears (the panel shows a red "Could not get a
> Tailscale sign-in link"): `journalctl -u slate-frame-server -b | grep -i remote-access`,
> `server/setup/tailscale.ts` (`tailscale up` is run as `frame`),
> `tailscale set --operator=frame` (installer step 4, and `/usr/local/lib/slate-frame/tailscale-operator.sh`
> from `pi/units/tailscale-operator.sh`, run by the unit's `ExecStartPre`), `pi/units/slate-frame-server.service`.
> "Access denied: checkprefs access denied" in the journal means the operator is not set.

---

## 4. WiFi setup hotspot

Re-trigger the setup screen without a handoff (SPARE PI ONLY): use a keyboard (or Ethernet only to
type the commands; unplug the cable before the restart), note the saved WiFi's name with `nmcli -t -f NAME,TYPE connection show`, then
`sudo nmcli connection delete "<that name>"` **and** `sudo systemctl restart slate-frame-server`
(or reboot). Deleting the profile alone is not enough: a frame that is already running with photos
stays on the slideshow with the "No WiFi" label for 30 minutes. After the restart the setup phase
starts at "no WiFi" and the hotspot appears about 15 seconds later. (That needs **no** other saved
WiFi profile: with one left, a frame with photos stays on the slideshow for 30 minutes, and one
without photos waits 5 minutes and then drops the hotspot every 5 minutes to retry it; see
section 6. With the Ethernet cable still in, no setup screen appears at all: a cable counts as
online.)

- [ ] Before the hotspot is up, the LCD shows "Getting ready for setup…" with a spinning
  indicator and "This takes about N more seconds", counting down (it updates every few seconds).
  It never looks frozen. Then it shows "Welcome to your photo frame", the network
  `SlateFrame-Setup`, a password and a QR code, and "A setup page opens automatically (or open
  http://10.42.0.1)".
- [ ] `sudo -u frame nmcli device wifi list` and `sudo -u frame nmcli device wifi rescan` work
  without a password prompt (polkit rule `pi/polkit/50-slate-frame-networkmanager.rules`).
- [ ] **iPhone:** scan the QR (or join manually with the on-screen password). The captive-portal
  sheet opens by itself with "Connect your frame to WiFi".
- [ ] **Android:** same; a "Sign in to network" notification opens the page.
- [ ] **Laptop:** the page may not pop up; typing `http://10.42.0.1` into a browser works. Note
  whether it popped up by itself.
- [ ] The password shown on the LCD is accepted at the first try (the hotspot is WPA2). If the
  phone says the network is open, note it.
- [ ] The network list starts with "Choose your WiFi…" and contains the nearby networks seen just
  before the hotspot started (the home WiFi among them), **not** `SlateFrame-Setup`. Picking one
  and typing a password works; so does typing a name in "Or type a network name".
- [ ] "Show password" shows the typed password in plain text and hides it again when unticked;
  the phone does not auto-capitalise or autocorrect it. The "Hidden network" box works.
- [ ] **Wrong password:** pick the home network, type a wrong password, Connect. The phone page
  says "Reconnect your phone to your home WiFi — the frame's screen will tell you if it worked."
  Within about a minute the **frame's screen** shows a red "Something went wrong" banner and the
  `SlateFrame-Setup` hotspot is back. The previously saved profile (if any) is still listed by
  `nmcli connection show`.
- [ ] **Right password:** submit it. The frame's screen moves on to the "You're all set" card
  (there is no Tailscale step). No password appears in
  `journalctl -u slate-frame-server -b`.
- [ ] **Hidden SSID:** hide the SSID in the router (or use a second hidden network), submit it
  with the "Hidden network" box ticked. It joins. Unhide the SSID afterwards.
- [ ] **Ethernet fallback:** re-trigger the setup screen (above), and while the hotspot is up plug
  in an Ethernet cable to the router. Within a few seconds the setup screen moves on (the
  "You're all set" card), `nmcli -t -f DEVICE,TYPE,STATE,CONNECTION device`
  no longer shows `Hotspot` connected, and from a laptop on the LAN
  `curl -s http://slateframe.local/api/setup/state` contains no `"hotspot"` / password. Reboot
  with the cable in and no WiFi profile: the hotspot never starts.
- [ ] Ready card (`You're all set`): shows `http://slateframe.local`, `http://<LAN IP>` and, if
  Tailscale is up, `http://<tailnet name>`, plus a line saying remote access is optional. The QR
  opens the **LAN IP** page. Tapping the card or waiting 60 s goes to the slideshow.

> **If this fails:** `journalctl -u slate-frame-server -b`, `journalctl -b -u NetworkManager`,
> `server/setup/nmcli.ts`, `server/setup/setupService.ts`, polkit: `journalctl -b | grep -i polkit`.
> Captive page not opening: `/etc/NetworkManager/dnsmasq-shared.d/slate-frame-captive.conf`
> must contain `address=/#/10.42.0.1`.

---

## 5. Admin page on port 80

- [ ] From a phone on the same WiFi, `http://slateframe.local` loads the admin page. Also
  `http://<LAN IP>` (read the IP from the ready card or `hostname -I`). Both without `:3000`.
- [ ] `http://slateframe.local:3000` still works.
- [ ] Live updates over port 80: open the admin page on two devices at once, choose a different
  active photo on one, and the frame's slideshow and the other device update without a refresh.
- [ ] While the hotspot is up (re-trigger it as in section 4): `curl -sI http://10.42.0.1/` from a
  laptop joined to the `SlateFrame-Setup` network redirects to the setup page, while on the Pi `curl -sI http://localhost:3000/` still
  returns `200` and the kiosk keeps running.
- [ ] **WiFi cannot be changed outside setup:** with the frame in the normal state (slideshow),
  from a laptop on the LAN run
  `curl -i -X POST -H 'Content-Type: application/json' -d '{"ssid":"test","password":"12345678"}' http://slateframe.local/api/setup/wifi`
  and the same against `http://slateframe.local:3000/api/setup/wifi`, plus
  `curl -i http://slateframe.local/api/setup/networks`. Each answers `HTTP/1.1 409` with
  `{"error":"Setup is not active"}`, and the frame stays on its WiFi (`nmcli connection show
  --active` unchanged, no new `test` profile).
- [ ] Right after `sudo systemctl restart slate-frame-server`, `curl -si http://localhost:3000/api/setup/state`
  answers `503` with `{"error":"starting"}` for the first moment, then `200`; the kiosk does not
  flash the setup screen during the restart.
- [ ] Port-80 bind fallback (SPARE PI ONLY): `sudo systemctl stop slate-frame-server`, then in a
  second session `sudo python3 -m http.server 80`, then `sudo systemctl start slate-frame-server`.
  `journalctl -u slate-frame-server -b | tail` shows "Could not listen on port 80 ... admin stays
  on port 3000". `curl -s http://localhost:3000/api/setup/state` shows `"adminPort":3000`. Stop the
  python server and `sudo systemctl restart slate-frame-server`: `adminPort` is `80` again.

> **If this fails:** `AmbientCapabilities=CAP_NET_BIND_SERVICE` in
> `pi/units/slate-frame-server.service`; `server/index.ts` (the port-80 listener).

---

## 6. WiFi loss behaviour

- [ ] **Startup grace:** with a saved WiFi, `sudo reboot` and watch the LCD from the first frame
  of the page: the `SlateFrame-Setup` screen must **not** appear (with photos the frame starts on
  the slideshow, possibly with the "No WiFi" label until WiFi joins; without photos the grace is
  5 minutes when a WiFi profile is saved, 60 s when none is).
- [ ] **Power cut while the router is down** (the whole-house case; SPARE PI ONLY): photos
  present, WiFi saved. Switch the router off, pull the Pi's power, plug the Pi back in and keep
  the router off for **5 minutes**: the slideshow runs with the "No WiFi" label and no setup
  screen. Switch the router on and time it: the frame rejoins (label gone, admin page reachable)
  within about **6 minutes** of the router coming back, and the `SlateFrame-Setup` hotspot does
  not stay up. Repeat once **without photos** (delete them first): the setup screen may appear
  after 5 minutes, but within about 6 minutes of the router coming back the frame leaves it by
  itself (`journalctl -u slate-frame-server -b | grep 'retrying the saved WiFi'` shows the
  retries, one line each).
- [ ] **Short outage (< 30 min), photos present:** switch the router off (or move the frame out of
  range). The slideshow keeps going with a small bottom-right label
  "No WiFi — showing saved photos". Switch the router on: the label disappears within a minute
  and the frame is reachable again.
- [ ] **Reboot the router** (the real-life case) while the frame runs: same result.
- [ ] **Long outage (≥ 30 min):** keep the router off for 35 minutes. The `SlateFrame-Setup`
  screen and hotspot appear. Switch the router on while the hotspot is up: within about
  6 minutes the frame drops the hotspot (every 5 minutes, for up to 45 s), rejoins the saved
  WiFi and goes back to the slideshow by itself. During each retry the hotspot is briefly gone;
  when a retry fails it comes back with the **same** password as before.
- [ ] The banner only shows if the frame was already in the normal state with photos. After
  deleting all photos, a router-off shows the setup screen sooner (expected).

> **If this fails:** `server/setup/stateMachine.ts` (`WIFI_LOSS_MINUTES = 30`),
> `server/setup/setupService.ts` (`DEFAULT_GRACE_MS`, `DEFAULT_SAVED_NETWORK_GRACE_MS`,
> `DEFAULT_RETRY_EVERY_MS`, `DEFAULT_RETRY_WAIT_MS`), `server/setup/nmcli.ts` (`hasSavedNetwork`,
> `isConnected`). If a failed setup attempt left a WiFi profile behind (`nmcli connection show`),
> note it: such a profile also counts as "saved" (longer grace, hotspot retries).

---

## 7. Updates and rollback

The update check talks to the real public repo `phthalo-dev/slate-frame`, so every test release
below is a **real public release**. A frame in the field with an update check (every 6 h, 5 min
cache) could see them. Keep the bad release (7.4) up for minutes, not days, and only do this with
nobody's frame on an older version waiting for an update.

### 7.1 First release and install

- [ ] Merge the `chore: version packages` PR (with at least one changeset on `main`). In the CI
  workflow on `main`, Release pushes the `vX.Y.Z` tag and Assets (arm64 runner) goes green; the
  release has `slate-frame-vX.Y.Z.tar.gz`, `slate-frame-installer-vX.Y.Z.tar.gz`, `bootstrap.sh`
  (each with a `.sha256`) and that version's changelog as its notes. Below, `v0.1.0`, `v0.1.1`,
  ... stand for this release and the ones after it. The version must be newer than any version
  the frame already runs.
- [ ] Install a frame from it (section 1.2, offline `--release-dir` or the default
  `bash bootstrap.sh --owner-key ~/owner.pub` with that release's `bootstrap.sh`, which also fetches the app). Admin page "Software
  Update" shows "Installed version: v0.1.0".

### 7.2 A normal update

- [ ] Merge a PR with a trivial change and a **patch** changeset, then merge the version PR it
  opens; wait for the Assets job.
- [ ] On the admin page press **Check for updates**. It shows "Update available: v0.1.0 → v0.1.1".
  (The result may be cached for 5 minutes.)
- [ ] **Double-click** **Update to v0.1.1** (this is the one release available; a second click
  cannot be repeated later). Only one update runs: `systemctl status frame-update` shows one
  unit and the panel shows a single progress sequence; the extra click is ignored or reports an
  update is already running (updater exit 12; verify wording). The panel shows progress ("Downloading…", "Verifying…",
  "Installing…", "Restarting…", "Checking the new version…"), then "Reconnecting…", then a green
  "Updated to v0.1.1". The slideshow pauses about a minute.
- [ ] The **kiosk page reloads itself** (within about a minute) and keeps working with the new
  version. `cat /data/current/VERSION` and `readlink /data/current` show `v0.1.1`.
- [ ] Reload the admin page after the update: it shows no green "Updated to ..." banner (a stale
  status file must not look like a new success), only "Installed version: v0.1.1".
  `cat /data/update-status.json` still holds the old success.
- [ ] While that update runs (prepare a second SSH session before clicking), `ls -l /run/frame-update.lock` exists and `sudo flock -n /run/frame-update.lock true`
  fails.

### 7.3 Sudoers is exactly one command

- [ ] `sudo -u frame sudo -n -l` lists only the `systemd-run --collect --unit=frame-update
  /usr/local/sbin/frame-update v[0-9]*` rule.
- [ ] `sudo -u frame sudo -n /bin/true` **fails** ("a password is required" or similar).
- [ ] `sudo visudo -cf /etc/sudoers.d/slate-frame-update` reports it parses.

### 7.4 A bad release and rollback (throwaway branch)

- [ ] From `main`: `git switch -c throwaway-bad-release`. Make the server exit at startup, for
  example put `process.exit(1);` as the first line of `server/index.ts`. Check
  `pnpm build` still succeeds (the Assets job only builds; it does not run the tests).
- [ ] `git commit --no-verify -am "throwaway: exit at startup"` (the pre-push hook would refuse
  it), `git tag v0.1.2`, `git push --no-verify origin v0.1.2`, then
  `gh workflow run ci.yml -R phthalo-dev/slate-frame -f tag=v0.1.2`. Wait for the Assets job to
  publish it. Do the clean-up below before the next version PR merges: a patch release from
  `main` would want the same tag.
- [ ] On the frame: **Check for updates**, then **Update to v0.1.2**. After about a minute and a
  half (60 s health-check timeout) the panel shows a red "Update failed": "The new version didn't
  start; restored the previous version".
- [ ] `readlink /data/current` is `releases/v0.1.1` again, the slideshow is back, and
  `journalctl -u frame-update -b --no-pager | tail` shows the rollback. `systemctl --failed` does
  not list `frame-update` (it was started with `--collect`).
- [ ] A later good update still works: after the clean-up below, merge a PR with a trivial change
  and a **minor** changeset (so the version skips past the deleted `v0.1.2`), merge its version
  PR, and update.
- [ ] Clean up: `gh release delete v0.1.2 --cleanup-tag --yes -R phthalo-dev/slate-frame`;
  `git push origin :refs/tags/v0.1.2` if the tag is left; delete the throwaway branch. **Leave
  the frame on the good version** (`cat /data/current/VERSION` is not `v0.1.2`). If the frame
  was left on a bad version, run `sudo systemd-run --collect --unit=frame-update
  /usr/local/sbin/frame-update v0.1.1` by hand (note: only an upgrade is offered in the UI).

> **If this fails:** `pi/updater/frame-update.sh` (exit codes: 0 ok, 2 refused layout, 10
> download/verify, 11 health failure rolled back, 12 already running); `/data/update-status.json`;
> `journalctl -u frame-update`; `server/update/updateService.ts`; `/etc/sudoers.d/slate-frame-update`.

---

## 8. Power cuts and the watchdog

All SPARE PI ONLY. Overlay on, frame in READY.

- [ ] **During uploads:** start an upload of 20 large photos from the phone and pull the plug
  mid-upload. Repeat **10 times** over the session. Every time the Pi boots, the slideshow
  returns, earlier photos are intact (`ls /data/uploads | wc -l` never drops), and
  `sudo journalctl -b -p err --no-pager | head` shows nothing alarming. `/data` is not remounted
  read-only: `findmnt -no OPTIONS /data` still has `rw`; check `sudo dmesg | grep -i ext4`.
- [ ] **During an update:** with a release ready (publish another trivial release first, the next unused tag after 7.4, for example `v0.1.4`, because 7.2 consumed `v0.1.1`), press Update and pull the plug during
  "Installing…" and again during "Restarting…". The card boots, the slideshow comes back,
  `readlink /data/current` points at a complete release (old or new), and a retry of the update
  succeeds. Remember a half-finished update leaves `/data/update-status.json` as "running":
  the admin page should treat it as stale after 15 minutes.
- [ ] `systemctl show -p RuntimeWatchdogUSec` prints `RuntimeWatchdogUSec=15s`.
- [ ] **Forced hang (SPARE PI ONLY):** `echo c | sudo tee /proc/sysrq-trigger` (needs
  `sudo sysctl kernel.sysrq=1` first; verify). The Pi reboots by itself within about 15 to 30 s
  and the frame comes back with no manual action.

> **If this fails:** `/etc/systemd/system.conf.d/watchdog.conf` (installed from `pi/watchdog.conf`;
> `sudo systemctl daemon-reexec` applies it), `journalctl -b -1` for the previous boot.

---

## 9. Power supply, soak and memory

This is the question that started the project: does the frame run without under-voltage on the
LCD's shared 18 W PD supply?

- [ ] `systemctl is-active power-log` is `active`. `tail -3 /data/log/power-log.csv` has columns
  `time,uptime_s,ext5v_v,throttled,temp_c,mem_avail_mb`, one row every 10 s.
- [ ] Record `vcgencmd get_config usb_max_current_enable` and `sudo dmesg | grep -iE 'volt|usb|throttl'`.
- [ ] Setup A: the Pi powered from the LCD's shared 18 W PD supply, Chromium on the slideshow,
  a photo transition running, WiFi up. Run **at least 24 h**. Then
  `awk -F, 'NR>1 && $3 < 4.75' /data/log/power-log.csv | wc -l` is `0` (ext5v_v never below
  4.75 V) and `awk -F, 'NR>1 && $4 != "0x0"' /data/log/power-log.csv | wc -l` is `0`
  (no throttled flags). Record the minimum `ext5v_v`.
- [ ] Setup B: the same, with the Pi on its own official 27 W supply. Record the same numbers.
- [ ] Leave the chosen setup for **3 days** before handing the frame over. No under-voltage,
  no reboots (`uptime`), no blank screen.
- [ ] If the screen goes dark: note the time. Without touching anything, SSH in and run
  `uptime`, `sudo -u frame env DISPLAY=:0 xset q | grep -i monitor` and
  `tail -20 /data/log/power-log.csv`. A normal `uptime` and "Monitor is On" mean the Pi is fine
  and the problem is the LCD or its supply. A short `uptime` means the Pi rebooted (check the
  last `ext5v_v` and `throttled` before the gap).
- [ ] Cold start: from plug-in to the first slideshow image takes ______ seconds (stopwatch).
- [ ] After 24 h: `free -m` shows `available` comfortably above 500 MB (with the overlay on,
  Chromium's cache sits in RAM). `mem_avail_mb` in the log does not trend down all day.

---

## 10. End-user run-through

Do it exactly as the brother will, from the unboxed state, ideally with someone else doing the
tapping. Start from a handed-off frame (section 11) if you can. Time each step and write down every
moment the person hesitated or asked a question.

- [ ] Plug in. The setup screen appears in about ______ s.
- [ ] Join `SlateFrame-Setup` by scanning the QR; the setup page opens by itself.
- [ ] Choose home WiFi, enter password, Connect. The frame's screen reacts.
- [ ] The "You're all set" card appears. Open `slateframe.local` on his phone (or scan the QR).
- [ ] Upload photos; they show on the frame.
- [ ] Optional, after the frame is running: admin page → Remote Access → Connect to Tailscale,
  sign in, then share the frame with the owner (admin console → Machines → this frame → Share).
  Note how long this took and what was unclear.
- [ ] Press **Update** when a newer release exists.
- [ ] Total time: ______ minutes. Confusing moments: ____________________________

---

## 11. Handoff

SPARE PI ONLY (this wipes it). Run at a keyboard or over SSH on the **LAN**, never over Tailscale.

- [ ] **First** copy off the soak data, because the handoff deletes the power log, the update
  status and the journal: `cp /data/log/power-log.csv ~/power-log-<date>.csv` (and `scp` it away),
  then fill in section 12.

- [ ] `sudo /usr/local/lib/slate-frame/installer/current/pi/prepare-handoff.sh --dry-run --clear-photos` lists the plan and changes nothing.
- [ ] `sudo /usr/local/lib/slate-frame/installer/current/pi/prepare-handoff.sh --clear-photos` (or `--keep-photos`). Type `handoff` when
  asked. **Do not press Ctrl-C after confirming**: once it starts, the script ignores Ctrl-C
  (and a dropped session), because stopping it half-way would leave the frame half-wiped. Press
  Ctrl-C once anyway and confirm it keeps going. Watch it finish and power off. Output is also in
  `/run/prepare-handoff.log` while the Pi is up. Unplug only after the green LED stops flashing.
- [ ] Boot the Pi again **without an Ethernet cable** (a cable counts as online, so no setup screen
  would appear). It shows the WiFi setup screen, `SlateFrame-Setup`, after about a minute.
- [ ] Log in at the keyboard (or plug in Ethernet now, after seeing the setup screen) and check (as appropriate for the mode):
  `nmcli connection show` has no WiFi profile, `ls /etc/netplan` is empty and
  `/boot/firmware/network-config` does not exist (nowhere left holding the owner's WiFi password;
  `sudo grep -rl '<your WiFi password>' /etc /boot/firmware /data 2> /dev/null` finds nothing),
  `tailscale status` says logged out, `sudo ls /data/uploads`
  is empty (for `--clear-photos`) or still has the photos (for `--keep-photos`),
  `/data/update-status.json` is gone, `sudo journalctl --disk-usage` is small.
- [ ] The owner's key is still there: `grep -c . /home/<user>/.ssh/authorized_keys` is at least 1, and
  the installed release still runs (`readlink /data/current`).
- [ ] Delete the machine from the Tailscale admin console
  (`https://login.tailscale.com/admin/machines`). Logging out does not always remove it.
- [ ] The slate-frame server still starts after the wipe: join WiFi through the setup page, the
  slideshow (empty or with the kept photos) comes up.
- [ ] **Tailscale login after the handoff** (this is where the operator setting matters): boot the
  handed-off frame on a **different** WiFi than the one used before (a phone hotspot works), join
  it through the setup page, then on the admin page press **Remote Access → Connect to
  Tailscale** and confirm the sign-in link and QR **actually appear** (no red "Could not get a
  Tailscale sign-in link") and that signing in with it works ("Connected to Tailscale"). The log of the
  handoff (`/run/prepare-handoff.log`, before the power-off) contains the `tailscale set
  --operator=frame` or `tailscale-operator.sh` line in step 5.

---

## 12. Record results

| Item | Value |
|---|---|
| Date | |
| Pi OS version (`cat /etc/os-release`, `uname -a`) | |
| Node version (`node --version`) | |
| Installed release tag(s) | |
| Photos / card size | |
| LCD and power supply used | |

| Section | Pass / Fail | Notes |
|---|---|---|
| 1 Overlay and data partition | | |
| 2 Kiosk, Node and sharp | | |
| 3 Tailscale and remote access | | |
| 4 WiFi setup hotspot | | |
| 5 Admin on port 80 | | |
| 6 WiFi loss | | |
| 7 Updates and rollback | | |
| 8 Power cuts and watchdog | | |
| 9 Power supply and soak | | |
| 10 End-user run-through | | |
| 11 Handoff | | |

Minimum `ext5v_v`: ______ V on the shared 18 W supply, ______ V on the 27 W supply.
Open problems and anything marked "verify" that turned out different:
