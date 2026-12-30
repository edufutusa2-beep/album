const API = 'https://utlwfiptdtwfcacnwscy.supabase.co/functions/v1/album';
const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } };
let me = store.get('name'), code = store.get('code');
let inside = false, cover = null, all = [], entries = [], entry = '', picked = null, photos = [], at = 0, vapid = '', wanted = new URLSearchParams(location.search).get('foto');

function toast(t) { const m = $('msg'); m.textContent = t; m.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => m.hidden = true, 3500); }
async function api(action, data = {}) {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-album-code': code }, body: JSON.stringify({ action, author: me, ...data }) }).catch(() => null);
  if (!r) throw new Error('Sin conexión');
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error); e.status = r.status; throw e; }
  return j;
}
function el(tag, props, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }

function show(login) {
  $('login').hidden = !login;
  $('book').hidden = $('filter').hidden = document.querySelector('header').hidden = login || !inside;
  $('cover').hidden = login || inside;
  document.querySelector('nav').hidden = login;
  if (login) $('banner').hidden = true;
}

async function load() {
  const r = await api('list');
  const current = wanted || photos[at]?.id;
  all = r.photos; entries = r.entries || []; vapid = r.vapid;
  if (wanted) { inside = true; entry = ''; }
  cover = r.cover;
  if (!entries.some((x) => x.id === entry)) entry = '';
  photos = inEntry(); fillEntries();
  const i = photos.findIndex((p) => p.id === current);
  at = i >= 0 ? i : Math.max(0, photos.length - 1);
  wanted = null;
  show(false); if (inside) { fillEntries(); render(); drawCover(); } else openCover();
  banner();
}

const inEntry = () => entry ? all.filter((p) => p.entry_id === entry) : all;
function options(select, first, value, withNew = true) {
  select.replaceChildren(el('option', { value: '', textContent: first }), ...entries.map((x) => el('option', { value: x.id, textContent: x.name })));
  if (withNew) select.append(el('option', { value: 'new', textContent: '+ Nueva entrada…' }));
  select.value = value;
}
function fillEntries() {
  options($('entries'), 'Todas las fotos', entry, false);
  $('rename').hidden = !entry;
}
// Si eligen «Nueva entrada», pide el nombre
function chosen(select) {
  if (select.value !== 'new') return { entry: select.value };
  const name = (prompt('Nombre de la entrada (un viaje, un momento especial…)') || '').trim();
  return name ? { entryName: name } : null;
}
$('entries').onchange = () => { entry = $('entries').value; photos = inEntry(); at = 0; $('rename').hidden = !entry; render(); };
$('rename').onclick = async () => {
  const old = entries.find((x) => x.id === entry)?.name;
  const name = prompt('Nuevo nombre. Déjalo vacío para quitar la entrada (las fotos se conservan).', old);
  if (name === null || name.trim() === old) return;
  try { await api('renameEntry', { entry, name }); await load(); } catch (e) { toast(e.message); }
};

function drawCover() {
  const img = $('coverImg');
  if (cover && !img.dataset.set) { img.src = cover; img.dataset.set = '1'; img.hidden = false; }
  $('setCover').hidden = !!cover || me.toLowerCase() !== 'edu';
  options($('coverEntry'), 'Todas las fotos', entry, false);
  if (!inside) backdrop(cover);
}
function openBook() {
  entry = $('coverEntry').value; photos = inEntry(); at = 0;
  inside = true; show(false); fillEntries(); render();
}
function openCover() {
  inside = false; show(false); drawCover();
  $('count').textContent = 'Portada'; $('prev').disabled = true; $('next').disabled = false;
}
$('enter').onclick = openBook;
$('home').onclick = openCover;
$('setCover').onclick = () => $('coverFile').click();
$('coverFile').onchange = async () => {
  const f = $('coverFile').files[0];
  $('coverFile').value = '';
  if (!f) return;
  try {
    const image = await shrink(f), img = $('coverImg');
    img.src = 'data:image/jpeg;base64,' + image; img.hidden = false; $('setCover').hidden = true;
    await new Promise((r) => setTimeout(r, 400));
    if (confirm('¿Poner esta foto de portada? Después no se podrá cambiar.')) { await api('cover', { image }); toast('Portada puesta'); }
    else { img.hidden = true; img.removeAttribute('src'); }
    await load();
  } catch (e) { toast(e.message); delete $('coverImg').dataset.set; $('coverImg').hidden = true; load().catch(() => {}); }
};

