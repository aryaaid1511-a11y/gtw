const S = { prov: 'modrinth', page: 0, loading: false };
const cfKey = () => localStorage.getItem('cfkey') || '';
const info = (h) => { $('#s-info').innerHTML = h; };
const compact = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n || 0);

/* sumber */
$$('#seg2 button').forEach(b => b.onclick = () => {
  S.prov = b.dataset.m; $('#seg2').dataset.m = S.prov;
  $$('#seg2 button').forEach(x => x.classList.toggle('on', x === b));
  search(true);
});
$('#s-go').onclick = () => search(true);
$('#s-q').onkeydown = e => { if (e.key === 'Enter') search(true); };
$('#s-ver').onkeydown = $('#s-q').onkeydown;
$('#s-sort').onchange = () => search(true);
$('#s-more').onclick = () => search(false);

async function search(reset) {
  if (S.loading) return;
  if (reset) { S.page = 0; $('#s-list').innerHTML = ''; $('#s-more').style.display = 'none'; }
  if (S.prov === 'curseforge' && !cfKey()) {
    info('Isi API key CurseForge dulu. <a id="goset">Buka Setting</a>');
    $('#goset').onclick = () => show('settings'); return;
  }
  S.loading = true; info('Mencari...');
  const r = await api.search({ provider: S.prov, query: $('#s-q').value.trim(), mcVersion: $('#s-ver').value.trim(), sort: $('#s-sort').value, page: S.page, key: cfKey() });
  S.loading = false;
  if (!r.ok) return info('Gagal: ' + esc(r.error));
  const { hits, total } = r.result;
  info(hits.length || S.page ? `${total} hasil ditemukan` : 'Tidak ada hasil. Coba kata kunci atau versi lain.');
  hits.forEach(add);
  S.page++;
  $('#s-more').style.display = S.page * 20 < total ? 'block' : 'none';
}

function add(it) {
  const el = document.createElement('div'); el.className = 'item'; el.dataset.id = it.id;
  el.innerHTML = `<img alt=""><div class="meta"><b>${esc(it.title || '')}</b><small>oleh ${esc(it.author || '-')} &middot; &#8681; ${compact(it.downloads)}</small><p>${esc(it.desc || '')}</p>
    <div class="acts"><button class="primary dl">Unduh</button><button class="ghost web">Web</button></div><div class="bar"><i></i></div><div class="done"></div></div>`;
  const img = $('img', el); img.src = it.icon || 'logo.png'; img.onerror = () => { img.onerror = null; img.src = 'logo.png'; };
  $('.web', el).onclick = () => it.url && api.openExt(it.url);
  const dl = $('.dl', el);
  dl.onclick = async () => {
    dl.disabled = true; dl.textContent = 'Mengunduh...'; el.classList.add('dling'); $('.bar i', el).style.width = '2%';
    const r = await api.download({ provider: it.provider, id: it.id, mcVersion: $('#s-ver').value.trim(), key: cfKey() });
    el.classList.remove('dling'); dl.disabled = false; dl.textContent = 'Unduh';
    if (!r.ok) return toast('Gagal: ' + r.error);
    if (r.result.external) { toast('Pembuat melarang unduhan di luar CurseForge. Membuka halaman web...'); return it.url && api.openExt(it.url); }
    if (r.result.matched === false) toast('Versi yang diminta tidak ada, yang diunduh versi terbaru.');
    const p = r.result.path;
    $('.done', el).innerHTML = `Tersimpan: ${esc(r.result.name)}<div class="acts" style="margin-top:8px"><button class="ghost c1">Convert</button><button class="ghost c2">Optimize</button><button class="ghost c3">Folder</button></div>`;
    $('.c1', el).onclick = () => { setSrc('convert', p); show('convert'); };
    $('.c2', el).onclick = () => { setSrc('optimize', p); show('optimize'); };
    $('.c3', el).onclick = () => api.reveal(p);
  };
  $('#s-list').append(el);
}
api.onDl(({ id, p }) => { const b = $(`.item[data-id="${CSS.escape(String(id))}"] .bar i`); if (b) b.style.width = p + '%'; });

/* tampilkan pack populer saat pertama kali halaman dibuka */
let first = true;
$$('[data-v=search]').forEach(b => b.addEventListener('click', () => { if (first) { first = false; search(true); } }));

/* setting API key */
$('#cfkey').value = cfKey();
$('#cfsave').onclick = () => { localStorage.setItem('cfkey', $('#cfkey').value.trim()); toast('API key tersimpan'); };
$('#cfweb').onclick = () => api.openExt('https://console.curseforge.com/');
