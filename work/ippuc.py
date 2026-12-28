# Baixa do GeoCuritiba (IPPUC) os limites por trecho (76) e a estrutura cicloviária (10)
import time,json,urllib.request,urllib.parse,sys
from concurrent.futures import ThreadPoolExecutor
B='https://geocuritiba.ippuc.org.br/server/rest/services/GeoCuritiba/Publico_Interno_GeoCuritiba_BaseCartografica_para_BC/MapServer/'
def q(l,**k):
    u=f'{B}{l}/query?'+urllib.parse.urlencode({'f':'json',**k})
    for t in range(8):
        try:
            d=json.load(urllib.request.urlopen(u,timeout=40))
            if 'error' in d: raise Exception(d['error'])
            return d
        except Exception as e: err=e; print('tentando de novo:',str(e)[:80],flush=True); time.sleep(min(60,5*2**t))
    raise err
def pega(l,fields):
    ids=sorted(q(l,where='1=1',returnIdsOnly='true')['objectIds']); print(l,len(ids),flush=True)
    ch=[ids[i:i+1000] for i in range(0,len(ids),1000)]
    f=lambda c:q(l,where=f'objectid>={c[0]} and objectid<={c[-1]}',outFields=fields,outSR=4326,geometryPrecision=6,returnGeometry='true')['features']
    with ThreadPoolExecutor(3) as ex: r=[x for p in ex.map(f,ch) for x in p]
    assert len(r)==len(ids),(len(r),len(ids)); json.dump(r,open(f'data/ip{l}.json','w')); return r
import collections as C
a=pega(10,'nome,operacional,situacaofisica,ctba_sentido_ciclovia,ctba_tipo_ciclovia,ctba_localizacao,ano_implantacao,data_cadastro,lenght_km,ctba_obs')
for k in('operacional','situacaofisica','ctba_sentido_ciclovia','ctba_tipo_ciclovia'): print(k,C.Counter(x['attributes'][k] for x in a))
b=pega(76,'gtm_nm_logradouro,tra_velocidade_max,tra_classe_ctb,tra_sentido_legislacao,tra_data_atualizacao,status_implantacao,operacional,tipovia,trafego')
for k in('tra_velocidade_max','tra_classe_ctb','tra_sentido_legislacao','status_implantacao','operacional','tipovia','trafego'): print(k,C.Counter(x['attributes'][k] for x in b).most_common(12))
import datetime; print(C.Counter(datetime.date.fromtimestamp(x['attributes']['tra_data_atualizacao']/1e3).year if x['attributes']['tra_data_atualizacao'] else None for x in b)); print(b[0]['attributes'],a[0]['attributes'])
