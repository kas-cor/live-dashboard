const assert = require('node:assert/strict');
global.window = {};
require('../assets/js/core.js');
global.BaseWidget = window.BaseWidget;
require('../assets/js/widgets/servers.js');
const widget = new window.ServerWidget('otdelka', { serverId: 'otdelka-store' });
const host = {}, metrics = { style: {} };
const body = {
  querySelector: key => ({ '.hostname-line': host, '.server-metrics': metrics })[key],
  querySelectorAll: () => []
};
widget.element = { querySelector: key => key === '.widget-body' ? body : {} };
window.alertManager = { trigger: () => assert.fail('unexpected alert') };
widget.config = { alertOfflineEnabled: false };
widget.updateUI({ online: false, alerts: [{ description: 'Offline' }] });
assert.equal(metrics.style.display, 'none');
assert.match(host.textContent, /отключён/);
widget.config.alertOfflineEnabled = true;
widget.updateUI({ online: true, name: 'test', alerts: [] });
assert.equal(metrics.style.display, '');
assert.match(host.innerHTML, /Online/);
