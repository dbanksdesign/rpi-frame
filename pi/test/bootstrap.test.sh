#!/usr/bin/env bash
# Offline tests for pi/bootstrap.sh (plain bash; macOS and Linux; no root, no
# network). Releases are served from file:// fixtures; sudo is a stub that just
# runs the command, and the installer root is a temp dir.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PI="$(cd "$HERE/.." && pwd)"
BOOT="$PI/bootstrap.sh"
ROOT="$(mktemp -d)"
trap 'chmod -R u+rwX "$ROOT" 2>/dev/null; rm -rf "$ROOT"' EXIT

PASS=0
FAIL=0
ok() { PASS=$((PASS + 1)); }
bad() { FAIL=$((FAIL + 1)); echo "  FAIL: $*"; }
assert_eq() { if [[ "$1" == "$2" ]]; then ok; else bad "$3: expected [$2] got [$1]"; fi; }
assert_contains() { if [[ "$1" == *"$2"* ]]; then ok; else bad "$3: output lacks [$2]"; fi; }
assert_not_contains() { if [[ "$1" != *"$2"* ]]; then ok; else bad "$3: output unexpectedly contains [$2]"; fi; }
assert_true() { if "${@:2}"; then ok; else bad "$1"; fi; }

sha_of() { if command -v sha256sum > /dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
export COPYFILE_DISABLE=1

STUBS="$ROOT/stubs"
mkdir -p "$STUBS"
# Fake sudo that behaves like root for permissions: a directory made with
# "sudo mktemp -d" is root-only (0700, root-owned), so the caller cannot look
# inside it. Without root we model that as mode 000 for the caller, opened
# up only while a sudo command runs, until "sudo chmod" makes it readable.
# (Bugbot on phthalo-dev/slate-frame#3: a plain "exec" stub hid a user-side
# check of the stage that always failed for real.)
ROOTONLY="$STUBS/rootonly.list"
cat > "$STUBS/sudo.rootlike" << 'STUB'
#!/usr/bin/env bash
list="${ROOTONLY:?}"
touch "$list"
while IFS= read -r d; do if [[ -d "$d" ]]; then chmod 0700 "$d"; fi; done < "$list"
rc=0
if [[ "$1" == mktemp ]]; then
  out="$("$@")" || rc=$?
  printf '%s\n' "$out"
  if [[ $rc -eq 0 ]]; then printf '%s\n' "$out" >> "$list"; fi
else
  "$@" || rc=$?
  if [[ "$1" == chmod ]]; then
    target="${!#}"
    grep -vxF -- "$target" "$list" > "$list.new"; mv "$list.new" "$list"
  fi
fi
while IFS= read -r d; do if [[ -d "$d" ]]; then chmod 000 "$d"; fi; done < "$list"
exit $rc
STUB
chmod +x "$STUBS/sudo.rootlike"
export ROOTONLY
use_rootlike_sudo() { cp "$STUBS/sudo.rootlike" "$STUBS/sudo"; chmod +x "$STUBS/sudo"; }
use_rootlike_sudo

# A stand-in install.sh: records where it runs from and every argument.
STUB_INSTALL='#!/usr/bin/env bash
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "STUB-INSTALL here=$here"
for a in "$@"; do echo "ARG[$a]"; done
exit 7'

# new_sandbox: fresh release server, installer root and TMPDIR.
new_sandbox() {
  SB="$(mktemp -d "$ROOT/sb.XXXXXX")"
  SRV="$SB/srv"; IROOT="$SB/installer"; TMPD="$SB/tmp"
  mkdir -p "$SRV" "$TMPD"
}

# make_bundle <tag> [install.sh content]: a release in $SRV/<tag>/.
make_bundle() {
  local tag=$1 content=${2:-$STUB_INSTALL} src="$SB/src-$1"
  mkdir -p "$src/pi" "$SRV/$tag"
  printf '%s\n' "$content" > "$src/pi/install.sh"
  printf '#!/bin/sh\n' > "$src/start.sh"
  printf '%s\n' "$tag" > "$src/VERSION"
  tar -C "$src" -czf "$SRV/$tag/slate-frame-installer-$tag.tar.gz" pi start.sh VERSION
  write_sum "$tag"
}
write_sum() { # <tag>
  local f="$SRV/$1/slate-frame-installer-$1.tar.gz"
  printf '%s  %s\n' "$(sha_of "$f")" "${f##*/}" > "$f.sha256"
}

# run_boot [--script <path>] <args...>: sets OUT and RC.
run_boot() {
  local script="$BOOT"
  if [[ "${1:-}" == --script ]]; then script=$2; shift 2; fi
  OUT="$(cd "$SB" && PATH="$STUBS:$PATH" TMPDIR="$TMPD" \
    FRAME_RELEASE_BASE_URL="file://$SRV" FRAME_LATEST_URL="file://$SRV/latest.json" \
    FRAME_INSTALLER_ROOT="$IROOT" bash "$script" "$@" 2>&1)"
  RC=$?
}

