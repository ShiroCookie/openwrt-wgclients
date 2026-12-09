#!/bin/sh
# Installs luci-app-wgclients directly (without a package). Run on the router.
set -e
cd "$(dirname "$0")"

for p in wireguard-tools kmod-wireguard luci-lib-uqr ucode-mod-uci ucode-mod-fs; do
	apk info -e "$p" >/dev/null 2>&1 || MISSING="$MISSING $p"
done
if [ -n "$MISSING" ]; then
	echo "Installiere:$MISSING"
	apk update && apk add $MISSING
fi

FILES="/www/luci-static/resources/view/wgclients.js
/usr/share/luci/menu.d/luci-app-wgclients.json
/usr/share/rpcd/acl.d/luci-app-wgclients.json
/usr/share/rpcd/ucode/luci.wgclients"

mkdir -p /www/luci-static/resources/view /usr/share/luci/menu.d /usr/share/rpcd/acl.d /usr/share/rpcd/ucode
cp htdocs/luci-static/resources/view/wgclients.js /www/luci-static/resources/view/
cp root/usr/share/luci/menu.d/luci-app-wgclients.json /usr/share/luci/menu.d/
cp root/usr/share/rpcd/acl.d/luci-app-wgclients.json /usr/share/rpcd/acl.d/
cp root/usr/share/rpcd/ucode/luci.wgclients /usr/share/rpcd/ucode/
[ -f /etc/config/wgclients ] || cp root/etc/config/wgclients /etc/config/

# keep across sysupgrade (/etc/config/* is kept anyway)
for f in $FILES; do
	grep -qxF "$f" /etc/sysupgrade.conf || echo "$f" >> /etc/sysupgrade.conf
done

rm -f /tmp/luci-indexcache* 2>/dev/null || true
rm -rf /tmp/luci-modulecache 2>/dev/null || true
/etc/init.d/rpcd restart
echo "Fertig. In LuCI: VPN -> WireGuard Clients (ggf. neu anmelden)."
