const { openBrowser } = require('./browser.cjs');

async function check() {
  const browser = await openBrowser();
  try {
    const version = await browser.version();
    console.log('[CRIS] Navegador pronto:', version.product);
  } finally {
    await browser.close();
  }
}

check().catch(error => {
  console.error('[CRIS] Falha na verificação do navegador:', error.message);
  process.exitCode = 1;
});
