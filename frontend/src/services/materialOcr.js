// Normaliza o contraste de páginas ilustradas antes da leitura em português.
function prepare(source) {
  const small = Math.max(source.width, source.height) < 900;
  const scale = Math.min(4.5, 2300 / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.round(source.width * scale);
  const h = canvas.height = Math.round(source.height * scale);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  const rgba = pixels.data;
  const ink = new Uint8Array(w*h);
  let dark = 0;
  for (let n = 0; n < ink.length; n++) {
    const i = n * 4;
    ink[n] = (rgba[i] + 2*rgba[i+1] + rgba[i+2])/4;
    if (ink[n] < 115) dark++;
  }
  if (dark > ink.length * .60) for (let i = 0; i < ink.length; i++) ink[i] = 255 - ink[i];
  // Longos traços sob os títulos costumam fundir as letras em uma única forma.
  for (let y = 0; y < h; y++) {
    let start = 0;
    for (let x = 0; x <= w; x++) {
      if (x < w && ink[y*w+x] < 110) continue;
      if (x-start > w*.22) {
        const mid = y*w + Math.floor((start+x)/2);
        if (ink[mid-10*w] > 150 || ink[mid+10*w] > 150) ink.fill(255, y*w+start, y*w+x);
      }
      start = x+1;
    }
  }
  for (let n = 0; n < ink.length; n++) {
    const i = n*4;
    rgba[i] = rgba[i+1] = rgba[i+2] = small ? ink[n] : (ink[n] < 153 ? 0 : 255);
  }
  ctx.putImageData(pixels, 0, 0);
  // Um corredor branco persistente entre duas regiões de texto indica duas colunas.
  const counts = new Uint32Array(w);
  for (let y = Math.floor(h*.18); y < h*.88; y++) {
    for (let x = 0; x < w; x++) if (ink[y*w+x] < 125) counts[x]++;
  }
  let gutter = 0, start = Math.floor(w*.46);
  for (let x = start; x < w*.55; x++) {
    if (counts[x] > .012*h) start = x+1;
    if (x-start > .012*w) gutter = Math.floor((x+start)/2);
  }
  return { canvas, gutter };
}

export async function openOcr() {
  const { createWorker } = await import('tesseract.js');
  const root = new URL((process.env.PUBLIC_URL || '') + '/ocr/', window.location.href).href;
  const worker = await createWorker('por', 1, {
    workerPath: root + 'worker.min.js', corePath: root, langPath: root.slice(0,-1),
  });
  return {
    close: () => worker.terminate(),
    async read(source) {
      const { canvas, gutter } = prepare(source);
      await worker.setParameters({ tessedit_pageseg_mode: '3' });
      const recognize = async (options = {}) => {
        const { data } = await worker.recognize(canvas, options, { blocks: true, text: true });
        return (data.blocks || []).flatMap(block => block.paragraphs.flatMap(p => p.lines.map(line => ({
          confidence: line.confidence,
          text: line.text.trim(), x: line.bbox.x0 / canvas.width, y: line.bbox.y0 / canvas.height,
          end: line.bbox.x1 / canvas.width, height: (line.bbox.y1 - line.bbox.y0) / canvas.height,
        }))));
      };
      const lines = await recognize();
      if (gutter && lines.filter(l => l.x < .4 && l.end > .6).length > 5) {
        const column = (left, width) => recognize({ rectangle: { left, top:0, width, height:canvas.height } });
        const left = await column(0, gutter);
        const right = await column(gutter, canvas.width-gutter);
        if (left.length && right.length) return [...left, ...right];
      }
      return lines;
    },
  };
}
