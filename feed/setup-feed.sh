#!/bin/sh
# Paketquelle für luci-app-wgclients einrichten (OpenWrt 25.12, apk).
# Aufruf: wget -qO- https://shirocookie.github.io/openwrt-wgclients/setup-feed.sh | sh
set -e
URL=https://shirocookie.github.io/openwrt-wgclients
KEY=/etc/apk/keys/wgclients.pem
LIST=/etc/apk/repositories.d/customfeeds.list

wget -qO "$KEY" "$URL/wgclients.pem"
touch "$LIST"
grep -qF "$URL/packages.adb" "$LIST" || echo "$URL/packages.adb" >> "$LIST"

# bei Attended Sysupgrade / sysupgrade mitsichern
for f in "$KEY" "$LIST"; do
	grep -qxF "$f" /etc/sysupgrade.conf || echo "$f" >> /etc/sysupgrade.conf
done

apk update
apk add luci-app-wgclients
echo "Fertig. Updates künftig mit: apk update && apk upgrade luci-app-wgclients"
