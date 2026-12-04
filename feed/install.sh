#!/bin/sh
# Adds the luci-proto-amneziawg opkg feed and installs the package.
# Run on the router:
#   wget -qO- https://wansiedler.github.io/luci-proto-amneziawg-openwrt/install.sh | sh
set -eu

FEED_NAME=luci_amneziawg
FEED_URL=https://wansiedler.github.io/luci-proto-amneziawg-openwrt
FEED_CONF=/etc/opkg/customfeeds.conf
KEY_FILE=/tmp/luci-amneziawg-feed.pub

# Feed signing key: only needed when opkg checks signatures (option check_signature).
if command -v usign >/dev/null 2>&1 && wget -qO "$KEY_FILE" "$FEED_URL/key-build.pub"; then
	KEY_FINGERPRINT="$(usign -F -p "$KEY_FILE")"
	mkdir -p /etc/opkg/keys
	cp "$KEY_FILE" "/etc/opkg/keys/$KEY_FINGERPRINT"
	echo "installed feed key $KEY_FINGERPRINT"
fi
rm -f "$KEY_FILE"

# Add the feed once; GL.iNet Applications > Plug-ins > Manage Sources may already have added it.
if grep -qs "$FEED_URL" /etc/opkg.conf /etc/opkg/*.conf; then
	echo "feed already configured"
else
	echo "src/gz $FEED_NAME $FEED_URL" >> "$FEED_CONF"
	echo "added feed to $FEED_CONF"
fi

# opkg update exits non-zero when any feed fails; the install below shows whether ours loaded.
opkg update || echo "opkg update reported errors, trying install anyway" >&2
opkg install luci-proto-amneziawg
