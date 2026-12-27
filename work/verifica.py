# Barra uma atualização com dados quebrados: compara com a versão anterior e testa rotas
import json,sys,subprocess,os,collections as C
nova,ant=sys.argv[1],sys.argv[2]; L=lambda d,f:json.load(open(os.path.join(d,f)))
def resumo(d):
    r=L(d,'ruas.json'); c=C.Counter(x[2] for x in r)
    return {'ruas':len(r),'pode':c[2],'estimada':c[3],'ciclovia':c[0]+c[1],'proibida':c[4]+c[5],'estabelecimentos':len(L(d,'estabelecimentos.json')),'lugares':len(L(d,'lugares.json')),'fundo':len(L(d,'fundo.json'))}
a,b=resumo(ant),resumo(nova); ok=True
for k in a:
    v=(b[k]-a[k])/max(1,a[k])*100; ruim=abs(v)>(40 if k=='estimada' else 15); ok&=not ruim; print(f'{k}: {a[k]} -> {b[k]} ({v:+.1f}%)'+(' FORA DO ESPERADO' if ruim else ''))
t=subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'teste.js'),os.path.abspath(nova)],capture_output=True,text=True); u=t.stdout.strip().splitlines()[-1:] ; print(*u)
ok&=t.returncode==0 and 'NADA' not in t.stdout and all('ruim 0' in l for l in t.stdout.splitlines() if '>' in l and 'km' in l)
# ruas cujo "pode/não pode" mudou
def mapa(d): n=L(d,'nomes.json'); return {x[0]:(n[x[1]],x[2]<=3) for x in L(d,'ruas.json') if x[0] and x[2] in(0,1,2,3,4,5)}
ma,mb=mapa(ant),mapa(nova); mud=C.Counter((mb[w][0],'liberada' if mb[w][1] else 'proibida') for w in mb if w in ma and ma[w][1]!=mb[w][1])
print('mudou pode/não pode:',len(mud),mud.most_common(15)); print('OK' if ok else 'FALHOU'); sys.exit(0 if ok else 1)
