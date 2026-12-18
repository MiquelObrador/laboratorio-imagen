/* =====================================================================
   1. Un volumen 3D sintético: tres planos, MIP y crecimiento de regiones con 6 o 26 vecinos
   ===================================================================== */
(() => {
  const N = 64, V = new Float32Array(N * N * N);
  const idx = (x, y, z) => (z * N + y) * N + x;
  const gauss = crearGauss(crearRng(21));

  // Cabeza: elipsoide de «cerebro» con dos ventrículos oscuros.
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = (x - 31.5) / 27, v = (y - 31.5) / 29, w = (z - 31.5) / 25;
        const r = u * u + v * v + w * w;
        let val = r > 1 ? 0 : r > 0.86 ? 0.75 : 0.45;
        for (const cx of [26, 37]) if (r < 1 && ((x - cx) / 3) ** 2 + ((y - 30) / 9) ** 2 + ((z - 33) / 7) ** 2 < 1) val = 0.12;
        V[idx(x, y, z)] = val;
      }
  // Dos «vasos» brillantes que solo se tocan por una esquina: A acaba en P y B empieza en P + (1, 1, 1).
  const P = [30, 30, 30], vasoA = [], vasoB = [];
  for (let t = 0; t <= 14; t++) vasoA.push([P[0] - t, P[1], P[2]], [P[0] - 14, P[1] - t, P[2]]);
  for (let t = 0; t <= 14; t++) vasoB.push([P[0] + 1 + t, P[1] + 1, P[2] + 1], [P[0] + 15, P[1] + 1, P[2] + 1 + t]);
  const marcar = lista => lista.forEach(([x, y, z]) => { V[idx(x, y, z)] = 1; });
  marcar(vasoA); marcar(vasoB);
  for (let i = 0; i < V.length; i++) V[i] = Math.max(0, Math.min(1, V[i] + 0.03 * gauss()));

  let cruz = [P[0] - 6, P[1], P[2]], region = null, nRegion = 0;
  const cAx = document.getElementById('vo-ax'), cCo = document.getElementById('vo-co'), cSa = document.getElementById('vo-sa');
  const chkMip = document.getElementById('vo-mip');

  function plano(tipo) {
    // Devuelve una imagen N × N del plano (o la MIP) y la región en ese plano.
    const img = new Float32Array(N * N), reg = new Uint8Array(N * N);
    for (let a = 0; a < N; a++)
      for (let b = 0; b < N; b++) {
        let v = 0, r = 0;
        if (chkMip.checked) {
          for (let k = 0; k < N; k++) {
            const i = tipo === 'ax' ? idx(b, a, k) : tipo === 'co' ? idx(b, k, a) : idx(k, b, a);
            if (V[i] > v) v = V[i];
            if (region && region[i]) r = 1;
          }
        } else {
          const i = tipo === 'ax' ? idx(b, a, cruz[2]) : tipo === 'co' ? idx(b, cruz[1], a) : idx(cruz[0], b, a);
          v = V[i]; r = region ? region[i] : 0;
        }
        img[a * N + b] = v; reg[a * N + b] = r;
      }
    return { img, reg };
  }

  function pintarPlano(canvas, tipo) {
    const { img, reg } = plano(tipo);
    canvas.width = canvas.height = N;
    const ctx = canvas.getContext('2d'), data = ctx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const g = Math.round(255 * img[i]);
      data.data[4 * i] = reg[i] ? 235 : g; data.data[4 * i + 1] = reg[i] ? 60 : g;
      data.data[4 * i + 2] = reg[i] ? 60 : g; data.data[4 * i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
    if (!chkMip.checked) {                                   // la cruz
      const [h, v] = tipo === 'ax' ? [cruz[1], cruz[0]] : tipo === 'co' ? [cruz[2], cruz[0]] : [cruz[2], cruz[1]];
      ctx.fillStyle = 'rgba(255,220,0,0.55)';
      ctx.fillRect(0, h, N, 0.5); ctx.fillRect(v, 0, 0.5, N);
    }
  }

  function dibujar() {
    pintarPlano(cAx, 'ax'); pintarPlano(cCo, 'co'); pintarPlano(cSa, 'sa');
    let txt = chkMip.checked ? 'MIP: el valor máximo a lo largo de cada rayo.' :
      `Cruz en (x, y, z) = (${cruz.join(', ')}), valor ${coma(V[idx(...cruz)], 2)}.`;
    if (region) txt += ` Región (${document.querySelector('input[name="vo-vec"]:checked').value} vecinos): <b>${nRegion} vóxeles</b>.`;
    document.getElementById('vo-info').innerHTML = txt;
  }

  function crecer() {
    const vec = +document.querySelector('input[name="vo-vec"]:checked').value;
    const pasos = [];
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
      if (n === 0 || (vec === 6 && n > 1)) continue;
      pasos.push([dx, dy, dz]);
    }
    region = new Uint8Array(V.length); nRegion = 0;
    if (V[idx(...cruz)] <= 0.8) { dibujar(); document.getElementById('vo-info').innerHTML += ' <span class="bad">La cruz no está en un vaso (umbral 0,8).</span>'; return; }
    const pila = [cruz.slice()]; region[idx(...cruz)] = 1; nRegion = 1;
    while (pila.length) {
      const [x, y, z] = pila.pop();
      for (const [dx, dy, dz] of pasos) {
        const a = x + dx, b = y + dy, c = z + dz;
        if (a < 0 || a >= N || b < 0 || b >= N || c < 0 || c >= N) continue;
        const i = idx(a, b, c);
        if (!region[i] && V[i] > 0.8) { region[i] = 1; nRegion++; pila.push([a, b, c]); }
      }
    }
    dibujar();
  }

  function clic(canvas, tipo) {
    canvas.addEventListener('click', ev => {
      if (chkMip.checked) return;
      const { x, y } = pixelDeEvento(canvas, ev);
      if (tipo === 'ax') { cruz[0] = x; cruz[1] = y; } else if (tipo === 'co') { cruz[0] = x; cruz[2] = y; } else { cruz[1] = x; cruz[2] = y; }
      cruz = cruz.map(v => Math.max(0, Math.min(N - 1, v)));
      dibujar();
    });
  }
  clic(cAx, 'ax'); clic(cCo, 'co'); clic(cSa, 'sa');
  chkMip.addEventListener('change', dibujar);
  document.getElementById('vo-crecer').addEventListener('click', crecer);
  document.getElementById('vo-borrar').addEventListener('click', () => { region = null; dibujar(); });
  document.getElementById('vo-vaso').addEventListener('click', () => { chkMip.checked = false; cruz = [P[0] - 6, P[1], P[2]]; dibujar(); });
  document.querySelectorAll('input[name="vo-vec"]').forEach(r => r.addEventListener('change', () => { if (region) crecer(); }));
  dibujar();
})();
