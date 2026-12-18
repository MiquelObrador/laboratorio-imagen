/* =====================================================================
   1. Texturas: histograma (primer orden) y GLCM con las métricas de Haralick
   ===================================================================== */
(() => {
  const N = 64, L = 8;
  const cImg = document.getElementById('tx-img'), cGlcm = document.getElementById('tx-glcm');
  const cHist = document.getElementById('tx-hist');
  let img = new Uint8Array(N * N), semilla = 6, juego = null;

  const NOMBRES = {
    lisa: 'Lisa', vert: 'Rayas verticales', horiz: 'Rayas horizontales', tablero: 'Tablero',
    mitad: 'Mitad y mitad', ruido: 'Ruido', tumor: '«Tumor» heterogéneo',
  };

  function generar(tipo, s) {
    const rng = crearRng(s), gauss = crearGauss(rng), out = new Uint8Array(N * N);
    const q = v => Math.max(0, Math.min(L - 1, Math.round(v)));
    if (tipo === 'lisa' || tipo === 'tumor') {
      // Ruido suavizado: suma de gaussianas aleatorias
      const campo = new Float32Array(N * N);
      const nb = tipo === 'lisa' ? 18 : 40, sig = tipo === 'lisa' ? 9 : 3.5;
      for (let k = 0; k < nb; k++) {
        const cx = rng() * N, cy = rng() * N, a = gauss();
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
          campo[y * N + x] += a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * sig * sig));
      }
      let mn = Infinity, mx = -Infinity;
      for (const v of campo) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
      for (let i = 0; i < N * N; i++) {
        const x = i % N, y = Math.floor(i / N);
        let v = (campo[i] - mn) / (mx - mn) * (L - 1);
        if (tipo === 'tumor') {
          const dentro = ((x - 32) / 22) ** 2 + ((y - 32) / 18) ** 2 < 1;
          v = dentro ? 2 + v * 0.75 + 0.8 * gauss() : 1.2 + 0.5 * gauss();
        }
        out[i] = q(v);
      }
    } else if (tipo === 'vert' || tipo === 'horiz') {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const t = tipo === 'vert' ? x : y;
        out[y * N + x] = q((Math.floor(t / 2) % 2 ? 6 : 1) + (rng() < 0.2 ? (rng() < 0.5 ? -1 : 1) : 0));
      }
    } else if (tipo === 'tablero') {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? 6 : 1;
    } else if (tipo === 'mitad') {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = x < N / 2 ? 1 : 6;
    } else {
      for (let i = 0; i < N * N; i++) out[i] = Math.floor(rng() * L);
    }
    return out;
  }

  function offset() {
    return document.querySelector('input[name="tx-off"]:checked').value.split(',').map(Number);
  }

  function glcm(im, dy, dx) {
    const P = new Float64Array(L * L);
    let n = 0;
    for (let y = 0; y + dy < N; y++) for (let x = 0; x + dx < N; x++) {
      P[im[y * N + x] * L + im[(y + dy) * N + x + dx]]++; n++;
    }
    for (let i = 0; i < P.length; i++) P[i] /= n;
    return P;
  }

  function haralick(p) {
    let en = 0, con = 0, ent = 0, mx = 0, my = 0;
    for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) {
      const v = p[i * L + j];
      en += v * v; con += (i - j) ** 2 * v; mx += i * v; my += j * v;
      if (v > 0) ent -= v * Math.log2(v);
    }
    let sx = 0, sy = 0, cxy = 0;
    for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) {
      const v = p[i * L + j];
      sx += (i - mx) ** 2 * v; sy += (j - my) ** 2 * v; cxy += i * j * v;
    }
    const cor = sx > 1e-9 && sy > 1e-9 ? (cxy - mx * my) / Math.sqrt(sx * sy) : 1;
    return { en, con, cor, ent };
  }

  function momentos(im) {
    let m = 0;
    for (const v of im) m += v;
    m /= im.length;
    let m2 = 0, m3 = 0, m4 = 0;
    for (const v of im) { const d = v - m; m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; }
    m2 /= im.length; m3 /= im.length; m4 /= im.length;
    return { m, sd: Math.sqrt(m2), asim: m2 > 0 ? m3 / m2 ** 1.5 : 0, curt: m2 > 0 ? m4 / (m2 * m2) : 0 };
  }

  function pintarImagen(tapada) {
    const v = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) v[i] = tapada ? 0.5 : img[i] / (L - 1);
    const ctx = pintarGrises(cImg, v, N, N);
    if (tapada) { ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.textAlign = 'center'; ctx.fillText('?', N / 2, N / 2 + 10); }
  }

  function pintarGlcm(p) {
    const T = 320, c = T / (L + 0.6), o = T - L * c;
    cGlcm.width = cGlcm.height = T;
    const ctx = cGlcm.getContext('2d'), css = getComputedStyle(document.documentElement);
    ctx.fillStyle = css.getPropertyValue('--bg') || '#fff'; ctx.fillRect(0, 0, T, T);
    let mx = 0;
    for (const v of p) mx = Math.max(mx, v);
    for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) {
      const [r, g, b] = colorHot(Math.sqrt(p[i * L + j] / (mx || 1)));
      ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(o + j * c, o + i * c, c - 1, c - 1);
      if (p[i * L + j] > 0.005) {
        ctx.fillStyle = p[i * L + j] / mx > 0.45 ? '#000' : '#fff'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(Math.round(100 * p[i * L + j]), o + j * c + c / 2, o + i * c + c / 2 + 4);
      }
    }
    ctx.fillStyle = css.getPropertyValue('--muted'); ctx.font = '12px system-ui'; ctx.textAlign = 'center';
    for (let k = 0; k < L; k++) { ctx.fillText(k, o + k * c + c / 2, o - 6); ctx.fillText(k, o / 2, o + k * c + c / 2 + 4); }
    ctx.strokeStyle = 'rgba(120,160,255,0.8)'; ctx.setLineDash([4, 4]); ctx.beginPath();
    ctx.moveTo(o, o); ctx.lineTo(T, T); ctx.stroke(); ctx.setLineDash([]);
  }

  function pintarHist(im) {
    const h = new Array(L).fill(0);
    for (const v of im) h[v]++;
    const ctx = cHist.getContext('2d'), W = cHist.width, H = cHist.height, css = getComputedStyle(document.documentElement);
    ctx.clearRect(0, 0, W, H);
    const mx = Math.max(...h), bw = (W - 60) / L;
    for (let k = 0; k < L; k++) {
      const alto = (H - 35) * h[k] / mx;
      ctx.fillStyle = `rgb(${Math.round(255 * k / 7)},${Math.round(255 * k / 7)},${Math.round(255 * k / 7)})`;
      ctx.fillRect(40 + k * bw + 2, H - 20 - alto, bw - 4, alto);
      ctx.strokeStyle = css.getPropertyValue('--border'); ctx.strokeRect(40 + k * bw + 2, H - 20 - alto, bw - 4, alto);
      ctx.fillStyle = css.getPropertyValue('--muted'); ctx.font = '12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(k, 40 + k * bw + bw / 2, H - 5);
    }
    ctx.textAlign = 'left'; ctx.fillText('Histograma (nivel de gris)', 44, 14);
  }

  function dibujar() {
    const [dy, dx] = offset();
    const p = glcm(img, dy, dx), h = haralick(p), m = momentos(img);
    pintarImagen(false); pintarGlcm(p); pintarHist(img);
    const fila = (nombre, val, max, nota) =>
      `<tr><td>${nombre}</td><td>${coma(val, 2)}</td><td style="width:40%"><span class="barra" style="width:${Math.max(2, Math.min(100, 100 * Math.abs(val) / max))}%"></span></td><td class="muted">${nota}</td></tr>`;
    document.getElementById('tx-tabla').innerHTML =
      `<tr><th colspan="4">Primer orden (histograma)</th></tr>` +
      fila('Media', m.m, 7, '') + fila('Desv. típica', m.sd, 3.5, 'dispersión') +
      fila('Asimetría', m.asim, 2, 'cola') + fila('Curtosis', m.curt, 6, 'picudo: 3 = gaussiana') +
      `<tr><th colspan="4">Haralick (GLCM)</th></tr>` +
      fila('Energía', h.en, 0.5, 'homogeneidad') + fila('Contraste', h.con, 25, 'saltos entre vecinos') +
      fila('Correlación', h.cor, 1, '¿el vecino predice?') + fila('Entropía', h.ent, 6, 'desorden');
  }

  function cargar() {
    img = generar(document.getElementById('tx-tipo').value, semilla);
    juego = null; document.getElementById('tx-opciones').innerHTML = ''; document.getElementById('tx-juego-res').innerHTML = '';
    dibujar();
  }

  // Pintar con el ratón (pincel 3 × 3)
  let pintando = false;
  function pintar(ev) {
    if (juego) return;
    const { x, y } = pixelDeEvento(cImg, ev), nivel = +document.getElementById('tx-pincel').value;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < N && yy < N) img[yy * N + xx] = nivel;
    }
    dibujar();
  }
  cImg.addEventListener('mousedown', ev => { pintando = true; pintar(ev); });
  window.addEventListener('mousemove', ev => { if (pintando) pintar(ev); });
  window.addEventListener('mouseup', () => { pintando = false; });
  cImg.addEventListener('touchstart', ev => { ev.preventDefault(); pintar(ev); }, { passive: false });
  cImg.addEventListener('touchmove', ev => { ev.preventDefault(); pintar(ev); }, { passive: false });

  document.getElementById('tx-tipo').addEventListener('change', cargar);
  document.querySelectorAll('input[name="tx-off"]').forEach(r => r.addEventListener('change', () => {
    if (juego) pintarGlcm(glcm(juego.img, ...offset())); else dibujar();
  }));
  enlazarSlider('tx-pincel', () => {});

  // Juego: adivinar la textura a partir de su GLCM
  document.getElementById('tx-jugar').addEventListener('click', () => {
    const tipos = Object.keys(NOMBRES), sol = tipos[Math.floor(Math.random() * tipos.length)];
    const opciones = [sol];
    while (opciones.length < 3) {
      const t = tipos[Math.floor(Math.random() * tipos.length)];
      if (!opciones.includes(t)) opciones.push(t);
    }
    opciones.sort(() => Math.random() - 0.5);
    juego = { sol, img: generar(sol, 100 + Math.floor(Math.random() * 1000)) };
    pintarImagen(true); pintarGlcm(glcm(juego.img, ...offset()));
    cHist.getContext('2d').clearRect(0, 0, cHist.width, cHist.height);
    document.getElementById('tx-juego-res').innerHTML = '';
    const cont = document.getElementById('tx-opciones');
    cont.innerHTML = '';
    for (const t of opciones) {
      const b = document.createElement('button');
      b.textContent = NOMBRES[t];
      b.addEventListener('click', () => {
        const ok = t === juego.sol;
        document.getElementById('tx-juego-res').innerHTML = `<p class="${ok ? 'ok' : 'bad'}">${ok ? '✔ ¡Correcto!' : '✘ No: era «' + NOMBRES[juego.sol] + '».'}</p>`;
        img = juego.img; juego = null; cont.innerHTML = '';
        document.getElementById('tx-tipo').value = sol;
        dibujar();
      });
      cont.appendChild(b);
    }
  });

  cargar();
})();
