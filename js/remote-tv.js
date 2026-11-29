(() => {
  const API = 'https://multivista-remote-control.onrender.com';
  const TOKEN_KEY = 'multivista-tv-device-token';
  let deviceToken = localStorage.getItem(TOKEN_KEY) || '';
  let socket = null, pairTimer = null, pairRemaining = 0;
  const $ = selector => document.querySelector(selector);
  function toastRemote(text) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = text; el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2600);
  }
  async function ensureDevice() {
    if (deviceToken) return;
    const response = await fetch(API + '/api/tv/register', { method: 'POST' });
    if (!response.ok) throw new Error('No se pudo registrar este dispositivo');
    const data = await response.json();
    deviceToken = data.deviceToken;
    localStorage.setItem(TOKEN_KEY, deviceToken);
  }
  function snapshot() {
    return {
      connected: true,
      theme: document.body.classList.contains('light-mode') ? 'light' : 'dark',
      cleanView: document.body.classList.contains('clean-view'),
      panels: Array.from(document.querySelectorAll('#dashboard .panel')).map((card, index) => ({
        index: index + 1,
        name: card.querySelector('.panel-name')?.textContent || 'Panel ' + (index + 1),
        url: card.querySelector('.panel-foot span')?.textContent || '',
        status: card.querySelector('.panel-state')?.textContent?.replace(/^●\s*/, '') || 'LISTO'
      }))
    };
  }
  function publishState() {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'state', state: snapshot() }));
  }
  function connect() {
    if (!deviceToken) return;
    socket = new WebSocket(API.replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(deviceToken));
    socket.onopen = () => { $('#remoteConnectionState').textContent = 'Conectado'; publishState(); };
    socket.onclose = () => { $('#remoteConnectionState').textContent = 'Desconectado'; setTimeout(connect, 4000); };
    socket.onerror = () => socket.close();
    socket.onmessage = event => {
      let data; try { data = JSON.parse(event.data); } catch { return; }
      if (data.type === 'command') handleCommand(data.command || {});
    };
  }
  function handleCommand(command) {
    switch (command.action) {
      case 'play_all': $('#playAllBtn')?.click(); break;
      case 'stop_all': $('#stopAllBtn')?.click(); break;
      case 'close_all': $('#closeAllBtn')?.click(); break;
      case 'toggle_clean': document.body.classList.toggle('clean-view'); break;
      case 'toggle_theme': $('#themeToggleBtn')?.click(); break;
      case 'add_stream': {
        const url = String(command.url || '').trim();
        const name = String(command.name || '').trim().slice(0, 80);
        if (!/^https?:\/\//i.test(url)) { toastRemote('URL remota no válida'); break; }
        if (document.querySelectorAll('#dashboard .panel').length >= 6) { toastRemote('Ya hay 6 paneles abiertos'); break; }
        if (typeof window.addStream === 'function') {
          window.addStream(name, url);
          const cards = document.querySelectorAll('#dashboard .panel');
          const last = cards[cards.length - 1];
          last?.querySelector('.placeholder .button')?.click();
        }
        break;
      }
      default: toastRemote('Comando remoto no reconocido');
    }
    setTimeout(publishState, 400);
  }
  async function showPairCode() {
    try {
      await ensureDevice();
      const response = await fetch(API + '/api/pair/start', { method: 'POST', headers: { 'X-Device-Token': deviceToken } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo generar el código');
      $('#remotePairCode').textContent = data.code;
      pairRemaining = data.expiresIn;
      $('#remotePairExpiry').textContent = 'Expira en ' + pairRemaining + ' segundos';
      clearInterval(pairTimer);
      pairTimer = setInterval(() => {
        pairRemaining--;
        $('#remotePairExpiry').textContent = pairRemaining > 0 ? 'Expira en ' + pairRemaining + ' segundos' : 'Código vencido. Genera uno nuevo.';
        if (pairRemaining <= 0) clearInterval(pairTimer);
      }, 1000);
      $('#remotePairDialog').showModal();
    } catch (error) { toastRemote(error.message); }
  }
  function addPairingUI() {
    const options = $('#optionsMenu');
    if (options) {
      const button = document.createElement('button');
      button.id = 'remotePairBtn'; button.className = 'button secondary'; button.textContent = '⌁ Vincular dispositivo';
      button.addEventListener('click', showPairCode);
      options.append(button);
    }
    const dialog = document.createElement('dialog');
    dialog.id = 'remotePairDialog'; dialog.className = 'dialog';
    dialog.innerHTML = '<div class="dialog-head"><div><h2>Vincular dispositivo</h2><p>Ingresa este código en el mando remoto de otro PC, teléfono o tablet.</p></div><button type="button" class="icon-button" id="closeRemotePair">×</button></div><div class="remote-pair-code" id="remotePairCode">------</div><p id="remotePairExpiry" class="dialog-hint">El código expira en 2 minutos y solo puede utilizarse una vez.</p><div class="dialog-actions"><button type="button" class="button secondary" id="newRemotePair">Generar otro código</button><button type="button" class="button primary" id="doneRemotePair">Listo</button></div>';
    document.body.append(dialog);
    $('#closeRemotePair').onclick = () => dialog.close();
    $('#doneRemotePair').onclick = () => dialog.close();
    $('#newRemotePair').onclick = showPairCode;
    const style = document.createElement('style');
    style.textContent = '.remote-pair-code{font-size:clamp(38px,9vw,58px);font-weight:800;letter-spacing:.28em;text-align:center;padding:22px 0;font-variant-numeric:tabular-nums;color:var(--accent,#2585ff)}';
    document.head.append(style);
    const status = document.createElement('span');
    status.id = 'remoteConnectionState'; status.textContent = 'Conectando…'; status.style.cssText = 'font-size:11px;color:var(--muted,#9aa);margin-left:8px';
    $('.top-actions')?.append(status);
  }
  function observeChanges() {
    const dashboard = $('#dashboard');
    if (dashboard) new MutationObserver(publishState).observe(dashboard, { childList: true, subtree: true, characterData: true });
    setInterval(publishState, 5000);
  }
  addPairingUI();
  ensureDevice().then(connect).catch(error => toastRemote('Control remoto: ' + error.message));
  observeChanges();
})();
