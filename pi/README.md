# Building a photo frame

`pi/install.sh` turns stock **Raspberry Pi OS (64-bit, with desktop, trixie)** on a Raspberry
Pi 5 into a plug-and-play frame. Bookworm still works (re-running the installer on an older
frame), but new frames are built on trixie. It is idempotent: re-run it to repair or upgrade a frame.
You don't need a git checkout on the Pi: `pi/bootstrap.sh`, attached to every release, downloads
that release's installer, checks it and runs it (see "Building a frame").

## What it does (in this order)

1. **Preflight**: checks for trixie (or bookworm), arm64, systemd, an active NetworkManager, the
   desktop image (raspi-config, LightDM, the X11 session `rpd-x`, or `LXDE-pi-x` on early
   bookworm), the disk tools, not running in a container, and that the read-only overlay is off.
2. **Disk layout**, before any package (an unexpanded card has only a few hundred MiB free):
   if there is no `FRAMEDATA` partition yet and the card was not expanded on first boot, it grows
   the root partition and filesystem to 16 GiB, online (`sfdisk -N`, `partx --update`,
   `resize2fs`). Then `/data` comes from the ext4 partition labelled `FRAMEDATA`, created in the
   rest of the card if needed (see below).
3. **Packages**: Node 26 (LTS) from NodeSource's `node_26.x` repo (Debian only has an older Node;
   the release Assets job builds with Node 26), Chromium (trixie images no longer include it),
   unclutter, Avahi, OpenSSH, Tailscale (from its official apt repo for this release), plus
   small tools. Both repo signing keys are downloaded over HTTPS and checked against a pinned
   fingerprint. No `curl | sh`.
4. **Users**: a `frame` user (locked password, autologin only) in `video audio input render
   netdev`, and `tailscale set --operator=frame` so the server can run `tailscale up` itself.
5. **Data layout**: `/data`, `/data/releases`, `/data/system`, `/data/log` are root-owned.
   `frame` owns only `/data/uploads` and `/data/data`. `/data/current` and
   `/data/update-status.json` are written by the updater (root).
6. **Persistence**: bind mounts from `/data/system` for NetworkManager profiles and
   `/var/lib/tailscale`, plus `/etc/fake-hwclock.data`, so WiFi, Tailscale and the clock
   survive the read-only root. Existing profiles are moved to `/data`: copied, then each
   original is deleted from root once its copy is verified identical. The mounts are ordered
   before NetworkManager and tailscaled. On trixie, Imager's WiFi is a netplan profile in
   `/etc/netplan` (on the read-only root, so a deletion there would come back at reboot): it is
   copied as a NetworkManager keyfile to `/data` (same UUID) and the YAML is deleted. Swap is
   set to zram only, since a swap file on the overlay would sit in RAM.
7. **Updater**: `/usr/local/sbin/frame-update`, plus a sudoers rule that lets `frame` run only
   `systemd-run --collect --unit=frame-update /usr/local/sbin/frame-update v…`.
8. **systemd units** (`pi/units/`): `slate-frame-server.service` and `power-log.service`, plus
   the hardware watchdog config.
9. **NetworkManager**: captive-portal DNS for the setup hotspot, and a polkit rule
   (`pi/polkit/`) that lets `frame` scan, connect and run the hotspot from a service.
10. **SSH**: the owner's public key is added for the user running the installer. Then password
    and root login are switched off. That last part is skipped if the key could not be installed.
11. **Kiosk**: X11 session, LightDM autologin of `frame`, and `start.sh` from
    `~frame/.config/lxsession/rpd-x/autostart` (`LXDE-pi/autostart` on early bookworm).
