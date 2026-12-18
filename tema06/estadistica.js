/* =====================================================================
   3. Estadística de una ROI: media, mediana, σ, percentiles y máximo según la ROI; z-score
   ===================================================================== */
(() => {
  const N = 64, cImg = document.getElementById('es-img'), cHist = document.getElementById('es-hist');
  let mapa = new Float32Array(N * N), semilla = 3, centro = [30, 32];
  const TUMOR = [30, 32, 12], VECINA = [49, 30, 4], VMAX = 12;

  function generar() {
    const g = crearGauss(crearRng(semilla));
    const nec = document.getElementById('es-necrosis').checked, agr = document.getElementById('es-agresiva').checked;
    const vec = document.getElementById('es-vecina').checked;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - TUMOR[0], y - TUMOR[1]);
      let v = 1.0 + 0.15 * g();                                         // tejido sano (SUV ~ 1)
      if (d < TUMOR[2]) {
        const borde = Math.min(1, (TUMOR[2] - d) / 2);                   // borde suave
        let t = 4.5 + 0.6 * g();
        if (agr) t += 2.8 * Math.max(0, (x - TUMOR[0]) / TUMOR[2]) ** 2;
        if (nec && d < 5) t = 0.8 + 0.2 * g();
        v = v + borde * (t - v);
      }
      if (vec && Math.hypot(x - VECINA[0], y - VECINA[1]) < VECINA[2]) v = 9.5 + 0.7 * g();
      mapa[y * N + x] = Math.max(0, v);
    }
  }

  const pct = (orden, p) => { const k = (orden.length - 1) * p / 100, a = Math.floor(k), b = Math.ceil(k);
    return orden[a] + (orden[b] - orden[a]) * (k - a); };

  function roiValores() {
    const r = +document.getElementById('es-r').value, vals = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if (Math.hypot(x - centro[0], y - centro[1]) <= r) vals.push(mapa[y * N + x]);
    return vals;
  }

  function dibujar() {
    const r = +document.getElementById('es-r').value;
    const v = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) v[i] = Math.min(1, mapa[i] / 10);
    const ctx = pintarColor(cImg, v, N, N, colorHot);
    ctx.strokeStyle = '#3ad1ff'; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.arc(centro[0] + 0.5, centro[1] + 0.5, r, 0, 2 * Math.PI); ctx.stroke();

    const vals = roiValores(), orden = [...vals].sort((a, b) => a - b), n = vals.length;
    const media = vals.reduce((s, x) => s + x, 0) / n;
    const sd = Math.sqrt(vals.reduce((s, x) => s + (x - media) ** 2, 0) / n);
    const med = pct(orden, 50), p10 = pct(orden, 10), p90 = pct(orden, 90), mx = orden[n - 1];
    const altos = orden.filter(x => x >= p90), mediaAltos = altos.reduce((s, x) => s + x, 0) / altos.length;

    // Histograma
    const hc = cHist.getContext('2d'), W = cHist.width, H = cHist.height, css = getComputedStyle(document.documentElement);
    hc.clearRect(0, 0, W, H);
    const nb = 48, h = new Array(nb).fill(0);
    for (const x of vals) h[Math.min(nb - 1, Math.floor(x / VMAX * nb))]++;
    const hm = Math.max(...h), X = val => 30 + (W - 45) * val / VMAX;
    hc.fillStyle = '#4a6a8a';
    for (let k = 0; k < nb; k++) { const a = (H - 75) * h[k] / hm; hc.fillRect(X(k * VMAX / nb) + 1, H - 25 - a, (W - 45) / nb - 2, a); }
    hc.fillStyle = css.getPropertyValue('--muted'); hc.font = '12px system-ui'; hc.textAlign = 'center';
    for (let s = 0; s <= VMAX; s += 2) hc.fillText(s, X(s), H - 8);
    const marcas = [['media', media, '#EB811B'], ['mediana', med, '#1A7F37'], ['p10', p10, '#7F8C8D'], ['p90', p90, '#7F8C8D'], ['máx.', mx, '#C0392B']];
    marcas.forEach(([et, val, col], i) => {
      hc.fillStyle = col; hc.fillRect(X(val) - 1, 46, 2.5, H - 71);
      hc.font = 'bold 12px system-ui'; hc.fillText(et, X(val), 12 + (i % 3) * 14);
    });

    const fila = (a, b, nota) => `<tr><td>${a}</td><td><b>${b}</b></td><td class="muted">${nota || ''}</td></tr>`;
    document.getElementById('es-tabla').innerHTML =
      fila('Vóxeles en la ROI', n) +
      fila('Media', coma(media, 2), 'se hunde si entra tejido sano') +
      fila('Mediana', coma(med, 2), 'recomendada: robusta') +
      fila('Desviación típica', coma(sd, 2), 'heterogeneidad') +
      fila('Rango percentil 10–90', `${coma(p10, 2)} – ${coma(p90, 2)}`, 'recomendado') +
      fila('Media por encima del p90', coma(mediaAltos, 2), 'la parte más activa') +
      fila('Máximo', coma(mx, 2), 'un solo vóxel');
  }

  function regenerar() { generar(); dibujar(); }
  enlazarSlider('es-r', dibujar);
  ['es-necrosis', 'es-agresiva', 'es-vecina'].forEach(id => document.getElementById(id).addEventListener('change', regenerar));
  document.getElementById('es-ruido').addEventListener('click', () => { semilla++; regenerar(); });
  cImg.addEventListener('click', ev => { const { x, y } = pixelDeEvento(cImg, ev); centro = [x, y]; dibujar(); });
  regenerar();

  // z-score
  const CASOS = [
    () => { const mu = [0.95, 0.9, 0.87, 0.82][Math.floor(Math.random() * 4)], sd = 0.1, z = Math.round((Math.random() * 5 - 3.5) * 2) / 2;
      return { txt: `Densitometría ósea: una paciente tiene <b>${coma(mu + z * sd, 2)} g/cm²</b>. Las mujeres de su edad: media <b>${coma(mu, 2)}</b>, σ = <b>${coma(sd, 2)}</b>.`, x: mu + z * sd, mu, sd }; },
    () => { const mu = 3.5, sd = 0.4, z = Math.round((Math.random() * 4 - 3) * 2) / 2;
      return { txt: `Volumen del hipocampo: <b>${coma(mu + z * sd, 1)} ml</b>. Población de su edad (valores orientativos): media <b>${coma(mu, 1)}</b> ml, σ = <b>${coma(sd, 1)}</b> ml.`, x: mu + z * sd, mu, sd }; },
    () => { const mu = 0.25, sd = 0.03, z = Math.round((Math.random() * 4) * 2) / 2;
      return { txt: `Índice de Evans: <b>${coma(mu + z * sd, 2)}</b>. Población de su edad (valores orientativos): media <b>${coma(mu, 2)}</b>, σ = <b>${coma(sd, 2)}</b>.`, x: mu + z * sd, mu, sd }; },
  ];
  let caso;
  function nuevo() {
    caso = CASOS[Math.floor(Math.random() * CASOS.length)]();
    document.getElementById('zs-enunciado').innerHTML = `<p>${caso.txt} Calcule el z-score.</p>`;
    document.getElementById('zs-r').value = ''; document.getElementById('zs-resultado').innerHTML = '';
  }
  document.getElementById('zs-comprobar').addEventListener('click', () => {
    const v = parseFloat(String(document.getElementById('zs-r').value).replace(',', '.'));
    const z = (caso.x - caso.mu) / caso.sd, ok = Math.abs(v - z) <= 0.06;
    const lectura = Math.abs(z) < 1 ? 'dentro de lo normal' : Math.abs(z) < 2 ? 'algo alejado de lo normal' : 'muy alejado de lo normal: hallazgo';
    document.getElementById('zs-resultado').innerHTML = `<p class="${ok ? 'ok' : 'bad'}">${ok ? '✔ Correcto.' : '✘ No es eso.'}</p>` +
      `<p>z = (x − μ) / σ = (${coma(caso.x, 2)} − ${coma(caso.mu, 2)}) / ${coma(caso.sd, 2)} = <b>${coma(z, 1)}</b>: ${lectura}.</p>`;
  });
  document.getElementById('zs-otro').addEventListener('click', nuevo);
  nuevo();
})();
