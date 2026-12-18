/* =====================================================================
   3. Difusión: S_b = S0·e^(−b·ADC), tejido normal frente a tumor, y minicálculo del ADC
   ===================================================================== */
(() => {
  const ADC_NORMAL = 2.0e-3, S0 = 800;
  const cv = document.getElementById('di-curva');

  function dibujar() {
    const b = +document.getElementById('di-b').value, adcT = +document.getElementById('di-adc').value * 1e-3;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, css = getComputedStyle(document.documentElement);
    ctx.clearRect(0, 0, W, H);
    const X = v => 50 + (W - 70) * v / 2000, Y = s => H - 30 - (H - 50) * s / S0;
    ctx.strokeStyle = css.getPropertyValue('--border'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(50, 10); ctx.lineTo(50, H - 30); ctx.lineTo(W - 20, H - 30); ctx.stroke();
    const curva = (adc, color, nombre, y) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let v = 0; v <= 2000; v += 20) (v ? ctx.lineTo(X(v), Y(S0 * Math.exp(-v * adc))) : ctx.moveTo(X(v), Y(S0)));
      ctx.stroke(); ctx.fillStyle = color; ctx.font = '13px system-ui'; ctx.fillText(nombre, W - 230, y);
      ctx.beginPath(); ctx.arc(X(b), Y(S0 * Math.exp(-b * adc)), 5, 0, 2 * Math.PI); ctx.fill();
    };
    curva(ADC_NORMAL, '#3b7dd8', 'Tejido normal (ADC 2,0·10⁻³)', 24);
    curva(adcT, '#d62f2f', `Tumor (ADC ${coma(adcT * 1e3, 2)}·10⁻³)`, 44);
    ctx.fillStyle = css.getPropertyValue('--accent-2'); ctx.fillRect(X(b) - 1, 10, 2, H - 40);
    ctx.fillStyle = css.getPropertyValue('--muted'); ctx.font = '12px system-ui';
    ctx.fillText('b = 0', 40, H - 12); ctx.fillText('2000 s/mm²', W - 85, H - 12); ctx.fillText('S', 30, 20);
    const sn = S0 * Math.exp(-b * ADC_NORMAL), st = S0 * Math.exp(-b * adcT);
    document.getElementById('di-info').innerHTML = `Con b = ${b}: normal S<sub>b</sub> = ${Math.round(sn)}, tumor S<sub>b</sub> = ${Math.round(st)}. ` +
      `En la imagen de difusión el tumor se ve <b>${st > sn ? 'más brillante' : 'igual o más oscuro'}</b> que el tejido normal.`;
  }
  enlazarSlider('di-b', dibujar);
  enlazarSlider('di-adc', dibujar, v => coma(+v, 2));
  dibujar();

  // Minicálculo: ADC = ln(S0/Sb)/b
  let prob;
  function nuevo() {
    const b = [500, 800, 1000, 1500][Math.floor(Math.random() * 4)];
    const s0 = [500, 800, 1000, 1200][Math.floor(Math.random() * 4)];
    const adc = (0.5 + Math.round(Math.random() * 25) / 10) * 1e-3;
    const sb = Math.round(s0 * Math.exp(-b * adc));
    prob = { b, s0, sb, r: Math.log(s0 / sb) / b * 1e3 };
    document.getElementById('dp-enunciado').innerHTML = `<p>Un vóxel tiene S<sub>0</sub> = <b>${s0}</b> y, con b = <b>${b}</b> s/mm², S<sub>b</sub> = <b>${sb}</b>. Calcule su ADC.</p>`;
    document.getElementById('dp-r').value = ''; document.getElementById('dp-resultado').innerHTML = '';
  }
  document.getElementById('dp-comprobar').addEventListener('click', () => {
    const v = parseFloat(String(document.getElementById('dp-r').value).replace(',', '.'));
    const ok = Math.abs(v - prob.r) <= 0.02;
    document.getElementById('dp-resultado').innerHTML = `<p class="${ok ? 'ok' : 'bad'}">${ok ? '✔ Correcto.' : '✘ No es eso.'}</p>` +
      `<p>ADC = ln(S<sub>0</sub>/S<sub>b</sub>) / b = ln(${prob.s0}/${prob.sb}) / ${prob.b} = <b>${coma(prob.r, 2)}·10⁻³ mm²/s</b>. ` +
      `${prob.r < 1.2 ? 'Bajo: difusión restringida, sospechoso.' : 'Alto: el agua se mueve con libertad.'}</p>`;
  });
  document.getElementById('dp-otro').addEventListener('click', nuevo);
  nuevo();
})();
