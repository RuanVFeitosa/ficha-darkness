const fs=require('fs');
const path=require('path');
const root=path.dirname(require.resolve('pdfjs-dist/package.json'));
const target=path.join(__dirname,'../public/pdfjs');
fs.mkdirSync(target,{recursive:true});
for(const name of ['pdf.worker.min.mjs','pdf.renderer.min.mjs'])fs.copyFileSync(path.join(root,'build',name),path.join(target,name));
for(const name of ['cmaps','standard_fonts','wasm','iccs'])fs.cpSync(path.join(root,name),path.join(target,name),{recursive:true});
fs.copyFileSync(path.join(root,'LICENSE'),path.join(target,'LICENSE'));

// Serve the OCR worker, engine and Portuguese model from this site.
const ocr = path.join(__dirname, '../public/ocr');
fs.mkdirSync(ocr, {recursive:true});
const engine = path.dirname(require.resolve('tesseract.js-core'));
for (const file of fs.readdirSync(engine).filter(name => name.endsWith('-lstm.wasm.js'))) {
  fs.copyFileSync(path.join(engine,file), path.join(ocr,file));
}
fs.copyFileSync(require.resolve('tesseract.js/dist/worker.min.js'),path.join(ocr,'worker.min.js'));
fs.copyFileSync(require.resolve('@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz'),path.join(ocr,'por.traineddata.gz'));
for (const pkg of ['tesseract.js','tesseract.js-core']) {
  fs.copyFileSync(require.resolve(pkg + (pkg === 'tesseract.js' ? '/LICENSE.md' : '/LICENSE')), path.join(ocr, pkg + '-LICENSE.txt'));
}
