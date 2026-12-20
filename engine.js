const fs = require('fs'), path = require('path'), crypto = require('crypto');
const JSZip = require('jszip'), UPNG = require('upng-js');

const DIRS = [['block','blocks'],['item','items'],['entity','entity'],['environment','environment'],['gui','ui'],
  ['particle','particle'],['painting','painting'],['map','map'],['misc','misc'],['colormap','colormap'],['models/armor','models/armor']];
const W = 'oak|spruce|birch|jungle|acacia|dark_oak', T = 'sword|pickaxe|axe|shovel|hoe', G = `${T}|helmet|chestplate|leggings|boots`;
const r = (p, s) => [new RegExp(p), s];
const J2B = [r(`^(${W})_planks$`,'planks_$1'), r(`^(${W})_log$`,'log_$1'), r(`^(${W})_log_top$`,'log_$1_top'),
  r(`^(${W})_leaves$`,'leaves_$1'), r('^grass_block_top$','grass_top'), r('^grass_block_side$','grass_side'),
  r(`^wooden_(${T})$`,'wood_$1'), r(`^golden_(${G})$`,'gold_$1')];
const B2J = [r(`^planks_(${W})$`,'$1_planks'), r(`^log_(${W})$`,'$1_log'), r(`^log_(${W})_top$`,'$1_log_top'),
  r(`^leaves_(${W})$`,'$1_leaves'), r('^grass_top$','grass_block_top'), r('^grass_side$','grass_block_side'),
  r(`^wood_(${T})$`,'wooden_$1'), r(`^gold_(${G})$`,'golden_$1')];

const rename = (b, rules) => { for (const [re, s] of rules) if (re.test(b)) return b.replace(re, s); return b; };
function mapPath(rel, toB) {
  const pairs = toB ? DIRS : DIRS.map(([j, b]) => [b, j]), rules = toB ? J2B : B2J;
  for (const [s, d] of pairs) if (rel.startsWith(s + '/')) {
    let rest = rel.slice(s.length + 1);
    if (['blocks','items','block','item'].includes(d) && !rest.includes('/')) {
      const i = rest.lastIndexOf('.'); rest = rename(rest.slice(0, i), rules) + rest.slice(i);
    }
    return d + '/' + rest;
  }
  return rel;
}
const parse = b => JSON.parse(b.toString('utf8').replace(/^\uFEFF/, ''));
const descText = d => typeof d === 'string' ? d : Array.isArray(d) ? d.map(descText).join('') : (d && d.text) || '';
const tick = () => new Promise(res => setImmediate(res));
const gen = (zip, prog) => zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }, m => prog(90 + m.percent / 10));
const norm = f => f.name.replace(/\\/g, '/');

async function convert({ src, dst, toBedrock, packFormat }, log, prog) {
  const zi = await JSZip.loadAsync(fs.readFileSync(src)), zo = new JSZip();
  const files = Object.values(zi.files).filter(f => !f.dir);
  let name = path.parse(src).name, desc = '', done = 0, skipped = 0;
  for (const f of files) {
    const low = norm(f), depth = low.split('/').length - 1;
    try {
      if (toBedrock && low.endsWith('pack.mcmeta') && depth <= 1) desc = descText(parse(await f.async('nodebuffer')).pack?.description);
      if (!toBedrock && low.endsWith('manifest.json') && depth <= 1) { const h = parse(await f.async('nodebuffer')).header || {}; name = h.name || name; desc = h.description || ''; }
    } catch {}
  }
  let i = 0;
  for (const f of files) {
    i++;
    const low = norm(f), depth = low.split('/').length - 1, base = low.split('/').pop().toLowerCase();
    const png = base.endsWith('.png');
    let out = null, m;
    if (toBedrock) {
      if (png && (m = low.match(/(?:^|\/)assets\/minecraft\/textures\/(.+)$/))) out = 'textures/' + mapPath(m[1], true);
      else if (base === 'pack.png' && depth <= 1) out = 'pack_icon.png';
    } else {
      if (png && (m = low.match(/(?:^|\/)textures\/(.+)$/))) out = 'assets/minecraft/textures/' + mapPath(m[1], false);
      else if (base === 'pack_icon.png' && depth <= 1) out = 'pack.png';
    }
    if (out) { zo.file(out, await f.async('nodebuffer')); done++; } else skipped++;
    if (i % 25 === 0) { prog(i / files.length * 90); await tick(); }
  }
  if (toBedrock) {
    zo.file('manifest.json', JSON.stringify({ format_version: 2,
      header: { name, description: desc || name, uuid: crypto.randomUUID(), version: [1,0,0], min_engine_version: [1,16,0] },
      modules: [{ type: 'resources', uuid: crypto.randomUUID(), version: [1,0,0] }] }, null, 2));
  } else {
    zo.file('pack.mcmeta', JSON.stringify({ pack: { pack_format: packFormat || 34, description: desc || name } }, null, 2));
  }
  const buf = await gen(zo, prog); fs.writeFileSync(dst, buf);
  log(`${done} file dikonversi, ${skipped} file dilewati (tidak kompatibel).`);
  log(`Disimpan: ${dst}`);
  return { done, skipped, size: buf.length, dst };
}

const JUNK_NAMES = new Set(['thumbs.db', '.ds_store', 'desktop.ini']);
const JUNK_EXT = new Set(['.psd','.xcf','.blend','.bak','.tmp','.kra','.ase','.aseprite','.pdn','.ai','.svg']);
const DOC_EXT = new Set(['.txt','.md','.url','.html']);
const KEEP = new Set(['pack.mcmeta','pack.png','manifest.json','pack_icon.png']);

function optPng(buf, lossy) {
  try {
    const img = UPNG.decode(buf);
    if (img.frames && img.frames.length > 1) return buf;
    const out = Buffer.from(UPNG.encode(UPNG.toRGBA8(img), img.width, img.height, lossy ? 256 : 0));
    return out.length < buf.length ? out : buf;
  } catch { return buf; }
}
const minJson = b => { try { return Buffer.from(JSON.stringify(parse(b))); } catch { return b; } };

async function optimize({ src, dst, docs, json, lossy }, log, prog) {
  const before = fs.statSync(src).size, zi = await JSZip.loadAsync(fs.readFileSync(src)), zo = new JSZip();
  const files = Object.values(zi.files).filter(f => !f.dir);
  let removed = 0, i = 0;
  for (const f of files) {
    i++;
    const low = norm(f).toLowerCase(), base = low.split('/').pop(), dot = base.lastIndexOf('.'), ext = dot >= 0 ? base.slice(dot) : '';
    let junk = low.startsWith('__macosx/') || JUNK_NAMES.has(base) || JUNK_EXT.has(ext);
    if (docs && DOC_EXT.has(ext) && !low.includes('/')) junk = true;
    if (junk && !KEEP.has(base)) { removed++; log(`Hapus: ${f.name}`); }
    else {
      let data = await f.async('nodebuffer');
      if (ext === '.png') data = optPng(data, lossy);
      else if (json && (ext === '.json' || ext === '.mcmeta')) data = minJson(data);
      zo.file(f.name, data);
    }
    if (i % 10 === 0) { prog(i / files.length * 90); await tick(); }
  }
  const buf = await gen(zo, prog); fs.writeFileSync(dst, buf);
  log(`${removed} file tidak penting dihapus.`);
  log(`Ukuran: ${(before/1024).toFixed(1)} KB -> ${(buf.length/1024).toFixed(1)} KB`);
  log(`Disimpan: ${dst}`);
  return { removed, before, after: buf.length, dst };
}

module.exports = { convert, optimize };
