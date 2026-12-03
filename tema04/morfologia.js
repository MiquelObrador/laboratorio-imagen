/* =====================================================================
   4. Operaciones morfológicas: pintar una máscara, ES4/ES8, regla del borde y problemas tipo examen
   ===================================================================== */
(() => {
  const ES = {
    4: [[-1, 0], [0, -1], [0, 0], [0, 1], [1, 0]],
    8: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1]],
  };
  const ent = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  // Dilatación o erosión de una máscara n × n. fuera: valor de los píxeles de fuera de la imagen
  // al erosionar (las librerías ponen 1 para no erosionar desde el borde); al dilatar, siempre 0.
  function basica(M, n, es, tipo, fuera) {
    if (tipo === 'dilatar') fuera = 0;
    const R = new Array(n * n).fill(0);
    for (let f = 0; f < n; f++)
      for (let c = 0; c < n; c++) {
        const vals = ES[es].map(([df, dc]) => {
          const g = f + df, d = c + dc;
          return g < 0 || g >= n || d < 0 || d >= n ? fuera : M[g * n + d];
        });
        R[f * n + c] = tipo === 'dilatar' ? (vals.some(v => v) ? 1 : 0) : (vals.every(v => v) ? 1 : 0);
      }
    return R;
  }
  function operar(M, n, es, op, fuera) {
    const D = (X) => basica(X, n, es, 'dilatar', fuera), E = (X) => basica(X, n, es, 'erosionar', fuera);
    if (op === 'dilatar') return D(M);
    if (op === 'erosionar') return E(M);
    if (op === 'abrir') return D(E(M));
    if (op === 'cerrar') return E(D(M));
    return D(M).map((v, i) => v - M[i]);                 // contorno
  }
  function contarObjetos(M, n) {                          // 8 vecinos
    const visto = new Uint8Array(n * n);
    let k = 0;
    for (let i = 0; i < n * n; i++) {
      if (!M[i] || visto[i]) continue;
      k++;
      const pila = [i]; visto[i] = 1;
      while (pila.length) {
        const p = pila.pop(), f = Math.floor(p / n), c = p % n;
        for (const [df, dc] of ES[8]) {
          const g = f + df, d = c + dc, q = g * n + d;
          if (g >= 0 && g < n && d >= 0 && d < n && M[q] && !visto[q]) { visto[q] = 1; pila.push(q); }
        }
      }
    }
    return k;
  }
  const NOMBRES = { dilatar: 'Dilatación', erosionar: 'Erosión', abrir: 'Apertura (erosión + dilatación)', cerrar: 'Cierre (dilatación + erosión)', contorno: 'Contorno = dilatada − original' };

  // --- Zona de juego: máscara de 12 × 12 ---
  const n = 12, tEnt = document.getElementById('mo-ent'), tSal = document.getElementById('mo-sal');
  let M = new Array(n * n).fill(0), R = null, ultimaOp = null, timer = null, paso = -1;
  const es = () => +document.querySelector('input[name="mo-es"]:checked').value;
  const fuera = () => +document.querySelector('input[name="mo-fuera"]:checked').value;

  function ejemplo(tipo) {
    M = new Array(n * n).fill(0);
    const pon = (f, c) => { if (f >= 0 && f < n && c >= 0 && c < n) M[f * n + c] = 1; };
    if (tipo === 'anillo') {
      for (let f = 3; f <= 7; f++) for (let c = 3; c <= 7; c++) pon(f, c);
      M[5 * n + 5] = 0; M[4 * n + 5] = 0;                 // agujero de 2 píxeles
      pon(0, 11); pon(10, 1);                              // dos motas
      for (let c = 8; c <= 10; c++) pon(5, c);             // un saliente fino
    } else if (tipo === 'celulas') {
      for (const [cf, cc] of [[2, 2], [2, 8], [8, 3], [8, 9]])
        for (let f = cf - 1; f <= cf + 1; f++) for (let c = cc - 1; c <= cc + 1; c++) pon(f, c);
      for (const [cf, cc] of [[2, 1], [8, 10], [3, 8], [9, 3]]) pon(cf, cc);     // bultos
      M[2 * n + 2] = 0; M[8 * n + 9] = 0;                  // agujeros
      for (const [f, c] of [[0, 5], [5, 0], [5, 6], [11, 6], [6, 11]]) pon(f, c); // motas
    }
    R = null; ultimaOp = null; pintar();
  }

  function pintar(ventana) {
    const filaHTML = (A, tabla, editable) => tabla.innerHTML = [...Array(n).keys()].map(f => `<tr>${[...Array(n).keys()].map(c => {
      const i = f * n + c;
      let cls = A[i] ? 'uno' : '';
      if (!editable && R && ultimaOp !== 'contorno') cls = A[i] && !M[i] ? 'nuevo1' : !A[i] && M[i] ? 'quitado' : cls;
      if (editable && ventana && ventana.celdas.includes(i)) cls += ' ventana';
      if (ventana && i === ventana.centro) cls += ' centro';
      return `<td data-i="${i}" class="${cls}">${A[i] ? 1 : 0}</td>`;
    }).join('')}</tr>`).join('');
    filaHTML(M, tEnt, true);
    if (R) filaHTML(R, tSal, false);
    else tSal.innerHTML = [...Array(n).keys()].map(() => `<tr>${'<td></td>'.repeat(n)}</tr>`).join('');
    document.getElementById('mo-titulo').textContent = R ? NOMBRES[ultimaOp] + ` (ES${es()})` : 'Resultado';
    const unos = A => A.reduce((a, v) => a + v, 0);
    let txt = `Máscara: ${unos(M)} píxeles a 1, ${contarObjetos(M, n)} objeto(s) (8 vecinos).`;
    if (R && ultimaOp !== 'contorno') txt += ` Resultado: ${unos(R)} píxeles, ${contarObjetos(R, n)} objeto(s). <span style="background:#7fd0a0;color:#111;padding:0 3px">verde</span>: nuevos · <span style="background:#f4c0c0;color:#111;padding:0 3px">rosa</span>: quitados.`;
    document.getElementById('mo-info').innerHTML = txt;
  }

  function aplicar(op) { parar(); ultimaOp = op; R = operar(M, n, es(), op, fuera()); pintar(); }
  document.querySelectorAll('#morfologia [data-op]').forEach(b => b.addEventListener('click', () => aplicar(b.dataset.op)));
  document.querySelectorAll('#morfologia [data-ej]').forEach(b => b.addEventListener('click', () => { parar(); ejemplo(b.dataset.ej); }));
  document.querySelectorAll('input[name="mo-es"], input[name="mo-fuera"]').forEach(r => r.addEventListener('change', () => { if (ultimaOp) aplicar(ultimaOp); else pintar(); }));
  document.getElementById('mo-usar').addEventListener('click', () => {
    if (!R || ultimaOp === 'contorno') return;
    parar(); M = R.slice(); R = null; ultimaOp = null; pintar();
  });

  // Paso a paso: la ventana del ES recorre la máscara (dilatación o erosión).
  function parar() { clearInterval(timer); timer = null; document.getElementById('mo-anim').textContent = '▶ Paso a paso'; }
  document.getElementById('mo-anim').addEventListener('click', () => {
    if (timer) return parar();
    const op = ultimaOp === 'erosionar' ? 'erosionar' : 'dilatar';
    ultimaOp = op;
    const completo = operar(M, n, es(), op, fuera());
    R = new Array(n * n).fill(0); paso = -1;
    document.getElementById('mo-anim').textContent = '⏸ Pausa';
    timer = setInterval(() => {
      paso++;
      if (paso >= n * n) { parar(); R = completo; pintar(); return; }
      R[paso] = completo[paso];
      const f = Math.floor(paso / n), c = paso % n;
      const celdas = ES[es()].map(([df, dc]) => [f + df, c + dc]).filter(([g, d]) => g >= 0 && g < n && d >= 0 && d < n).map(([g, d]) => g * n + d);
      pintar({ celdas, centro: paso });
    }, 120);
  });

  // Pintar con clic o arrastrando
  let pintando = null;
  tEnt.addEventListener('mousedown', ev => {
    const td = ev.target.closest('td[data-i]');
    if (!td) return;
    parar(); pintando = M[+td.dataset.i] ? 0 : 1;
    M[+td.dataset.i] = pintando; R = null; ultimaOp = null; pintar(); ev.preventDefault();
  });
  tEnt.addEventListener('mouseover', ev => {
    const td = ev.target.closest('td[data-i]');
    if (td && pintando !== null && M[+td.dataset.i] !== pintando) { M[+td.dataset.i] = pintando; pintar(); }
  });
  window.addEventListener('mouseup', () => { pintando = null; });
  window.addEventListener('pestana', ev => { if (ev.detail !== 'morfologia') parar(); });
  ejemplo('anillo');

  // --- Problema tipo examen: 5 × 5, fuera = 0 ---
  const m = 5, tpE = document.getElementById('mp-ent'), tpR = document.getElementById('mp-resp');
  let prob = null, resp = [];
  function nuevo() {
    let op = ['dilatar', 'erosionar', 'abrir', 'cerrar', 'contorno'][ent(0, 4)], intentos = 0;
    for (;;) {
      if (++intentos % 200 === 0) op = ['dilatar', 'erosionar', 'abrir', 'cerrar', 'contorno'][ent(0, 4)];
      const A = new Array(m * m).fill(0);
      const grande = Math.random() < 0.7, h = grande ? 3 : ent(2, 3), w = grande ? 3 : ent(2, 3);
      const f0 = ent(Math.random() < 0.3 ? 0 : 1, m - h - 1), c0 = ent(Math.random() < 0.3 ? 0 : 1, m - w - 1);
      for (let f = f0; f < f0 + h; f++) for (let c = c0; c < c0 + w; c++) A[f * m + c] = 1;
      if (h === 3 && w === 3 && Math.random() < 0.5) A[(f0 + 1) * m + c0 + 1] = 0;        // agujero
      if (Math.random() < 0.6) {                                                         // píxel suelto
        const libres = [...Array(m * m).keys()].filter(i => {
          const f = Math.floor(i / m), c = i % m;
          return ES[8].every(([df, dc]) => { const g = f + df, d = c + dc; return g < 0 || g >= m || d < 0 || d >= m || !A[g * m + d]; });
        });
        if (libres.length) A[libres[ent(0, libres.length - 1)]] = 1;
      }
      const e = Math.random() < 0.5 ? 4 : 8;
      const S = operar(A, m, e, op, 0);
      if (S.every((v, i) => v === A[i])) continue;
      if (S.every(v => !v)) continue;
      prob = { A, e, op, S };
      break;
    }
    resp = new Array(m * m).fill(0);
    const que = { dilatar: 'la <b>dilatación</b>', erosionar: 'la <b>erosión</b>', abrir: 'la <b>apertura</b> (erosión seguida de dilatación)', cerrar: 'el <b>cierre</b> (dilatación seguida de erosión)', contorno: 'el <b>contorno</b>, calculado como dilatación − original' }[prob.op];
    document.getElementById('mp-enunciado').innerHTML = `<p>Calcule ${que} de la máscara M con el elemento estructural <b>ES<sub>${prob.e}</sub></b>. Fuera de la imagen, 0.</p><p class="muted">Haz clic en las casillas que valen 1 en el resultado.</p>`;
    document.getElementById('mp-resultado').innerHTML = '';
    pintarProblema(false);
  }
  function pintarProblema(corregir) {
    const tabla = (A, cls) => [...Array(m).keys()].map(f => `<tr>${[...Array(m).keys()].map(c => {
      const i = f * m + c;
      return `<td data-i="${i}" class="${A[i] ? 'uno' : ''}${cls ? cls(i) : ''}">${A[i]}</td>`;
    }).join('')}</tr>`).join('');
    tpE.innerHTML = tabla(prob.A);
    tpR.innerHTML = tabla(resp, corregir ? i => (resp[i] === prob.S[i] ? ' bien' : ' malo') : null);
  }
  tpR.addEventListener('click', ev => {
    const td = ev.target.closest('td[data-i]');
    if (!td) return;
    resp[+td.dataset.i] ^= 1;
    pintarProblema(false);
    document.getElementById('mp-resultado').innerHTML = '';
  });
  document.getElementById('mp-comprobar').addEventListener('click', () => {
    const fallos = resp.filter((v, i) => v !== prob.S[i]).length;
    pintarProblema(true);
    const mat = A => `<span style="font-family:ui-monospace,monospace">${[...Array(m).keys()].map(f => '[' + A.slice(f * m, f * m + m).join(' ') + ']').join(' ')}</span>`;
    const D = basica(prob.A, m, prob.e, 'dilatar', 0), E = basica(prob.A, m, prob.e, 'erosionar', 0);
    let pasos = '';
    if (prob.op === 'abrir') pasos = `<br>1) Erosión: ${mat(E)}<br>2) Dilatación de la erosión:`;
    if (prob.op === 'cerrar') pasos = `<br>1) Dilatación: ${mat(D)}<br>2) Erosión de la dilatación:`;
    if (prob.op === 'contorno') pasos = `<br>Dilatación: ${mat(D)}<br>Dilatación − M:`;
    document.getElementById('mp-resultado').innerHTML =
      `<p class="${fallos ? 'bad' : 'ok'}">${fallos ? `✘ ${fallos} casilla(s) mal (en rojo).` : '✔ Correcto.'}</p>` +
      `<p>Solución:${pasos} ${mat(prob.S)}</p>`;
  });
  document.getElementById('mp-otro').addEventListener('click', nuevo);
  nuevo();
})();
