#!/usr/bin/env bash
set -euo pipefail

# Pinned ARMv7 runtime built from the GPL sources documented in webos/native/NOTICE.md.
URL="https://github.com/StremCompat/webos/releases/download/runtime-v3.1.0/stremcompat-runtime-3.1.0.tar.gz"
EXPECTED_SHA256="8AD7D379BE691EDA5DB6B056BFC2E9929470FBE0D2AC21516CCD486DE807481C"
DEST="${1:-webos-service/bin}"
TMP_ROOT="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
ARCHIVE="$TMP_ROOT/notflix-stremcompat-runtime-3.1.0.tar.gz"
EXTRACT="$TMP_ROOT/notflix-stremcompat-runtime-3.1.0"
LIST="$TMP_ROOT/notflix-stremcompat-runtime-3.1.0.list"

mkdir -p "$DEST" "$EXTRACT"
curl -fsSL --retry 3 --retry-delay 2 --connect-timeout 30 "$URL" -o "$ARCHIVE"
printf '%s  %s\n' "$EXPECTED_SHA256" "$ARCHIVE" | sha256sum -c -
tar -tzf "$ARCHIVE" > "$LIST"
grep -Eq '(^|/)bin/sc-engine
rm -rf "$EXTRACT"
mkdir -p "$EXTRACT"
tar -xzf "$ARCHIVE" -C "$EXTRACT"
ENGINE="$(find "$EXTRACT" -type f -path '*/bin/sc-engine' -print -quit)"
test -n "$ENGINE"
cp "$ENGINE" "$DEST/sc-engine"
chmod 755 "$DEST/sc-engine"
file "$DEST/sc-engine"
 "$LIST"
rm -rf "$EXTRACT"
mkdir -p "$EXTRACT"
tar -xzf "$ARCHIVE" -C "$EXTRACT"
ENGINE="$(find "$EXTRACT" -type f -path '*/bin/sc-engine' -print -quit)"
test -n "$ENGINE"
cp "$ENGINE" "$DEST/sc-engine"
chmod 755 "$DEST/sc-engine"
file "$DEST/sc-engine"
