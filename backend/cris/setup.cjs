const { execFileSync } = require('node:child_process');

function shouldInstall(env, platform, renderOnly) {
  if (platform !== 'linux') return false;
  if (!renderOnly) return true;
  return (env.RENDER === 'true' || Boolean(env.RENDER_SERVICE_ID)) && env.RENDER_SERVICE_TYPE !== 'static';
}

function setup() {
  const renderOnly = process.argv.includes('--render');
  if (!shouldInstall(process.env, process.platform, renderOnly)) return;
  if (!process.env.CRIS_CHROME_PATH) {
    console.log('[CRIS] Instalando Chromium para Linux.');
    // This package is separate from the React workspace and must survive production pruning.
    execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--prefix', __dirname,
      '--workspaces=false', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false'],
    { cwd: __dirname, stdio: 'inherit' });
  }
  execFileSync(process.execPath, [require.resolve('./check.cjs')], { stdio: 'inherit', timeout: 45000 });
}

if (require.main === module) setup();
module.exports = { shouldInstall };
