// Escáner: se marcan las 4 esquinas de la foto y se endereza
function scan(file) {
  return new Promise(async (done) => {
    const dlg = document.getElementById('scanner'), view = document.getElementById('crop'), ctx = view.getContext('2d');
    const img = new Image(), url = URL.createObjectURL(file);
    img.src = url;
    try { await img.decode(); } catch { return done(null); }
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    let src = document.createElement('canvas');
    src.width = Math.round(img.width * k); src.height = Math.round(img.height * k);
    src.getContext('2d').drawImage(img, 0, 0, src.width, src.height);
    URL.revokeObjectURL(url);
    let pts, drag = -1;
    const reset = () => {
      view.width = src.width; view.height = src.height;
      const x = src.width * 0.12, y = src.height * 0.12;
      pts = [[x, y], [src.width - x, y], [src.width - x, src.height - y], [x, src.height - y]];
    };
    const scale = () => view.width / view.getBoundingClientRect().width;
    const draw = () => {
      ctx.drawImage(src, 0, 0);
      const s = scale();
      ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
      ctx.lineWidth = 3 * s; ctx.strokeStyle = '#ffd9b8'; ctx.stroke();
      for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, 11 * s, 0, 7); ctx.fillStyle = '#a4503ccc'; ctx.fill(); ctx.stroke(); }
    };
    const at = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * scale(), (e.clientY - r.top) * scale()]; };
    view.onpointerdown = (e) => {
      const [x, y] = at(e);
      const d = pts.map((p) => Math.hypot(p[0] - x, p[1] - y));
      drag = d.indexOf(Math.min(...d));
      view.setPointerCapture(e.pointerId);
    };
    view.onpointermove = (e) => {
      if (drag < 0) return;
      const [x, y] = at(e);
      pts[drag] = [Math.max(0, Math.min(src.width, x)), Math.max(0, Math.min(src.height, y))];
      draw();
    };
    view.onpointerup = view.onpointercancel = () => drag = -1;
    const end = (result) => { dlg.close(); dlg.oncancel = null; done(result); };
    document.getElementById('scanOk').onclick = () => warp(src, pts).toBlob(end, 'image/jpeg', 0.9);
    document.getElementById('scanNo').onclick = () => end(null);
    document.getElementById('rotate').onclick = () => {
      const r = document.createElement('canvas'); r.width = src.height; r.height = src.width;
      const c = r.getContext('2d'); c.translate(r.width, 0); c.rotate(Math.PI / 2); c.drawImage(src, 0, 0);
      src = r; reset(); draw();
    };
    dlg.oncancel = () => done(null);
    reset(); dlg.showModal(); draw();
  });
}

// Corrección de perspectiva: convierte el cuadrilátero p (arriba-izq, arriba-der, abajo-der, abajo-izq) en un rectángulo
function warp(src, p) {
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let W = (len(p[0], p[1]) + len(p[3], p[2])) / 2, H = (len(p[0], p[3]) + len(p[1], p[2])) / 2;
  const k = Math.min(1, 1600 / Math.max(W, H));
  W = Math.max(1, Math.round(W * k)); H = Math.max(1, Math.round(H * k));
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  const sw = src.width, sh = src.height, s = src.getContext('2d').getImageData(0, 0, sw, sh).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const octx = out.getContext('2d'), o = octx.createImageData(W, H);
  for (let j = 0, i = 0; j < H; j++) {
    const v = (j + 0.5) / H;
    for (let q = 0; q < W; q++, i += 4) {
      const u = (q + 0.5) / W, w = g * u + h * v + 1;
      const x = Math.max(0, Math.min(sw - 1.001, (a * u + b * v + x0) / w)), y = Math.max(0, Math.min(sh - 1.001, (d * u + e * v + y0) / w));
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, n = (yi * sw + xi) * 4, m = n + sw * 4;
      for (let c = 0; c < 3; c++) o.data[i + c] = (s[n + c] * (1 - fx) + s[n + 4 + c] * fx) * (1 - fy) + (s[m + c] * (1 - fx) + s[m + 4 + c] * fx) * fy;
      o.data[i + 3] = 255;
    }
  }
  octx.putImageData(o, 0, 0);
  return out;
}
