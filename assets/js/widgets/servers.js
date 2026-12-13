class ServerWidget extends BaseWidget {
  constructor(id, options) {
    super(id, options);
    this.size = options.size || 'medium';
    this.serverId = options.serverId || null;
    this.apiUrl = options.apiUrl || '/api/server-status';
    this.title = options.title || 'Server Status';
    this._defaultConfig = {
      showCpu: true, showRam: true, showDisk: true, showUptime: true, showLoad: true,
      alertOfflineEnabled: true,
      alertCpuEnabled: true, alertCpuThreshold: 90,
      alertRamEnabled: true, alertRamThreshold: 90,
      alertDiskEnabled: true, alertDiskThreshold: 90
    };
    this._configSchema = [
      { key: 'showCpu', label: 'Показывать CPU', type: 'checkbox' },
      { key: 'showRam', label: 'Показывать RAM', type: 'checkbox' },
      { key: 'showDisk', label: 'Показывать Disk', type: 'checkbox' },
      { key: 'showUptime', label: 'Показывать Uptime', type: 'checkbox' },
      { key: 'showLoad', label: 'Показывать Load', type: 'checkbox' },
      { key: '_alertSection', label: 'Мониторинг критических состояний', type: 'section' },
      { key: 'alertOfflineEnabled', label: 'Опрос сервера по SSH (доступность и метрики)', type: 'checkbox' },
      { key: 'alertCpuEnabled', label: 'Следить за CPU', type: 'checkbox' },
      { key: 'alertCpuThreshold', label: 'Порог CPU (%)', type: 'range', min: 50, max: 100, step: 1 },
      { key: 'alertRamEnabled', label: 'Следить за RAM', type: 'checkbox' },
      { key: 'alertRamThreshold', label: 'Порог RAM (%)', type: 'range', min: 50, max: 100, step: 1 },
      { key: 'alertDiskEnabled', label: 'Следить за Disk', type: 'checkbox' },
      { key: 'alertDiskThreshold', label: 'Порог Disk (%)', type: 'range', min: 50, max: 100, step: 1 }
    ];
  }

  render() {
    this.element.innerHTML = '<div class="widget-header"><h3>' + this.title + '</h3><div class="widget-header-actions"><button class="widget-settings-btn" title="Settings">\u2699</button><span class="last-update">--:--</span></div></div><div class="widget-body" id="servers-' + this.id + '"><div class="server-card"><div class="hostname-line">Loading...</div><div class="server-metrics"><div class="metric metric-cpu"><span class="metric-label cpu-label">CPU</span><div class="progress-bar"><div class="progress-fill" style="width:0%"></div></div><span class="metric-value cpu-value">--%</span></div><div class="metric metric-ram"><span class="metric-label ram-label">RAM</span><div class="progress-bar"><div class="progress-fill" style="width:0%"></div></div><span class="metric-value ram-value">--%</span></div><div class="metric metric-disk"><span class="metric-label disk-label">Disk</span><div class="progress-bar"><div class="progress-fill" style="width:0%"></div></div><span class="metric-value disk-value">--%</span></div><div class="metric inline metric-uptime"><span class="metric-label">Uptime</span><span class="metric-value uptime-value">--</span></div><div class="metric inline metric-load"><span class="metric-label">Load (1/5/15m)</span><span class="metric-value load-value">-- / -- / --</span></div></div></div></div>';
    const btn = this.element.querySelector('.widget-settings-btn');
    if (btn) btn.addEventListener('click', () => this.toggleSettings());
  }

  async update() {
    if (!this.getConfig('alertOfflineEnabled', true)) {
      this.updateUI({ online: null });
      return;
    }
    let data;
    try {
      const res = await fetch(this.apiUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (e) {
      return;
    }

    if (this.serverId) {
      const server = data[this.serverId] || this.getFallback();
      server.id = this.serverId;
      this.updateUI(server);
    }
  }

  getFallback() {
    return { id: 'unknown', online: false, cpu: 0, ram: 0, disk: 0, uptime: 'OFFLINE', load1: 0, load5: 0, load15: 0, name: 'Unknown', cpu_model: '', cpu_cores: 0, total_ram: '', total_disk: '' };
  }

  updateUI(server) {
    const body = this.element.querySelector('.widget-body');
    const hostEl = body.querySelector('.hostname-line');
    const disabled = !this.getConfig('alertOfflineEnabled', true) || server.online === null;
    body.querySelector('.server-metrics').style.display = disabled ? 'none' : '';
    if (disabled) {
      hostEl.textContent = 'Мониторинг отключён';
      body.querySelectorAll('.alert-pending').forEach(el => el.remove());
      this.element.querySelector('.last-update').textContent = '--:--';
      return;
    }

    this.element.querySelector('.last-update').textContent = new Date().toLocaleTimeString();
    // Toggle metric visibility based on config
    const metrics = { cpu: 'metric-cpu', ram: 'metric-ram', disk: 'metric-disk', uptime: 'metric-uptime', load: 'metric-load' };
    for (const [key, cls] of Object.entries(metrics)) {
      const el = body.querySelector('.' + cls);
      if (el) el.style.display = this.getConfig('show' + key.charAt(0).toUpperCase() + key.slice(1), true) ? '' : 'none';
    }

    // Hostname line
    const statusClass = server.online ? 'status-online' : 'status-offline';
    const statusText = server.online ? 'Online' : 'Offline';
    if (hostEl) hostEl.innerHTML = '<span class="status-indicator ' + statusClass + '\"></span> ' + (server.name || server.id) + ' \u2014 ' + statusText;

    // Update labels with absolute values
    const cpuInfo = server.cpu_model || '';
    const cpuCores = server.cpu_cores ? ' (' + server.cpu_cores + 'c)' : '';
    const ramInfo = server.total_ram || '';
    const diskInfo = server.total_disk || '';

    const cpuLabel = body.querySelector('.cpu-label');
    const ramLabel = body.querySelector('.ram-label');
    const diskLabel = body.querySelector('.disk-label');

    if (cpuLabel) cpuLabel.textContent = 'CPU' + (cpuInfo ? ' \u2014 ' + cpuInfo + cpuCores : '');
    if (ramLabel) ramLabel.textContent = 'RAM' + (ramInfo ? ' \u2014 ' + ramInfo : '');
    if (diskLabel) diskLabel.textContent = 'Disk' + (diskInfo ? ' \u2014 ' + diskInfo : '');

    // Bars
    const setBar = (cls, val) => {
      const el = body.querySelector('.' + cls);
      if (!el) return;
      const metricEl = el.closest('.metric');
      const bar = metricEl?.querySelector('.progress-fill');
      const num = typeof val === 'number' ? val : 0;
      if (bar) {
        bar.style.width = Math.min(num, 100) + '%';
        if (num > 80) bar.style.background = '#ff5500';
        else if (num > 50) bar.style.background = '#ffcc00';
        else bar.style.background = '#00ff88';
      }
      el.textContent = num + '%';

      // Threshold line
      const metricName = cls.replace('-value', '');
      const thresholdKey = 'alert' + metricName.charAt(0).toUpperCase() + metricName.slice(1) + 'Threshold';
      const threshold = this.getConfig(thresholdKey, 90);
      let line = metricEl?.querySelector('.threshold-line');
      if (!line && metricEl) {
        line = document.createElement('div');
        line.className = 'threshold-line';
        line.style.cssText = 'position:absolute;top:0;bottom:0;width:2px;background:#ff0044;opacity:0.7;z-index:2;';
        const barContainer = metricEl.querySelector('.progress-bar');
        if (barContainer) {
          barContainer.style.position = 'relative';
          barContainer.appendChild(line);
        }
      }
      if (line) {
        line.style.left = Math.min(threshold, 100) + '%';
        line.title = 'Порог: ' + threshold + '%';
      }
    };

    const cpuVal = server.online ? (server.cpu || 0) : 0;
    const ramVal = server.online ? (server.ram || 0) : 0;
    const diskVal = server.online ? (server.disk || 0) : 0;

    setBar('cpu-value', cpuVal);
    setBar('ram-value', ramVal);
    setBar('disk-value', diskVal);

    const setVal = (cls, val) => {
      const el = body.querySelector('.' + cls);
      if (el) el.textContent = val;
    };

    setVal('uptime-value', server.online ? (server.uptime || '--') : 'OFFLINE');
    setVal('load-value', (server.load1 != null ? server.load1.toFixed(2) : '--') + ' / ' + (server.load5 != null ? server.load5.toFixed(2) : '--') + ' / ' + (server.load15 != null ? server.load15.toFixed(2) : '--'));

    // --- Server-side alerts: backend checks thresholds, we only display ---
    if (window.alertManager && server.alerts && server.alerts.length > 0) {
      for (const alert of server.alerts) {
        window.alertManager.trigger(alert);
        // If alert has description — it already fired, remove pending indicator
        if (alert.description) {
          const metricEl = body.querySelector('.metric-' + (alert.metric || '').toLowerCase());
          if (metricEl) {
            const pendingEl = metricEl.querySelector('.alert-pending');
            if (pendingEl) pendingEl.remove();
          }
        } else if (alert.consecutive_hits && alert.consecutive_threshold) {
          // Show pending accumulation in the metric bar
          const metricEl = body.querySelector('.metric-' + (alert.metric || '').toLowerCase());
          if (metricEl) {
            let pendingEl = metricEl.querySelector('.alert-pending');
            if (!pendingEl) {
              pendingEl = document.createElement('span');
              pendingEl.className = 'alert-pending';
              pendingEl.style.cssText = 'display:block;font-size:10px;color:#ff8800;margin-top:2px;';
              metricEl.appendChild(pendingEl);
            }
            pendingEl.textContent = '⚠ ' + alert.consecutive_hits + '/' + alert.consecutive_threshold;
          }
        }
      }
    } else if (server.alerts && server.alerts.length === 0) {
      // Clear all pending indicators when condition resolved
      body.querySelectorAll('.alert-pending').forEach(el => el.remove());
    }
  }
}

window.ServerWidget = ServerWidget;
