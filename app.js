const API = 'https://utlwfiptdtwfcacnwscy.supabase.co/functions/v1/album';
const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } };
let me = store.get('name'), code = store.get('code');
let photos = [], at = 0, vapid = '', wanted = new URLSearchParams(location.search).get('foto');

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
  document.querySelector('header').hidden = login; $('book').hidden = login;
  if (login) $('banner').hidden = true;
}

async function load() {
  const current = wanted || photos[at]?.id;
  const r = await api('list');
  photos = r.photos; vapid = r.vapid;
  const i = photos.findIndex((p) => p.id === current);
  at = i >= 0 ? i : Math.max(0, photos.length - 1);
  wanted = null;
  show(false); render(); banner();
}

function render() {
  const page = $('page'), p = photos[at];
  $('count').textContent = p ? `${at + 1} de ${photos.length}` : '';
  $('prev').disabled = at <= 0; $('next').disabled = at >= photos.length - 1;
  if (!p) { page.replaceChildren(el('p', { className: 'empty', textContent: 'El álbum está vacío. Toca «+ Foto» para pegar la primera.' })); return; }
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
  const img = el('img', { src: p.url, alt: 'Foto del ' + day });
  img.onclick = () => { $('big').src = p.url; $('viewer').showModal(); };
  page.replaceChildren(
    el('div', { className: 'polaroid' }, img, el('p', { textContent: day })),
    ...(others.length ? [el('div', { className: 'notes' }, ...others)] : []), area, save);
}

function turn(step) {
  const n = at + step;
  if (n < 0 || n >= photos.length) return;
  $('page').classList.add('turn');
  setTimeout(() => { at = n; render(); $('page').classList.remove('turn'); }, 250);
}
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
let x0, y0;
$('page').addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
$('page').addEventListener('touchend', (e) => {
  if (e.target.tagName === 'TEXTAREA') return;
  const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
});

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
  $('upload').reset(); $('preview').hidden = true;
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  $('date').value = d.toISOString().slice(0, 10);
  $('dlg').showModal();
};
$('cancel').onclick = () => $('dlg').close();
$('file').onchange = () => {
  const f = $('file').files[0], v = $('preview');
  URL.revokeObjectURL(v.src); v.hidden = !f;
  if (f) v.src = URL.createObjectURL(f);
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
  $('send').disabled = true; $('send').textContent = 'Subiendo…';
  try {
    const r = await api('upload', { image: await shrink($('file').files[0]), date: $('date').value, note: $('first').value });
    $('dlg').close(); wanted = r.id; await load();
    toast(r.notified ? 'Pegada. Aviso enviado.' : 'Pegada. La otra persona aún no tiene los avisos activados.');
  } catch (err) { toast(err.message); }
  $('send').disabled = false; $('send').textContent = 'Pegar en el álbum';
};

function refresh() {
  if (document.activeElement?.tagName === 'TEXTAREA' || $('dlg').open || $('viewer').open) return;
  load().catch((e) => { if (e.status === 401) show(true); else toast(e.message); });
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('message', (e) => { wanted = e.data.photo; if (me && code) refresh(); });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && code) refresh(); });
if (me && code) { show(false); refresh(); } else show(true);
