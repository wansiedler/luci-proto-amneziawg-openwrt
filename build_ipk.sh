#!/bin/sh
set -eu
PACKAGE_NAME=luci-proto-amneziawg
PACKAGE_VERSION="${PACKAGE_VERSION:-0.0.4-2102.1}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/luci-proto-amneziawg"
OUTPUT_DIR="$SCRIPT_DIR/dist"
WORK_DIR="$(mktemp -d /tmp/ipkbuild.XXXXXX)"

mkdir -p "$WORK_DIR/data/www" "$WORK_DIR/control" "$OUTPUT_DIR"
cp -a "$SOURCE_DIR/htdocs/." "$WORK_DIR/data/www/"
cp -a "$SOURCE_DIR/root/." "$WORK_DIR/data/"
chmod 755 "$WORK_DIR/data/usr/libexec/rpcd/luci.amneziawg"

INSTALLED_SIZE="$(du -sb "$WORK_DIR/data" | cut -f1)"
cat > "$WORK_DIR/control/control" <<CONTROL
Package: $PACKAGE_NAME
Version: $PACKAGE_VERSION
Depends: libc, luci-base, amneziawg-tools
Source: https://github.com/amnezia-vpn/amneziawg-openwrt
SourceName: $PACKAGE_NAME
License: Apache-2.0
Section: luci
Maintainer: Alexander Wansiedler <apwansiedler@gmail.com>
Architecture: all
Installed-Size: $INSTALLED_SIZE
Description: LuCI support for AmneziaWG, backported to OpenWrt 21.02 (rpcd exec backend instead of ucode)
CONTROL

cat > "$WORK_DIR/control/postinst" <<'POSTINST'
#!/bin/sh
[ -n "${IPKG_INSTROOT:-}" ] || {
	rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload 2>/dev/null || killall -HUP rpcd 2>/dev/null
	exit 0
}
POSTINST
cp "$WORK_DIR/control/postinst" "$WORK_DIR/control/postrm"
chmod 755 "$WORK_DIR/control/postinst" "$WORK_DIR/control/postrm"

echo "2.0" > "$WORK_DIR/debian-binary"
TAR_OPTIONS="--owner=0 --group=0 --numeric-owner --sort=name --mtime=@0"
(cd "$WORK_DIR/data" && tar $TAR_OPTIONS -czf ../data.tar.gz .)
(cd "$WORK_DIR/control" && tar $TAR_OPTIONS -czf ../control.tar.gz .)
PACKAGE_FILE="$OUTPUT_DIR/${PACKAGE_NAME}_${PACKAGE_VERSION}_all.ipk"
(cd "$WORK_DIR" && tar $TAR_OPTIONS -czf "$PACKAGE_FILE" ./debian-binary ./control.tar.gz ./data.tar.gz)
echo "$PACKAGE_FILE"
