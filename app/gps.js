// Trata as leituras do GPS: descarta saltos, suaviza pelo erro informado e encaixa a posição na rua.
const Rastreio = (() => {
  const KX = Math.cos(25.45 * Math.PI / 180), M = 111320;
  const anda = (p, rumo, m) => [p[0] + Math.sin(rumo * Math.PI / 180) * m / M / KX, p[1] + Math.cos(rumo * Math.PI / 180) * m / M];
  const vira = (a, b) => ((b - a + 540) % 360) - 180;
  const rumoDe = (a, b) => (Math.atan2((b[0] - a[0]) * KX, b[1] - a[1]) * 180 / Math.PI + 360) % 360;
  let e = null; // p filtrada, vr variância, t, v m/s, rumo, enc encaixe, bom última leitura precisa
  // lê {lon, lat, acc, v, rumo, t(ms)} e devolve o estado, ou null se a leitura foi descartada
  function ler(l, daRota) {
    const z = [l.lon, l.lat], acc = Math.max(3, l.acc || 20);
    if (!e || l.t - e.t > 15000 || e.salto > 3) {
      e = { p: z, vr: acc * acc, t: l.t, v: l.v || 0, rumo: l.rumo ?? null, enc: null, acc, bom: acc < 30 ? l.t : 0, ant: z, tAnt: l.t, salto: 0 };
    } else {
      const dt = Math.max(.05, (l.t - e.t) / 1000);
      if (acc > 45 && l.t - e.bom < 8000) return null;                      // leitura ruim logo depois de uma boa
      const pre = e.rumo !== null && e.v > .8 ? anda(e.p, e.rumo, e.v * Math.min(dt, 3)) : e.p;
      if (Rota.dist(pre, z) > 18 * dt + acc * 2 + 10) { e.salto++; return null; } // salto impossível
      e.salto = 0;
      const vr = e.vr + dt * dt * Math.max(1.5, e.v * .5) ** 2, k = vr / (vr + acc * acc);
      e.p = [pre[0] + (z[0] - pre[0]) * k, pre[1] + (z[1] - pre[1]) * k]; e.vr = (1 - k) * vr; e.t = l.t; e.acc = acc; if (acc < 30) e.bom = l.t;
      const and = Rota.dist(e.ant, e.p), dta = (l.t - e.tAnt) / 1000;
      if (l.v != null && l.v >= 0) e.v = l.v; else if (dta >= 2) e.v = and / dta;
      if (e.v < .7) e.v = 0;
      if (e.v > 1 && l.rumo != null && !isNaN(l.rumo)) e.rumo = e.rumo === null ? l.rumo : (e.rumo + vira(e.rumo, l.rumo) * .7 + 360) % 360;
      else if (e.v > 0 && and > Math.max(6, acc * .6)) e.rumo = rumoDe(e.ant, e.p);
      if (and > Math.max(6, acc * .6) || dta > 8) { e.ant = e.p; e.tAnt = l.t; }
    }
    const raio = Math.max(14, Math.min(e.acc * 1.4, 32));
    if (e.v > 0 || !e.enc || Rota.dist(e.enc.q, e.p) > raio) e.enc = Rota.casar(e.p, e.v > 1 ? e.rumo : null, e.enc, daRota, raio);
    return estado();
  }
  // onde desenhar: na rua, se houver uma perto; se não, na posição filtrada
  function estado() {
    const c = e.enc, r = c && e.v > 1 && e.rumo !== null && Math.abs(vira(c.rumo, e.rumo)) < 50 ? c.rumo : e.rumo;
    return { pos: c ? c.q : e.p, cru: e.p, rumo: r, v: e.v, acc: e.acc, g: c ? c.g : null, t: e.t };
  }
  return { ler, anda, vira, zerar: () => { e = null; } };
})();
if (typeof module !== 'undefined') module.exports = Rastreio;
