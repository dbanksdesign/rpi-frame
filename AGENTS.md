# Slate Frame

A Raspberry Pi photo frame: an Express server (`server/`, compiled to CommonJS with `tsc`), a React
app (`src/`, built with Vite+), and the installer, updater and their shell tests (`pi/`,
`scripts/`). See `README.md` and `pi/README.md`.

## Tooling

Same stack as `phthalo-dev/typestyles`, `var-ui` and `homeslate`: pnpm, and
[Vite+](https://viteplus.dev) (`vp`) for dev, build, test, lint and format. Everything is configured
in `vite.config.mts`.

- `pnpm verify` (`vp run ci`) is what CI runs, and so does the pre-push hook: `vp check` (format,
  lint and type-aware lint), `pnpm typecheck` (the app, server and config tsconfigs), `vp test run`,
  `pnpm build` and the shell suites (`pnpm test:shell`).
- Import test helpers from `vite-plus/test`, not `vitest` (the `vite-plus/prefer-vite-plus-imports`
  lint rule enforces it).
- The config is `vite.config.mts`, not `.ts`: `package.json` has no `"type": "module"` because the
  server compiles to CommonJS, and a `.ts` config would then be loaded with `require`.
- Node comes from `.nvmrc` (26, which is what the Pi runs); pnpm from `packageManager`. Do not
  repeat versions in workflow YAML.

## Things that bite

- Git hooks live in `.vite-hooks/` (`vp config` installs them on `pnpm install`): a main-branch
  guard and `vp staged` on commit, `vp run ci` on push. They exit early when `CI` is set.
- The release tarball's `node_modules` is installed with `node-linker=hoisted`, so it is flat like
  npm's. `pi/updater/frame-update.sh` refuses archives with symlinks that leave the unpack directory,
  so check `pnpm test:release` and `pnpm test:bootstrap` after changing how it is built.
- `sharp` needs no install script (it ships prebuilt `@img/sharp-*` binaries), so `allowBuilds` in
  `pnpm-workspace.yaml` leaves it off. The release must still be built on arm64 Linux so those
  binaries match the Pi.

## Releasing

Push a `vX.Y.Z` tag. `.github/workflows/release.yml` runs `vp run ci` on an arm64 runner, builds the
assets with `scripts/make-release.sh` and creates the GitHub release. Every frame installs the latest
release, so publishing one ships it.
