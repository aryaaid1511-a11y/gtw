const { Buffer } = require('buffer');
const FILES = {};
module.exports = {
  FILES,
  readFileSync: n => { if (!FILES[n]) throw new Error('File tidak ditemukan: ' + n); return Buffer.from(FILES[n]); },
  statSync: n => ({ size: FILES[n].length }),
  writeFileSync: (n, b) => { FILES[n] = b; }
};