function backdrop(src) {
  $('bg').classList.toggle('on', !!src);
  if (src) $('bg').style.backgroundImage = `url("${src}")`;
}
function render() {
  const page = $('page'), p = photos[at];
  backdrop(p?.url);
  $('count').textContent = p ? `${at + 1} de ${photos.length}` : '';
  $('prev').disabled = false; $('next').disabled = at >= photos.length - 1;
  if (!p) { page.replaceChildren(el('p', { className: 'empty', textContent: entry ? 'Esta entrada aún no tiene fotos.' : 'El álbum está vacío. Toca «+ Foto» para pegar la primera.' })); return; }
  const day = new Date(p.taken_on + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const others = p.notes.filter((n) => n.author !== me).map((n) => el('div', { className: 'note' }, el('b', { textContent: n.author }), n.body));
  const mine = p.notes.find((n) => n.author === me)?.body || '';
  const area = el('textarea', { rows: 2, maxLength: 600, value: mine, placeholder: 'Escribe tu nota…', ariaLabel: 'Tu nota' });
  const save = el('button', { textContent: 'Guardar mi nota', hidden: true });
  area.oninput = () => save.hidden = area.value.trim() === mine;
  save.onclick = async () => {
    save.disabled = true;
    try { await api('note', { id: p.id, body: area.value }); await load(); toast('Nota guardada'); }
    catch (e) { toast(e.message); save.disabled = false; }
  };
  const title = el('input', { className: 'title', value: p.title || '', maxLength: 60, placeholder: 'Ponle un título…', ariaLabel: 'Título de la foto', enterKeyHint: 'done' });
  title.onkeydown = (e) => { if (e.key === 'Enter') title.blur(); };
  title.onchange = async () => {
    const value = title.value.trim();
    try { await api('title', { id: p.id, title: value }); p.title = value; toast('Título guardado'); }
    catch (e) { toast(e.message); }
  };
  const img = el('img', { src: p.url, alt: 'Foto del ' + day });
  img.onclick = () => { options($('move'), 'Sin entrada', p.entry_id || ''); $('big').src = p.url; $('viewer').showModal(); };
  page.replaceChildren(
    title,
    el('div', { className: 'polaroid' }, img, el('p', { textContent: [entries.find((x) => x.id === p.entry_id)?.name, day].filter(Boolean).join(' · ') })),
    ...(others.length ? [el('div', { className: 'notes' }, ...others)] : []), area, save);
}

function turn(step) {
  if (!inside) { if (step > 0) openBook(); return; }
  const n = at + step;
  if (n < 0) return openCover();
  if (n >= photos.length) return;
  $('page').classList.add('turn');
  setTimeout(() => { at = n; render(); $('page').classList.remove('turn'); }, 250);
}
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
let x0, y0;
for (const zone of [$('page'), $('cover')]) {
zone.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
zone.addEventListener('touchend', (e) => {
  if (/TEXTAREA|INPUT|SELECT|BUTTON/.test(e.target.tagName)) return;
  const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
});
}

async function subscribe() {
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(vapid.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await api('subscribe', { sub: sub.toJSON() });
}

function banner() {
  const b = $('banner');
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  b.hidden = true;
  if (!standalone && /iPhone|iPad/.test(navigator.userAgent)) {
    b.textContent = 'Para recibir avisos: toca Compartir en Safari, «Añadir a pantalla de inicio» y abre el álbum desde ese icono.'; b.hidden = false;
  } else if ('PushManager' in window && 'Notification' in window) {
    if (Notification.permission === 'granted') subscribe().catch(() => {});
    else if (Notification.permission === 'default') {
      const btn = el('button', { textContent: 'Activar avisos' });
      btn.onclick = async () => {
        try {
          if (await Notification.requestPermission() === 'granted') { await subscribe(); toast('Avisos activados'); }
          banner();
        } catch (e) { toast('No se han podido activar: ' + e.message); }
      };
      b.replaceChildren('Activa los avisos para saber cuándo hay una foto nueva.', btn); b.hidden = false;
    }
  }
}

$('login').onsubmit = async (e) => {
  e.preventDefault();
  me = $('name').value.trim(); code = $('code').value.trim();
  try { await load(); store.set('name', me); store.set('code', code); } catch (err) { toast(err.message); }
};

$('add').onclick = () => {
  $('upload').reset(); preview(null); options($('entry'), 'Sin entrada', entry);
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  $('date').value = d.toISOString().slice(0, 10);
  $('dlg').showModal();
};
$('cancel').onclick = () => $('dlg').close();
function preview(blob) {
  picked = blob;
  const v = $('preview');
  URL.revokeObjectURL(v.src); v.hidden = !blob;
  if (blob) v.src = URL.createObjectURL(blob);
}
$('camera').onchange = async () => {
  const f = $('camera').files[0];
  if (f) { const cut = await scan(f); if (cut) preview(cut); }
  $('camera').value = '';
};
$('file').onchange = () => { preview($('file').files[0] || null); $('file').value = ''; };
$('entry').onchange = () => {
  if ($('entry').value !== 'new') return;
  const c = chosen($('entry'));
  if (!c) { $('entry').value = ''; return; }
  $('entry').insertBefore(el('option', { value: 'name:' + c.entryName, textContent: c.entryName }), $('entry').lastChild);
  $('entry').value = 'name:' + c.entryName;
};
$('move').onchange = async () => {
  const c = chosen($('move')), p = photos[at];
  if (!c) { $('move').value = p.entry_id || ''; return; }
  try { await api('move', { id: p.id, ...c }); $('viewer').close(); wanted = p.id; await load(); toast('Foto movida'); }
  catch (e) { toast(e.message); }
};
$('close').onclick = () => $('viewer').close();
$('del').onclick = async () => {
  if (!confirm('¿Quitar esta foto y sus notas para los dos?')) return;
  try { await api('delete', { id: photos[at].id }); $('viewer').close(); await load(); } catch (e) { toast(e.message); }
};
// iPhone: solo se desplaza lo que de verdad tiene scroll, nunca el fondo
document.addEventListener('touchmove', (e) => {
  for (let n = e.target; n && n !== document.body; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
  }
  e.preventDefault();
}, { passive: false });

async function shrink(file) {
  const img = new Image(), src = URL.createObjectURL(file);
  img.src = src; await img.decode();
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(src);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}
$('upload').onsubmit = async (e) => {
  e.preventDefault();
  if (!picked) return toast('Escanea o elige una foto');
  $('send').disabled = true; $('send').textContent = 'Subiendo…';
  try {
    const r = await api('upload', { image: await shrink(picked), ...($('entry').value.startsWith('name:') ? { entryName: $('entry').value.slice(5) } : { entry: $('entry').value }), date: $('date').value, note: $('first').value, title: $('title').value });
    $('dlg').close(); wanted = r.id; await load();
    toast(r.notified ? 'Pegada. Aviso enviado.' : 'Pegada. La otra persona aún no tiene los avisos activados.');
  } catch (err) { toast(err.message); }
  $('send').disabled = false; $('send').textContent = 'Pegar en el álbum';
};

function refresh() {
  if (/TEXTAREA|INPUT/.test(document.activeElement?.tagName) || $('dlg').open || $('viewer').open || $('scanner').open) return;
  load().catch((e) => { if (e.status === 401) show(true); else toast(e.message); });
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('message', (e) => { wanted = e.data.photo; if (me && code) refresh(); });
}
// Cada vez que se vuelve a la app empieza por la portada (salvo que se esté subiendo o viendo una foto)
document.addEventListener('visibilitychange', () => {
  if (!me || !code) return;
  if (!document.hidden) return refresh();
  if (!document.querySelector('dialog[open]')) { document.activeElement?.blur(); openCover(); }
});
if (me && code) { if (wanted) inside = true; show(false); refresh(); } else show(true);