echo "bootstrap.sh tests"

echo "== invalid tags are refused before any download"
new_sandbox
for t in "" v1 v1.2 1.2.3 v1.2.3.4 'v1.2.3; rm -rf /' $'v1.2.3\n' '../v1.2.3' 'v1.2.3 '; do
  run_boot --tag "$t" --owner-key k
  assert_eq "$RC" 2 "tag [$t] exit"
  assert_not_contains "$OUT" "downloading" "tag [$t] no download"
  assert_true "tag [$t] nothing installed" test ! -e "$IROOT"
done
run_boot --owner-key k --tag
assert_eq "$RC" 2 "--tag without value"

echo "== --help"
new_sandbox
run_boot --help
assert_eq "$RC" 0 "--help exit"
assert_contains "$OUT" "Usage: bash bootstrap.sh" "--help usage"
assert_contains "$OUT" "default: the latest release" "unstamped default is latest"

echo "== happy path: verified, installed, args passed through"
new_sandbox
make_bundle v1.2.3
run_boot --owner-key "$SB/my key.pub" --name slateframe --tag v1.2.3 --data-partition=none
assert_eq "$RC" 7 "install.sh exit code passed through"
assert_contains "$OUT" "verified sha256 $(sha_of "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz")" "verified line"
assert_contains "$OUT" "STUB-INSTALL here=$IROOT/current/pi" "runs install.sh via current/"
args="$(grep '^ARG\[' <<< "$OUT" | tr '\n' ' ')"
assert_eq "$args" "ARG[--tag] ARG[v1.2.3] ARG[--owner-key] ARG[$SB/my key.pub] ARG[--name] ARG[slateframe] ARG[--data-partition=none] " "arguments"
assert_eq "$(readlink "$IROOT/current")" v1.2.3 "current -> tag"
assert_true "start.sh unpacked" test -f "$IROOT/v1.2.3/start.sh"
assert_eq "$(cat "$IROOT/v1.2.3/VERSION")" v1.2.3 "VERSION"
assert_eq "$(ls -A "$TMPD")" "" "temp dir cleaned"
assert_eq "$(ls -A "$IROOT" | tr '\n' ' ')" "current v1.2.3 " "no staging leftovers"

echo "== --tag=vX form; a newer tag replaces the old one"
make_bundle v1.3.0
run_boot --tag=v1.3.0 --owner-key k
assert_eq "$RC" 7 "exit"
assert_eq "$(readlink "$IROOT/current")" v1.3.0 "current -> new tag"
assert_true "old tag removed" test ! -e "$IROOT/v1.2.3"
assert_eq "$(grep '^ARG\[' <<< "$OUT" | head -2 | tr '\n' ' ')" "ARG[--tag] ARG[v1.3.0] " "new tag passed"

echo "== checksum mismatch is refused"
new_sandbox
make_bundle v1.2.3
printf '%s  slate-frame-installer-v1.2.3.tar.gz\n' "$(printf '0%.0s' {1..64})" > "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz.sha256"
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "mismatch exit"
assert_contains "$OUT" "checksum mismatch" "mismatch message"
assert_not_contains "$OUT" "STUB-INSTALL" "install.sh not run"
assert_true "nothing installed" test ! -e "$IROOT"
assert_eq "$(ls -A "$TMPD")" "" "temp dir cleaned"

echo "== tampered bundle (sha from before the change) is refused"
new_sandbox
make_bundle v1.2.3
printf 'extra' >> "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz"
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "tampered exit"
assert_true "nothing installed" test ! -e "$IROOT"

echo "== malformed or missing checksum file is refused"
new_sandbox
make_bundle v1.2.3
echo "not a checksum" > "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz.sha256"
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "malformed exit"
rm -f "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz.sha256"
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "missing .sha256 exit"
assert_true "nothing installed" test ! -e "$IROOT"

echo "== missing release is refused"
new_sandbox
run_boot --tag v9.9.9 --owner-key k
assert_eq "$RC" 10 "missing release exit"
assert_contains "$OUT" "download failed" "download message"

