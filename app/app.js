{
const $ = i => document.getElementById(i), h = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const css = v => { const e = document.createElement('i'); e.style.color = `var(--${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(rua|r|avenida|av|alameda|al|travessa|tv|praca|pca|de|da|do|dos|das|doutor|dr|professor|prof)\b/g, ' ').replace(/ +/g, ' ').trim();
const km = m => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
const COR = ['cic', 'cic', 'livre', 'livree', 'nao', 'naoe', 'vet'];
const CAM = [['cic', 'Ciclovia', [0, 1]], ['livre', 'Pode: até 40 km/h', [2]], ['livree', 'Deve poder: limite estimado', [3]], ['nao', 'Não pode: acima de 40', [4]], ['naoe', 'Provável que não possa', [5]], ['vet', 'Ônibus ou via rápida', [6]]];
const GR = [['c', 'Comer e beber', '#d9730d'], ['m', 'Mercados', '#1f8a4c'], ['f', 'Farmácias', '#c2255c'], ['s', 'Saúde', '#c92a2a'], ['o', 'Postos e oficinas', '#495057'], ['l', 'Lazer e hotéis', '#7048e8'], ['e', 'Ensino', '#1971c2'], ['k', 'Lojas', '#a6630a'], ['v', 'Serviços', '#5c7080']];
let S = [], lugares = [], estab = [], versao = '', ruas = new Map(), porVia = new Map(), map, aba = 'mapa', alvo = null, sel = null, modo = 'calma', rota = null, eu = null;
const pt = { de: null, para: null }, mk = {}, some = new Set();
const guarda = (() => { let v = { corr: {}, lug: {}, ck: null, grp: 'cmfsole', som: true }; try { v = { ...v, ...JSON.parse(localStorage.getItem('autoprop1') || '{}') }; } catch {} return v; })();
const grava = () => { try { localStorage.setItem('autoprop1', JSON.stringify(guarda)); } catch {} };
let colC = null, colL = null, nav = null;
const pol = document.permissionsPolicy || document.featurePolicy;
const temGPS = !!navigator.geolocation && isSecureContext && (pol ? pol.allowsFeature('geolocation') : self === top);

/* ---------- mapa ---------- */
const fc = f => ({ type: 'FeatureCollection', features: f });
const linha = (c, p, id) => ({ type: 'Feature', id, properties: p, geometry: { type: 'LineString', coordinates: c } });
let fundoFC, ruasFC;
const larg = (a, b, c, d) => ['interpolate', ['exponential', 1.5], ['zoom'], 11, a, 14, b, 16, c, 18, d];
const nomeFonte = ['Barlow SemiBold', 'Barlow', 'sans-serif'];
function estilo() {
  const C = Object.fromEntries(['cic', 'livre', 'livree', 'nao', 'naoe', 'vet', 'ink', 'bg', 'pinho'].map(k => [k, css(k)]));
  const esc = matchMedia('(prefers-color-scheme:dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const cor = ['match', ['get', 's'], 0, C.cic, 1, C.cic, 2, C.livre, 3, C.livree, 4, C.nao, 5, C.naoe, 6, C.vet, '#999'];
  const via = (id, ss, w, min = 0) => ({ id, type: 'line', source: 'ruas', minzoom: min, filter: ['in', ['get', 's'], ['literal', ss]], layout: { 'line-cap': 'round', 'line-join': 'round', visibility: some.has(id) ? 'none' : 'visible' }, paint: { 'line-color': cor, 'line-width': w } });
  const txt = { 'text-color': C.ink, 'text-halo-color': C.bg, 'text-halo-width': 1.8 };
  return { version: 8, sources: {
    fundo: { type: 'geojson', data: fundoFC, tolerance: .3 },
    ruas: { type: 'geojson', data: ruasFC, tolerance: .5, attribution: '© OpenStreetMap (ODbL), Overture Maps, GeoCuritiba/IPPUC' },
    corr: { type: 'geojson', data: corrFC() }, rota: { type: 'geojson', data: rotaFC() }, sel: { type: 'geojson', data: selFC() }, bairros: { type: 'geojson', data: bairrosFC }, lug: { type: 'geojson', data: lugFC, maxzoom: 14, tolerance: 0 } },
  layers: [
    { id: 'chao', type: 'background', paint: { 'background-color': esc ? '#0b1817' : '#dfe5e3' } },
    { id: 'cidade', type: 'fill', source: 'fundo', filter: ['==', ['get', 'k'], 'c'], paint: { 'fill-color': esc ? '#132624' : '#f6f8f7' } },
    { id: 'parque', type: 'fill', source: 'fundo', filter: ['==', ['get', 'k'], 'p'], paint: { 'fill-color': esc ? '#1b3a2c' : '#dcecd6' } },
    { id: 'agua', type: 'fill', source: 'fundo', filter: ['==', ['get', 'k'], 'a'], paint: { 'fill-color': esc ? '#173b52' : '#b5d8ea' } },
    { id: 'rio', type: 'line', source: 'fundo', filter: ['==', ['get', 'k'], 'r'], paint: { 'line-color': esc ? '#173b52' : '#b5d8ea', 'line-width': 1.5 } },
    { ...via('pe', [7], larg(0, .5, 1, 2), 15.5), paint: { 'line-color': esc ? '#5d736d' : '#a3b1ac', 'line-width': 1.2, 'line-dasharray': [2, 2] } },
    via('livree', [3], larg(.35, 1.6, 4, 10)), via('livre', [2], larg(.9, 2.6, 5, 12)), via('vet', [6], larg(.8, 2, 4, 9)), via('naoe', [5], larg(.8, 2.4, 5, 12)), via('nao', [4], larg(1, 2.8, 5.5, 13)), via('cic', [0, 1], larg(1.4, 3, 4.5, 8)),
    { id: 'corr', type: 'line', source: 'corr', layout: { 'line-cap': 'round' }, paint: { 'line-color': cor, 'line-width': larg(1.4, 3.4, 6, 13) } },
    { id: 'mao', type: 'symbol', source: 'ruas', minzoom: 15.5, filter: ['==', ['get', 'm'], 1], layout: { 'symbol-placement': 'line', 'symbol-spacing': 130, 'text-field': '→', 'text-size': 15, 'text-keep-upright': false, 'text-font': ['sans-serif'] }, paint: { 'text-color': C.bg } },
    { id: 'rotab', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.ink, 'line-width': larg(8, 11, 14, 20) } },
    { id: 'rota', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 't'], 'cic', '#4b9bff', 'emp', '#ffb020', '#3ddc8f'], 'line-width': larg(4, 6, 9, 14) } },
    { id: 'sel', type: 'line', source: 'sel', layout: { 'line-cap': 'round' }, paint: { 'line-color': C.ink, 'line-width': 3, 'line-gap-width': larg(3, 5, 8, 15) } },
    { id: 'nomes', type: 'symbol', source: 'ruas', minzoom: 14, filter: ['all', ['has', 'n'], ['step', ['zoom'], ['>=', ['get', 'r'], 4], 15.5, true]], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-size': 13, 'text-font': nomeFonte, 'symbol-spacing': 260, 'text-offset': [0, 1.05] }, paint: txt },
    { id: 'lug', type: 'circle', source: 'lug', minzoom: 15.2, filter: filtroLug(), paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2.5, 18, 6], 'circle-color': ['match', ['get', 'g'], ...GR.flatMap(g => [g[0], g[2]]), '#777'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2 } },
    { id: 'lugn', type: 'symbol', source: 'lug', minzoom: 16.3, filter: filtroLug(), layout: { 'text-field': ['get', 'n'], 'text-size': 12.5, 'text-font': nomeFonte, 'text-offset': [0, .7], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true }, paint: txt },
    { id: 'bairros', type: 'symbol', source: 'bairros', minzoom: 11, maxzoom: 15, layout: { 'text-field': ['get', 'n'], 'text-size': 14, 'text-font': nomeFonte, 'text-max-width': 7 }, paint: txt }] };
}
let bairrosFC, lugFC = { type: 'FeatureCollection', features: [] };
const filtroLug = () => ['in', ['get', 'g'], ['literal', [...guarda.grp]]];
const corrFC = () => fc(S.filter(g => g.cs !== undefined).map(g => linha(g.c, { s: g.cs })));
const rotaFC = () => fc(rota ? rota.pas.map(p => linha(p.c, { t: p.grupo === 'comp' ? 'cic' : p.grupo })) : []);
const selFC = () => fc(sel ? [linha(sel.c, {})] : []);
const pinta = (...k) => { for (const f of k) map?.getSource(f)?.setData({ corr: corrFC, rota: rotaFC, sel: selFC }[f]()); };

/* ---------- dados ---------- */
async function baixa(f, peso, de) {
  const r = await fetch(f); if (!r.ok) throw Error(f);
  const total = { 'ruas.json': 5215092 }[f]; if (!total || !r.body) return r.json();
  const rd = r.body.getReader(), ps = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; ps.push(value); n += value.length; $('barra').value = de + Math.min(1, n / total) * peso; $('cargatxt').textContent = `Baixando as ruas: ${(n / 1e6).toFixed(1).replace('.', ',')} MB`; }
  return JSON.parse(await new Blob(ps).text());
}
async function abrir(estado) {
  const [rs, nomes, fundo, lug] = await Promise.all([baixa('ruas.json', 75, 5), baixa('nomes.json'), baixa('fundo.json'), baixa('lugares.json')]);
  $('cargatxt').textContent = 'Desenhando o mapa'; $('barra').value = 85; await new Promise(r => setTimeout(r, 30));
  let maxN = 0;
  S = rs.map(([w, n, s, v, rc, fl, d, nd, t], i) => {
    const c = [[d[0] / 1e5, d[1] / 1e5]]; let x = d[0], y = d[1];
    for (let k = 2; k < d.length; k += 2) { x += d[k]; y += d[k + 1]; c.push([x / 1e5, y / 1e5]); }
    for (let k = 1; k < nd.length; k += 2) if (nd[k] > maxN) maxN = nd[k];
    const g = { i, w, n: nomes[n], s, v, rc, fl, c, nd, t };
    if (n) { let l = ruas.get(g.n); if (!l) ruas.set(g.n, l = { n: g.n, k: norm(g.n), g: [] }); l.g.push(g); }
    let l = porVia.get(w); if (!l) porVia.set(w, l = []); l.push(g); return g;
  });
  lugares = lug.map(([n, k, x, y]) => ({ n, t: k, k: norm(n), p: [x / 1e5, y / 1e5] }));
  bairrosFC = fc(lugares.filter(l => l.t === 'Bairro').map(l => ({ type: 'Feature', properties: { n: l.n }, geometry: { type: 'Point', coordinates: l.p } })));
  const par = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i] / 1e5, a[i + 1] / 1e5]); return r; };
  fundoFC = fc(fundo.map(([k, n, a]) => ({ type: 'Feature', properties: { k }, geometry: k === 'r' ? { type: 'LineString', coordinates: par(a[0]) } : { type: 'Polygon', coordinates: a.map(par) } })));
  ruasFC = fc(S.map(g => linha(g.c, { s: g.s, r: g.rc, ...(g.n ? { n: g.n } : {}), ...((g.fl & 3) === 2 && g.s < 7 ? { m: 1 } : {}) }, g.i)));
  Rota.montar(S, maxN + 1); aplicaCorr();
  map = new maplibregl.Map({ container: 'mapa', style: estilo(), center: estado.c || [-49.2733, -25.4345], zoom: estado.z || 13.6, minZoom: 10, maxZoom: 19, maxBounds: [[-49.62, -25.8], [-48.98, -25.2]], dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: true }, fadeDuration: 0 });
  window.__map = map; map.touchZoomRotate.disableRotation();
  const pronto = () => { $('carga').hidden = true; }; map.once('load', pronto); setTimeout(pronto, 9000);
  map.on('dragstart', e => { if (e.originalEvent && tela.segue) { tela.segue = false; $('gps').classList.remove('on'); aviso('Toque em ◎ para voltar a seguir você'); } });
  map.on('zoomstart', e => { if (e.originalEvent) tela.mexendo = true; });
  map.on('zoomend', e => { if (e.originalEvent && tela.mexendo) { tela.mexendo = false; if (tela.segue) tela.zUsuario = map.getZoom(); } });
  map.on('click', e => toque(e.point, [e.lngLat.lng, e.lngLat.lat]));
  if (estado.de) por('de', estado.de, true); if (estado.para) por('para', estado.para, true);
  mostra(); new MutationObserver(() => map.setStyle(estilo(), { diff: false })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => map.setStyle(estilo(), { diff: false }));
  liga();
  baixa('versao.json').then(v => { versao = v.data || ''; if (aba === 'regras') mostra(); }).catch(() => {});
  baixa('estabelecimentos.json').then(l => {
    estab = l.map(([n, t, x, y, g, e]) => ({ n, t, g, e, k: norm(n), kt: norm(t), p: [x / 1e5, y / 1e5] }));
    lugFC = fc(estab.map((l, i) => ({ type: 'Feature', id: i, properties: { n: l.n, g: l.g }, geometry: { type: 'Point', coordinates: l.p } })));
    map.getSource('lug')?.setData(lugFC);
  }).catch(() => {});
}

/* ---------- guardar ---------- */
function aplicaCorr() {
  for (const g of S) { delete g.cs; delete g.cv; }
  for (const [w, c] of Object.entries(guarda.corr)) for (const g of porVia.get(+w) || []) { if (c.cic) { g.cs = 0; } else if (c.v) { g.cv = c.v; g.cs = c.v <= 40 ? 2 : 4; } else if (c.nao) g.cs = 4; }
}
async function liga() { // nuvem da página, para as correções e lugares valerem em qualquer aparelho
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]); if (!db) return;
    colC = db.collection('correcoes'); const id = user && await user.id(); if (id) colL = db.collection('data/users/' + id);
    const ouvir = (col, campo) => { let subiu = false; col.onSnapshot(s => {
      const v = {}; for (const d of s.docs) v[d.id.slice(1)] = d.data();
      if (!subiu) { if (s.metadata?.fromCache) return; subiu = true; for (const [k, x] of Object.entries(guarda[campo])) if (!v[k] && !x.nuvem) { v[k] = x; col.doc('x' + k).set(x).catch(() => {}); } }
      guarda[campo] = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { ...x, nuvem: 1 }])); grava();
      if (campo === 'corr') { aplicaCorr(); pinta('corr'); } if (aba === 'salvos') mostra();
    }, () => {}); };
    ouvir(colC, 'corr'); if (colL) ouvir(colL, 'lug');
  } catch {}
}
function salva(campo, k, v) {
  if (v) guarda[campo][k] = v; else delete guarda[campo][k]; grava();
  const col = campo === 'corr' ? colC : colL; if (col) { const d = col.doc('x' + k); (v ? d.set(v) : d.delete()).catch(() => {}); }
}

/* ---------- busca ---------- */
function perto(l) { const c = map.getCenter().toArray(); let b = null, bd = 1e9; for (const g of l) { const p = g.c[g.c.length >> 1], d = Rota.dist(p, c); if (d < bd) { bd = d; b = p; } } return b; }
function procurar(q) {
  const esq = q.split(/\s+(?:com|esquina com|x)\s+|\s*\/\s*/i).map(norm).filter(Boolean), out = [];
  const casa = t => { const ps = t.split(' '); return k => ps.every(p => (' ' + k).includes(' ' + p)); };
  if (esq.length === 2) {
    const [f, g] = esq.map(casa), R = [...ruas.values()], ord = t => (a, b) => (b.k === t) - (a.k === t) || b.g.length - a.g.length, A = R.filter(r => f(r.k)).sort(ord(esq[0])).slice(0, 25), B = R.filter(r => g(r.k)).sort(ord(esq[1])).slice(0, 25);
    // esquina: o ponto em que as duas ruas chegam a menos de 30 m uma da outra
    const cel = p => [Math.round(p[0] / 3e-4), Math.round(p[1] / 3e-4)], pts = r => r.g.flatMap(s => s.c);
    const NB = B.map(b => { const m = new Map(); for (const p of pts(b)) m.set(cel(p).join(), p); return m; });
    for (const a of A) { const pa = pts(a); B.forEach((b, i) => { if (a === b) return; let q = null, qd = 30; for (const p of pa) { const [x, y] = cel(p); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const z = NB[i].get((x + u) + ',' + (y + v)); if (z) { const d = Rota.dist(p, z); if (d < qd) { qd = d; q = p; } } } } if (q) out.push({ n: `${a.n} com ${b.n}`, t: 'Esquina', p: q }); }); }
    if (!out.length) for (const r of [...A.slice(0, 4), ...B.slice(0, 4)]) out.push({ n: r.n, t: 'Rua. Não achei essa esquina: ajuste tocando no mapa', r });
    return out.slice(0, 12);
  }
  const semN = q.replace(/[,\s]+\d+\s*$/, ''), t = norm(semN) || norm(q); if (!t) return [];
  const f = casa(t), nota = k => (k === t ? 0 : k.startsWith(t) ? 1 : 2);
  for (const l of Object.values(guarda.lug)) if (f(norm(l.n))) out.push({ ...l, t: 'Salvo', o: -5 });
  for (const r of ruas.values()) if (f(r.k)) out.push({ n: r.n, t: semN !== q ? 'Rua. O número não é usado: ajuste tocando no mapa' : 'Rua', r, o: nota(r.k) - Math.min(.9, r.g.length / 100) });
  for (const l of lugares) if (f(l.k)) out.push({ ...l, o: nota(l.k) + (l.t === 'Bairro' ? -.2 : l.t === 'Parque ou praça' ? .1 : .5) });
  // estabelecimentos: pelo nome ou pelo tipo ("farmácia"), os mais próximos primeiro
  const c = eu || map.getCenter().toArray(), tt = t.replace(/s$/, '');
  if (t.length > 2) for (const l of estab) { const tipo = tt.length > 3 && (' ' + l.kt).includes(' ' + tt); if (tipo || f(l.k)) { const d = Rota.dist(l.p, c); out.push({ n: l.n, t: `${l.t}, a ${km(d)}${l.e ? '. ' + l.e : ''}`, p: l.p, o: (tipo ? -.5 : nota(l.k) + .3) + Math.min(d / 8000, 1.5) }); } }
  return out.sort((a, b) => a.o - b.o).slice(0, 25);
}
let achou = [];
function sugere(c) {
  alvo = c; const q = $(c).value.trim(), u = $('achados');
  achou = q ? procurar(q) : Object.values(guarda.lug).map(l => ({ ...l, t: 'Salvo' }));
  u.innerHTML = achou.map((a, i) => `<li><button type="button" data-i="${i}">${h(a.n)}<small>${h(a.t)}</small></button></li>`).join('') || `<p>${q.length > 1 ? 'Nada com esse nome. Tente só parte do nome, ou toque no mapa.' : 'Digite, ou toque direto no mapa.'}</p>`;
  u.hidden = false;
}
for (const c of ['de', 'para']) { $(c).addEventListener('input', () => S.length && sugere(c)); $(c).addEventListener('focus', () => S.length && sugere(c)); }
$('achados').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const a = achou[b.dataset.i]; por(alvo, { n: a.n, p: a.p || perto(a.r.g) }); document.activeElement.blur(); });
$('busca').addEventListener('submit', e => e.preventDefault());
$('busca').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); $('achados').querySelector('button')?.click(); } });
$('busca').addEventListener('click', e => { const x = e.target.dataset.x; if (x) por(x, null); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#busca')) { $('achados').hidden = true; document.activeElement?.blur?.(); } });

function por(c, v, quieto) {
  pt[c] = v; $(c).value = v ? v.n : ''; $('achados').hidden = true; document.querySelector(`[data-x=${c}]`).hidden = !v;
  mk[c]?.remove(); mk[c] = null;
  if (v && !v.eu) { const el = document.createElement('div'); el.className = 'mk ' + c; mk[c] = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(v.p).addTo(map); mk[c].on('dragend', () => { const l = mk[c].getLngLat(); por(c, { n: 'Ponto no mapa', p: [l.lng, l.lat] }, true); }); }
  sel = null; pinta('sel'); traca(!quieto);
  if (v && !(pt.de && pt.para) && !quieto) map.easeTo({ center: v.p, zoom: Math.max(map.getZoom(), 15) });
  if (aba !== 'mapa') troca('mapa'); else mostra(); foto();
}
function traca(enquadra) {
  rota = pt.de && pt.para ? Rota.calcular(pt.de.p, pt.para.p, modo) || 'nada' : null; const r = rota; if (r === 'nada') rota = null;
  pinta('rota'); rota = r;
  if (enquadra && r && r !== 'nada') { mostra(); const b = new maplibregl.LngLatBounds(); r.trechos.forEach(t => t.c.forEach(p => b.extend(p))); map.resize(); map.fitBounds(b, { padding: { top: 130, bottom: 30, left: 40, right: 80 }, maxZoom: 16.5 }); }
}

/* ---------- toque na rua ---------- */
function toque(p, ll) {
  if (nav || tela.livre) return;
  const lg = map.getLayer('lug') && map.queryRenderedFeatures([[p.x - 11, p.y - 11], [p.x + 11, p.y + 11]], { layers: ['lug', 'lugn'] })[0];
  if (lg && estab[lg.id]) { const l = estab[lg.id]; sel = { p: l.p, c: [l.p, l.p], g: null, l }; edita = false; pinta('sel'); return mostra(); }
  const c = ['cic', 'corr', 'nao', 'naoe', 'livre', 'livree', 'vet'].filter(l => map.getLayer(l) && !some.has(l) && l !== 'corr');
  const f = map.queryRenderedFeatures([[p.x - 14, p.y - 14], [p.x + 14, p.y + 14]], { layers: c });
  let b = null, bd = 1e9;
  for (const x of f) { const g = S[x.id]; if (!g) continue; for (let i = 0; i + 1 < g.c.length; i++) { const a = map.project(g.c[i]), z = map.project(g.c[i + 1]), dx = z.x - a.x, dy = z.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0, d = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y); if (d < bd) { bd = d; b = g; } } }
  sel = b ? { ...b, g: b, p: ll } : { p: ll, c: [ll, ll], g: null }; edita = false; pinta('sel'); mostra();
}
let edita = false;
const TIPO = { 1: 'Ciclovia', 2: 'Ciclofaixa pintada na pista', 3: 'Ciclofaixa de Via Calma', 4: 'Ciclofaixa sobre a calçada', 5: 'Passeio dividido com pedestres' };
function cartao() {
  const g = sel.g, bts = `<div class="bts"><button class="bt p" data-f="para">Ir para cá</button><button class="bt" data-f="de">Sair daqui</button><button class="bt" data-f="guardar">Guardar lugar</button>${g && g.w && g.s < 7 ? '<button class="bt" data-f="editar">Corrigir</button>' : ''}<button class="bt" data-f="fechar">Fechar</button></div>`;
  if (sel.l) return `<h2>${h(sel.l.n)}</h2><p class="mut">${h(sel.l.t)}${sel.l.e ? '. ' + h(sel.l.e) : ''}</p>${bts}`;
  if (!g) return `<h2>Ponto no mapa</h2>${bts}`;
  const s = Rota.sit(g), v = g.cv || g.v, meu = g.cs !== undefined; let pl, cl, ver, txt; const pista = g.rc >= 1 && g.v ? ` Ande só nela: na pista dos carros o limite é de ${g.v} km/h.` : '';
  if (s === 0) { pl = '<div class="placa azul">20</div>'; cl = 'c'; ver = 'Pode andar'; txt = meu ? 'Você marcou que aqui tem ciclovia ou ciclofaixa. Ande só nela, a até 20 km/h.' : `${TIPO[g.t] || 'Ciclovia'}. Até 20 km/h, se a placa não disser outra coisa.${pista}`; }
  else if (s === 1) { pl = '<div class="placa azul">6</div>'; cl = 'c'; ver = 'Pode andar, devagar'; txt = `Passeio dividido com pedestres. Até 6 km/h, se a placa não disser outra coisa.${pista}`; }
  else if (s === 2) { pl = `<div class="placa">${v || 40}</div>`; cl = 's'; ver = 'Pode andar'; txt = (meu ? 'Limite que você corrigiu.' : 'Limite registrado na prefeitura ou no OpenStreetMap.') + ' Use ciclovia, ciclofaixa ou acostamento, se houver. Se não, vá pela borda da pista.'; }
  else if (s === 3) { pl = '<div class="placa est">?</div>'; cl = 's'; ver = 'Deve poder, confira a placa'; txt = 'O mapa não tem o limite daqui. Pelo tipo da rua, ele deve ser de 30 ou 40 km/h.'; }
  else if (s === 4) { pl = `<div class="placa">${v || '×'}</div>`; cl = 'n'; ver = 'Não pode andar na pista'; txt = 'O limite passa de 40 km/h. Só pode se houver ciclovia ou ciclofaixa, e só dentro dela.'; }
  else if (s === 5) { pl = '<div class="placa est">?</div>'; cl = 'n'; ver = 'Provavelmente não pode'; txt = g.fl & 64 ? `As fontes discordam: a prefeitura registra ${g.v} km/h e o OpenStreetMap, mais de 40. Vale a placa. Se ela for de até 40, toque em Corrigir.` : 'O mapa não tem o limite daqui, mas é uma rua principal e ele deve passar de 40 km/h.'; }
  else { pl = '<div class="placa nao">×</div>'; cl = 'n'; ver = 'Não pode andar'; txt = g.fl & 32 ? 'Este trecho tem pista ou faixa exclusiva de ônibus. O app não passa por aqui.' : 'Via rápida ou rodovia. O app não passa por aqui.'; }
  if (g.fl & 8) txt += ' Fica dentro de um parque: ali só vale se houver sinalização liberando.';
  if ((g.fl & 3) === 2 && s > 1) txt += ' Mão única, no sentido das setas.';
  if (g.fl & 4) txt += ' Piso sem asfalto.';
  const ed = edita ? `<div class="aviso"><b>O que a placa diz neste trecho?</b><div class="bts">${[20, 30, 40, 50, 60].map(n => `<button class="bt" data-c="${n}">${n} km/h</button>`).join('')}<button class="bt" data-c="cic">Tem ciclovia ou ciclofaixa</button><button class="bt" data-c="nao">Proibido</button>${meu ? '<button class="bt" data-c="">Desfazer a correção</button>' : ''}</div></div>` : '';
  return `<div class="rua">${pl}<div><h2>${h(g.n || (s < 2 ? TIPO[g.t] || 'Ciclovia' : 'Rua sem nome no mapa'))}</h2><div class="v ${cl}">${ver}</div></div></div><p>${txt}</p>${ed}${bts}`;
}

/* ---------- rota ---------- */
const giro = a => a === null ? ['↑', 'Siga por'] : Math.abs(a) < 30 ? ['↑', 'Continue por'] : Math.abs(a) > 150 ? ['↓', 'Faça o retorno por'] : a > 0 ? ['→', 'Vire à direita em'] : ['←', 'Vire à esquerda em'];
const nomeP = p => p.nome || (p.grupo === 'livre' ? 'rua sem nome' : 'ciclovia');
const frase = p => { const [, t] = giro(p.giro), n = nomeP(p); return p.grupo === 'emp' ? (p.d < 40 ? 'Atravesse a pé, empurrando' : 'Desça e empurre' + (p.nome ? ' pela calçada: ' + n : ' até a próxima rua')) : p.grupo !== 'livre' && !p.nome ? (Math.abs(p.giro ?? 0) < 30 ? 'Siga na ciclovia' : `Entre na ciclovia à ${p.giro > 0 ? 'direita' : 'esquerda'}`) : `${t} ${n}${p.grupo !== 'livre' ? ', pela ciclovia' : ''}`; };
const seta = p => p.grupo === 'emp' ? '🚶' : giro(p.giro)[0];
function ficha() {
  const troc = `<div class="bts"><button class="bt" data-m="calma" aria-pressed="${modo === 'calma'}">Mais tranquila</button><button class="bt" data-m="rapida" aria-pressed="${modo === 'rapida'}">Mais rápida</button><button class="bt" data-f="inverter">Inverter</button></div>`;
  if (rota === 'nada') return `<h2>Não achei um caminho permitido</h2><p>Mude a saída ou o destino para uma rua próxima.</p>${troc}`;
  const r = rota, s = r.soma, cic = s.cic + s.comp, ex = m => m > 0 ? `flex:${m}` : 'display:none';
  const av = [];
  if (s.emp > 15) av.push(`São ${km(s.emp)} empurrando, com o motor desligado, a pé pela calçada. Confira se há calçada e atravesse na faixa.`);
  if (s.est > 50) av.push(`${Math.round(s.est / r.tot * 100)}% do caminho está em ruas com limite estimado. Confira as placas.`);
  if (s.comp > 50) av.push(`${km(s.comp)} são de passeio dividido com pedestres, a até 6 km/h.`);
  if (r.ate[1] > 60) av.push(`A rota termina a ${km(r.ate[1])} do destino, na rua permitida mais próxima.`);
  if (r.ate[0] > 60) av.push(`A rota começa a ${km(r.ate[0])} da saída, na rua permitida mais próxima.`);
  return `<div class="num"><b>${Math.max(1, Math.round(r.seg / 60))} min</b><b>${km(r.tot)}</b><span class="mut">tempo aproximado, sem semáforos</span></div>
  <div class="mix"><i style="background:var(--cic);${ex(cic)}"></i><i style="background:var(--livre);${ex(s.livre)}"></i><i style="background:var(--livree);${ex(s.est)}"></i><i style="background:#ffb020;${ex(s.emp)}"></i></div>
  <p class="mut">${[[cic, 'ciclovia'], [s.livre, 'até 40 registrado'], [s.est, 'até 40 estimado'], [s.emp, 'empurrando']].filter(x => x[0] > 5).map(x => km(x[0]) + ' ' + x[1]).join(', ')}</p>${temGPS ? '<div class="bts"><button class="bt p" data-f="iniciar">Iniciar com GPS</button></div>' : ''}${troc}
  ${av.length ? `<div class="aviso">${av.map(a => `<div>${a}</div>`).join('')}</div>` : ''}
  <ol class="pas">${r.pas.map((p, i) => `<li><button data-p="${i}"><span class="seta">${seta(p)}</span><span>${h(frase(p))}${p.terra ? ' <span class="mut">(sem asfalto)</span>' : ''}</span><span class="mut">${km(p.d)}</span></button></li>`).join('')}<li><button data-p="fim"><span class="seta">●</span><span>${h(pt.para.n)}</span></button></li></ol>`;
}

/* ---------- abas ---------- */
const CK = ['Bateria carregada para ida e volta', 'Freios funcionando', 'Pneus cheios', 'Luz na frente, atrás e nas laterais', 'Campainha funcionando', 'Velocímetro ou limitador funcionando', 'Capacete na cabeça', 'Rota definida e celular preso no suporte', 'Sem fone de ouvido'];
const REG = [['Ruas de até 40 km/h', 'Pode. Use a ciclovia, a ciclofaixa ou o acostamento. Se não houver, vá pela borda da pista, no sentido dos carros.'], ['Ruas acima de 40 km/h', 'Só onde há ciclovia ou ciclofaixa, e só dentro dela.'], ['Velocidade', 'Na ciclovia e na ciclofaixa, até 20 km/h. Junto com pedestres, até 6 km/h. A placa do local vale mais.'], ['Calçadas, praças e parques', 'Não pode, a não ser que uma placa libere. Para passar pela calçada, desça, desligue o motor e empurre.'], ['Ônibus e contramão', 'Não pode andar na canaleta, na faixa exclusiva de ônibus nem na contramão. A exceção da contramão é o trecho com ciclofaixa autorizada.'], ['Celular e fone', 'Não pode mexer no celular andando nem usar fone de ouvido. Pare em lugar seguro para ver o mapa.'], ['Álcool', 'Não pode pilotar depois de beber.'], ['Idade', 'A partir de 16 anos. Com 16 e 17, é preciso autorização dos responsáveis.'], ['Equipamentos', 'Campainha, indicador ou limitador de velocidade e, à noite, luz na frente, atrás e nas laterais.'], ['Passageiro', 'Em patinete é proibido. Em modelo parecido com bicicleta, só em lugar previsto pelo fabricante. Na dúvida, pergunte à URBS.'], ['Estacionar', 'Paraciclo, bicicletário, vaga de moto ou área sinalizada. Na calçada e em vaga de carro, não.']];
const hoje = () => new Date().toDateString();
function mostra() {
  if (nav) return painelNav(); if (tela.livre) { if (aba === 'mapa' && !sel && !rota) return painelLivre(); tela.livre = false; seguir(false); nomesLug(true); }
  const P = $('painel'); P.classList.toggle('cheio', aba !== 'mapa'); const y = P.scrollTop;
  if (aba === 'mapa') P.innerHTML = sel ? cartao() : rota ? ficha() : `<p><b>Toque numa rua</b> para saber se pode andar nela, ou escolha a saída e o destino para ver a rota.</p><div class="leg">${CAM.map(([id, n]) => `<button data-l="${id}" aria-pressed="${!some.has(id)}"><i class="tr" style="background:var(--${id})"></i>${n}</button>`).join('')}</div><h3>Lugares</h3><p class="mut">Aproxime o mapa para ver. Na busca, também dá para procurar pelo tipo, como “farmácia”.</p><div class="leg">${GR.map(([g, n, c]) => `<button data-g="${g}" aria-pressed="${guarda.grp.includes(g)}"><i class="pt" style="background:${c}"></i>${n}</button>`).join('')}</div>`;
  if (aba === 'salvos') { const L = Object.entries(guarda.lug), K = Object.entries(guarda.corr);
    P.innerHTML = `<h1>Salvos</h1><h3>Lugares</h3>${L.map(([k, l]) => `<div class="sv"><div>${h(l.n)}</div><button class="bt p" data-vai="${h(k)}">Ir</button><button class="bt" data-tira="${h(k)}">Apagar</button></div>`).join('') || '<p class="mut">Nenhum ainda. No mapa, toque num ponto e escolha Guardar lugar.</p>'}<h3>Placas que você corrigiu</h3>${K.map(([k, c]) => `<div class="sv"><div>${h(c.n || 'Rua sem nome')}<br><span class="mut">${c.cic ? 'Tem ciclovia ou ciclofaixa' : c.v ? h(c.v) + ' km/h' : 'Proibido'}</span></div><button class="bt" data-ver="${h(k)}">Ver</button><button class="bt" data-desf="${h(k)}">Desfazer</button></div>`).join('') || '<p class="mut">Nenhuma ainda. Quando a placa da rua for diferente do mapa, toque na rua e escolha Corrigir. As rotas passam a usar o valor novo.</p>'}`; }
  if (aba === 'sair') { const c = guarda.ck?.d === hoje() ? guarda.ck.v : [];
    P.innerHTML = `<h1>Antes de sair</h1><div>${CK.map((t, i) => `<label class="ck"><input type="checkbox" id="ck${i}" ${c.includes(i) ? 'checked' : ''}>${t}</label>`).join('')}</div><p class="mut" style="margin-top:12px">A lista recomeça a cada dia. Capacete, freios e pneus são recomendação de segurança. O decreto não exige capacete no autopropelido.</p>`; }
  if (aba === 'regras') P.innerHTML = `<h1>Regras em Curitiba</h1><p>Resumo do <a href="https://www.urbs.curitiba.pr.gov.br/portal/wp-content/uploads/2026/09/Decreto-no-1520-2026-circulacao-patinete-e-bicicleta-eletrica.pdf">Decreto 1.520/2026</a> para autopropelidos de até 1.000 W e 32 km/h.</p><dl>${REG.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><h3>Dúvidas</h3><p>Ouvidoria da URBS: <a href="tel:+554133203032">(41) 3320-3032</a>, dias úteis, das 12h30 às 18h30.</p><h3>De onde vem o mapa</h3><p>Os limites, as ciclovias e as ciclofaixas vêm do <a href="https://geocuritiba.ippuc.org.br">GeoCuritiba</a>, da prefeitura. O desenho das ruas vem do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, via Overture Maps. Lugares e estabelecimentos vêm do Overture Maps e podem ter fechado ou mudado.${versao ? ` Dados atualizados em ${h(versao)}.` : ''} Onde nenhum dos dois tem o limite, o app estima e mostra em cor clara. Onde os dois discordam, ele evita a rua. Se o mapa e a placa discordarem, vale a placa.</p>`;
  P.scrollTop = aba === 'mapa' ? 0 : y; for (const b of $('abas').children) b.setAttribute('aria-pressed', b.dataset.aba === aba);
  $('busca').hidden = $('lado').hidden = aba !== 'mapa'; $('guia').hidden = true; $('abas').hidden = false;
}
const troca = a => { aba = a; mostra(); $('painel').scrollTop = 0; requestAnimationFrame(() => map?.resize()); };
$('abas').addEventListener('click', e => { const a = e.target.dataset.aba; if (a && map) troca(a); });
$('painel').addEventListener('change', e => { if (e.target.id.startsWith('ck')) { guarda.ck = { d: hoje(), v: CK.map((_, i) => i).filter(i => $('ck' + i).checked) }; grava(); } });
$('painel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.l) { some.has(d.l) ? some.delete(d.l) : some.add(d.l); map.setLayoutProperty(d.l, 'visibility', some.has(d.l) ? 'none' : 'visible'); mostra(); }
  if (d.g) { guarda.grp = guarda.grp.includes(d.g) ? guarda.grp.replace(d.g, '') : guarda.grp + d.g; grava(); for (const l of ['lug', 'lugn']) map.setFilter(l, filtroLug()); const y = $('painel').scrollTop; mostra(); $('painel').scrollTop = y; }
  if (d.m) { modo = d.m; traca(true); mostra(); foto(); }
  if (d.p) { const p = d.p === 'fim' ? pt.para.p : rota.pas[d.p].c[0]; map.easeTo({ center: p, zoom: 16.5 }); }
  if (d.c !== undefined) { const g = sel.g, c = d.c; salva('corr', g.w, c === '' ? null : { n: g.n, ...(c === 'cic' ? { cic: 1 } : c === 'nao' ? { nao: 1 } : { v: +c }) }); aplicaCorr(); pinta('corr'); edita = false; traca(false); mostra(); }
  if (d.vai) { por('para', { n: guarda.lug[d.vai].n, p: guarda.lug[d.vai].p }); }
  if (d.tira) { salva('lug', d.tira, null); mostra(); }
  if (d.desf) { salva('corr', d.desf, null); aplicaCorr(); pinta('corr'); traca(false); mostra(); }
  if (d.ver) { const g = porVia.get(+d.ver)?.[0]; if (g) { const p = g.c[g.c.length >> 1]; sel = { ...g, g, p }; troca('mapa'); pinta('sel'); map.easeTo({ center: p, zoom: 16.5 }); } }
  const f = d.f; if (!f) return;
  if (f === 'de' || f === 'para') por(f, { n: sel.l?.n || sel.g?.n || 'Ponto no mapa', p: sel.p });
  if (f === 'iniciar') iniciar();
  if (f === 'parar') parar();
  if (f === 'fimpasseio') passeio(false);
  if (f === 'som') { guarda.som = !guarda.som; grava(); if (!guarda.som) speechSynthesis?.cancel(); painelNav(); }
  if (f === 'inverter') { const [a, z] = [pt.de, pt.para]; pt.de = null; pt.para = null; rota = null; por('de', z, true); por('para', a); }
  if (f === 'fechar') { sel = null; pinta('sel'); mostra(); }
  if (f === 'editar') { edita = !edita; mostra(); }
  if (f === 'guardar') { $('painel').innerHTML = `<h2>Guardar lugar</h2><form id="fg" class="bts"><input id="nomelug" aria-label="Nome do lugar" placeholder="Casa, trabalho…" maxlength="40" value="${h(sel.l?.n?.slice(0, 40) || '')}" style="flex:1;height:44px;border-radius:11px;border:1px solid var(--mut);background:var(--bg);padding:0 12px"><button class="bt p">Guardar</button></form>`; $('nomelug').focus(); $('fg').onsubmit = ev => { ev.preventDefault(); const n = $('nomelug').value.trim(); if (!n) return; salva('lug', Date.now().toString(36), { n, p: sel.p }); sel = null; pinta('sel'); mostra(); }; }
});
for (const [b, d] of [['mais', .7], ['menos', -.7]]) $(b).onclick = () => { if (!map) return; if (tela.segue) tela.zUsuario = Math.max(14, Math.min(19, (tela.zUsuario ?? map.getZoom()) + d)); else map.zoomTo(map.getZoom() + d * 1.4); };

/* ---------- GPS: só aparece onde o navegador deixa ---------- */
const gps = (() => { let w = null; return () => { if (w !== null) return; w = navigator.geolocation.watchPosition(posicao, e => { if (e.code === 1) { navigator.geolocation.clearWatch(w); w = null; } if (e.code !== 1 && eu) return; aviso(e.code === 1 ? 'A localização está bloqueada. Libere nas configurações do navegador e tente de novo.' : 'Sem sinal de GPS. Tente num lugar aberto.'); if (nav && !eu && e.code === 1) parar(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }); }; })();
function aviso(t) { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => { a.hidden = true; }, 6000); }
// v = o que está na tela: posição, direção e câmera, sempre alcançando a última leitura
const tela = { p: null, r: null, alvo: null, chegou: 0, segue: false, mexendo: false, zoom: null, zUsuario: null, b: 0, bussola: null, livre: false, anda: 0, fraco: false, t: 0 };
const compasso = e => { const c = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (c != null) tela.bussola = (c + (screen.orientation?.angle || 0) + 360) % 360; };
function ligaCompasso() { if (ligaCompasso.ok) return; ligaCompasso.ok = 1; const D = window.DeviceOrientationEvent; if (!D) return; const ouvir = () => { addEventListener('deviceorientationabsolute', compasso); addEventListener('deviceorientation', compasso); }; if (D.requestPermission) D.requestPermission().then(r => r === 'granted' && ouvir()).catch(() => { ligaCompasso.ok = 0; }); else ouvir(); }
function posicao(p) {
  const novo = !eu, c = p.coords, l = Rastreio.ler({ lon: c.longitude, lat: c.latitude, acc: c.accuracy, v: c.speed, rumo: c.heading, t: Date.now() }, nav?.daRota);
  if (!l) return;
  eu = l.cru; tela.alvo = l; const idade = Date.now() - p.timestamp; tela.chegou = performance.now() - (idade > 0 && idade < 3000 ? idade : 0);
  if (!mk.eu) { const el = document.createElement('div'); el.className = 'eu'; el.innerHTML = '<svg viewBox="0 0 48 48"><path d="M24 4 41 42 24 33 7 42Z" fill="#1a73e8" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg><i></i>'; mk.eu = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(l.pos).addTo(map); tela.p = l.pos; requestAnimationFrame(quadro); }
  if (l.acc > 50 && !tela.fraco) { tela.fraco = true; aviso('O GPS está com pouca precisão. Confira se a "localização precisa" está ligada para o navegador.'); } else if (l.acc < 25) tela.fraco = false;
  // começou a andar: segue e amplia sozinho, com ou sem rota
  tela.anda = l.v > 1.2 ? tela.anda + 1 : 0;
  if (!nav && !tela.livre && tela.anda === 3 && aba === 'mapa' && !sel && !document.activeElement?.matches('input')) passeio(true);
  if (novo && !nav) { map.easeTo({ center: l.pos, zoom: 17 }); if (!pt.de) por('de', { n: 'Onde estou', p: l.pos, eu: 1 }, true); }
  if (nav) andar(c, l); else if (tela.livre) painelLivre();
}
const zoomAuto = () => { const v = tela.alvo.v * 3.6, z = nav && nav.falta < 90 ? 18.6 : v < 12 ? 18.4 : v < 22 ? 18 : 17.6; return z; };
function quadro(t) {
  requestAnimationFrame(quadro); const a = tela.alvo; if (!a || t - tela.t < 30 || document.hidden) return; const dt = Math.min(.25, (t - tela.t) / 1000); tela.t = t;
  // entre uma leitura e outra, continua na direção e na velocidade atuais
  const adiante = a.rumo !== null ? Rastreio.anda(a.pos, a.rumo, a.v * Math.min(2, (performance.now() - tela.chegou) / 1000)) : a.pos, longe = Rota.dist(tela.p, adiante), k = longe > 60 ? 1 : 1 - Math.exp(-dt * 5);
  tela.p = [tela.p[0] + (adiante[0] - tela.p[0]) * k, tela.p[1] + (adiante[1] - tela.p[1]) * k];
  const alvoR = a.v < 1 && tela.bussola !== null ? tela.bussola : a.rumo;
  if (alvoR !== null) tela.r = tela.r === null ? alvoR : (tela.r + Rastreio.vira(tela.r, alvoR) * (1 - Math.exp(-dt * 6)) + 360) % 360;
  mk.eu.setLngLat(tela.p); mk.eu.setRotation(tela.r ?? 0); mk.eu.getElement().classList.toggle('semrumo', tela.r === null);
  if (!tela.segue || tela.mexendo) return;
  const z = map.getZoom(), zq = tela.zUsuario ?? zoomAuto(), b = map.getBearing(), bq = a.v > 1 && a.rumo !== null ? a.rumo : b, H = $('mapa').clientHeight, s = 1 - Math.exp(-dt * 2.5);
  const nz = z + (zq - z) * s, nb = b + Rastreio.vira(b, bq) * s, np = map.getPitch() + (40 - map.getPitch()) * s;
  if (longe < .3 && Math.abs(zq - z) < .01 && Math.abs(Rastreio.vira(b, bq)) < .3 && Math.abs(np - 40) < .3) return;
  map.jumpTo({ center: tela.p, zoom: nz, bearing: nb, pitch: np, padding: { top: H * .42, bottom: 0, left: 0, right: 0 } });
}
function seguir(sim) {
  tela.segue = sim; tela.zUsuario = null; $('gps').classList.toggle('on', sim);
  if (sim) return; map.easeTo({ bearing: 0, pitch: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 500 });
}
const nomesLug = v => map.getLayer('lugn') && map.setLayoutProperty('lugn', 'visibility', v ? 'visible' : 'none');
async function trava() { try { if (!document.hidden && !(tela.trava && !tela.trava.released)) tela.trava = await navigator.wakeLock?.request('screen'); } catch {} }
// andando sem rota: mostra a rua, o limite e se pode andar nela
function passeio(sim) { tela.livre = sim; seguir(sim); nomesLug(!sim); if (sim) { trava(); painelLivre(); } else { tela.trava?.release?.().catch(() => {}); tela.anda = -1e9; setTimeout(() => { tela.anda = 0; }, 60000); mostra(); } map.resize(); }
function painelLivre() {
  const l = tela.alvo, g = l.g, s = g ? Rota.sit(g) : null, v = Math.round(l.v * 3.6), lim = !g ? '' : s === 0 ? 20 : s === 1 ? 6 : s === 6 ? '×' : s === 7 ? '' : g.cv || g.v || '?', corre = +lim && v > lim + 2;
  const [cl, ver] = !g ? ['', ''] : s < 2 ? ['c', 'Pode andar'] : s === 2 ? ['s', 'Pode andar'] : s === 3 ? ['s', 'Deve poder, confira a placa'] : s === 7 ? ['n', 'Só empurrando'] : s === 5 ? ['n', 'Provavelmente não pode'] : ['n', 'Não pode andar na pista'];
  $('painel').classList.remove('cheio');
  $('painel').innerHTML = `<div class="rua">${lim ? `<div class="placa ${s < 2 ? 'azul' : s === 3 || s === 5 ? 'est' : ''}">${lim}</div>` : ''}<div><h2 class="${corre ? 'corre' : ''}">${v} km/h</h2><div>${h(g ? g.n || (s < 2 ? 'Ciclovia' : 'Rua sem nome') : 'Fora das ruas do mapa')}</div><div class="v ${cl}">${corre ? 'Acima do limite daqui' : ver}</div></div></div><div class="bts"><button class="bt" data-f="fimpasseio">Ver o mapa todo</button></div>`;
}
if (temGPS) { $('gps').hidden = false; $('gps').onclick = () => { ligaCompasso(); gps(); if (!eu) return aviso('Procurando a sua posição'); if (nav) seguir(true); else { sel = null; pinta('sel'); passeio(true); } }; }

/* ---------- guiar pela rota ---------- */
const falar = t => { if (!guarda.som || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; speechSynthesis.speak(u); };
function trilha(r) { // pontos da rota com a distância acumulada, o passo e o trecho de cada um
  const c = [], ac = [], tr = []; let d = 0;
  for (const t of r.trechos) for (const p of t.c) { if (c.length) d += Rota.dist(c[c.length - 1], p); c.push(p); ac.push(d); tr.push(t); }
  const ini = []; let k = 0; for (const p of r.pas) { ini.push(k); k += p.d; }
  const f = d / (k || 1); return { c, ac, tr, ini: ini.map(x => x * f), tot: d };
}
async function iniciar() {
  if (pt.de?.eu && eu) { pt.de.p = tela.p || eu; traca(false); } // sai de onde a pessoa está agora
  if (!rota || rota === 'nada') return; nav = { t: trilha(rota), em: 0, fora: 0, dito: {}, v: null, daRota: new Set(rota.trechos.map(t => t.g.i)) }; tela.livre = false; sel = null; pinta('sel');
  ligaCompasso(); gps(); painelNav(); map.resize(); nomesLug(false); if (!eu) map.easeTo({ center: pt.de.p, zoom: 17 }); seguir(true); falar(frase(rota.pas[0]));
  trava();
}
function parar(fim) { tela.trava?.release?.().catch(() => {}); nav = null; seguir(false); nomesLug(true); tela.anda = -1e9; setTimeout(() => { tela.anda = 0; }, 60000); window.speechSynthesis?.cancel(); mostra(); map.resize(); if (fim) aviso('Você chegou'); }
document.addEventListener('visibilitychange', () => { if (nav || tela.livre) trava(); });
function andar(co, l) {
  const { t } = nav; let b = null;
  for (const perto of [true, false]) { // primeiro perto de onde já estava, depois na rota toda
    for (let i = 0; i + 1 < t.c.length; i++) {
      if (perto && (t.ac[i + 1] < nav.em - 40 || t.ac[i] > nav.em + 250)) continue;
      const a = t.c[i], z = t.c[i + 1], kx = .903, dx = (z[0] - a[0]) * kx, dy = z[1] - a[1], l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((eu[0] - a[0]) * kx * dx + (eu[1] - a[1]) * dy) / l)) : 0;
      const d = Rota.dist(eu, [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u]); if (!b || d < b.d) b = { d, m: t.ac[i] + (t.ac[i + 1] - t.ac[i]) * u, tr: t.tr[i + 1] };
    }
    if (b && b.d < 40) break;
  }
  nav.v = l.v * 3.6;
  const margem = 22 + Math.min(co.accuracy || 0, 30);
  if (b.d > margem) { if (++nav.fora >= 3 && (co.accuracy || 0) < 60) { const nova = Rota.calcular(eu, pt.para.p, modo); nav.fora = 0; if (nova) { rota = nova; nav.t = trilha(nova); nav.daRota = new Set(nova.trechos.map(t => t.g.i)); nav.em = 0; nav.dito = {}; pinta('rota'); falar('Rota refeita. ' + frase(nova.pas[0])); } } return painelNav(); }
  nav.fora = 0; nav.em = b.m; nav.tr = b.tr;
  if (t.tot - nav.em < 20) { falar('Você chegou.'); return parar(true); }
  let i = t.ini.length - 1; while (i > 0 && t.ini[i] > nav.em + 3) i--;
  nav.i = i; const px = rota.pas[i + 1], falta = (px ? t.ini[i + 1] : t.tot) - nav.em; nav.falta = falta;
  const txt = px ? frase(px) : 'Você chega ao destino';
  if (falta < 28 && !nav.dito['b' + i]) { nav.dito['a' + i] = nav.dito['b' + i] = 1; if (px) falar(txt); }
  else if (falta < 130 && falta > 45 && !nav.dito['a' + i]) { nav.dito['a' + i] = 1; falar(`Em ${Math.round(falta / 10) * 10} metros, ${txt.charAt(0).toLowerCase() + txt.slice(1)}`); }
  painelNav();
}
function painelNav() {
  const r = rota, i = nav.i ?? 0, px = nav.i === undefined ? r.pas[0] : r.pas[i + 1], g = nav.tr, P = $('painel');
  $('busca').hidden = $('abas').hidden = true; $('lado').hidden = $('guia').hidden = false; P.classList.remove('cheio');
  $('guia').innerHTML = !eu ? '<span class="seta">◎</span><div><b>Procurando a sua posição</b></div>' : nav.fora ? '<span class="seta">!</span><div><b>Fora da rota</b>Recalculando se continuar</div>' : `<span class="seta">${px ? seta(px) : '●'}</span><div><b>${nav.falta != null ? km(nav.falta) : 'Comece'}</b>${h(px ? frase(px) : 'Chegada: ' + pt.para.n)}</div>`;
  let lim = '', oque = ''; if (g) { const ps = Rota.passo(g.g, g.ida, modo), s = Rota.sit(g.g); if (ps[2]) oque = 'Desça e empurre, com o motor desligado'; else { lim = s === 0 ? 20 : s === 1 ? 6 : g.g.cv || g.g.v || ''; oque = s < 2 ? 'Na ' + (s ? 'área dividida com pedestres' : 'ciclovia') : g.g.n || 'Rua sem nome'; } }
  const resto = nav.t.tot - nav.em, corre = lim && nav.v > lim + 2;
  P.innerHTML = `<div class="rua">${lim ? `<div class="placa ${lim === 20 || lim === 6 ? 'azul' : ''}">${lim}</div>` : ''}<div><h2 class="${corre ? 'corre' : ''}">${nav.v != null ? Math.round(nav.v) + ' km/h' : 'Siga a rota'}</h2><div>${h(corre ? 'Acima do limite daqui. Reduza.' : oque)}</div></div></div><p>Faltam <b>${km(resto)}</b>, uns <b>${Math.max(1, Math.round(r.seg / 60 * resto / (nav.t.tot || 1)))} min</b></p><div class="bts"><button class="bt p" data-f="parar">Parar</button><button class="bt" data-f="som" aria-pressed="${guarda.som}">${guarda.som ? 'Voz ligada' : 'Voz desligada'}</button></div>`;
}
const hot = window.claude?.hot, foto = () => { try { sessionStorage.setItem('autoprop-pt', JSON.stringify({ ...pt, modo })); } catch {} };
hot?.snapshot?.(() => ({ ...pt, modo, c: map?.getCenter().toArray(), z: map?.getZoom() }));
const comeca = d => { let e = d || {}; if (!e.de && !e.para) try { e = { ...JSON.parse(sessionStorage.getItem('autoprop-pt') || '{}'), ...e }; } catch {} modo = e.modo || 'calma'; abrir(e).catch(x => { console.error(x); $('cargatxt').textContent = 'O mapa não abriu. Confira a internet e abra a página de novo.'; }); };
hot?.ready ? hot.ready(comeca) : comeca(hot?.data);
}
