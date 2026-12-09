# Changesets

Slate Frame is released with [Changesets](https://github.com/changesets/changesets). Nothing goes to
npm: a release is a `vX.Y.Z` tag plus a GitHub release with the tarballs every frame installs.

Run `pnpm changeset` in any PR that changes what ends up on a frame (the app, the installer, the
updater) and describe the change for whoever reads the release notes.

- **patch**: fixes and small changes.
- **minor**: new features, anything a frame owner would notice, and breaking changes (for example
  one that needs the installer re-run with `bootstrap.sh`, since the updater only replaces the app).
- **major**: not while on 0.x. A major changeset would release 1.0.0.

When the PR merges, CI opens or updates a `chore: version packages` PR that bumps the version and
writes `CHANGELOG.md`. Merging that PR ships the release to every frame.
