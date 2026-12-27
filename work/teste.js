const fs=require('fs'),R=require(require('path').resolve(process.argv[2]||'app','rota.js'));const rd=f=>JSON.parse(fs.readFileSync(require('path').join(process.argv[2]||'app',f)));
const nm=rd('nomes.json');let mx=0;const S=rd('ruas.json').map(([w,n,s,v,rc,fl,d,nd],i)=>{const c=[[d[0]/1e5,d[1]/1e5]];let x=d[0],y=d[1];for(let k=2;k<d.length;k+=2){x+=d[k];y+=d[k+1];c.push([x/1e5,y/1e5])}for(let k=1;k<nd.length;k+=2)mx=Math.max(mx,nd[k]);return{i,w,n:nm[n],s,v,rc,fl,c,nd}});
let t=Date.now();R.montar(S,mx+1);console.log('grafo ms',Date.now()-t);
const P={botanico:[-49.2380,-25.4420],barigui:[-49.3060,-25.4260],pracaOsorio:[-49.2760,-25.4327],passeio:[-49.2675,-25.4255],boqueirao:[-49.2430,-25.5010],cic:[-49.3300,-25.5000],stafel:[-49.3300,-25.4000],santaCand:[-49.2260,-25.3700]};
const k=Object.keys(P);for(const m of['calma','rapida'])for(let i=0;i<k.length;i++){const a=k[i],b=k[(i+3)%k.length];t=Date.now();const r=R.calcular(P[a],P[b],m);if(!r){console.log(m,a,b,'NADA');continue}
 let bad=0;for(const x of r.trechos){const p=R.passo(x.g,x.ida,m);if(!p[2]&&(x.g.s>3||(x.g.fl&(x.ida?1:2))))bad++}
 let gap=0;for(let j=1;j<r.trechos.length;j++){gap=Math.max(gap,R.dist(r.trechos[j-1].c.at(-1),r.trechos[j].c[0]))}
 console.log(m,a,'>',b,(r.tot/1e3).toFixed(1)+'km',Math.round(r.seg/60)+'min',Object.entries(r.soma).map(([q,v])=>q+':'+Math.round(v)).join(' '),'reta',(R.dist(P[a],P[b])/1e3).toFixed(1),'ruim',bad,'gap',gap.toFixed(1),'passos',r.pas.length,'ms',Date.now()-t)}
// conectividade aleatória
let nada=0,emp=0,rz=[],seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;const L=S.filter(g=>g.s<4);for(let i=0;i<120;i++){const a=L[Math.floor(rnd()*L.length)].c[0],b=L[Math.floor(rnd()*L.length)].c[0];const r=R.calcular(a,b,'calma');if(!r)nada++;else{emp+=r.soma.emp>300;rz.push(r.soma.emp)}}rz.sort((a,b)=>a-b);console.log('sem rota',nada,'/120; >300m empurrando',emp,'mediana emp',rz[rz.length>>1],'p90',rz[Math.floor(rz.length*.9)]);
