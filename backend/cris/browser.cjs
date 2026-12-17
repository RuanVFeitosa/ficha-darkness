const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');

async function browserConfig() {
  if (process.env.CRIS_CHROME_PATH) return { executable: process.env.CRIS_CHROME_PATH };
  if (process.platform === 'linux' && (process.env.RENDER === 'true' || process.env.RENDER_SERVICE_ID)) return packagedChromium();
  const candidates = process.platform === 'win32'
    ? [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(base => ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'].map(file => path.join(base, file)))
    : ['/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const file of candidates) {
    try { await fs.access(file); return { executable: file }; } catch {}
  }
  if (process.platform === 'linux') return packagedChromium();
  throw new Error('Instale o Edge ou Chrome no servidor ou configure CRIS_CHROME_PATH.');
}

async function packagedChromium() {
  const { default: chromium } = await import('@sparticuz/chromium');
  const executable = await chromium.executablePath();
  return { executable, args: chromium.args, shell: true };
}

// Headless Shell may announce the socket only on stderr, without DevToolsActivePort.
function announcedEndpoint(log) {
  return log.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\w-]+)(?=\s)/)?.[1];
}

// This browser belongs to the importer only. Never attach to the user's browsing session.
async function openBrowser() {
  const { executable, args = [], shell } = await browserConfig();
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
    let startupLog = '', endpoint;
    child = spawn(executable, [...args, ...(shell ? [] : ['--headless=new']), '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--disable-background-networking', '--window-size=1440,1000',
      '--user-data-dir=' + profile, '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', 'about:blank'],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    child.on('error', error => { startupError = error; });
    child.stderr.setEncoding('utf8').on('data', chunk => {
      if (endpoint) return;
      startupLog = (startupLog + chunk).slice(-2048);
      endpoint = announcedEndpoint(startupLog);
    });
    for (let i = 0; i < 150 && !endpoint; i++) {
      if (startupError) throw startupError;
      if (child.exitCode !== null || child.signalCode) {
        throw new Error('Chromium encerrou (' + (child.signalCode || child.exitCode) + '). ' + startupLog.trim());
      }
      const address = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      const [port, route] = address.trim().split(/\r?\n/);
      if (/^\d+$/.test(port) && /^\/devtools\/browser\/[\w-]+$/.test(route)) endpoint = 'ws://127.0.0.1:' + port + route;
      else await delay(100);
    }
    if (!endpoint) throw new Error('Chromium não iniciou em 15 s. ' + startupLog.trim());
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
      const timer = setTimeout(() => reject(new Error('Tempo de conexão esgotado.')), 10000);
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
    return { visit, close, version: () => send('Browser.getVersion') };
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = { openBrowser, browserConfig, announcedEndpoint };
