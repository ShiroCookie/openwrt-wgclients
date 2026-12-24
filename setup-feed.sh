#!/bin/sh
# Paketquelle für luci-app-wgclients einrichten (OpenWrt 25.12, apk).
# Aufruf: wget -O /tmp/setup-feed.sh https://shirocookie.github.io/openwrt-wgclients/setup-feed.sh && sh /tmp/setup-feed.sh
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

# Attended Sysupgrade: Der ASU-Server kennt das Paket nicht. owut soll es beim
# Image-Bau weglassen; nach dem Upgrade installiert rc.local es neu.
if uci -q get attendedsysupgrade.owut >/dev/null; then
	uci -q get attendedsysupgrade.owut.remove | grep -qw luci-app-wgclients ||
		{ uci add_list attendedsysupgrade.owut.remove='luci-app-wgclients'; uci commit attendedsysupgrade; }
fi
MARK='# wgclients-reinstall'
if ! grep -qF "$MARK" /etc/rc.local; then
	sed -i "/^exit 0/i [ -f /usr/share/rpcd/ucode/luci.wgclients ] || (sleep 90; apk update \&\& apk add luci-app-wgclients) >/tmp/wgclients-reinstall.log 2>\&1 \& $MARK" /etc/rc.local
	grep -qF "$MARK" /etc/rc.local || echo "[ -f /usr/share/rpcd/ucode/luci.wgclients ] || (sleep 90; apk update && apk add luci-app-wgclients) >/tmp/wgclients-reinstall.log 2>&1 & $MARK" >> /etc/rc.local
fi

apk update
apk add luci-app-wgclients
echo "Fertig. Updates künftig mit: apk update && apk upgrade luci-app-wgclients"
