// Sonidos de alerta de Comunidad Pro. Los cuatro de la casa se generan aquí (sin archivos); también acepta la URL de uno propio.
//   XSON.tocar("cristal" | "laser" | "monedas" | "epico" | "https://…")
(() => {
  let ctx = null;
  function nota(f, t, dura, { tipo = "sine", vol = 0.2, hasta = f, ataque = 0.01 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + t;
    o.type = tipo;
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(hasta, t0 + dura);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dura);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dura + 0.05);
  }
  const CASA = {
    cristal: () => [1319, 1760, 2093, 2637].forEach((f, i) => { nota(f, i * 0.09, 1.1, { vol: 0.14 }); nota(f * 2.01, i * 0.09, 0.6, { vol: 0.04 }); }),
    laser: () => { nota(1900, 0, 0.32, { tipo: "sawtooth", hasta: 140, vol: 0.12 }); nota(2600, 0.16, 0.36, { tipo: "square", hasta: 180, vol: 0.07 }); nota(90, 0.3, 0.5, { hasta: 45, vol: 0.3 }); },
    monedas: () => [[988, 0], [1319, 0.08], [988, 0.3], [1319, 0.38], [1568, 0.52]].forEach(([f, t]) => nota(f, t, 0.4, { tipo: "triangle", vol: 0.2 })),
    epico: () => { nota(55, 0, 1.6, { hasta: 38, vol: 0.4 }); [[196, 0.05], [262, 0.2], [330, 0.35], [392, 0.5], [523, 0.65]].forEach(([f, t]) => { nota(f, t, 1.5, { tipo: "sawtooth", vol: 0.06, ataque: 0.05 }); nota(f * 1.005, t, 1.5, { tipo: "triangle", vol: 0.1, ataque: 0.05 }); }); },
  };
  let archivo = null;
  window.XSON = {
    casa: Object.keys(CASA),
    tocar(id) {
      try {
        archivo?.pause();
        if (/^https:\/\//.test(id || "")) {
          archivo = new Audio(id);
          archivo.volume = 0.8;
          archivo.play().catch(() => {});
        } else if (CASA[id]) {
          ctx ||= new AudioContext();
          ctx.resume();
          CASA[id]();
        }
      } catch {}
    },
  };
})();
