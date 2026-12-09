# luci-app-wgclients – WireGuard-Clients in LuCI, so einfach wie bei wg-easy

Eine neue LuCI-Seite **VPN → WireGuard Clients**:

- **Neuer Client** → Name eingeben → QR-Code. Schlüssel, PSK und die nächste freie IP (IPv4, optional IPv6) werden automatisch vergeben.
- Pro Client: QR-Code, `.conf`-Download, aktivieren/deaktivieren, umbenennen, löschen.
- Online-Status (letzter Handshake), Endpoint, Traffic. Die Seite aktualisiert sich alle 5 Sekunden.
- **Einstellungen**, die dauerhaft gespeichert werden und im QR-Code landen: Endpoint (DynDNS/IP, optional `:Port`), Port, DNS, AllowedIPs (Vorlagen „alles“ und „nur Heimnetz“), Keepalive, MTU.
- Einrichtungsassistent, falls `wg0` noch nicht existiert: legt Interface, Firewall-Zone, Weiterleitungen und Portfreigabe an.
- Änderungen werden **live** per `wg set` übernommen. Bestehende Verbindungen bleiben also bestehen, es gibt kein Neustarten des Interfaces und kein „Speichern & Anwenden“.

Gespeichert wird ganz normal in UCI:
- Interface und Clients in `/etc/config/network`, also genau so, wie LuCIs eigene WireGuard-Seite sie anlegt.
- Einstellungen in `/etc/config/wgclients`.

Login und Rechte kommen von LuCI, Theme und Dark Mode auch. Größe: ca. 30 KB, kein Binary.

## Installation (ohne Paket)

```bash
scp -O luci-app-wgclients.tar.gz root@192.168.1.1:/tmp/
```
```bash
cd /tmp && tar xzf luci-app-wgclients.tar.gz && sh luci-app-wgclients/install.sh
```

Danach LuCI neu laden (ggf. neu anmelden) und **VPN → WireGuard Clients** öffnen.

`install.sh` installiert bei Bedarf `wireguard-tools`, `kmod-wireguard`, `luci-lib-uqr`, `ucode-mod-uci` und `ucode-mod-fs`. Außerdem trägt es die Dateien in `/etc/sysupgrade.conf` ein, damit sie Upgrades überstehen.

## Als echtes Paket

Ordner nach `feeds/luci/applications/` im OpenWrt-SDK legen und mit `make package/luci-app-wgclients/compile` bauen.

## Dateien

| Datei | Zweck |
|---|---|
| `htdocs/luci-static/resources/view/wgclients.js` | LuCI-Seite |
| `root/usr/share/rpcd/ucode/luci.wgclients` | Backend (ucode, über rpcd) |
| `root/usr/share/rpcd/acl.d/luci-app-wgclients.json` | Rechte |
| `root/usr/share/luci/menu.d/luci-app-wgclients.json` | Menüeintrag |

## Fehlersuche

```bash
ubus call luci.wgclients get
```
Zeigt, ob das Backend geladen ist. Falls nicht: `/etc/init.d/rpcd restart` und `logread | grep rpcd`.
