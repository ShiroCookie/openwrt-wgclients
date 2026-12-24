'use strict';
'require view';
'require rpc';
'require ui';
'require dom';
'require poll';
'require uqr';

// WireGuard clients: simple management page (create client -> scan QR code).
// Backend: /usr/share/rpcd/ucode/luci.wgclients

const callGet = rpc.declare({ object: 'luci.wgclients', method: 'get' });
const callAdd = rpc.declare({ object: 'luci.wgclients', method: 'add_peer', params: [ 'name', 'tunnel' ] });
const callUpdate = rpc.declare({ object: 'luci.wgclients', method: 'update_peer', params: [ 'id', 'name', 'disabled', 'tunnel' ] });
const callRekey = rpc.declare({ object: 'luci.wgclients', method: 'rekey_peer', params: [ 'id' ] });
const callDelete = rpc.declare({ object: 'luci.wgclients', method: 'delete_peer', params: [ 'id' ] });
const callConfig = rpc.declare({ object: 'luci.wgclients', method: 'peer_config', params: [ 'id' ] });
const callSettings = rpc.declare({ object: 'luci.wgclients', method: 'save_settings',
	params: [ 'endpoint', 'port', 'dns', 'allowed_ips', 'keepalive', 'mtu' ] });
const callSetIface = rpc.declare({ object: 'luci.wgclients', method: 'set_interface', params: [ 'interface' ] });
const callSetup = rpc.declare({ object: 'luci.wgclients', method: 'setup', params: [ 'port', 'subnet', 'ipv6', 'firewall' ] });

const ONLINE_SECS = 180;

function notify(msg, type) {
	ui.addTimeLimitedNotification(null, E('p', [ msg ]), type == 'danger' ? 10000 : 5000, type || 'info');
}

// Show backend errors/warnings; resolves to the result or rejects on error.
function check(res) {
	if (res?.error) {
		notify(res.error, 'danger');
		return Promise.reject(new Error(res.error));
	}
	(res?.warnings ?? []).forEach((w) => notify(w, 'warning'));
	return res;
}

function fmtBytes(n) {
	return '%1024.1mB'.format(n || 0);
}

function fmtAgo(now, ts) {
	if (!ts)
		return _('noch nie verbunden');
	const d = now - ts;
	if (d < 60) return _('gerade eben');
	if (d < 3600) return _('vor %d Min.').format(Math.floor(d / 60));
	if (d < 86400) return _('vor %d Std.').format(Math.floor(d / 3600));
	return _('vor %d Tagen').format(Math.floor(d / 86400));
}

function field(title, input, desc) {
	return E('div', { 'class': 'cbi-value' }, [
		E('label', { 'class': 'cbi-value-title' }, title),
		E('div', { 'class': 'cbi-value-field' }, [ input, desc ? E('div', { 'class': 'cbi-value-description' }, desc) : '' ])
	]);
}

function textInput(name, value, placeholder) {
	return E('input', { 'class': 'cbi-input-text', 'type': 'text', 'name': name, 'value': value ?? '', 'placeholder': placeholder ?? '' });
}

// Name field: max. 64 characters, Enter submits.
function nameInput(value, placeholder, submit) {
	const input = textInput('name', value, placeholder);
	input.maxLength = 64;
	input.addEventListener('keydown', (ev) => { if (ev.key == 'Enter') submit(); });
	return input;
}

// "Cancel" plus one action button, right-aligned at the bottom of a dialog.
function modalActions(label, cls, click) {
	return E('div', { 'class': 'right' }, [
		E('button', { 'class': 'btn', 'click': ui.hideModal }, _('Abbrechen')), ' ',
		E('button', { 'class': 'btn ' + cls, 'click': click }, label)
	]);
}

const TUNNEL_HELP = _('Was der Client über das VPN schickt. „Standard“ nimmt die Erlaubten Netze aus den Einstellungen.');

const TUNNEL_LABELS = { '': _('Standard'), all: _('Alles durch den Tunnel'), home: _('Nur Heimnetz') };

function tunnelSelect(value) {
	return E('select', { 'class': 'cbi-input-select' }, Object.keys(TUNNEL_LABELS).map((k) =>
		E('option', { 'value': k, 'selected': k == value ? '' : null }, [ TUNNEL_LABELS[k] ])));
}