12. **Hostname**: `<name>`, reachable as `<name>.local` via Avahi. Then cloud-init is disabled
    (on trixie it would put Imager's hostname back at every boot) and Imager's seed files on the
    boot partition are deleted: `network-config` holds the WiFi password in plain text.
13. **First release**: runs `frame-update <tag>`, which downloads the release, starts the server
    and health-checks it. This is the installer's smoke test.
14. **Overlay filesystem, last**: a read-only root (and boot partition), so pulling the plug
    can't corrupt the OS. It is enabled only when `/data` is a separate partition, as
    `overlayroot=tmpfs:recurse=0` so that only `/` is overlaid and `/data` stays writable.

It never reboots by itself.

## Flags

```
./pi/install.sh --owner-key <file-or-key> [--name slateframe]
                [--data-partition auto|<device>|none]
                [--tag vX.Y.Z] [--release-dir <dir> --tag vX.Y.Z]
                [--writable] [--dry-run]
```

- `--owner-key`: **required**. The owner's SSH *public* key, as a `.pub` file or the key
  line. Private keys are refused.
- `--name`: hostname, `^[a-z][a-z0-9-]{0,30}$` and not ending in `-`. Default `slateframe`.
- `--data-partition`:
  - `auto` (default): use the `FRAMEDATA` partition, or create one in at least 2 GiB of
    unallocated space after the root partition (after growing an unexpanded root to 16 GiB).
  - `<device>`: use that partition. An ext4 partition is only relabelled; an empty one is
    formatted. Anything else is refused.
  - `none`: `/data` is a plain directory and the overlay is **not** enabled.
- `--tag`: the release to install. Default: the latest published release.
- `--release-dir`: install from local files instead of GitHub. The directory holds
  `slate-frame-<tag>.tar.gz` and `.sha256` (from `scripts/make-release.sh`), either directly or in a
  `<tag>/` subdirectory.
- `--writable`: maintenance mode. Turns the overlay off (it takes effect after a reboot).
- `--dry-run`: prints every step, command and file (with owner and mode). It changes nothing
  and needs no root.

Run it as your normal sudo-capable user (or `sudo ./pi/install.sh`). It refuses a root login
without `$SUDO_USER`, because the owner key must go to a real login user.

## Building a frame (owner)

1. Flash **Raspberry Pi OS (64-bit)** (with desktop, trixie) using Raspberry Pi Imager. Set a
   user and your WiFi in Imager's settings. You don't need to enable SSH there: the installer
   sets it up.
2. **Before the first boot**, stop the card from filling itself (next section): one word to
   delete in `cmdline.txt`.
3. Boot, open a terminal (or SSH on the LAN), then:
   ```
   curl -fsSLO https://github.com/phthalo-dev/slate-frame/releases/latest/download/bootstrap.sh
   bash bootstrap.sh --owner-key ~/owner.pub --name slateframe --dry-run   # review
   bash bootstrap.sh --owner-key ~/owner.pub --name slateframe
   ```
   Run it from the LAN, not over Tailscale: the first run restarts `tailscaled`.
   `bootstrap.sh` takes the same options as `install.sh` (see "Flags") plus `--tag`; see
   "Installing without a checkout" below for what it does. To install from a branch or a local
   change instead, use a checkout:
   ```
   git clone https://github.com/phthalo-dev/slate-frame && cd slate-frame
   ./pi/install.sh --owner-key ~/owner.pub --name slateframe --dry-run   # review
   ./pi/install.sh --owner-key ~/owner.pub --name slateframe
   ```
4. `sudo reboot`, then test it on your own WiFi, Tailscale and photos. When it works, see
   "Handing the frame over" below.

   On the first install the installer moves the existing WiFi profiles and Tailscale state to
   `/data`, then deletes the originals from the root filesystem. It deletes each original only
   once an identical copy is on `/data`. If it keeps one (no identical copy), it prints a
   WARNING naming the file: delete that file by hand.

### Installing without a checkout

Each release has three pairs of assets: the app (`slate-frame-vX.Y.Z.tar.gz`), the installer
(`slate-frame-installer-vX.Y.Z.tar.gz`: `pi/` without its tests, plus `start.sh`) and `bootstrap.sh`,
each with a `.sha256`. `bootstrap.sh` defaults to the release it came from (`--tag vX.Y.Z`
picks another). It:

1. downloads `slate-frame-installer-<tag>.tar.gz` and its `.sha256` from that GitHub release over HTTPS
   (redirects must stay HTTPS) and refuses to go on unless the checksum matches and the archive
   holds only plain files and directories under `pi/`, `start.sh` and `VERSION`;
2. unpacks it, root-owned, to `/usr/local/lib/slate-frame/installer/<tag>`, points
   `installer/current` at it and removes older tags there;
3. runs `installer/current/pi/install.sh --tag <tag>` with your other arguments, so the app
   release always matches the installer.

With `--dry-run` it installs nothing and needs no root: it unpacks to a temp dir, runs
`install.sh --dry-run` from there and deletes it. The installer stays on the frame:
`prepare-handoff.sh` and later re-runs use `/usr/local/lib/slate-frame/installer/current/pi/`
(in a checkout, `./pi/` as before). The install summary prints the exact handoff command.

Nothing is piped to a shell: you download `bootstrap.sh`, can read it, then run it. To pin
the bootstrap itself to a release, fetch it from that release and check it first:

```
curl -fsSLO https://github.com/phthalo-dev/slate-frame/releases/download/vX.Y.Z/bootstrap.sh
curl -fsSLO https://github.com/phthalo-dev/slate-frame/releases/download/vX.Y.Z/bootstrap.sh.sha256
sha256sum -c bootstrap.sh.sha256
```

The same caveat as for the app applies ("Publishing a release"): every `.sha256` comes from the
same release as the file it checks, so it catches a broken download, not a compromised release.

### One-time manual step: keep the card from filling itself

The overlay needs `/data` on its own partition, and Pi OS grows its root partition to fill the
card on first boot. On trixie that only happens when the kernel command line has the word
`resize`, so stop it before the first boot:

1. After Imager has written the card, take it out and put it back in. A volume called `bootfs`
   appears (macOS, Windows and Linux can all read it).
2. Open `cmdline.txt` on it in a plain-text editor. It is one long line. Delete the word
   `resize` (and one of the spaces around it). Change nothing else. Save, eject.
3. Boot the Pi. `lsblk` shows root at about 5 GiB with the rest of the card unallocated.

The installer then grows root to 16 GiB (less on a small card, always leaving at least 2 GiB)
and creates `FRAMEDATA` in the rest. Skipping the `resize` step also skips Pi OS giving the card
a new random disk ID, which only matters if two cards from the same image are plugged into one
machine.

If the card was already expanded (it booted once with `resize` still there), either re-flash it
and do the above, or shrink root on another Linux machine:

- **GParted**: put the card in another Linux machine. Shrink the root (ext4) partition so that at
  least 2 GiB (ideally most of the card, for photos) is unallocated after it. Either create an
  ext4 partition there labelled `FRAMEDATA`, or leave the space unallocated and let
  `--data-partition auto` create it.
- **CLI** (card as `/dev/sdX` on another machine): `e2fsck -f /dev/sdX2`,
  `resize2fs /dev/sdX2 16G`, `parted /dev/sdX resizepart 2 17GiB`, create partition 3 in the
  free space, then `mkfs.ext4 -L FRAMEDATA /dev/sdX3`.

Without a partition, the installer still works: `/data` becomes a plain directory, the overlay
stays off, and it prints these steps. If `/data` was a plain directory before, the installer
refuses to mount a new partition over it. Move it aside first (`sudo mv /data /data.old`),
re-run, then copy `uploads/` and `data/` back.

## Handing the frame over

When the frame is ready to give away, run this on it at a keyboard, or over SSH on the LAN
(WiFi or Ethernet). **Not over Tailscale**: the script logs Tailscale out part-way through.

```
sudo /usr/local/lib/slate-frame/installer/current/pi/prepare-handoff.sh --dry-run --clear-photos   # review the plan, changes nothing
sudo /usr/local/lib/slate-frame/installer/current/pi/prepare-handoff.sh --clear-photos             # or --keep-photos
```

(From a git checkout: `sudo ./pi/prepare-handoff.sh ...`. The install summary prints the path.)

Exactly one of `--clear-photos` (delete everything in `/data/uploads` and reset the slideshow)
or `--keep-photos` (the photos are the gift) is required. It lists what it will remove and asks
you to type `handoff` (skip with `--yes`). It then stops the server, clears the update status,
power log and journal, logs Tailscale out and wipes its saved identity, deletes every saved WiFi
profile (the `Hotspot` one too), syncs and powers the frame off. The WiFi step is last because
it drops an SSH session that runs over WiFi. Other flags: `--no-shutdown`, `--force` (run on a
machine that does not look installer-built), `--dry-run`. Running it again is harmless.
It refuses to start if a WiFi password could survive it: netplan YAML in `/etc/netplan` or
Imager's `network-config` on the boot partition. The installer removes both, so re-run it first
(`--force` only warns).

It keeps your SSH key, the installed release, and Ethernet profiles. The deletions are
permanent even with the overlay on, because they live on `/data`. Afterwards, delete the frame
from your Tailscale admin console (`https://login.tailscale.com/admin/machines`): logging out
does not always remove it. Once the brother has joined Tailscale and shared the frame, you keep
remote access with your SSH key and the admin page; you do not need to do anything else.
After you confirm, the script keeps going and powers the frame off by itself even if your SSH
session drops (it ignores the hang-up). Do not press Ctrl-C after confirming: once it has
started it ignores Ctrl-C too, so stopping it half-way cannot leave the frame half-wiped. Its
output goes to `/run/prepare-handoff.log` (RAM, gone at shutdown; emptied at the start of each
run, readable only by root) and is also shown on your terminal while the session lasts. After
wiping the Tailscale state it sets the `frame` operator again, so the next owner can log in.
Unplug it only after the green LED stops flashing.

## First boot (the brother)

Plug it in. For about 15 seconds the screen shows "Getting ready for setup…" with a spinner and
a countdown, then "join WiFi `SlateFrame-Setup`" with a QR code and password. On his phone the
setup page opens; he picks his WiFi from the list of nearby networks (or types its name), can tick
"Show password" to check a long password, and the frame's screen says whether it worked. Then the
"You're all set" card shows the admin page address, `http://<name>.local` (port 80; the app also
still listens on 3000), and the frame's current LAN IP URL; its QR encodes the LAN IP, so it works
on phones without mDNS. After that the slideshow starts.

Remote access is optional and not part of setup: on the admin page, **Remote Access → Connect to
Tailscale** shows a sign-in link and QR. Once he has signed in and shared the machine with the
owner (Tailscale admin console → Machines → this frame → Share), the owner can reach it over
Tailscale (`ssh <user>@<tailscale name>` with the owner key, and the admin page).

## Publishing a release

Releases come from commits, with [Changesets](https://github.com/changesets/changesets) (see
[`.changeset/README.md`](../.changeset/README.md)):

1. A PR that changes what runs on a frame includes a changeset (`pnpm changeset`).
2. When it merges, the CI workflow's Release job opens or updates a `chore: version packages` PR
   that bumps `package.json` and writes `CHANGELOG.md`.
3. Merging that PR releases it: the Release job tags `vX.Y.Z`, and the Assets job (arm64 runner)
   builds `slate-frame-vX.Y.Z.tar.gz`, `slate-frame-installer-vX.Y.Z.tar.gz` and `bootstrap.sh`
   (each + `.sha256`) and publishes the GitHub release with them and that version's changelog.

The admin page's Update button (and a fresh install) then picks it up, and
`releases/latest/download/bootstrap.sh` now installs it. Merging the version PR is the release
button: it ships to every frame.

To build the assets for a tag by hand (a rebuild, or a test release from another branch), push the
tag and run `gh workflow run ci.yml -R phthalo-dev/slate-frame -f tag=vX.Y.Z`. That creates the
release if it doesn't exist yet, or replaces its assets.

The `.sha256` checksum protects against a corrupted or truncated download, **not** against a
compromised release: it comes from the same GitHub release as the tarball, so anyone who can
publish a release, merge to `main` or push a `v*` tag and run the workflow can ship code that
every frame's root-run updater installs. Keep that set of people small: protect `main` and add a
repository tag ruleset (Settings → Rules → Rulesets, target tags `v*`) that restricts who may
create, update or delete `v*` tags, with the release GitHub App allowed to bypass it.

## Maintaining a frame

On a frame set up with `bootstrap.sh` the installer is in `/usr/local/lib/slate-frame/installer/current/pi/`; in a git
checkout it is `./pi/`. Below, `pi/install.sh` means whichever one the frame has.

```
/usr/local/lib/slate-frame/installer/current/pi/install.sh --owner-key ~/owner.pub --writable   # turns the overlay off
sudo reboot
# ... make changes (apt upgrade, edit config, re-run install.sh to repair) ...
/usr/local/lib/slate-frame/installer/current/pi/install.sh --owner-key ~/owner.pub              # turns the overlay back on (last step)
sudo reboot
```

If the overlay is still on, a normal run refuses, because its changes would be lost at the next
reboot. With `--writable` it only turns the overlay off; reboot and re-run. A release that needs
a new system package also needs `install.sh` to be re-run. To move a bootstrapped frame to a
newer installer, turn the overlay off as above, then run the new release's `bootstrap.sh` with
the usual arguments (it replaces `installer/current`; with the overlay on, that would be lost at
the next reboot).

**Disable the overlay only with `pi/install.sh --owner-key ~/owner.pub --writable`, never from the `raspi-config`
menu.** The installer writes the token as `overlayroot=tmpfs:recurse=0`, and raspi-config's
disable no longer matches that form, so the menu would leave the frame read-only.

Before step 14 changes anything (before `raspi-config` adds its `overlayroot=tmpfs` token) the
installer keeps the kernel command line as `cmdline.txt.slate-frame.orig` next to
`/boot/firmware/cmdline.txt`. The backup never contains an `overlayroot=` token: it is the
pre-overlay line, so restoring it boots the frame **writable, with the overlay off**. A re-run
leaves a clean backup alone; a backup that still has a token (written by an earlier installer
version, after raspi-config) is replaced by the same line without it, and the old file is kept
once as `cmdline.txt.slate-frame.orig.old`. The normal way to turn the overlay off is still
`pi/install.sh --owner-key ~/owner.pub --writable`. Only if a Pi fails to boot after an install, or you cannot log
in to run that, put the card in another machine and copy `cmdline.txt.slate-frame.orig` over
`cmdline.txt`; then boot, and re-run the installer to turn the overlay back on.

## Tests

`pnpm test:install` (`pi/test/install-dry-run.test.sh`) is offline and needs no root. It checks
the dry-run plan and order, argument validation, the sudoers text (with `visudo -cf` when
installed), the root-grow and partition planners, the unit files (with `systemd-analyze verify` when installed)
and the polkit rule.

`pnpm test:bootstrap` (`pi/test/bootstrap.test.sh`) runs `bootstrap.sh` against `file://`
release fixtures: tag validation, checksum mismatch and unexpected archive entries refused,
arguments passed through, the `current` switch, `--dry-run` installing nothing, and an end-to-end
dry run of a bundle built by `scripts/make-release.sh`. `pnpm test:release` checks the bundle's
contents and checksums.

## Not verified on real hardware

The step-by-step test script for all of this is [`pi/ACCEPTANCE.md`](ACCEPTANCE.md).

These were checked offline (package indexes, `raspi-config` source, containers), but not yet on a
real Pi 5. Run through them on the test Pi:

- **Node 26 from NodeSource on trixie arm64.** The `node_26.x` repo, its signature (checked
  against the pinned key) and the package index were verified from a build machine, and the app's
  tests and `sharp` pass on Node 26 in a container. The nodejs package itself is unverified on a
  real Pi 5: check `node --version` prints `v26.x` and the server and `sharp` run.
- **First: `/data` must stay writable with the overlay on.** With the overlay enabled, write a
  file to `/data` and one to `/etc/NetworkManager/system-connections`, reboot, and confirm both
  are still there. Also check that `/boot/firmware/cmdline.txt` starts with
  `overlayroot=tmpfs:recurse=0` and that `findmnt /data` shows the ext4 partition (rw), not an
  overlay.
  - Why it matters: overlayroot defaults to `recurse=1`, which overlays every fstab mount. That
    would put photos, WiFi and Tailscale state in RAM.
  - What the installer does: it rewrites raspi-config's plain `overlayroot=tmpfs` to the
    `recurse=0` form, and `--writable` strips every form of the token. Both behaviours were
    checked against the overlayroot and raspi-config scripts, not on a device.
  - Also confirm `--writable` plus a reboot really gives a writable root.
- Boot ordering: the bind mounts carry `x-systemd.before=NetworkManager.service` and
  `x-systemd.before=tailscaled.service`. The generator output was checked in a container. Still
  to check: after a power cut, NetworkManager and tailscaled come up with the `/data` copies.
- Step 1 preflight on a real Pi (`systemd-detect-virt`, the os-release values).
- Step 2: growing root on the live boot card (`sfdisk --no-reread -N 2`, `partx --update`,
  online `resize2fs`), then creating a partition (`sfdisk --append --no-reread`, then
  `partx --add`). Both were tested only as offline planners and dry runs.
- Step 3: the full apt run on trixie, including `chromium` (`/usr/bin/chromium`) and
  `overlayroot` (Debian's package; raspi-config's `enable_overlayfs` is unchanged on trixie).
- Step 4: `tailscale set --operator=frame`, and `tailscale up` run by `frame` from the service.
- Step 6: the bind mounts at boot (ordering, `nofail`), NetworkManager picking up profiles after
  `nmcli connection reload`, and the fake-hwclock `RequiresMountsFor=/data` drop-in. On trixie:
  the netplan-to-keyfile move keeping the WiFi connected, and new profiles (the setup page,
  the `Hotspot`) being saved as keyfiles in `/etc/NetworkManager/system-connections`, not in
  `/etc/netplan`. Raspberry Pi's NetworkManager changelog says it writes only `netplan-*`
  profiles to netplan, but this was not tried with root.
- Step 7: the server's update button working end to end through sudo and systemd-run.
- Step 8: the server unit with `ProtectHome=read-only` (plus `XAUTHORITY`, so Display Off/On can
  reach X) and `PrivateTmp=yes`, binding port 80 through `AmbientCapabilities`, the
  `ExecStartPre` Tailscale operator helper, and the watchdog after `daemon-reexec`.
- Step 9: the polkit rule letting the service scan, connect and start the hotspot, and the
  `address=/#/10.42.0.1` captive DNS making phones open the portal.
- Step 10: key-only SSH over a Tailscale node shared between tailnets.
- Step 11: `raspi-config nonint do_wayland W1` and LightDM autologin of `frame` into
  `rpd-x` (the session file and raspi-config's W1 mapping were read on a trixie Pi). The installer also comments out `autologin-user=` in `lightdm.conf`, in case
  that file overrides the drop-in. The user `autostart` file replacing the system one (so no
  panel) is also unchecked.
- Step 14: `raspi-config nonint enable_overlayfs` / `enable_bootro` / `disable_overlayfs` /
  `disable_bootro` on a Pi 5 (initramfs-based overlayroot), and surviving a power cut.
