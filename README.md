# luci-proto-amneziawg for OpenWrt 21.02

LuCI support for [AmneziaWG](https://github.com/amnezia-vpn/amneziawg-openwrt) interfaces on OpenWrt 21.02 based firmware, for example GL.iNet 4.x routers (GL-BE14000, GL-MT6000 and others).

Upstream `luci-proto-amneziawg` does not work on 21.02: its rpcd backend is a ucode plugin (`/usr/share/rpcd/ucode/`), which rpcd on 21.02 does not load, and its status page uses `ui.Table`, which LuCI 21.02 does not have. Without a LuCI protocol package, the AWG interface shows "Unsupported protocol type". This package gives the full edit form, key generation and the status page on 21.02.

## Changes against upstream

| Area | Upstream | This package |
|---|---|---|
| rpcd backend | ucode plugin `/usr/share/rpcd/ucode/luci.amneziawg` | shell exec plugin `/usr/libexec/rpcd/luci.amneziawg` (jshn) |
| Status page peer table | `ui.Table` (LuCI 23.05+) | `cbi_update_table` (LuCI 21.02) |
| Peer name on status page | first config section with the same public key | enabled section; endpoint match wins (providers such as Xeovo use one public key on all servers) |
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
- Peers tab: ▶ button activates one peer, disables all other peers of the interface and restarts it (useful for providers with one config per server)
- Peers tab and Status page: **Test** button checks handshake age, ping through the tunnel, exit IP with country and a datacenter/VPN flag; for an inactive peer it pings the endpoint
- Peers tab: **Test all** pings every peer endpoint 5 times in parallel and ranks them by score (avg + 2 × jitter + 5 × loss %), with location and a datacenter flag per endpoint, and ▶ to switch
- Status → AmneziaWG: instances, peers, handshake, traffic

## Build

The package is architecture independent (`Architecture: all`). No SDK needed:

```sh
./build_ipk.sh
# dist/luci-proto-amneziawg_0.0.4-2102.1_all.ipk
```

`luci-proto-amneziawg/Makefile` still works inside an OpenWrt 21.02 SDK feed.

## Note

Some GL.iNet builds already ship `/usr/libexec/rpcd/luci.amneziawg`. This package replaces that file.

## Tested on

- GL.iNet GL-BE14000, firmware 4.x, OpenWrt 21.02-SNAPSHOT r15812, target mediatek/mt7988, LuCI git-23.093

## License

Apache-2.0, same as upstream. Original code © Jo-Philipp Wich, Dan Luedtke, Amnezia.
