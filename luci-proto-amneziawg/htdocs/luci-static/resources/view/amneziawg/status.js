'use strict';
'require view';
'require rpc';
'require poll';
'require dom';
'require ui';


var callGetWgInstances = rpc.declare({
	object: 'luci.amneziawg',
	method: 'getWgInstances'
});

var callTestConnection = rpc.declare({
	object: "luci.amneziawg",
	method: "testConnection",
	params: ["iface", "endpoint_host"],
});

var callActivatePeer = rpc.declare({
	object: "luci.amneziawg",
	method: "activatePeer",
	params: ["iface", "section"],
});

function renderTestRow(label, ok, text) {
	var mark = ok === true ? "✅ " : ok === false ? "❌ " : "";
	return E("div", { class: "tr" }, [
		E("div", { class: "td left", style: "width:40%" }, [label]),
		E("div", { class: "td left" }, [mark + text]),
	]);
}

function renderConnectionTest(result, peerIsActive) {
	var rows = [];
	var exitInfo = {};

	if (!result || result.error) {
		return E("p", { class: "alert-message warning" }, [
			_("Test failed: %s").format(result ? result.error : _("no reply")),
		]);
	}

	if (peerIsActive) {
		rows.push(renderTestRow(_("Interface"), result.up, result.up ? _("up") : _("down")));

		if (result.up) {
			var handshakeAge = +result.handshake_age;
			rows.push(renderTestRow(
				_("Latest handshake"),
				handshakeAge >= 0 && handshakeAge < 180,
				handshakeAge < 0 ? _("never") : _("%ds ago").format(handshakeAge)
			));
			rows.push(renderTestRow(_("Endpoint"), null, result.endpoint || "-"));
			rows.push(renderTestRow(
				_("Ping 1.1.1.1 through tunnel"),
				+result.tunnel_ping_received > 0,
				_("%d/3 replies").format(+result.tunnel_ping_received) +
					(result.tunnel_ping_avg_ms ? ", " + result.tunnel_ping_avg_ms + " ms" : "")
			));

			try { exitInfo = JSON.parse(result.exit_info || "{}"); } catch (e) {}

			if (exitInfo.status == "success") {
				rows.push(renderTestRow(
					_("Exit IP"),
					true,
					"%s (%s, %s, %s)".format(exitInfo.query, exitInfo.country, exitInfo.city, exitInfo.isp)
				));
				rows.push(renderTestRow(
					_("Datacenter / VPN IP"),
					exitInfo.hosting ? null : true,
					exitInfo.hosting
						? _("yes: some services (for example Google Gemini) may block this IP")
						: _("no")
				));
			} else {
				rows.push(renderTestRow(_("Exit IP"), false, _("lookup failed")));
			}
		}
	} else {
		rows.push(E("p", [
			E("em", [_("This peer is not active. Only the endpoint is checked. Press ▶ to activate the peer for a full test.")]),
		]));
	}

	if (result.endpoint_host) {
		rows.push(renderTestRow(
			_("Ping endpoint %s").format(result.endpoint_host),
			+result.endpoint_ping_received > 0 ? true : null,
			+result.endpoint_ping_received > 0
				? _("%d/2 replies").format(+result.endpoint_ping_received) +
					(result.endpoint_ping_avg_ms ? ", " + result.endpoint_ping_avg_ms + " ms" : "")
				: _("no reply (the server may block ping)")
		));
	}

	return E("div", { class: "table" }, rows);
}

function handleTestConnection(interfaceName, endpointHost, peerIsActive, title) {
	ui.showModal(title, [E("p", { class: "spinning" }, [_("Testing connection…")])]);

	return callTestConnection(interfaceName, peerIsActive ? null : endpointHost)
		.then(function (result) {
			ui.showModal(title, [
				renderConnectionTest(result, peerIsActive),
				E("div", { class: "right" }, [
					E("button", { class: "btn cbi-button", click: ui.hideModal }, [_("Dismiss")]),
				]),
			]);
		})
		.catch(function (error) {
			ui.showModal(title, [
				E("p", { class: "alert-message warning" }, [_("Test failed: %s").format(error)]),
				E("div", { class: "right" }, [
					E("button", { class: "btn cbi-button", click: ui.hideModal }, [_("Dismiss")]),
				]),
			]);
		});
}

function timestampToStr(timestamp) {
	if (timestamp < 1)
		return _('Never', 'No AmneziaWG peer handshake yet');

	var seconds = (Date.now() / 1000) - timestamp;
	var ago;

	if (seconds < 60)
		ago = _('%ds ago').format(seconds);
	else if (seconds < 3600)
		ago = _('%dm ago').format(seconds / 60);
	else if (seconds < 86401)
		ago = _('%dh ago').format(seconds / 3600);
	else
		ago = _('over a day ago');

	return (new Date(timestamp * 1000)).toUTCString() + ' (' + ago + ')';
}

