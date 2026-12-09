#!/usr/bin/env bash
# bootstrap.sh -- set up a frame without a git checkout: downloads the
# installer bundle of a GitHub release, checks it against the release's
# .sha256, unpacks it to a root-owned place and runs its pi/install.sh.
#
#   curl -fsSLO https://github.com/phthalo-dev/slate-frame/releases/latest/download/bootstrap.sh
#   bash bootstrap.sh --owner-key ~/owner.pub --name photoframe [--dry-run] [...]
#
# Every argument except --tag goes to pi/install.sh unchanged (see pi/README.md).
# --tag vX.Y.Z picks the release; the default is the release this copy of
# bootstrap.sh was published with (the latest release when run from a git
# checkout). The same tag is passed to install.sh, so the app release always
# matches the installer.
#
# The bundle goes to $FRAME_INSTALLER_ROOT/<tag> (default
# /usr/local/lib/slate-frame/installer), with a "current" symlink to it; older
# tags there are removed. It stays on the frame: prepare-handoff.sh and later
# re-runs of install.sh live in current/pi/. With --dry-run nothing is
# installed and no root is needed: the bundle is unpacked to a temp dir, its
# install.sh runs with --dry-run, and the temp dir is removed.
#
# The .sha256 comes from the same GitHub release as the bundle: it catches a
# corrupted or truncated download, not a compromised release (pi/README.md,
# "Publishing a release").
#
# Env (tests): FRAME_RELEASE_BASE_URL (default the repo's releases/download URL;
#   file:// works), FRAME_LATEST_URL (GitHub "latest release" API URL),
#   FRAME_INSTALLER_ROOT.
#
# Exit codes: 2 bad arguments; 10 download or verification failed (nothing
#   installed); 1 any other failure; otherwise install.sh's exit code.
set -euo pipefail
# Character ranges in [[ =~ ]] and tr follow the locale's collation; under
# e.g. en_GB.UTF-8 they are not ASCII ranges. Compare by byte value.
if [[ -n "${LC_ALL:-}" ]]; then export LC_ALL=C; else export LC_COLLATE=C; fi

REPO_SLUG="phthalo-dev/slate-frame"
# scripts/make-release.sh replaces this placeholder with the release's tag.
RELEASE_TAG="@RELEASE_TAG@"
BASE="${FRAME_RELEASE_BASE_URL:-https://github.com/$REPO_SLUG/releases/download}"
LATEST_URL="${FRAME_LATEST_URL:-https://api.github.com/repos/$REPO_SLUG/releases/latest}"
INSTALLER_ROOT="${FRAME_INSTALLER_ROOT:-/usr/local/lib/slate-frame/installer}"
TAG_RE='^v[0-9]+\.[0-9]+\.[0-9]+$'
# https only (plus file:// for the offline tests); redirects must stay https.
CURL=(curl -fsSL --retry 2 --connect-timeout 15 --max-time 300 --proto '=https,file' --proto-redir '=https')

say() { printf 'bootstrap: %s\n' "$*"; }
die() { # <message> [exit code]
  printf 'bootstrap.sh: %s\n' "$1" >&2
  exit "${2:-1}"
}

