#!/usr/bin/env bash
# make-release.sh <tag> [--skip-build] [--skip-install]
#
# Produces, in release-out/ (override with FRAME_RELEASE_OUT):
#   slate-frame-<tag>.tar.gz (+ .sha256): the app. Its top level contains dist/,
#     package.json, package-lock.json, production node_modules/ and VERSION,
#     which is the layout pi/updater/frame-update.sh expects.
#   slate-frame-installer-<tag>.tar.gz (+ .sha256): pi/ (without its tests), start.sh
#     and VERSION, the layout pi/install.sh expects; pi/bootstrap.sh fetches it.
#   bootstrap.sh (+ .sha256): pi/bootstrap.sh with this tag as its default.
#
# --skip-build / --skip-install exist for the offline test only.
# FRAME_PROJECT_DIR overrides the project root (default: parent of scripts/).
set -euo pipefail

TAG_RE='^v[0-9]+\.[0-9]+\.[0-9]+$'

# Validate the tag before doing anything else.
if [[ $# -lt 1 ]] || ! [[ "$1" =~ $TAG_RE ]]; then
  echo "usage: make-release.sh vX.Y.Z [--skip-build] [--skip-install]" >&2
  exit 2
fi
TAG="$1"
shift

SKIP_BUILD=0
SKIP_INSTALL=0
for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    --skip-install) SKIP_INSTALL=1 ;;
    *) echo "make-release.sh: unknown option: $arg" >&2; exit 2 ;;
  esac
done

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT="${FRAME_PROJECT_DIR:-$HERE/..}"
PROJECT="$(cd "$PROJECT" && pwd)"
OUT_DIR="${FRAME_RELEASE_OUT:-$PROJECT/release-out}"

NAME="slate-frame-$TAG.tar.gz"
INAME="slate-frame-installer-$TAG.tar.gz"

# Keep macOS tar from adding AppleDouble (._*) entries.
export COPYFILE_DISABLE=1

sha256_of() {
  if command -v sha256sum > /dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  (cd "$PROJECT" && npm run build)
fi
if [[ ! -f "$PROJECT/dist/server/index.js" ]]; then
  echo "make-release.sh: $PROJECT/dist/server/index.js missing (build first)" >&2
  exit 1
fi
for f in pi/install.sh pi/bootstrap.sh pi/prepare-handoff.sh start.sh; do
  if [[ ! -f "$PROJECT/$f" ]]; then
    echo "make-release.sh: $PROJECT/$f missing" >&2
    exit 1
  fi
done

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir "$STAGE/pkg"
cp -R "$PROJECT/dist" "$STAGE/pkg/dist"
cp "$PROJECT/package.json" "$PROJECT/package-lock.json" "$STAGE/pkg/"
printf '%s\n' "$TAG" > "$STAGE/pkg/VERSION"

ENTRIES=(dist package.json package-lock.json VERSION)
if [[ "$SKIP_INSTALL" -eq 0 ]]; then
  # Must run on arm64 Linux so native modules (sharp) match the Pi.
  (cd "$STAGE/pkg" && npm ci --omit=dev --no-audit --no-fund)
  ENTRIES+=(node_modules)
fi

# Explicit top-level names: no ./ prefix, no wrapping directory.
tar -C "$STAGE/pkg" -czf "$STAGE/$NAME" "${ENTRIES[@]}"

# Installer bundle and bootstrap: the same files as a checkout's pi/ + start.sh.
mkdir "$STAGE/inst"
cp -R "$PROJECT/pi" "$STAGE/inst/pi"
cp "$PROJECT/start.sh" "$STAGE/inst/start.sh"
rm -rf "$STAGE/inst/pi/test" "$STAGE/inst/pi/updater/test"
find "$STAGE/inst" \( -name .DS_Store -o -name '._*' \) -exec rm -rf {} +
sed "s/@RELEASE_TAG@/$TAG/" "$PROJECT/pi/bootstrap.sh" > "$STAGE/bootstrap.sh"
cp "$STAGE/bootstrap.sh" "$STAGE/inst/pi/bootstrap.sh"
chmod 0755 "$STAGE/bootstrap.sh" "$STAGE/inst/start.sh" "$STAGE"/inst/pi/*.sh
printf '%s\n' "$TAG" > "$STAGE/inst/VERSION"
tar -C "$STAGE/inst" -czf "$STAGE/$INAME" pi start.sh VERSION

mkdir -p "$OUT_DIR"
for f in "$NAME" "$INAME" bootstrap.sh; do
  printf '%s  %s\n' "$(sha256_of "$STAGE/$f")" "$f" > "$STAGE/$f.sha256"
  mv -f "$STAGE/$f" "$OUT_DIR/$f"
  mv -f "$STAGE/$f.sha256" "$OUT_DIR/$f.sha256"
  echo "wrote $OUT_DIR/$f"
  echo "wrote $OUT_DIR/$f.sha256"
done
