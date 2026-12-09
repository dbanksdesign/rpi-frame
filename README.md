# Slate Frame

Slate Frame is a plug-and-play photo frame for a Raspberry Pi 5. The Pi shows a full-screen slideshow
(Chromium in kiosk mode), and you manage it from a phone or laptop on the same network: upload
photos, group them into collections, pick what plays and for how long, turn the screen off and on, set
the screen orientation, connect Tailscale and install updates.

## Setting up a frame

Everything about building, handing over and maintaining a frame is in
[`pi/README.md`](pi/README.md). In short: flash Raspberry Pi OS (64-bit, with desktop, trixie),
then on the Pi download `bootstrap.sh` from the latest release and run it. It fetches and checks
that release's installer and runs [`pi/install.sh`](pi/install.sh), which sets up the `frame`
user, the `/data` partition, the kiosk, the updater and a read-only root filesystem.

On first boot without WiFi the frame shows a setup screen and starts a hotspot to join it to a
network. After that, the admin page is at `http://<name>.local` (or the frame's LAN IP, shown on
the "You're all set" card).

[`pi/ACCEPTANCE.md`](pi/ACCEPTANCE.md) is the checklist for testing a frame on real hardware.

## Running it on your computer

You can try the app on a Mac or Linux machine without a Pi. It needs Node 26 (`.nvmrc`)
and pnpm (`packageManager` in `package.json`).

```bash
pnpm install
pnpm dev
```

Then open `http://localhost:5173/manage` (the admin page) or `http://localhost:5173/slideshow`
(what the frame shows). Other devices on your network can use `http://<your-computer's-ip>:5173/manage`.

`pnpm dev` defaults to two settings for this:

- `FRAME_SETUP=off`: skips the WiFi setup flow, which only works on the Pi.
- `FRAME_DATA_DIR=.dev-data`: photos and settings go in `.dev-data/` in the project (git ignores it).

Set either one yourself to override it, for example `FRAME_DATA_DIR=~/frame-photos pnpm dev`.
Screen on/off and screen orientation only work on the Pi; on a computer they show an error.

## Project structure

```
slate-frame/
├── server/            Express API: photos, slideshow state, display, setup, remote access, updates
├── src/               React app: the slideshow (/slideshow), setup screen and admin page (/manage)
├── start.sh           Kiosk launcher (rotation, no blanking, Chromium); the installer copies it
├── pi/                Installer, bootstrap, updater, systemd units and their tests
└── scripts/           Release packaging (make-release.sh) and its test
```

## Tests

```bash
pnpm verify             # everything CI runs: lint, format, types, unit tests, build, shell tests
pnpm test               # unit tests (vp test)
pnpm test:install       # installer dry run
pnpm test:bootstrap     # bootstrap.sh
pnpm test:handoff       # prepare-handoff.sh
pnpm test:updater       # frame-update.sh
pnpm test:release       # make-release.sh
```

Releases come from commits: add a changeset (`pnpm changeset`) to a PR, then merge the
`chore: version packages` PR that CI opens. See "Publishing a release" in
[`pi/README.md`](pi/README.md) and [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## License

MIT
