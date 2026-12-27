# Monta site/ a partir de app/: a mesma página, instalável no celular e com cópia para abrir sem internet
import shutil,os,json
from PIL import Image,ImageDraw
shutil.rmtree('site',ignore_errors=True); shutil.copytree('app','site')
h=open('site/index.html').read()
h=h.replace('<link rel="stylesheet" href="app.css">','<link rel="stylesheet" href="app.css">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icone-192.png"><link rel="apple-touch-icon" href="icone-192.png">\n<meta name="theme-color" content="#0f3d3a"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">')
h=h.replace('</body>','<script>navigator.serviceWorker?.register("sw.js")</script>\n</body>'); open('site/index.html','w').write(h)
json.dump({'name':'Rotas de autopropelido em Curitiba','short_name':'Rotas','lang':'pt-BR','start_url':'./','scope':'./','display':'standalone','background_color':'#0f3d3a','theme_color':'#0f3d3a','icons':[{'src':f'icone-{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':'any maskable'} for n in(192,512)]},open('site/manifest.webmanifest','w'),ensure_ascii=False)
i=Image.new('RGB',(1024,1024),'#0f3d3a'); d=ImageDraw.Draw(i)
P=[(300,740),(300,560),(700,460),(700,290)]
for w,c in((150,'#ffffff'),(96,'#3ddc8f')):
    d.line(P,fill=c,width=w,joint='curve')
    for x,y in P: d.ellipse([x-w/2,y-w/2,x+w/2,y+w/2],fill=c)
d.ellipse([610,200,790,380],fill='#ffffff'); d.ellipse([645,235,755,345],fill='#cf2f2a')
for n in(192,512): i.resize((n,n),Image.LANCZOS).save(f'site/icone-{n}.png')
open('site/sw.js','w').write('''// Rede primeiro, para pegar os dados novos; a cópia guardada só entra quando não há internet
const C = 'rotas-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request).then(r => r || Response.error()))); });
''')
