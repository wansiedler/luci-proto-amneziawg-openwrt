#!/bin/sh
# Build an opkg feed index (Packages, Packages.gz) for every .ipk in a directory.
# Usage: feed/make-index.sh <dir>
set -eu

FEED_DIR="${1:?usage: $0 <dir>}"
cd "$FEED_DIR"

set -- *.ipk
[ -e "$1" ] || { echo "no .ipk files in $FEED_DIR" >&2; exit 1; }

: > Packages
for PACKAGE_FILE in "$@"; do
	tar -xzOf "$PACKAGE_FILE" ./control.tar.gz | tar -xzOf - ./control | sed '/^[[:space:]]*$/d' >> Packages
	printf 'Filename: %s\nSize: %s\nSHA256sum: %s\n\n' \
		"$PACKAGE_FILE" \
		"$(wc -c < "$PACKAGE_FILE" | tr -d ' ')" \
		"$(sha256sum "$PACKAGE_FILE" | cut -d ' ' -f 1)" >> Packages
done
gzip -9nc Packages > Packages.gz
echo "indexed $# package(s) in $FEED_DIR"
