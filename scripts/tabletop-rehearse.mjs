import { readFile } from 'node:fs/promises';
import { stdin } from 'node:process';
import { text } from 'node:stream/consumers';
import { rehearseMigration } from '../frontend/src/tabletop/core/migrationRehearsal.js';

// Leitura local, sem persistência. A saída omite IDs, nomes, posições e mídia.
const file = process.argv[2];
if (!file) {
  console.error('Uso: node scripts/tabletop-rehearse.mjs <campanha.json ou ->');
  process.exitCode = 1;
} else {
  try {
    const json = file === '-' ? await text(stdin) : await readFile(file, 'utf8');
    const result = await rehearseMigration(json);
    const { campaignId, ...inventory } = result.before;
    const conflicts = new Map();
    for (const { code } of result.projection.issues) {
      conflicts.set(code, (conflicts.get(code) || 0) + 1);
    }
    console.log(JSON.stringify({
      inventory,
      conflicts: Object.fromEntries(conflicts),
      inputSha256: result.backup.sha256,
      projectionSha256: result.projectionHash,
      restored: true,
    }, null, 2));
    if (conflicts.size) process.exitCode = 2;
  } catch {
    console.error('Não foi possível verificar a campanha. Confira o arquivo e o formato do snapshot JSON.');
    process.exitCode = 1;
  }
}
