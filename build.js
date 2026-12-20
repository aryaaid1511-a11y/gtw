const esbuild = require('esbuild'), fs = require('fs'), path = require('path');
const abs = p => path.resolve(__dirname, p);
fs.rmSync('www', { recursive: true, force: true }); fs.mkdirSync('www');
esbuild.buildSync({
  entryPoints: ['entry.js'], bundle: true, minify: true, outfile: 'www/bundle.js', platform: 'browser', target: 'chrome90',
  inject: [abs('shims/buffer-inject.js')], define: { global: 'window' },
  alias: { fs: abs('shims/fs.js'), path: abs('shims/path.js'), crypto: abs('shims/crypto.js') }
});
const rd = f => fs.readFileSync(path.join('src', f), 'utf8');
let html = rd('index.html')
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
  .replace('<script src="app.js"></script>', '<script src="bundle.js"></script>\n<script src="app.js"></script>')
  .replace('Buka folder', 'Simpan / Bagikan');
let app = rd('app.js')
  .replace('Seret &amp; lepas texture pack di sini', 'Ketuk untuk memilih texture pack')
  .replace('atau klik untuk memilih (.zip / .mcpack)', 'File .zip / .mcpack')
  .replace('Klik atau seret file lain untuk mengganti', 'Ketuk untuk mengganti file');
fs.writeFileSync('www/index.html', html);
fs.writeFileSync('www/app.js', app);
fs.writeFileSync('www/search.js', rd('search.js').replace('>Folder<', '>Simpan<'));
fs.writeFileSync('www/styles.css', rd('styles.css') + '\n@media all{' + fs.readFileSync('mobile.css', 'utf8') + '}');
fs.copyFileSync('src/logo.png', 'www/logo.png');
console.log('Build selesai -> www/');