function dot(on) {
	return E('span', {
		'title': on ? _('online') : _('offline'),
		'style': 'display:inline-block;width:10px;height:10px;border-radius:50%%;margin-right:.4em;background:%s'.format(on ? '#16a34a' : '#9ca3af')
	});
}

function download(name, text) {
	const fn = (name.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'client').substring(0, 15) + '.conf';
	const a = E('a', { 'href': URL.createObjectURL(new Blob([ text ], { type: 'text/plain' })), 'download': fn, 'style': 'display:none' });
	document.body.appendChild(a);
	a.click();
	setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

return view.extend({
	load: function() {
		return callGet();
	},

	data: null,

	refresh: function() {
		return callGet().then((data) => {
			this.data = data;
			this.renderAll();
		});
	},

	// Run a backend call, show errors/warnings, then reload the data.
	act: function(call, after) {
		return call.then(check).then((res) => { if (after) after(res); return this.refresh(); }).catch(() => {});
	},

	// After a refresh: show the QR code of a client, if an endpoint is set.
	showQRById: function(id) {
		const p = this.data.peers.find((x) => x.id == id);
		if (p && this.data.settings.endpoint)
			return this.showQR(p);
	},

	/* ---------- dialogs ---------- */

	showQR: function(peer) {
		return callConfig(peer.id).then(check).then((res) => {
			const svg = uqr.renderSVG(res.config, { pixelSize: 4, whiteColor: 'white', blackColor: 'black' });
			const qr = E(svg);
			if (!qr.getAttribute('viewBox') && qr.getAttribute('width'))
				qr.setAttribute('viewBox', '0 0 %d %d'.format(parseFloat(qr.getAttribute('width')), parseFloat(qr.getAttribute('height'))));
			qr.removeAttribute('width');
			qr.removeAttribute('height');
			qr.setAttribute('style', 'display:block;margin:auto;width:100%;max-width:360px;height:auto');
			ui.showModal(_('QR-Code: %h').format(peer.name), [
				E('div', { 'style': 'background:#fff;padding:24px;border-radius:8px;max-width:408px;margin:auto' }, qr),
				E('p', { 'style': 'text-align:center;opacity:.75' }, _('In der WireGuard-App „QR-Code scannen“ wählen.')),
				E('details', {}, [
					E('summary', {}, _('Konfiguration anzeigen')),
					E('pre', { 'style': 'white-space:pre-wrap;word-break:break-all;font-size:.85em' }, [ res.config ])
				]),
				E('div', { 'class': 'right' }, [
					E('button', { 'class': 'btn', 'click': () => download(peer.name, res.config) }, _('.conf herunterladen')),
					' ',
					E('button', { 'class': 'btn cbi-button-positive', 'click': ui.hideModal }, _('Fertig'))
				])
			]);
		}).catch(() => {});
	},

	addClient: function() {
		const tunnel = tunnelSelect('');
		const submit = () => {
			const name = input.value.trim();
			if (!name)
				return input.focus();
			ui.hideModal();
			return callAdd(name, tunnel.value).then(check).then((res) => this.refresh().then(() => {
				if (!this.data.settings.endpoint)
					notify(_('Client angelegt. Für den QR-Code bitte zuerst den Endpoint in den Einstellungen eintragen.'), 'warning');
				return this.showQRById(res.id);
			})).catch(() => {});
		};
		const input = nameInput('', _('z. B. Handy, Laptop …'), submit);
		ui.showModal(_('Neuer Client'), [
			field(_('Name'), input),
			field(_('Tunnel'), tunnel, TUNNEL_HELP),
			modalActions(_('Anlegen'), 'cbi-button-positive', submit)
		]);
		input.focus();
	},

	editClient: function(peer) {
		const tunnel = tunnelSelect(peer.tunnel ?? '');
		const submit = () => {
			const changed = tunnel.value != (peer.tunnel ?? '');
			ui.hideModal();
			return this.act(callUpdate(peer.id, input.value, undefined, changed ? tunnel.value : undefined), () => {
				if (changed && peer.has_config)
					notify(_('Tunnel geändert: Den QR-Code auf dem Gerät neu scannen, damit die Änderung greift.'), 'warning');
			});
		};
		const input = nameInput(peer.name, null, submit);
		const rekey = () => {
			if (!confirm(_('Neuen Schlüssel für „%s“ erzeugen? Die bisherige Konfiguration auf dem Gerät funktioniert danach nicht mehr.').format(peer.name)))
				return;
			ui.hideModal();
			return callRekey(peer.id).then(check).then(() => this.refresh()).then(() => {
				notify(_('Neuer Schlüssel erzeugt. Bitte den QR-Code auf dem Gerät neu scannen.'));
				return this.showQRById(peer.id);
			}).catch(() => {});
		};
		ui.showModal(_('Client bearbeiten'), [
			field(_('Name'), input),
			peer.site ? E('p', { 'class': 'alert-message' }, _('Dieser Peer ist eine Standort-Kopplung (fester Endpoint oder ganze Netze). Tunnel-Modus und Schlüssel werden auf dem anderen Router eingestellt, daher lässt sich hier nur der Name ändern.')) : '',
			peer.site ? '' : field(_('Tunnel'), tunnel, TUNNEL_HELP),
			peer.site ? '' : field(_('Schlüssel'), E('button', { 'class': 'btn cbi-button-negative', 'click': rekey }, _('Neuen Schlüssel erzeugen')),
				peer.has_config ? _('Zum Beispiel wenn das Gerät verloren ging. Name und IP bleiben gleich.')
				                : _('Für diesen Client ist kein privater Schlüssel gespeichert. Mit einem neuen Schlüssel gibt es auch einen QR-Code.')),
			modalActions(_('Speichern'), 'cbi-button-positive', submit)
		]);
		input.focus();
	},

	deleteClient: function(peer) {
		ui.showModal(_('„%h“ löschen?').format(peer.name), [
			E('p', peer.site ? _('Achtung: Das ist eine Standort-Kopplung zu einem anderen Router. Die Verbindung dorthin bricht ab. Das lässt sich nicht rückgängig machen.')
			                 : _('Der Client kann sich danach nicht mehr verbinden. Das lässt sich nicht rückgängig machen.')),
			modalActions(_('Löschen'), 'cbi-button-negative', () => {
				ui.hideModal();
				return this.act(callDelete(peer.id));
			})
		]);
	},

	toggleClient: function(peer) {
		return this.act(callUpdate(peer.id, undefined, !peer.disabled));
	},

	showSettings: function() {
		const st = this.data.settings, srv = this.data.server;
		const f = {
			endpoint: textInput('endpoint', st.endpoint || this.data.ddns_hint, 'vpn.example.com'),
			port: textInput('port', srv.port),
			dns: textInput('dns', st.dns, '192.168.1.1'),
			allowed_ips: textInput('allowed_ips', st.allowed_ips),
			keepalive: textInput('keepalive', st.keepalive),
			mtu: textInput('mtu', st.mtu, _('automatisch'))
		};
		const preset = (label, val) => E('button', { 'class': 'btn cbi-button', 'style': 'margin:.3em .3em 0 0',
			'click': () => { f.allowed_ips.value = val; } }, label);

		ui.showModal(_('Einstellungen'), [
			field(_('Endpoint'), f.endpoint,
				_('DynDNS-Name oder öffentliche IP. Optional mit eigenem Port (z. B. <code>vpn.example.com:443</code>), wenn ein vorgeschalteter Router einen anderen externen Port weiterleitet.')),
			field(_('Port (UDP)'), f.port, _('Port, auf dem WireGuard auf dem Router lauscht. Eine Änderung erfordert, dass alle Clients neu eingerichtet werden.')),
			field(_('DNS für Clients'), f.dns),
			field(_('Erlaubte Netze'), E('div', {}, [ f.allowed_ips, E('div', {}, [
				preset(_('Alles durch den Tunnel'), '0.0.0.0/0, ::/0'),
				preset(_('Nur Heimnetz'), (this.data.home_nets ?? []).join(', '))
			]) ]), _('AllowedIPs in der Client-Konfiguration')),
			field(_('Keepalive (Sek.)'), f.keepalive),
			field(_('MTU'), f.mtu, _('Leer lassen für automatisch. Bei PPPoE/DS-Lite ggf. 1280–1380.')),
			E('p', { 'style': 'opacity:.75' }, _('Änderungen gelten für neu erzeugte QR-Codes und Konfigurationen.')),
			modalActions(_('Speichern'), 'cbi-button-positive', () => {
				if (f.port.value.trim() != (srv.port ?? '') &&
				    !confirm(_('Port wirklich ändern? Alle Clients müssen danach neu eingerichtet werden.')))
					return;
				ui.hideModal();
				return this.act(callSettings(f.endpoint.value, f.port.value, f.dns.value, f.allowed_ips.value, f.keepalive.value, f.mtu.value),
					() => notify(_('Gespeichert')));
			})
		]);
	},

	/* ---------- rendering ---------- */

	renderSetup: function() {
		const srv = this.data.server;
		const port = textInput('port', '51820');
		const subnet = textInput('subnet', '10.8.0.1/24');
		const ipv6 = E('input', { 'type': 'checkbox' });
		const fw = E('input', { 'type': 'checkbox', 'checked': '' });

		if (srv.error)
			return E('div', { 'class': 'alert-message warning' }, [ srv.error ]);

		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('WireGuard einrichten')),
			E('p', {}, _('Das Interface <strong>%h</strong> existiert noch nicht. Es wird ganz normal in /etc/config/network angelegt und ist danach auch unter Netzwerk → Schnittstellen sichtbar.').format(srv.name)),
			field(_('Port (UDP)'), port),
			field(_('Server-Adresse im VPN'), subnet, _('Adresse des Routers im VPN mit Präfix')),
			field(_('IPv6'), E('label', {}, [ ipv6, ' ', _('IPv6 im Tunnel (ULA + NAT66 auf WAN)') ])),
			field(_('Firewall'), E('label', {}, [ fw, ' ', _('Firewall-Zone und Portfreigabe anlegen') ])),
			E('div', { 'class': 'cbi-page-actions' }, E('button', {
				'class': 'btn cbi-button-apply',
				'click': ui.createHandlerFn(this, () => callSetup(port.value, subnet.value, ipv6.checked, fw.checked)
					.then(check).then(() => { notify(_('WireGuard eingerichtet')); return this.refresh(); })
					.then(() => { if (!this.data.settings.endpoint) this.showSettings(); }).catch(() => {}))
			}, _('Einrichten')))
		]);
	},

	renderPeers: function() {
		const d = this.data;
		const online = d.peers.filter((p) => !p.disabled && p.last_handshake && d.now - p.last_handshake < ONLINE_SECS).length;

		const rows = d.peers.map((p) => {
			const on = !p.disabled && p.last_handshake && d.now - p.last_handshake < ONLINE_SECS;
			const status = p.disabled ? _('deaktiviert') : (on ? _('online') : fmtAgo(d.now, p.last_handshake));
			const dim = p.disabled ? 'opacity:.55' : '';
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td', 'style': dim, 'data-title': _('Name') }, [ dot(on), E('strong', {}, [ p.name ]),
					p.site ? E('small', { 'style': 'display:block;opacity:.7;margin-left:1.1em' }, _('Standort-Kopplung'))
					       : (p.tunnel ? E('small', { 'style': 'display:block;opacity:.7;margin-left:1.1em' }, [ TUNNEL_LABELS[p.tunnel] ?? '' ]) : '') ]),
				E('td', { 'class': 'td', 'style': dim, 'data-title': _('Adresse') }, [ p.addresses.join(', ') ]),
				E('td', { 'class': 'td', 'style': dim, 'data-title': _('Status') }, [
					status,
					p.endpoint && on ? E('br') : '', p.endpoint && on ? E('small', {}, [ p.endpoint ]) : ''
				]),
				E('td', { 'class': 'td', 'style': dim, 'data-title': _('Traffic') }, (p.rx || p.tx) ? '↓ %s  ↑ %s'.format(fmtBytes(p.tx), fmtBytes(p.rx)) : '–'),
				E('td', { 'class': 'td cbi-section-actions' }, E('div', {}, [
					E('button', {
						'class': 'btn cbi-button cbi-button-action', 'disabled': p.has_config ? null : '',
						'title': p.has_config ? _('QR-Code und Konfiguration') : _('Kein privater Schlüssel gespeichert'),
						'click': ui.createHandlerFn(this, 'showQR', p)
					}, _('QR-Code')), ' ',
					E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, 'toggleClient', p) },
						p.disabled ? _('Aktivieren') : _('Deaktivieren')), ' ',
					E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, 'editClient', p) }, _('Bearbeiten')), ' ',
					E('button', { 'class': 'btn cbi-button cbi-button-negative', 'click': ui.createHandlerFn(this, 'deleteClient', p) }, _('Löschen'))
				]))
			]);
		});

		const table = E('table', { 'class': 'table cbi-section-table' }, [
			E('tr', { 'class': 'tr table-titles' }, [
				E('th', { 'class': 'th' }, _('Name')),
				E('th', { 'class': 'th' }, _('Adresse')),
				E('th', { 'class': 'th' }, _('Status')),
				E('th', { 'class': 'th' }, _('Traffic')),
				E('th', { 'class': 'th cbi-section-actions' }, '')
			]),
			...(rows.length ? rows : [ E('tr', { 'class': 'tr placeholder' },
				E('td', { 'class': 'td' }, E('em', {}, _('Noch keine Clients. Leg den ersten an und scanne den QR-Code mit der WireGuard-App.')))) ])
		]);

		return E('div', { 'class': 'cbi-section' }, [
			d.port_open ? '' : E('div', { 'class': 'alert-message warning' }, [
				_('Der Port %h/UDP ist in der Firewall nicht von WAN aus freigegeben. Clients können sich von unterwegs nicht verbinden.').format(d.server.port),
				' ', E('a', { 'class': 'btn', 'href': L.url('admin/network/firewall/rules') }, _('Zu den Firewall-Regeln'))
			]),
			d.settings.endpoint ? '' : E('div', { 'class': 'alert-message warning' }, [
				_('Noch kein Endpoint eingetragen. Ohne DynDNS-Name oder öffentliche IP können Clients den Router nicht finden.'), ' ',
				E('button', { 'class': 'btn', 'click': ui.createHandlerFn(this, 'showSettings') }, _('Jetzt eintragen'))
			]),
			E('div', { 'style': 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.5em' }, [
				E('h3', { 'style': 'margin:0' }, d.peers.length ? _('Clients (%d von %d online)').format(online, d.peers.length) : _('Clients')),
				E('div', {}, [
					E('button', { 'class': 'btn cbi-button', 'click': ui.createHandlerFn(this, 'showSettings') }, _('Einstellungen')), ' ',
					E('button', { 'class': 'btn cbi-button-add', 'click': ui.createHandlerFn(this, 'addClient') }, _('Neuer Client'))
				])
			]),
			table
		]);
	},

	// Interface picker: server interfaces selectable, outgoing tunnels shown but locked.
	renderIfaceSelect: function() {
		const d = this.data, cur = d.settings.interface;
		const list = d.interfaces ?? [];
		if (!list.length)
			return d.server.name;
		const opts = list.map((i) => E('option', {
			'value': i.name, 'selected': i.name == cur ? '' : null, 'disabled': i.outgoing ? '' : null
		}, [ i.outgoing ? _('%s (ausgehender Tunnel, wird nicht verändert)').format(i.name) : i.name ]));
		if (!list.some((i) => i.name == cur))
			opts.push(E('option', { 'value': cur, 'selected': '' }, [ _('%s (neu anlegen)').format(cur) ]));
		return E('select', { 'class': 'cbi-input-select', 'style': 'width:auto;margin:0 .3em',
			'change': ui.createHandlerFn(this, (ev) => this.act(callSetIface(ev.target.value))) }, opts);
	},

	renderAll: function() {
		const d = this.data, srv = d.server;
		const head = E('div', { 'class': 'cbi-map-descr', 'style': 'display:flex;align-items:center;flex-wrap:wrap' }, [
			dot(srv.up), _('Interface'), this.renderIfaceSelect(),
			'· %s'.format(!srv.exists ? _('nicht eingerichtet') : (srv.up ? _('aktiv') : _('nicht aktiv'))),
			srv.port ? _(' · Port %s').format(srv.port) : ''
		]);
		dom.content(this.root, [ head, srv.exists ? this.renderPeers() : this.renderSetup() ]);
	},

	render: function(data) {
		this.data = data;
		this.root = E('div', {});
		this.renderAll();
		poll.add(() => {
			// don't redraw while a dialog is open
			if (!document.body.classList.contains('modal-overlay-active') &&
			    document.activeElement?.tagName != 'SELECT')
				return this.refresh();
		}, 5);
		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('WireGuard Clients')),
			this.root
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