usage() {
  cat << EOF
Usage: bash bootstrap.sh [--tag vX.Y.Z] --owner-key <file-or-key> [install.sh options]

Downloads the slate-frame installer for a release from github.com/$REPO_SLUG,
verifies its sha256, unpacks it to $INSTALLER_ROOT/<tag>
and runs its pi/install.sh with the other arguments (and --tag).

  --tag vX.Y.Z   release to install (default: ${RELEASE_TAG/#@*/the latest release})
  -h, --help     this help; for install.sh's options see pi/README.md
EOF
}

as_root() {
  if [[ $EUID -eq 0 ]]; then "$@"; else sudo "$@"; fi
}

sha256_of() {
  if command -v sha256sum > /dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

latest_tag() {
  local json
  json="$("${CURL[@]}" --max-time 20 -H 'Accept: application/vnd.github+json' "$LATEST_URL" 2> /dev/null || true)"
  printf '%s' "$json" | python3 -I -c 'import json,sys
try:
    d = json.load(sys.stdin)
    print(d.get("tag_name", "") if not d.get("draft") and not d.get("prerelease") else "")
except Exception:
    print("")' 2> /dev/null || true
}

# bundle_is_safe <tarball>: only regular files and directories, all under pi/
# or named start.sh / VERSION, no absolute paths and no "..".
bundle_is_safe() {
  local tarball=$1 name vline i part
  local -a names=() vlines=() comps
  while IFS= read -r name; do names+=("$name"); done < <(tar -tzf "$tarball")
  while IFS= read -r vline; do vlines+=("$vline"); done < <(tar -tvzf "$tarball")
  [[ ${#names[@]} -gt 0 && ${#names[@]} -eq ${#vlines[@]} ]] || return 1
  for i in "${!names[@]}"; do
    name="${names[$i]}"
    case "${vlines[$i]:0:1}" in - | d) ;; *) return 1 ;; esac
    [[ "$name" == /* || "$name" == *\\* ]] && return 1
    [[ "$name" =~ ^(pi(/.*)?|start\.sh|VERSION)$ ]] || return 1
    IFS=/ read -r -a comps <<< "$name"
    for part in "${comps[@]}"; do [[ "$part" == ".." ]] && return 1; done
  done
  return 0
}

# ---- arguments ---------------------------------------------------------------
TAG=""
TAG_SET=0
DRY=0
PASS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --tag)
      [[ $# -ge 2 ]] || die "--tag needs a value" 2
      TAG=$2; TAG_SET=1; shift 2 ;;
    --tag=*) TAG=${1#*=}; TAG_SET=1; shift ;;
    -h | --help) usage; exit 0 ;;
    --dry-run) DRY=1; PASS+=("$1"); shift ;;
    *) PASS+=("$1"); shift ;;
  esac
done

if [[ $TAG_SET -eq 0 ]]; then
  if [[ "$RELEASE_TAG" =~ $TAG_RE ]]; then
    TAG="$RELEASE_TAG"
  else
    say "looking up the latest release: $LATEST_URL"
    TAG="$(latest_tag)"
    [[ "$TAG" =~ $TAG_RE ]] || die "no published vX.Y.Z release of $REPO_SLUG found; pass --tag vX.Y.Z" 10
  fi
fi
[[ "$TAG" =~ $TAG_RE ]] || die "--tag must look like vX.Y.Z (got '$TAG')" 2

# ---- download and verify -----------------------------------------------------
NAME="slate-frame-installer-$TAG.tar.gz"
URL="$BASE/$TAG/$NAME"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

say "release $TAG: downloading $URL"
"${CURL[@]}" -o "$WORK/$NAME" "$URL" || die "download failed: $URL" 10
"${CURL[@]}" -o "$WORK/$NAME.sha256" "$URL.sha256" || die "download failed: $URL.sha256" 10

EXPECTED=""
read -r EXPECTED _ < "$WORK/$NAME.sha256" || true
EXPECTED="$(printf '%s' "$EXPECTED" | tr 'A-F' 'a-f')"
[[ "$EXPECTED" =~ ^[0-9a-f]{64}$ ]] || die "$NAME.sha256 is not a sha256 checksum; nothing was installed" 10
ACTUAL="$(sha256_of "$WORK/$NAME")"
[[ "$ACTUAL" == "$EXPECTED" ]] || die "checksum mismatch for $NAME (expected $EXPECTED, got $ACTUAL); nothing was installed" 10
bundle_is_safe "$WORK/$NAME" || die "$NAME contains unexpected entries; nothing was installed" 10
say "verified sha256 $ACTUAL"

# ---- unpack and run ----------------------------------------------------------
if [[ $DRY -eq 1 ]]; then
  mkdir "$WORK/installer"
  tar -xzf "$WORK/$NAME" -C "$WORK/installer" --no-same-owner
  [[ -f "$WORK/installer/pi/install.sh" ]] || die "$NAME has no pi/install.sh" 10
  say "dry run: would install it to $INSTALLER_ROOT/$TAG (current -> $TAG)"
  set +e
  bash "$WORK/installer/pi/install.sh" --tag "$TAG" ${PASS[@]+"${PASS[@]}"}
  exit $?
fi

[[ -L "$INSTALLER_ROOT" ]] && die "$INSTALLER_ROOT is a symlink; refusing to use it"
as_root install -d -m 0755 "$INSTALLER_ROOT"
STAGE="$(as_root mktemp -d "$INSTALLER_ROOT/.$TAG.XXXXXX")"
as_root tar -xzf "$WORK/$NAME" -C "$STAGE" --no-same-owner \
  || { as_root rm -rf "$STAGE"; die "could not unpack $NAME" 10; }
# The stage is root-owned 0700 (made with sudo): check it as root too.
if ! as_root test -f "$STAGE/pi/install.sh"; then
  as_root rm -rf "$STAGE"
  die "$NAME has no pi/install.sh" 10
fi
as_root chmod 0755 "$STAGE"
as_root rm -rf "${INSTALLER_ROOT:?}/$TAG"
as_root mv "$STAGE" "$INSTALLER_ROOT/$TAG"
as_root ln -sfn "$TAG" "$INSTALLER_ROOT/current"
for old in "$INSTALLER_ROOT"/v*; do
  [[ -d "$old" && "${old##*/}" != "$TAG" ]] && as_root rm -rf "$old"
done
say "installed to $INSTALLER_ROOT/$TAG (current -> $TAG)"

rm -rf "$WORK"
trap - EXIT
exec bash "$INSTALLER_ROOT/current/pi/install.sh" --tag "$TAG" ${PASS[@]+"${PASS[@]}"}
