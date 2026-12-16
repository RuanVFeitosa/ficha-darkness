const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');

async function browserConfig() {
  if (process.env.CRIS_CHROME_PATH) return { executable: process.env.CRIS_CHROME_PATH };
  const candidates = process.platform === 'win32'
    ? [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(base => ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'].map(file => path.join(base, file)))
    : ['/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const file of candidates) {
    try { await fs.access(file); return { executable: file }; } catch {}
  }
  if (process.platform === 'linux') {
    const { default: chromium } = await import('@sparticuz/chromium');
    return { executable: await chromium.executablePath(), args: chromium.args };
  }
  throw new Error('Instale o Edge ou Chrome no servidor ou configure CRIS_CHROME_PATH.');
}

// This browser belongs to the importer only. Never attach to the user's browsing session.
async function openBrowser() {
  const { executable, args = [] } = await browserConfig();
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'ordem-cris-'));
  let child, socket, startupError, sequence = 0;
  const pending = new Map();
  function rejectPending() {
    for (const call of pending.values()) call.reject(new Error('Navegador encerrado.'));
    pending.clear();
  }
  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      if (socket?.readyState !== 1) return reject(new Error('Navegador indisponível.'));
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  async function close() {
    if (socket?.readyState === 1) {
      await Promise.race([send('Browser.close').catch(() => {}), delay(800)]);
      socket.close();
    }
    rejectPending();
    if (child?.pid && child.exitCode === null) {
      await Promise.race([new Promise(done => child.once('exit', done)), delay(900)]);
      if (child.exitCode === null) child.kill();
    }
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
  try {
    child = spawn(executable, [...args, '--headless=new', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--disable-background-networking', '--window-size=1440,1000',
      '--user-data-dir=' + profile, '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', 'about:blank'],
    { windowsHide: true, stdio: 'ignore' });
    child.on('error', error => { startupError = error; });
    let endpoint;
    for (let i = 0; i < 100 && !endpoint; i++) {
      if (startupError || child.exitCode !== null) throw startupError || new Error('O navegador encerrou durante a inicialização.');
      const address = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      const [port, route] = address.trim().split(/\r?\n/);
      if (/^\d+$/.test(port) && /^\/devtools\/browser\/[\w-]+$/.test(route)) endpoint = 'ws://127.0.0.1:' + port + route;
      else await delay(100);
    }
    if (!endpoint) throw new Error('O navegador não iniciou a tempo.');
    socket = new WebSocket(endpoint);
    socket.onclose = rejectPending;
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      const call = pending.get(message.id);
      if (!call) return;
      pending.delete(message.id);
      if (message.error) call.reject(new Error(message.error.message));
      else call.resolve(message.result);
    };
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Tempo de conexão esgotado.')), 5000);
      socket.onopen = () => { clearTimeout(timer); resolve(); };
      socket.onerror = () => { clearTimeout(timer); reject(new Error('Falha ao conectar ao navegador local.')); };
    });
    async function visit(id) {
      if (!/^[a-zA-Z0-9_-]{20}$/.test(id)) throw new Error('Agente inválido.');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const url = 'https://crisordemparanormal.com/agente/' + id;
      const { errorText } = await send('Page.navigate', { url }, sessionId);
      if (errorText) throw new Error(errorText);
      return async (reader, arg) => {
        const expression = 'location.origin === "https://crisordemparanormal.com" ? (' +
          reader.toString() + ')(' + JSON.stringify(arg ?? null) + ') : null';
        const { result, exceptionDetails } = await send('Runtime.evaluate', {
          expression, returnByValue: true, awaitPromise: true,
        }, sessionId);
        if (exceptionDetails) throw new Error('Falha ao ler o conteúdo público.');
        return result.value;
      };
    }
    return { visit, close };
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = { openBrowser, browserConfig };