function handleInterfaceDetails(iface) {
	ui.showModal(_('Instance Details'), [
		ui.itemlist(E([]), [
			_('Name'), iface.name,
			_('Public Key'), E('code', [ iface.public_key ]),
			_('Listen Port'), iface.listen_port,
			_('Firewall Mark'), iface.fwmark != 'off' ? iface.fwmark : E('em', _('none'))
		]),
		E('div', { 'class': 'right' }, [
			E('button', {
				'class': 'btn cbi-button',
				'click': ui.hideModal
			}, [ _('Dismiss') ])
		])
	]);
}

function handlePeerDetails(peer) {
	ui.showModal(_('Peer Details'), [
		ui.itemlist(E([]), [
			_('Description'), peer.name,
			_('Public Key'), E('code', [ peer.public_key ]),
			_('Endpoint'), peer.endpoint,
			_('Allowed IPs'), (Array.isArray(peer.allowed_ips) && peer.allowed_ips.length) ? peer.allowed_ips.join(', ') : E('em', _('none')),
			_('Received Data'), '%1024mB'.format(peer.transfer_rx),
			_('Transmitted Data'), '%1024mB'.format(peer.transfer_tx),
			_('Latest Handshake'), timestampToStr(+peer.latest_handshake),
			_('Keep-Alive'), (peer.persistent_keepalive != 'off') ? _('every %ds', 'AmneziaWG keep alive interval').format(+peer.persistent_keepalive) : E('em', _('none')),
		]),
		E('div', { 'class': 'right' }, [
			E('button', {
				'class': 'btn cbi-button',
				'click': ui.hideModal
			}, [ _('Dismiss') ])
		])
	]);
}

function renderPeerTable(instanceName, peers) {
	var table = E('table', { 'class': 'table', 'id': 'peers-' + instanceName }, [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, [ _('Peer') ]),
			E('th', { 'class': 'th' }, [ _('Endpoint') ]),
			E('th', { 'class': 'th' }, [ _('Data Received') ]),
			E('th', { 'class': 'th' }, [ _('Data Transmitted') ]),
			E('th', { 'class': 'th' }, [ _('Latest Handshake') ])
		])
	]);

	cbi_update_table(table, peers.map(function(peer) {
		return [
			E('div', {
				'style': 'cursor:pointer',
				'click': ui.createHandlerFn(this, handlePeerDetails, peer)
			}, [
				E('p', [
					peer.name ? E('span', [ peer.name ]) : E('em', [ _('Untitled peer') ])
				]),
				E('span', {
					'class': 'ifacebadge hide-sm',
					'data-tooltip': _('Public key: %h', 'Tooltip displaying full AmneziaWG peer public key').format(peer.public_key)
				}, [
					E('code', [ peer.public_key.replace(/^(.{5}).+(.{6})$/, '$1…$2') ])
				])
			]),
			peer.endpoint,
			'%1024mB'.format(+peer.transfer_rx),
			'%1024mB'.format(+peer.transfer_tx),
			timestampToStr(+peer.latest_handshake)
		];
	}), E('em', [ _('No peers connected') ]));

	return table;
}

return view.extend({
	renderIfaces: function(ifaces) {
		var res = [
			E('h2', [ _('AmneziaWG Status') ])
		];

		for (var instanceName in ifaces) {
			res.push(
				E('h3', [ _('Instance "%h"', 'AmneziaWG instance heading').format(instanceName) ]),
				E('p', {
					'style': 'cursor:pointer',
					'click': ui.createHandlerFn(this, handleInterfaceDetails, ifaces[instanceName])
				}, [
					E('span', { 'class': 'ifacebadge' }, [
						E('img', { 'src': L.resource('icons', 'tunnel.png') }),
						'\xa0',
						instanceName
					]),
					E('span', { 'style': 'opacity:.8' }, [
						' · ',
						_('Port %d', 'AmneziaWG listen port').format(ifaces[instanceName].listen_port),
						' · ',
						E('code', { 'click': '' }, [ ifaces[instanceName].public_key ])
					])
				]),
				E('p', [
					E('button', {
						'class': 'btn cbi-button cbi-button-action',
						'click': ui.createHandlerFn(this, handleTestConnection, instanceName, null, true, _('Test %s').format(instanceName))
					}, [ _('Test connection') ])
				]),
				renderPeerTable(instanceName, ifaces[instanceName].peers)
			);
		}

		if (res.length == 1)
			res.push(E('p', { 'class': 'center', 'style': 'margin-top:5em' }, [
				E('em', [ _('No AmneziaWG interfaces configured.') ])
			]));

		return E([], res);
	},

	render: function() {
		poll.add(L.bind(function () {
			return callGetWgInstances().then(L.bind(function(ifaces) {
				dom.content(
					document.querySelector('#view'),
					this.renderIfaces(ifaces)
				);
			}, this));
		}, this), 5);

		return E([], [
			E('h2', [ _('AmneziaWG Status') ]),
			E('p', { 'class': 'center', 'style': 'margin-top:5em' }, [
				E('em', [ _('Loading data…') ])
			])
		]);
	},

	handleReset: null,
	handleSaveApply: null,
	handleSave: null
});