echo "== unexpected bundle entries are refused (even with a matching sha)"
new_sandbox
mkdir -p "$SB/evil/pi" "$SRV/v1.2.3"
printf '%s\n' "$STUB_INSTALL" > "$SB/evil/pi/install.sh"
echo x > "$SB/evil/etc-passwd"
tar -C "$SB/evil" -czf "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz" pi etc-passwd
write_sum v1.2.3
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "stray top-level entry exit"
new_sandbox
mkdir -p "$SB/evil/pi" "$SRV/v1.2.3"
printf '%s\n' "$STUB_INSTALL" > "$SB/evil/pi/install.sh"
ln -s /etc "$SB/evil/pi/etc"
tar -C "$SB/evil" -czf "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz" pi
write_sum v1.2.3
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "symlink entry exit"
assert_true "nothing installed" test ! -e "$IROOT"
new_sandbox
mkdir -p "$SB/evil/pi" "$SRV/v1.2.3"
echo x > "$SB/evil/pi/readme"
tar -C "$SB/evil" -czf "$SRV/v1.2.3/slate-frame-installer-v1.2.3.tar.gz" pi
write_sum v1.2.3
run_boot --tag v1.2.3 --owner-key k
assert_eq "$RC" 10 "bundle without pi/install.sh exit"
assert_eq "$(ls -A "$IROOT" 2> /dev/null)" "" "no staging leftovers"

echo "== default tag: latest release when unstamped, the stamped tag otherwise"
new_sandbox
make_bundle v1.2.3
printf '{"tag_name":"v1.2.3","draft":false,"prerelease":false}' > "$SRV/latest.json"
run_boot --owner-key k
assert_eq "$RC" 7 "latest exit"
assert_contains "$OUT" "looking up the latest release" "latest lookup"
assert_contains "$OUT" "ARG[v1.2.3]" "latest tag passed"
rm -f "$SRV/latest.json"
run_boot --owner-key k
assert_eq "$RC" 10 "no latest release exit"
printf '{"tag_name":"v1.2.3; rm -rf /"}' > "$SRV/latest.json"
run_boot --owner-key k
assert_eq "$RC" 10 "bad latest tag exit"
rm -f "$SRV/latest.json"
sed 's/@RELEASE_TAG@/v1.2.3/' "$BOOT" > "$SB/stamped.sh"
run_boot --script "$SB/stamped.sh" --owner-key k
assert_eq "$RC" 7 "stamped exit"
assert_not_contains "$OUT" "looking up" "stamped: no lookup"
assert_contains "$OUT" "ARG[v1.2.3]" "stamped tag passed"
run_boot --script "$SB/stamped.sh" --help
assert_contains "$OUT" "default: v1.2.3" "stamped help shows tag"

echo "== --dry-run installs nothing and needs no root"
new_sandbox
make_bundle v1.2.3
rm -f "$STUBS/sudo.called"
printf '#!/usr/bin/env bash\ntouch "%s"\nexec "$@"\n' "$STUBS/sudo.called" > "$STUBS/sudo"
run_boot --owner-key k --dry-run --tag v1.2.3
assert_eq "$RC" 7 "dry-run exit"
assert_contains "$OUT" "ARG[--dry-run]" "--dry-run passed through"
assert_contains "$OUT" "would install it to $IROOT/v1.2.3" "dry-run says where"
assert_true "nothing installed" test ! -e "$IROOT"
assert_true "sudo not used" test ! -e "$STUBS/sudo.called"
assert_eq "$(ls -A "$TMPD")" "" "temp dir cleaned"
use_rootlike_sudo

echo "== end to end: real release bundle, real install.sh --dry-run"
new_sandbox
PROJ="$SB/proj"
mkdir -p "$PROJ/dist/server"
echo '// server' > "$PROJ/dist/server/index.js"
echo '{"name":"x"}' > "$PROJ/package.json"
echo "lockfileVersion: '12.0'" > "$PROJ/pnpm-lock.yaml"
echo "catalog: {}" > "$PROJ/pnpm-workspace.yaml"
cp -R "$PI" "$PROJ/pi"
cp "$PI/../start.sh" "$PROJ/start.sh"
FRAME_PROJECT_DIR="$PROJ" FRAME_RELEASE_OUT="$SRV/v1.2.3" bash "$PI/../scripts/make-release.sh" v1.2.3 --skip-build --skip-install > "$SB/rel.txt" 2>&1
assert_eq "$?" 0 "make-release exit"
printf 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFlPHVdc57etBMk7hSiK2jB7fdMD/ltOQk4HVcDkmT8V test@example\n' > "$SB/owner.pub"
run_boot --script "$SRV/v1.2.3/bootstrap.sh" --owner-key "$SB/owner.pub" --name slateframe --dry-run
assert_eq "$RC" 0 "end-to-end dry-run exit"
assert_contains "$OUT" "verified sha256" "end-to-end verified"
assert_contains "$OUT" "[14/14]" "end-to-end all 14 steps"
assert_contains "$OUT" "Done (dry run: nothing was changed)." "end-to-end done"
assert_contains "$OUT" "/installer/pi/prepare-handoff.sh --clear-photos|--keep-photos" "handoff path from the bundle"
assert_true "nothing installed" test ! -e "$IROOT"
assert_eq "$(ls -A "$TMPD")" "" "temp dir cleaned"

echo
echo "passed: $PASS, failed: $FAIL"
[[ "$FAIL" -eq 0 ]]
