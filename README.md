# OpenWrt-Feed: luci-app-wgclients

Baut `luci-app-wgclients` als echtes OpenWrt-25.12-Paket (`.apk`). Gebaut wird mit dem offiziellen SDK über GitHub Actions.

## Paket bauen

1. Diesen Ordner als (privates) GitHub-Repository hochladen.
2. Unter **Actions** startet der Build automatisch bei jedem Push, oder manuell über „Run workflow“.
3. Nach ca. 5–10 Minuten liegt unter dem Lauf das Artefakt `luci-app-wgclients` mit der `.apk`-Datei.

Das Paket ist architekturunabhängig (`noarch`) und läuft auf jedem OpenWrt 25.12, also auch auf dem MT6000.

## Installieren über die Paketquelle (empfohlen)

Per SSH auf dem Router:

```bash
wget -O /tmp/setup-feed.sh https://shirocookie.github.io/openwrt-wgclients/setup-feed.sh && sh /tmp/setup-feed.sh
```

Das Skript legt den öffentlichen Schlüssel nach `/etc/apk/keys/wgclients.pem`, trägt die Quelle in `/etc/apk/repositories.d/customfeeds.list` ein, sichert beides über `/etc/sysupgrade.conf` und installiert das Paket. Für Attended Sysupgrade trägt es das Paket bei owut unter `remove` ein (der ASU-Server kennt es nicht) und ergänzt `/etc/rc.local` um eine Zeile, die es nach dem Upgrade automatisch neu installiert. Updates danach:

```bash
apk update && apk upgrade luci-app-wgclients
```

### Einmalige Einrichtung im Repo

1. Signierschlüssel erzeugen (ECDSA P-256):
   ```bash
   openssl ecparam -name prime256v1 -genkey -noout -out private-key.pem
   ```
2. Inhalt von `private-key.pem` unter *Settings → Secrets and variables → Actions* als Secret `APK_PRIVATE_KEY` speichern.
3. Unter *Settings → Pages* als Quelle *Deploy from a branch*, Branch `gh-pages`, Ordner `/ (root)` wählen. Der Branch entsteht beim ersten Build mit Schlüssel.

## Installieren per Hand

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
