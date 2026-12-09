# OpenWrt-Feed: luci-app-wgclients

Baut `luci-app-wgclients` als echtes OpenWrt-25.12-Paket (`.apk`). Gebaut wird mit dem offiziellen SDK über GitHub Actions.

## Paket bauen

1. Diesen Ordner als (privates) GitHub-Repository hochladen.
2. Unter **Actions** startet der Build automatisch bei jedem Push, oder manuell über „Run workflow“.
3. Nach ca. 5–10 Minuten liegt unter dem Lauf das Artefakt `luci-app-wgclients` mit der `.apk`-Datei.

Das Paket ist architekturunabhängig (`noarch`) und läuft auf jedem OpenWrt 25.12, also auch auf dem MT6000.

## Installieren

```bash
scp -O luci-app-wgclients-*.apk root@192.168.1.1:/tmp/
```
```bash
apk add --allow-untrusted /tmp/luci-app-wgclients-*.apk
```

`--allow-untrusted` ist nötig, weil das Paket nicht mit dem OpenWrt-Schlüssel signiert ist. Abhängigkeiten wie `wireguard-tools` oder `luci-lib-uqr` holt `apk` automatisch aus den offiziellen Quellen.

Entfernen:

```bash
apk del luci-app-wgclients
```
