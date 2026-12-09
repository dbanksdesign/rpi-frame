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

## CI/CD

Everything is in `.github/workflows/ci.yml`, as in the other phthalo-dev repos.

- **Verify** is the status check to require on `main`. It runs `vp run ci`, the same command the
  pre-push hook runs.
- **Release** runs on `main` after Verify. It gets a token from the GitHub App (so the version PR
  and its pushes trigger CI) and runs `changesets/action`: with pending changesets it opens or
  updates the `chore: version packages` PR; once that PR merges, `changeset publish` tags `vX.Y.Z`
  and the action pushes the tag. The package is private, so nothing goes to npm.
- **Assets** runs after a release, on `ubuntu-24.04-arm` so `sharp` matches the Pi. It builds the
  tarballs with `scripts/make-release.sh` and publishes the GitHub release (draft first, then
  published, so a frame never sees a release without its files). `workflow_dispatch` with a `tag`
  input runs it for an existing tag.

### Releasing

1. Add a changeset (`pnpm changeset`) to any PR that changes what runs on a frame. On 0.x a
   breaking change, including one that needs the installer re-run, is a **minor**; never use
   **major** (it would release 1.0.0). See `.changeset/README.md`.
2. After merge, Release opens a `chore: version packages` PR. Verify runs on it.
3. Merging it ships the release to every frame: the admin page's update check finds it.

### Things that bite (CI)

- Secrets `APP_CLIENT_ID` and `APP_PRIVATE_KEY` (the GitHub App) are org secrets.
- The action makes no GitHub release itself (`create-github-releases: false`); Assets does, after
  the tarballs are built.
- `CHANGELOG.md` is written by `changeset version` and is not formatted by `vp fmt`.
