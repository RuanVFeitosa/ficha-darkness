import React, { useEffect, useRef, useState } from 'react';
import { readMaterials } from '../../services/materialImport';
import { categories } from '../../services/materialParser';

export default function MaterialImport({ publish }) {
  const active = useRef(null);
  const [progress, setProgress] = useState('');
  const [report, setReport] = useState([]);
  useEffect(() => () => active.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    const { files, tipo, categoria } = event.currentTarget.elements;
    const controller = active.current = new AbortController();
    const { signal } = controller;
    setReport([]);
    for (const file of Array.from(files.files)) {
      if (signal.aborted) break;
      try {
        const items = await readMaterials(file, tipo.value, categoria.value,
          message => setProgress(file.name+' · '+message), signal);
        if (signal.aborted) break;
        if (items.length > 800 || new Blob([JSON.stringify(items)]).size > 4000000)
          throw new Error('Divida o arquivo em partes menores.');
        setProgress('Publicando '+file.name);
        const result = await publish(items);
        if (!result) break;
        const repeated = items.length-result.importados;
        setReport(prev => [...prev, file.name+' · Novos itens: '+result.importados+' · Repetidos: '+repeated]);
      } catch (err) {
        setReport(prev => [...prev, file.name+' · '+(signal.aborted ? 'Leitura cancelada.' : err.message)]);
      }
    }
    active.current = null;
    setProgress('');
  }

  return <details className="lobby-card lobby-import">
    <summary>Importar PDF ou imagens</summary>
    <form onSubmit={submit}>
      <p>Até 25 MB e 100 páginas por arquivo. O texto será publicado automaticamente para quem tem acesso à biblioteca. Confira nomes, números e efeitos após a leitura.</p>
      <fieldset disabled={!!progress}>
        <label>Arquivos<input name="files" type="file" accept=".pdf,image/png,image/jpeg,image/webp" multiple required /></label>
        <div className="lobby-row">
          <label>Material<select name="tipo"><option>Homebrew</option><option>Suplemento</option></select></label>
          <label>Categoria da importação<select name="categoria"><option value="">Detectar automaticamente</option>
            {categories.map(c => <option key={c}>{c}</option>)}</select></label>
        </div>
        <button>Importar na campanha</button>
      </fieldset>
      {progress && <div className="lobby-row"><span role="status">{progress}</span>
        <button type="button" onClick={() => active.current?.abort()}>Cancelar leitura</button></div>}
      <div aria-live="polite">{report.map((message,i) => <p key={i}>{message}</p>)}</div>
    </form>
  </details>;
}
