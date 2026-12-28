// Simula trajetos com erro de GPS e mede a posição mostrada contra a real
const fs=require('fs'),path=require('path'),D=path.resolve(process.argv[2]||'app');global.Rota=require(D+'/rota.js');const G=require(D+'/gps.js');
const rd=f=>JSON.parse(fs.readFileSync(D+'/'+f)),nm=rd('nomes.json');let mx=0;const S=rd('ruas.json').map(([w,n,s,v,rc,fl,d,nd],i)=>{const c=[[d[0]/1e5,d[1]/1e5]];let x=d[0],y=d[1];for(let k=2;k<d.length;k+=2){x+=d[k];y+=d[k+1];c.push([x/1e5,y/1e5])}for(let k=1;k<nd.length;k+=2)mx=Math.max(mx,nd[k]);return{i,w,n:nm[n],s,v,rc,fl,c,nd}});Rota.montar(S,mx+1);
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,gau=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.2832*rnd());
const P=[[-49.2795,-25.4378],[-49.2664,-25.4100],[-49.3060,-25.4260],[-49.2430,-25.5010],[-49.2380,-25.4420],[-49.3300,-25.4000]];const q=(a,f)=>a.sort((x,y)=>x-y)[Math.floor(a.length*f)];
for(const [sig,atraso] of [[4,0],[8,.8],[14,.8]]) for(const comRota of[true,false]){const cru=[],mos=[],dir=[];let certa=0,n=0;
 for(let a=0;a<P.length;a++){const r=Rota.calcular(P[a],P[(a+1)%P.length],'calma');const pts=[];for(const t of r.trechos)for(let i=0;i+1<t.c.length;i++){const L=Rota.dist(t.c[i],t.c[i+1]);for(let m=0;m<L;m+=.5)pts.push([t.c[i][0]+(t.c[i+1][0]-t.c[i][0])*m/L,t.c[i][1]+(t.c[i+1][1]-t.c[i][1])*m/L,t.g.i])}
  G.zerar();const set=comRota?new Set(r.trechos.map(t=>t.g.i)):null;let bx=0,by=0;const v=6;
  for(let k=0;k*v*2<pts.length;k++){const real=pts[k*v*2],l=pts[Math.max(0,Math.round(k*v*2-atraso*v*2))],f=pts[Math.min(pts.length-1,k*v*2+8)];
   bx=bx*.93+gau()*sig*.37;by=by*.93+gau()*sig*.37; // erro que varia devagar, como o real
   const z=[l[0]+bx/100500,l[1]+by/111320],h=(Math.atan2((f[0]-real[0])*.903,f[1]-real[1])*57.2958+360)%360;const e=G.ler({lon:z[0],lat:z[1],acc:sig*1.3,v:v+gau()*.4,rumo:(h+gau()*8+360)%360,t:1e6+k*1000},set);
   if(k<4)continue;n++;cru.push(Rota.dist(z,real));if(e){const m=G.anda(e.pos,e.rumo??0,e.v*0);mos.push(Rota.dist(m,real));dir.push(Math.abs(G.vira(e.rumo??0,h)));certa+=e.g&&e.g.i===real[2]}}}
 console.log(`erro ${sig} m, atraso ${atraso}s, ${comRota?'com':'sem'} rota | GPS cru: mediana ${q(cru,.5).toFixed(1)} p95 ${q(cru,.95).toFixed(1)} | mostrada: mediana ${q(mos,.5).toFixed(1)} p95 ${q(mos,.95).toFixed(1)} | rua certa ${(certa/n*100).toFixed(0)}% | direção p95 ${q(dir,.95).toFixed(0)}°`)}
