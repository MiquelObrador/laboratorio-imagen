/* =====================================================================
   2. Perfusión: órgano sintético con un tumor, película, curvas y mapas paramétricos
   ===================================================================== */
(() => {
  const N = 64, NT = 100, DT = 3;                       // 100 instantes cada 3 s = 5 min
  const ts = Array.from({ length: NT }, (_, k) => k * DT);
  // Curva arterial (entrada): un bolo más una meseta lenta.
  const Ca = ts.map(t => (t > 20 ? 6 * ((t - 20) / 25) ** 2 * Math.exp(-(t - 20) / 25) + 0.4 * (1 - Math.exp(-(t - 20) / 60)) : 0));

  function tejido(vp, ktransMin, kepMin) {               // ec. 1 con convolución discreta
    const kt = ktransMin / 60, kep = kepMin / 60, C = new Float32Array(NT);
    for (let k = 0; k < NT; k++) {
      let s = 0;
      for (let j = 0; j <= k; j++) s += Ca[j] * Math.exp(-kep * (ts[k] - ts[j]));
      C[k] = vp * Ca[k] + kt * s * DT;
    }
    return C;
  }

  // Mapa de tejidos: 0 fondo, 1 órgano normal, 2 tumor, 3 arteria.
  const tipoVox = new Uint8Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const r = ((x - 32) / 26) ** 2 + ((y - 33) / 22) ** 2;
      let t = r < 1 ? 1 : 0;
      if (((x - 40) / 7) ** 2 + ((y - 28) / 6) ** 2 < 1) t = 2;
      if (Math.abs(x - 14) < 2 && y > 6 && y < 58) t = 3;
      tipoVox[y * N + x] = t;
    }
  const gauss = crearGauss(crearRng(9)), ruido = new Float32Array(N * N * NT);
  for (let i = 0; i < ruido.length; i++) ruido[i] = 0.04 * gauss();

  let curvas = {}, serie = null, seleccion = { x: 40, y: 28 }, timer = null;
  const sT = document.getElementById('pe-t'), selP = document.getElementById('pe-param');
  let ESC = 3.6;                                          // escala de intensidad para pintar (se ajusta)

  function recalcular() {
    curvas = {
      1: tejido(0.05, 0.40, 0.15),                        // normal: meseta (tipo II)
      2: tejido(+document.getElementById('pe-vp').value, +document.getElementById('pe-kt').value, +document.getElementById('pe-kep').value),
      3: Ca.map(v => v),
    };
    ESC = 1.1 * Math.max(...[1, 2, 3].map(t => Math.max(...curvas[t]))) + 0.2;
    serie = new Float32Array(N * N * NT);
    for (let i = 0; i < N * N; i++) {
      const c = curvas[tipoVox[i]];
      for (let k = 0; k < NT; k++) serie[k * N * N + i] = 0.15 * (tipoVox[i] > 0) + (c ? c[k] : 0) + ruido[k * N * N + i];
    }
    pintarTodo();
  }

  function parametros(c) {
    let mx = -1e9, imx = 0, pend = 0, auc = 0;
    for (let k = 0; k < NT; k++) {
      if (c[k] > mx) { mx = c[k]; imx = k; }
      if (k) { pend = Math.max(pend, (c[k] - c[k - 1]) / DT); auc += (c[k] + c[k - 1]) / 2 * DT; }
    }
    return { max: mx, ttp: ts[imx], pend, auc, lavado: c[NT - 1] / mx };
  }
  function tipoCurva(p) { return p.lavado < 0.85 ? 'III' : p.ttp >= ts[NT - 1] - 15 ? 'I' : 'II'; }

  function pintarImagen() {
    const k = +sT.value, img = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) img[i] = serie[k * N * N + i] / ESC;
    const ctx = pintarGrises(document.getElementById('pe-img'), img, N, N);
    ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 0.6; ctx.strokeRect(seleccion.x - 1, seleccion.y - 1, 3, 3);
    document.getElementById('pe-t-titulo').textContent = `Imagen en t = ${ts[k]} s`;
  }

  function pintarMapa() {
    const p = selP.value, vals = new Float32Array(N * N);
    let lo = Infinity, hi = -Infinity;
    const cache = {};
    for (let i = 0; i < N * N; i++) {
      if (tipoVox[i] !== 1 && tipoVox[i] !== 2) continue;
      // Mapa con la curva de cada vóxel (con su ruido).
      const c = new Float32Array(NT);
      for (let k = 0; k < NT; k++) c[k] = serie[k * N * N + i];
      const v = parametros(c)[p];
      vals[i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    const canvas = document.getElementById('pe-mapa');
    canvas.width = canvas.height = N;
    const ctx = canvas.getContext('2d'), data = ctx.createImageData(N, N), k0 = 20;
    for (let i = 0; i < N * N; i++) {
      const g = Math.round(255 * Math.min(1, serie[k0 * N * N + i] / ESC));
      let rgb = [g, g, g];
      if (tipoVox[i] === 1 || tipoVox[i] === 2) {
        const c = colorHot((vals[i] - lo) / (hi - lo || 1));
        rgb = rgb.map((v, j) => Math.round(0.25 * v + 0.75 * c[j]));
      }
      data.data[4 * i] = rgb[0]; data.data[4 * i + 1] = rgb[1]; data.data[4 * i + 2] = rgb[2]; data.data[4 * i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  }

  function pintarCurva() {
    const ctx = cvC.getContext('2d'), W = cvC.width, H = cvC.height, css = getComputedStyle(document.documentElement);
    ctx.clearRect(0, 0, W, H);
    const i = seleccion.y * N + seleccion.x, c = new Float32Array(NT);
    for (let k = 0; k < NT; k++) c[k] = serie[k * N * N + i];
    const X = t => 40 + (W - 60) * t / ts[NT - 1], Y = v => H - 25 - (H - 45) * v / ESC;
    ctx.strokeStyle = css.getPropertyValue('--border'); ctx.beginPath(); ctx.moveTo(40, H - 25); ctx.lineTo(W - 20, H - 25); ctx.stroke();
    const linea = (arr, color, ancho, guiones) => {
      ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.setLineDash(guiones || []); ctx.beginPath();
      arr.forEach((v, k) => (k ? ctx.lineTo(X(ts[k]), Y(v)) : ctx.moveTo(X(ts[k]), Y(v)))); ctx.stroke(); ctx.setLineDash([]);
    };
    linea(Ca, css.getPropertyValue('--muted'), 1.5, [5, 4]);
    linea(c, '#d62f2f', 2.5);
    const k = +sT.value;
    ctx.fillStyle = css.getPropertyValue('--accent-2'); ctx.fillRect(X(ts[k]) - 1, 10, 2, H - 35);
    ctx.fillStyle = css.getPropertyValue('--muted'); ctx.font = '12px system-ui';
    ctx.fillText('arteria (Ca)', W - 110, 20); ctx.fillText('0', 34, H - 10); ctx.fillText('5 min', W - 45, H - 10);
    const nombres = ['fondo', 'tejido normal', 'tumor', 'arteria'];
    const p = parametros(c);
    document.getElementById('pe-info').innerHTML = tipoVox[i] === 0 ? 'Fuera del órgano.' :
      `Vóxel (${seleccion.x}, ${seleccion.y}): <b>${nombres[tipoVox[i]]}</b>${tipoVox[i] === 1 || tipoVox[i] === 2 ? ` · curva <b>tipo ${tipoCurva(parametros(curvas[tipoVox[i]]))}</b>` : ''}. ` +
      `Máximo ${coma(p.max, 2)} a los ${p.ttp} s · final/máximo ${coma(p.lavado, 2)}. ` +
      `<span class="muted">v<sub>e</sub> del tumor = K<sup>trans</sup>/k<sub>ep</sub> = ${coma(document.getElementById('pe-kt').value / document.getElementById('pe-kep').value, 2)}</span>`;
  }
  const cvC = document.getElementById('pe-curva');

  function pintarTodo() { pintarImagen(); pintarMapa(); pintarCurva(); }
  enlazarSlider('pe-t', () => { pintarImagen(); pintarCurva(); }, v => `${v * DT} s`);
  ['pe-kt', 'pe-kep', 'pe-vp'].forEach(id => enlazarSlider(id, recalcular, v => coma(v, 2)));
  selP.addEventListener('change', pintarMapa);
  for (const id of ['pe-img', 'pe-mapa'])
    document.getElementById(id).addEventListener('click', ev => {
      const { x, y } = pixelDeEvento(document.getElementById(id), ev);
      seleccion = { x: Math.max(0, Math.min(N - 1, x)), y: Math.max(0, Math.min(N - 1, y)) };
      pintarImagen(); pintarCurva();
    });
  const parar = () => { clearInterval(timer); timer = null; document.getElementById('pe-play').textContent = '▶ Película'; };
  document.getElementById('pe-play').addEventListener('click', () => {
    if (timer) return parar();
    document.getElementById('pe-play').textContent = '⏸ Pausa';
    if (+sT.value >= NT - 1) sT.value = 0;
    timer = setInterval(() => {
      if (+sT.value >= NT - 1) return parar();
      sT.value = +sT.value + 1; sT.dispatchEvent(new Event('input'));
    }, 80);
  });
  window.addEventListener('pestana', ev => { if (ev.detail !== 'perfusion') parar(); });
  recalcular();
})();
