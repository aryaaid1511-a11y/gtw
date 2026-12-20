const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const state = { convert: { src: '', dst: '' }, optimize: { src: '', dst: '' }, mode: 'j2b', busy: false, cur: null };
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kb = n => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB';

/* toast */
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }

/* navigasi */
function show(v) {
  $$('.view').forEach(e => e.classList.toggle('active', e.id === 'v-' + v));
  $$('nav button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
}
$$('[data-v]').forEach(b => b.onclick = () => show(b.dataset.v));

/* bintang galaxy */
const stars = (() => {
  const c = $('#stars'), x = c.getContext('2d'); let on = false, raf, list = [];
  function size() {
    c.width = innerWidth; c.height = innerHeight;
    list = Array.from({ length: Math.floor(innerWidth * innerHeight / 5500) }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: Math.random() * 1.4 + .2, s: Math.random() * .18 + .02, p: Math.random() * 6 }));
  }
  function draw(t) {
    x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff';
    for (const s of list) {
      s.y += s.s; if (s.y > c.height) { s.y = 0; s.x = Math.random() * c.width; }
      x.globalAlpha = .35 + .65 * Math.abs(Math.sin(t / 1100 + s.p));
      x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  addEventListener('resize', size); size();
  return { set(v) {
    if (v && !on) { on = true; c.style.opacity = 1; raf = requestAnimationFrame(draw); }
    else if (!v && on) { on = false; c.style.opacity = 0; setTimeout(() => !on && cancelAnimationFrame(raf), 700); }
  } };
})();

/* tema */
function setTheme(t) {
  document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); api.theme(t);
  $$('.tcard').forEach(c => c.classList.toggle('on', c.dataset.t === t)); stars.set(t === 'galaxy');
}
$$('.tcard').forEach(c => c.onclick = () => setTheme(c.dataset.t));
setTheme(localStorage.getItem('theme') || 'galaxy');

/* run box */
$$('.runzone').forEach(z => z.append($('#runbox').content.cloneNode(true)));
$('.runzone[data-k=convert] .go').textContent = 'Mulai Convert';
$('.runzone[data-k=optimize] .go').textContent = 'Mulai Optimize';
const zone = k => $(`.runzone[data-k=${k}]`);
const setProg = (k, p) => { $('.bar i', zone(k)).style.width = p + '%'; };

/* drop zone */
function defOut(k, p) {
  const m = p.match(/^(.*)\.(\w+)$/);
  return k === 'optimize' ? m[1] + '_optimized.' + m[2] : m[1] + (state.mode === 'j2b' ? '_Bedrock.mcpack' : '_Java.zip');
}
function renderDrop(k) {
  const s = state[k], d = $(`.drop[data-k=${k}]`), o = $(`.out[data-k=${k}]`);
  d.classList.toggle('has', !!s.src);
  d.innerHTML = s.src
    ? `<div class="ico">&#10003;</div><b>${esc(s.src.split(/[\\/]/).pop())}</b><small>Klik atau seret file lain untuk mengganti</small>`
    : `<div class="ico">&#8679;</div><b>Seret &amp; lepas texture pack di sini</b><small>atau klik untuk memilih (.zip / .mcpack)</small>`;
  o.innerHTML = s.dst ? `<span>Hasil: ${esc(s.dst)}</span><a>Ubah</a>` : '';
  const a = $('a', o); if (a) a.onclick = async () => { const p = await api.save(s.dst); if (p) { s.dst = p; renderDrop(k); } };
}
function setSrc(k, p) {
  if (!p || !/\.(zip|mcpack)$/i.test(p)) return toast('Pilih file .zip atau .mcpack');
  state[k].src = p; state[k].dst = defOut(k, p); zone(k).querySelector('.result').classList.remove('show'); setProg(k, 0); renderDrop(k);
}
['convert', 'optimize'].forEach(k => {
  const d = $(`.drop[data-k=${k}]`); renderDrop(k);
  d.onclick = async () => setSrc(k, await api.pick());
  d.ondragover = e => { e.preventDefault(); d.classList.add('over'); };
  d.ondragleave = () => d.classList.remove('over');
  d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); };
  $('.go', zone(k)).onclick = () => run(k);
});
api.onDrop((k, p) => {
  if (!k) { const v = $('.view.active').id.slice(2); if (v !== 'convert' && v !== 'optimize') return; k = v; }
  setSrc(k, p);
});
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());

/* arah convert */
$$('#seg button').forEach(b => b.onclick = () => {
  state.mode = b.dataset.m; $('#seg').dataset.m = state.mode;
  $$('#seg button').forEach(x => x.classList.toggle('on', x === b));
  $('#pfbox').classList.toggle('hide', state.mode === 'j2b');
  if (state.convert.src) { state.convert.dst = defOut('convert', state.convert.src); renderDrop('convert'); }
});
$('#pfbox').classList.add('hide');

/* jalankan */
api.onLog(m => { if (state.cur) { const l = $('.log', zone(state.cur)); l.textContent += m + '\n'; l.scrollTop = l.scrollHeight; } });
api.onProg(p => state.cur && setProg(state.cur, p));

async function run(k) {
  const s = state[k]; if (state.busy) return;
  if (!s.src) return toast('Pilih file texture pack dulu');
  state.busy = true; state.cur = k;
  const z = zone(k), btn = $('.go', z); btn.disabled = true; z.classList.add('busy');
  $('.log', z).textContent = ''; $('.result', z).classList.remove('show'); setProg(k, 2);
  const job = k === 'convert'
    ? { type: 'convert', src: s.src, dst: s.dst, toBedrock: state.mode === 'j2b', packFormat: +$('#pf').value || 34 }
    : { type: 'optimize', src: s.src, dst: s.dst, docs: $('#o-docs').checked, json: $('#o-json').checked, lossy: $('#o-lossy').checked };
  const r = await api.run(job);
  state.busy = false; btn.disabled = false; z.classList.remove('busy');
  if (!r.ok) { setProg(k, 0); $('.log', z).textContent += 'ERROR: ' + r.error; return toast('Gagal: ' + r.error); }
  setProg(k, 100);
  const x = r.result;
  $('.rt', z).innerHTML = k === 'convert'
    ? `<b>Convert selesai</b><span>${x.done} file dikonversi, ${x.skipped} dilewati &middot; ${kb(x.size)}</span>`
    : `<b>Optimize selesai &middot; hemat ${Math.max(0, (1 - x.after / x.before) * 100).toFixed(1)}%</b><span>${kb(x.before)} &rarr; ${kb(x.after)} &middot; ${x.removed} file dihapus</span>`;
  $('.open', z).onclick = () => api.reveal(x.dst);
  $('.result', z).classList.add('show');
}
