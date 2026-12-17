import { openPdf } from './storyPdf';
import { openOcr } from './materialOcr';
import { parseMaterials } from './materialParser';

export function pdfLines(items, viewport) {
  const spans = items.filter(item => item.str?.trim()).map(item => {
    const [x,y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    return { text: item.str.trim(), x: x/viewport.width, end: (x+item.width)/viewport.width,
      y: y/viewport.height, height: item.height/viewport.height };
  });
  const left = spans.filter(s => s.x < .32 && s.end <= .51);
  // O centro pode chegar como 0.49999998 após a conversão de coordenadas.
  const center = .495;
  const right = spans.filter(s => s.x >= center && s.x < .71);
  const columns = left.length >= 3 && right.length >= 3 &&
    spans.filter(s => s.x < .44 && s.end > .56).length < Math.min(left.length,right.length)*.25;
  const groups = columns ? [spans.filter(s => s.x < center), spans.filter(s => s.x >= center)] : [spans];
  return groups.flatMap(group => {
    const rows = [];
    for (const span of group.sort((a,b) => a.y-b.y)) {
      const row = rows[rows.length-1];
      if (row && span.y-row[0].y <= Math.max(.002, span.height*.35)) row.push(span);
      else rows.push([span]);
    }
    return rows.map(row => {
      row.sort((a,b) => a.x-b.x);
      return { ...row[0], text: row.map((s,i) => (i && s.x-row[i-1].end > .001 ? ' ' : '')+s.text).join('') };
    });
  });
}

export async function readMaterials(file, tipo, category, progress, signal) {
  if (file.size > 25*1024*1024) throw new Error('O limite é de 25 MB por arquivo.');
  let ocr, task;
  const pages = [];
  const scan = async source => {
    signal.throwIfAborted();
    if (!ocr) ocr = await openOcr();
    signal.throwIfAborted();
    return ocr.read(source);
  };
  try {
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      task = await openPdf(file);
      const pdf = await task.promise;
      if (pdf.numPages > 100) throw new Error('Divida o PDF em partes de até 100 páginas.');
      for (let i=1; i<=pdf.numPages; i++) {
        signal.throwIfAborted();
        progress('Página '+i+' de '+pdf.numPages);
        const page = await pdf.getPage(i);
        try {
          const original = page.getViewport({ scale: 1 });
          const content = await page.getTextContent().catch(() => ({ items: [] }));
          const lines = pdfLines(content.items, original);
          if (lines.reduce((sum,l) => sum+l.text.length,0) >= 40) pages.push(lines);
          else {
            const viewport = page.getViewport({ scale: 2300/Math.max(original.width,original.height) });
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
            const scanned = await scan(canvas);
            pages.push(scanned.length ? scanned : lines);
          }
        } finally { page.cleanup(); }
      }
    } else {
      progress('Lendo imagem');
      const image = await createImageBitmap(file);
      try { pages.push(await scan(image)); } finally { image.close(); }
    }
    signal.throwIfAborted();
    const items = parseMaterials(pages, file.name, tipo, category);
    if (!items.length) throw new Error('Nenhuma regra legível. Tente uma imagem mais nítida.');
    return items;
  } finally {
    await ocr?.close();
    await task?.destroy();
  }
}
