include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-wgclients
PKG_VERSION:=0.2.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=Simple WireGuard client management (QR codes)
LUCI_DESCRIPTION:=Create WireGuard clients with one click and show them as QR code. Peers are stored in /etc/config/network and applied live.
LUCI_DEPENDS:=+luci-base +wireguard-tools +kmod-wireguard +ucode-mod-uci +ucode-mod-fs +luci-lib-uqr
LUCI_PKGARCH:=all

define Package/luci-app-wgclients/conffiles
/etc/config/wgclients
endef

# works inside the luci feed and as an external feed
include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
