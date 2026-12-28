// Grafo e cálculo de rota. Situação de cada trecho (s):
// 0 ciclovia · 1 dividida com pedestres · 2 até 40 com limite registrado · 3 até 40 estimado
// 4 acima de 40 registrado · 5 provavelmente acima de 40 · 6 ônibus ou via rápida · 7 só empurrando
const Rota = (() => {
  const M = 111320, KX = Math.cos(25.45 * Math.PI / 180);
  const dist = (a, b) => Math.hypot((a[0] - b[0]) * KX, a[1] - b[1]) * M;
  let segs, E, first, next, nodeXY, grid, nN;
  const G = .004, chave = (x, y) => Math.floor(x / G) + '_' + Math.floor(y / G);

  function montar(S, nos) {
    segs = S; nN = nos; E = []; nodeXY = new Array(nN);
    first = new Int32Array(nN).fill(-1); next = [];
    S.forEach((g, si) => {
      for (let k = 0; k + 3 < g.nd.length; k += 2) {
        const i0 = g.nd[k], a = g.nd[k + 1], i1 = g.nd[k + 2], b = g.nd[k + 3];
        let d = 0; for (let i = i0; i < i1; i++) d += dist(g.c[i], g.c[i + 1]);
        const e = E.length; E.push({ si, i0, i1, a, b, d });
        nodeXY[a] = g.c[i0]; nodeXY[b] = g.c[i1];
        next[2 * e] = first[a]; first[a] = 2 * e; next[2 * e + 1] = first[b]; first[b] = 2 * e + 1;
      }
    });
    grid = new Map();
    E.forEach((e, ei) => {
      const c = segs[e.si].c, set = new Set();
      for (let i = e.i0; i < e.i1; i++) {
        const p = c[i], q = c[i + 1], n = Math.ceil(Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) / G) + 1;
        for (let t = 0; t <= n; t++) set.add(chave(p[0] + (q[0] - p[0]) * t / n, p[1] + (q[1] - p[1]) * t / n));
      }
      for (const k of set) { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(ei); }
    });
  }
  const sit = g => g.cs ?? g.s;
  // ida: true segue o desenho da via. Devolve [segundos por metro, peso, empurrando] ou null.
  function passo(g, ida, modo) {
    const s = sit(g), mao = !(g.fl & (ida ? 1 : 2)), calma = modo === 'calma';
    if (s <= 3 && mao) {
      if (s === 0) return [1 / 4.7, calma ? .5 : 1, 0];
      if (s === 1) return [1 / 1.6, calma ? .5 : 1, 0];
      const lim = g.cv || g.v || 40, v = Math.min(lim, 25) * .85 / 3.6;
      let w = s === 3 ? 1.12 : 1;
      if (g.fl & 4) w *= calma ? 2 : 1.4;
      if (calma) w *= [1, 1, 1, 1.05, 1.45, 1.8, 2][g.rc] || 1;
      return [1 / v, w, 0];
    }
    if (s === 6) return null;
    return [1 / 1.1, 3.5, 1];
  }
  function prender(p) {
    let best = null; const cx = Math.floor(p[0] / G), cy = Math.floor(p[1] / G);
    for (let r = 0; r <= 5; r++) {
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue;
        for (const ei of grid.get((cx + x) + '_' + (cy + y)) || []) {
          const e = E[ei], g = segs[e.si]; if (sit(g) > 3) continue;
          let ac = 0;
          for (let i = e.i0; i < e.i1; i++) {
            const a = g.c[i], b = g.c[i + 1], dx = (b[0] - a[0]) * KX, dy = b[1] - a[1], l2 = dx * dx + dy * dy;
            const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * KX * dx + (p[1] - a[1]) * dy) / l2)) : 0;
            const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = dist(p, q), l = dist(a, b);
            if (!best || d < best.d) best = { d, ei, q, i, m: ac + l * t };
            ac += l;
          }
        }
      }
      if (best && best.d < r * G * M * .9) break;
    }
    return best;
  }
  // Rua em que a pessoa mais provavelmente está: soma a distância, a diferença de direção e a troca de rua.
  // rumo em graus (null se parada), antes = encaixe anterior, daRota = Set com os trechos da rota
  function casar(p, rumo, antes, daRota, raio) {
    let best = null; const cx = Math.floor(p[0] / G), cy = Math.floor(p[1] / G), ea = antes && E[antes.ei], vistos = new Set();
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const ei of grid.get((cx + x) + '_' + (cy + y)) || []) {
      if (vistos.has(ei)) continue; vistos.add(ei);
      const e = E[ei], g = segs[e.si], s = sit(g), c = g.c;
      for (let i = e.i0; i < e.i1; i++) {
        const a = c[i], b = c[i + 1], dx = (b[0] - a[0]) * KX, dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (!l2) continue;
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * KX * dx + (p[1] - a[1]) * dy) / l2)), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = dist(p, q);
        if (d > raio) continue;
        let r = Math.atan2(dx, dy) * 180 / Math.PI, n = d + (s === 7 ? 8 : s === 6 ? 10 : 0);
        if (rumo !== null) {
          let f = Math.abs(((rumo - r + 540) % 360) - 180); const contra = f > 90; if (contra) { r += 180; f = 180 - f; }
          n += f / 90 * 28; if (g.fl & (contra ? 2 : 1)) n += 6;
        }
        if (daRota?.has(e.si)) n -= 9;
        if (ea) { if (ei === antes.ei) n -= 6; else if (e.a === ea.a || e.a === ea.b || e.b === ea.a || e.b === ea.b) n -= 3; }
        if (!best || n < best.n) best = { n, d, q, ei, g, rumo: (r + 360) % 360 };
      }
    }
    return best;
  }
  function calcular(A, B, modo) {
    const a = prender(A), b = prender(B); if (!a || !b) return null;
    const D = new Float64Array(nN).fill(Infinity), P = new Int32Array(nN).fill(-1), feito = new Uint8Array(nN);
    const H = [], h = n => dist(nodeXY[n], b.q) / 9.5;
    const push = (f, n) => { let i = H.length; H.push([f, n]); while (i) { const p = i - 1 >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, n]; };
    const pop = () => { const t = H[0], u = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= u[0]) break; H[i] = H[c]; i = c; } H[i] = u; } return t; };
    const custo = (ei, ida, d) => { const p = passo(segs[E[ei].si], ida, modo); return p ? p[0] * p[1] * d : Infinity; };
    const ea = E[a.ei], eb = E[b.ei];
    const ini = (n, c, m) => { if (c < D[n]) { D[n] = c; P[n] = m; push(c + h(n), n); } };
    ini(ea.b, custo(a.ei, true, ea.d - a.m), -2); ini(ea.a, custo(a.ei, false, a.m), -3);
    let fim = Infinity, via = null;
    if (a.ei === b.ei) { const f = b.m >= a.m; fim = custo(a.ei, f, Math.abs(b.m - a.m)); via = 'mesma'; }
    while (H.length) {
      const [f, n] = pop(); if (f >= fim) break; if (feito[n]) continue; feito[n] = 1;
      if (n === eb.a) { const c = D[n] + custo(b.ei, true, b.m); if (c < fim) { fim = c; via = [n, true]; } }
      if (n === eb.b) { const c = D[n] + custo(b.ei, false, eb.d - b.m); if (c < fim) { fim = c; via = [n, false]; } }
      for (let k = first[n]; k !== -1; k = next[k]) {
        const ei = k >> 1, e = E[ei], ida = !(k & 1), m = ida ? e.b : e.a; if (feito[m]) continue;
        const c = D[n] + custo(ei, ida, e.d) + .5;
        if (c < D[m]) { D[m] = c; P[m] = k; push(c + h(m), m); }
      }
    }
    if (!isFinite(fim)) return null;
    const corta = (ei, m0, m1) => { // pedaço da aresta entre duas distâncias, no sentido m0→m1
      const e = E[ei], c = segs[e.si].c, lo = Math.min(m0, m1), hi = Math.max(m0, m1), r = []; let ac = 0;
      for (let i = e.i0; i < e.i1; i++) {
        const p = c[i], q = c[i + 1], l = dist(p, q) || 1e-9, em = x => [p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x];
        if (ac + l >= lo && ac <= hi) { if (!r.length) r.push(em(Math.max(0, (lo - ac) / l))); r.push(em(Math.min(1, (hi - ac) / l))); }
        ac += l;
      }
      return m1 < m0 ? r.reverse() : r;
    };
    const T = []; const add = (ei, m0, m1) => { const c = corta(ei, m0, m1), ida = m1 >= m0; if (c.length > 1) T.push({ g: segs[E[ei].si], ida, c, d: Math.abs(m1 - m0) }); };
    if (via === 'mesma') add(a.ei, a.m, b.m);
    else {
      let n = via[0]; const rev = [];
      while (P[n] >= 0) { const k = P[n]; rev.push(k); n = k & 1 ? E[k >> 1].b : E[k >> 1].a; }
      P[n] === -2 ? add(a.ei, a.m, ea.d) : add(a.ei, a.m, 0);
      for (const k of rev.reverse()) { const e = E[k >> 1]; k & 1 ? add(k >> 1, e.d, 0) : add(k >> 1, 0, e.d); }
      via[1] ? add(b.ei, 0, b.m) : add(b.ei, eb.d, b.m);
    }
    const soma = { cic: 0, comp: 0, livre: 0, est: 0, emp: 0 }; let seg = 0, tot = 0; const pas = [];
    const rumo = (p, q) => Math.atan2((q[0] - p[0]) * KX, q[1] - p[1]) * 180 / Math.PI;
    for (const t of T) {
      const p = passo(t.g, t.ida, modo), s = sit(t.g), tipo = p[2] ? 'emp' : ['cic', 'comp', 'livre', 'est'][s];
      soma[tipo] += t.d; tot += t.d; seg += t.d * p[0];
      const grupo = tipo === 'est' ? 'livre' : tipo, u = pas[pas.length - 1];
      const rin = rumo(t.c[0], t.c[1]), rout = rumo(t.c[t.c.length - 2], t.c[t.c.length - 1]);
      if (u && u.grupo === grupo && (u.nome === t.g.n || !t.g.n || grupo === 'emp')) { u.d += t.d; u.c.push(...t.c.slice(1)); u.rout = rout; if (tipo === 'est') u.est = 1; u.terra |= t.g.fl & 4; }
      else pas.push({ grupo, nome: t.g.n, d: t.d, c: [...t.c], giro: u ? ((rin - u.rout + 540) % 360) - 180 : null, rin, rout, est: tipo === 'est', terra: t.g.fl & 4 });
    }
    // pedacinhos sem nome no cruzamento só poluem a lista
    const lim = []; for (const p of pas) { const u = lim[lim.length - 1]; if (u && p.d < 12 && p.grupo !== 'emp') { u.d += p.d; u.c.push(...p.c.slice(1)); } else if (u && u.grupo === p.grupo && u.nome === p.nome) { u.d += p.d; u.c.push(...p.c.slice(1)); u.rout = p.rout; } else { if (u) p.giro = ((p.rin - u.rout + 540) % 360) - 180; lim.push(p); } }
    return { tot, seg, soma, pas: lim, trechos: T, ate: [a.d, b.d], ini: a.q, fim: b.q };
  }
  return { montar, calcular, casar, dist, passo, sit, get E() { return E; }, nodeXY: n => nodeXY[n] };
})();
if (typeof module !== 'undefined') module.exports = Rota;
