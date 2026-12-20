import engine from './engine.js';
import { CapacitorHttp } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { FILES } from './shims/fs.js';

window.setImmediate = window.setImmediate || (f => setTimeout(f, 0));
window.__FILES = FILES;
let logCb = () => {}, progCb = () => {}, dlCb = () => {};
const UA = 'ToolsOptimizeMine/1.50 (Android; by MorganTzyy)', enc = encodeURIComponent;

const hget = async (url, headers = {}) => {
  const r = await CapacitorHttp.get({ url, headers: { 'User-Agent': UA, ...headers } });
  if (r.status === 401 || r.status === 403) throw new Error('Akses ditolak (cek API key)');
  if (r.status >= 400) throw new Error('Server membalas HTTP ' + r.status);
  return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
};
const b64ToBytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const bytesToB64 = u => new Promise(res => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.readAsDataURL(new Blob([u])); });

/* Modrinth */
const MR = 'https://api.modrinth.com/v2';
async function mrSearch({ query, mcVersion, sort, page }) {
  const facets = [['project_type:resourcepack']];
  if (mcVersion) facets.push([`versions:${mcVersion}`]);
  const index = { popular: 'downloads', new: 'updated' }[sort] || 'relevance';
  const j = await hget(`${MR}/search?query=${enc(query || '')}&facets=${enc(JSON.stringify(facets))}&index=${index}&limit=20&offset=${page * 20}`);
  return { total: j.total_hits, hits: j.hits.map(h => ({ provider: 'modrinth', id: h.project_id, title: h.title, desc: h.description, icon: h.icon_url, author: h.author, downloads: h.downloads, url: `https://modrinth.com/resourcepack/${h.slug}` })) };
}
async function mrFile({ id, mcVersion }) {
  let vs = [], matched = true;
  if (mcVersion) vs = await hget(`${MR}/project/${enc(id)}/version?game_versions=${enc(JSON.stringify([mcVersion]))}`);
  if (!vs.length) { matched = !mcVersion; vs = await hget(`${MR}/project/${enc(id)}/version`); }
  if (!vs.length) throw new Error('Tidak ada file untuk diunduh');
  const f = vs[0].files.find(x => x.primary) || vs[0].files[0];
  return { url: f.url, name: f.filename, matched };
}
/* CurseForge */
const CF = 'https://api.curseforge.com/v1';
const cf = (p, key) => { if (!key) throw new Error('API key CurseForge belum diisi (menu Setting)'); return hget(CF + p, { 'x-api-key': key, Accept: 'application/json' }); };
async function cfSearch({ query, mcVersion, sort, page, key }) {
  const sf = { popular: 2, new: 3 }[sort] || 1;
  let p = `/mods/search?gameId=432&classId=12&searchFilter=${enc(query || '')}&sortField=${sf}&sortOrder=desc&pageSize=20&index=${page * 20}`;
  if (mcVersion) p += `&gameVersion=${enc(mcVersion)}`;
  const j = await cf(p, key);
  return { total: j.pagination ? j.pagination.totalCount : j.data.length, hits: j.data.map(m => ({ provider: 'curseforge', id: m.id, title: m.name, desc: m.summary, icon: m.logo && m.logo.thumbnailUrl, author: (m.authors && m.authors[0] || {}).name, downloads: m.downloadCount, url: m.links && m.links.websiteUrl })) };
}
async function cfFile({ id, mcVersion, key }) {
  let r = null, matched = true;
  if (mcVersion) r = await cf(`/mods/${enc(id)}/files?pageSize=1&gameVersion=${enc(mcVersion)}`, key);
  if (!r || !r.data.length) { matched = !mcVersion; r = await cf(`/mods/${enc(id)}/files?pageSize=1`, key); }
  if (!r.data.length) throw new Error('Tidak ada file untuk diunduh');
  const f = r.data[0]; let url = f.downloadUrl;
  if (!url) { try { url = (await cf(`/mods/${enc(id)}/files/${f.id}/download-url`, key)).data; } catch {} }
  return { url, name: f.fileName, matched };
}
async function download(a) {
  const info = a.provider === 'curseforge' ? await cfFile(a) : await mrFile(a);
  if (!info.url) return { external: true };
  dlCb({ id: a.id, p: 30 });
  const r = await CapacitorHttp.get({ url: info.url, responseType: 'blob', headers: { 'User-Agent': UA } });
  if (r.status >= 400) throw new Error('Gagal mengunduh (HTTP ' + r.status + ')');
  const name = (info.name || 'texturepack.zip').replace(/[\\/:*?"<>|]/g, '_');
  FILES[name] = b64ToBytes(r.data); dlCb({ id: a.id, p: 100 });
  return { path: name, name, matched: info.matched };
}
const wrap = async fn => { try { return { ok: true, result: await fn() }; } catch (e) { return { ok: false, error: e.message }; } };

window.api = {
  pick: () => new Promise(res => {
    const i = document.createElement('input'); i.type = 'file';
    i.onchange = async () => { const f = i.files[0]; if (!f) return res(null); FILES[f.name] = new Uint8Array(await f.arrayBuffer()); res(f.name); };
    i.addEventListener('cancel', () => res(null)); i.click();
  }),
  save: async p => { const n = window.prompt('Nama file hasil:', p); return n ? n.trim() : null; },
  run: job => wrap(() => {
    if (!['convert', 'optimize'].includes(job.type)) throw new Error('Job tidak valid');
    return engine[job.type](job, m => logCb(m), v => progCb(v));
  }),
  reveal: async name => {
    try {
      const data = await bytesToB64(FILES[name]);
      const w = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
      await Share.share({ title: name, url: w.uri, dialogTitle: 'Simpan / Bagikan' });
    } catch (e) { if (!/cancel/i.test(e.message)) alert('Gagal: ' + e.message); }
  },
  search: a => wrap(() => (a.provider === 'curseforge' ? cfSearch(a) : mrSearch(a))),
  download: a => wrap(() => download(a)),
  openExt: u => { if (/^https:\/\//.test(u)) window.open(u, '_blank'); },
  theme: () => {}, pathFor: () => '', onDrop: () => {},
  onLog: cb => { logCb = cb; }, onProg: cb => { progCb = cb; }, onDl: cb => { dlCb = cb; }
};
