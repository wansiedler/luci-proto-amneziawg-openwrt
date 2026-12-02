# luci-proto-amneziawg for OpenWrt 21.02

LuCI support for [AmneziaWG](https://github.com/amnezia-vpn/amneziawg-openwrt) interfaces on OpenWrt 21.02 based firmware, for example GL.iNet 4.x routers (GL-BE14000, GL-MT6000 and others).

Upstream `luci-proto-amneziawg` needs rpcd with ucode plugin support (OpenWrt 22.03+). On 21.02 the AWG interface shows "Unsupported protocol type" in LuCI. This package fixes that.

## Changes against upstream

| Area | Upstream | This package |
|---|---|---|
| rpcd backend | ucode plugin `/usr/share/rpcd/ucode/luci.amneziawg` | shell exec plugin `/usr/libexec/rpcd/luci.amneziawg` (jshn) |
| Status page peer table | `ui.Table` (LuCI 23.05+) | `cbi_update_table` (LuCI 21.02) |
| Dependencies | `luci-base`, `amneziawg-tools`, `ucode` | `luci-base`, `amneziawg-tools` |

The protocol form (`protocol/amneziawg.js`), ACL and menu are unchanged from upstream commit `56bf9fe`.

## Requirements

- OpenWrt 21.02 / LuCI openwrt-21.02
- `amneziawg-tools` and `kmod-amneziawg` already installed (the kernel module is target specific and is not part of this package)

## Install

Download `luci-proto-amneziawg_*_all.ipk` from [Releases](../../releases), then:

```sh
scp -O luci-proto-amneziawg_*_all.ipk root@192.168.1.1:/tmp/
ssh root@192.168.1.1 'opkg install /tmp/luci-proto-amneziawg_*_all.ipk'
```

Or use LuCI → System → Software → Upload Package.

After install, reload the browser page. You get:

- Network → Interfaces: AWG interfaces with full edit form
- Status → AmneziaWG: instances, peers, handshake, traffic

## Build

The package is architecture independent (`Architecture: all`). No SDK needed:

```sh
./build_ipk.sh
# dist/luci-proto-amneziawg_0.0.1-2102.1_all.ipk
```

`luci-proto-amneziawg/Makefile` still works inside an OpenWrt 21.02 SDK feed.

## Tested on

- GL.iNet GL-BE14000, firmware 4.x, OpenWrt 21.02-SNAPSHOT r15812, target mediatek/mt7988, LuCI git-23.093

## License

Apache-2.0, same as upstream. Original code © Jo-Philipp Wich, Dan Luedtke, Amnezia.
