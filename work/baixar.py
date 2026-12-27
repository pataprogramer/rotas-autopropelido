# Baixa a versão mais recente das bases: Overture Maps (ruas, parques, água, lugares) e GeoCuritiba/IPPUC (limites e ciclovias)
import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq, os, sys, subprocess
from concurrent.futures import ThreadPoolExecutor
os.makedirs('data',exist_ok=True)
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
R='overturemaps-us-west-2/release/'
rel=max(i.base_name for i in s.get_file_info(fs.FileSelector(R)) if i.type==fs.FileType.Directory)
W,S,E,N=-49.40,-25.65,-49.18,-25.34
F=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
def um(a):
    th,ty,cols=a
    t=ds.dataset(f'{R}{rel}/theme={th}/type={ty}/',filesystem=s,format='parquet').to_table(filter=F,columns=cols)
    pq.write_table(t,f'data/{ty}.parquet'); return f'{ty} {t.num_rows}'
with ThreadPoolExecutor(3) as ex:
    print(rel,*ex.map(um,[('transportation','segment',None),('base','water',None),('base','land_use',None),('divisions','division_area',None),('places','place',['names','basic_category','confidence','geometry','operating_status','addresses'])]),sep='\n',flush=True)
open('data/versao.txt','w').write(rel)
subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'ippuc.py')],check=True)
