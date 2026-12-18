/* =====================================================================
   2. Forma de una lesión: área, perímetro (tres formas de medirlo), circularidad y compactibilidad
   ===================================================================== */
(() => {
  const cv = document.getElementById('fo-img');
  const TAM = 480;                       // lado del canvas en píxeles de pantalla
  let poligono = [];                     // contorno en coordenadas normalizadas [0, 1]
  let dibujando = false, trazo = [];

  function contornoParam() {
    const irr = +document.getElementById('fo-irr').value, n = +document.getElementById('fo-n').value;
    const p = +document.getElementById('fo-punta').value, e = +document.getElementById('fo-elong').value;
    const pts = [];
    for (let k = 0; k < 720; k++) {
      const t = 2 * Math.PI * k / 720;
      const g = ((1 + Math.cos(n * t)) / 2) ** p;                 // lóbulos (p = 1) o espículas (p alto)
      const r = 1 - irr / 2 + irr * g;
      pts.push([r * Math.cos(t) * Math.sqrt(e), r * Math.sin(t) / Math.sqrt(e)]);
    }
    let rmax = 0;
    for (const [x, y] of pts) rmax = Math.max(rmax, Math.abs(x), Math.abs(y));
    const esc = 0.35 / Math.max(1, rmax);                          // el círculo base tiene diámetro 0,7
    return pts.map(([x, y]) => [0.5 + x * esc, 0.5 + y * esc]);
  }

  function dentro(px, py, pol) {
    let c = false;
    for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
      const [xi, yi] = pol[i], [xj, yj] = pol[j];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  function medir() {
    const res = +document.getElementById('fo-res').value, G = Math.round(res / 0.7);
    const m = new Uint8Array((G + 2) * (G + 2)), W = G + 2;      // con un píxel de margen
    let A = 0;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++)
      if (dentro((x + 0.5) / G, (y + 0.5) / G, poligono)) { m[(y + 1) * W + x + 1] = 1; A++; }
    // Perímetro 1: lados de píxel entre dentro y fuera
    let aristas = 0;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = m[y * W + x];
      if (x + 1 < W && v !== m[y * W + x + 1]) aristas++;
      if (y + 1 < W && v !== m[(y + 1) * W + x]) aristas++;
    }
    // Perímetro 2: contorno por los centros de los píxeles (marching squares): tramos rectos y diagonales
    let diag = 0;
    for (let y = 0; y + 1 < W; y++) for (let x = 0; x + 1 < W; x++) {
      const c = m[y * W + x] * 8 + m[y * W + x + 1] * 4 + m[(y + 1) * W + x + 1] * 2 + m[(y + 1) * W + x];
      if ([1, 2, 4, 8, 7, 11, 13, 14].includes(c)) diag += Math.SQRT1_2;
      else if ([3, 6, 9, 12].includes(c)) diag += 1;
      else if (c === 5 || c === 10) diag += 2 * Math.SQRT1_2;
    }
    // Perímetro 3: el contorno «real» (el polígono), en las mismas unidades
    let real = 0, areaReal = 0;
    for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
      real += Math.hypot(poligono[i][0] - poligono[j][0], poligono[i][1] - poligono[j][1]);
      areaReal += poligono[j][0] * poligono[i][1] - poligono[i][0] * poligono[j][1];
    }
    real *= G; areaReal = Math.abs(areaReal) / 2 * G * G;
    // Diámetros mayor y menor (anchura mínima)
    let DM = 0, Dm = Infinity;
    const paso = Math.max(1, Math.floor(poligono.length / 240)), sub = poligono.filter((_, i) => i % paso === 0);
    for (let i = 0; i < sub.length; i++) for (let j = i + 1; j < sub.length; j++)
      DM = Math.max(DM, Math.hypot(sub[i][0] - sub[j][0], sub[i][1] - sub[j][1]));
    for (let a = 0; a < 180; a += 2) {
      const ux = Math.cos(a * Math.PI / 180), uy = Math.sin(a * Math.PI / 180);
      let mn = Infinity, mx = -Infinity;
      for (const [x, y] of sub) { const t = x * ux + y * uy; mn = Math.min(mn, t); mx = Math.max(mx, t); }
      Dm = Math.min(Dm, mx - mn);
    }
    return { G, W, m, A, aristas, diag, real, areaReal, DM: DM * G, Dm: Dm * G };
  }

  function dibujar() {
    if (poligono.length < 3) return;
    const r = medir(), G = r.G, c = TAM / G;
    cv.width = cv.height = TAM;
    const ctx = cv.getContext('2d'), css = getComputedStyle(document.documentElement);
    ctx.fillStyle = '#f4f6f8'; ctx.fillRect(0, 0, TAM, TAM);
    ctx.fillStyle = '#2c4a6e';
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (r.m[(y + 1) * r.W + x + 1]) ctx.fillRect(x * c, y * c, c + 0.3, c + 0.3);
    if (G <= 90) {                                                  // la escalera de lados de píxel
      ctx.strokeStyle = '#d62f2f'; ctx.lineWidth = G <= 40 ? 2.5 : 1.5; ctx.beginPath();
      for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) {
        const v = r.m[y * r.W + x], d = r.m[y * r.W + x + 1], ab = r.m[(y + 1) * r.W + x];
        if (v !== d) { ctx.moveTo(x * c, (y - 1) * c); ctx.lineTo(x * c, y * c); }
        if (v !== ab) { ctx.moveTo((x - 1) * c, y * c); ctx.lineTo(x * c, y * c); }
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#f0a020'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath();
    poligono.forEach(([x, y], i) => (i ? ctx.lineTo(x * TAM, y * TAM) : ctx.moveTo(x * TAM, y * TAM)));
    ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);

    const C = P => 4 * Math.PI * r.A / (P * P);
    const cReal = 4 * Math.PI * r.areaReal / (r.real * r.real), cDiag = C(r.diag);
    const fila = (a, b, d) => `<tr><td>${a}</td><td>${b}</td><td class="muted">${d || ''}</td></tr>`;
    document.getElementById('fo-tabla').innerHTML =
      fila('Área A', `${r.A} píx.`) +
      fila('Diámetros D<sub>M</sub> / D<sub>m</sub>', `${coma(r.DM, 1)} / ${coma(r.Dm, 1)}`, `elongación ${coma(r.DM / r.Dm, 2)}`) +
      fila('Perímetro real (naranja)', coma(r.real, 1), `C = ${coma(cReal, 2)}`) +
      fila('Perímetro con diagonales', coma(r.diag, 1), `C = ${coma(cDiag, 2)}`) +
      fila('Perímetro por lados de píxel (rojo)', r.aristas, `C = ${coma(C(r.aristas), 2)}`) +
      fila('Compactibilidad P²/A', coma(r.diag ** 2 / r.A, 1), 'mín. 4π ≈ 12,6') +
      fila('Compactibilidad normalizada', coma(1 - cDiag, 2), '0 = círculo');
    const veredicto = cDiag > 0.8 ? '<span class="ok">redondeada: aspecto benigno</span>'
      : cDiag > 0.5 ? 'algo irregular' : '<span class="bad">muy irregular: aspecto sospechoso</span>';
    const D = (r.DM + r.Dm) / 2;
    document.getElementById('fo-info').innerHTML = `Circularidad (con diagonales) = <b>${coma(cDiag, 2)}</b>: ${veredicto}. ` +
      `Perímetro por lados de píxel / diámetro medio = <b>${coma(r.aristas / D, 2)}</b> (π = 3,14…).`;
  }

  function desdeControles() { poligono = contornoParam(); dibujar(); }
  ['fo-irr', 'fo-n', 'fo-punta', 'fo-elong'].forEach(id => enlazarSlider(id, desdeControles, v => (id === 'fo-irr' || id === 'fo-elong') ? coma(v, id === 'fo-irr' ? 2 : 1) : String(v)));
  enlazarSlider('fo-res', dibujar);

  const fijar = (irr, n, p, e) => {
    const vals = { 'fo-irr': irr, 'fo-n': n, 'fo-punta': p, 'fo-elong': e };
    for (const [id, v] of Object.entries(vals)) {
      const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input'));
    }
  };
  document.getElementById('fo-circulo').addEventListener('click', () => fijar(0, 6, 1, 1));
  document.getElementById('fo-benigna').addEventListener('click', () => fijar(0.08, 3, 1, 1.4));
  document.getElementById('fo-maligna').addEventListener('click', () => fijar(0.6, 11, 8, 1.1));

  // Dibujo a mano alzada
  const punto = ev => { const b = cv.getBoundingClientRect(), p = ev.touches ? ev.touches[0] : ev;
    return [(p.clientX - b.left) / b.width, (p.clientY - b.top) / b.height]; };
  function pintarTrazo() {
    dibujar();
    const ctx = cv.getContext('2d');
    ctx.strokeStyle = '#f0a020'; ctx.lineWidth = 3; ctx.beginPath();
    trazo.forEach(([x, y], i) => (i ? ctx.lineTo(x * TAM, y * TAM) : ctx.moveTo(x * TAM, y * TAM)));
    ctx.stroke();
  }
  const empezar = ev => { ev.preventDefault(); dibujando = true; trazo = [punto(ev)]; };
  const mover = ev => { if (!dibujando) return; ev.preventDefault(); trazo.push(punto(ev)); pintarTrazo(); };
  const acabar = () => {
    if (!dibujando) return;
    dibujando = false;
    let area = 0;                                                    // se ignoran trazos sin área
    for (let i = 0, j = trazo.length - 1; i < trazo.length; j = i++) area += trazo[j][0] * trazo[i][1] - trazo[i][0] * trazo[j][1];
    if (trazo.length > 10 && Math.abs(area) / 2 > 0.003) poligono = trazo;
    trazo = []; dibujar();
  };
  cv.addEventListener('mousedown', empezar);
  window.addEventListener('mousemove', mover);
  window.addEventListener('mouseup', acabar);
  cv.addEventListener('touchstart', empezar, { passive: false });
  cv.addEventListener('touchmove', mover, { passive: false });
  cv.addEventListener('touchend', acabar);

  desdeControles();
})();
