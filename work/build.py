import pyarrow.parquet as pq, collections as C, json, re, shapely
from shapely import wkb
from shapely.geometry import box, mapping
import sys
pz=lambda f:pq.read_table(f'data/{f}.parquet').to_pylist()
A=pz('division_area')
city=max((wkb.loads(x['geometry']) for x in A if x['names'] and x['names']['primary']=='Curitiba'),key=lambda g:g.area)
near=city.buffer(.002); shapely.prepare(near); shapely.prepare(city); FR=box(*city.buffer(.02).bounds)
q=lambda p:(round(p[0]*1e5),round(p[1]*1e5))
def acc(x):
    fw=bw=True; blocked=bus=priv=bike=False
    for r in x['access_restrictions'] or []:
        w=r['when'] or {}; m=w.get('mode') or []; t=r['access_type']; h=w.get('heading')
        if t=='denied':
            if h=='backward': bw=False
            elif h=='forward': fw=False
            elif not m and not w.get('recognized') and not w.get('using'): blocked=True
            elif 'bicycle' in m or 'vehicle' in m or 'motor_vehicle' in m or 'motor_vehicle' in (w.get('vehicle') or []): blocked=True
        elif 'bus' in m and t=='designated': bus=True
        elif 'as_private' in (w.get('recognized') or []) : priv=True
        if t=='designated' and 'bicycle' in m: bike=True
    return fw,bw,blocked,bus,priv,bike
S=[]
for x in pz('segment'):
    if x['subtype']!='road': continue
    g=wkb.loads(x['geometry'])
    if near.intersects(g): x['g']=g; S.append(x)
def vmax(x):
    v=[l['max_speed']['value'] for l in x['speed_limits'] or [] if l['max_speed']]
    return max(v) if v else 0
nm=lambda x:(x['names'] or {}).get('primary') or ''
by=C.defaultdict(set)
for x in S:
    if vmax(x) and x['class'] in('residential','tertiary','secondary','primary','unclassified','living_street') and nm(x): by[nm(x)].add(vmax(x))
parks=[]; PK=[]
for x in pz('land_use'):
    if x['class'] in('park','nature_reserve','recreation_ground','garden','dog_park','protected') or x['subtype'] in('park',):
        g=wkb.loads(x['geometry'])
        if g.geom_type in('Polygon','MultiPolygon') and near.intersects(g): parks.append(g); PK.append((nm(x),g))
tree=shapely.STRtree(parks)

# ---- base oficial (GeoCuritiba/IPPUC): limite por trecho e estrutura cicloviária ----
import math, unicodedata
import numpy as np
KX=math.cos(math.radians(25.45)); M=111320
loc=lambda c:np.array([(x*KX*M,y*M) for x,y in c])
VEL={i:(i*10) for i in range(1,13)}
def nz(t): return re.sub(r'\b(RUA|AVENIDA|ALAMEDA|TRAVESSA|RODOVIA|DE|DA|DO|DOS|DAS)\b|[^A-Z0-9]','',''.join(c for c in unicodedata.normalize('NFD',(t or '').upper()) if ord(c)<768))
def lig(f): return [(x['attributes'],shapely.LineString(loc(p))) for x in json.load(open(f)) for p in x['geometry'].get('paths',[]) if len(p)>1]
OV=[(a,g) for a,g in lig('data/ip76.json') if VEL.get(a['tra_velocidade_max'])]; OVt=shapely.STRtree([g for _,g in OV]); OVn=[nz(a['gtm_nm_logradouro']) for a,_ in OV]
OC=[(a,g) for a,g in lig('data/ip10.json') if a['ctba_tipo_ciclovia'] in(1,2,3,4,5) and a['operacional']==1]
def rum(g,d):
    p,q=g.interpolate(max(0,d-4)),g.interpolate(min(g.length,d+4)); return math.degrees(math.atan2(q.x-p.x,q.y-p.y))%180
par=lambda a,b:min(abs(a-b),180-abs(a-b))
for x in S: x['m']=shapely.LineString(loc(x['g'].coords))
ROADS={'residential','living_street','unclassified','tertiary','secondary','primary'}
def oficial(x):
    g=x['m']; n=nz(nm(x)); vs=[]
    for f in(.2,.5,.8):
        d=g.length*f; p=g.interpolate(d); r=rum(g,d); best=None
        for i in OVt.query(p.buffer(22)):
            h=OV[i][1]; e=h.distance(p)
            if e>22 or par(r,rum(h,h.project(p)))>28: continue
            sc=e+(0 if n and n==OVn[i] else 10)
            if best is None or sc<best[0]: best=(sc,VEL[OV[i][0]['tra_velocidade_max']])
        if best: vs.append(best[1])
    return max(vs) if vs else 0
CY=[x for x in S if x['class']=='cycleway']; CYt=shapely.STRtree([x['m'] for x in CY])
RD=[x for x in S if x['class'] in ROADS and not acc(x)[2] and not acc(x)[3] and not acc(x)[4]]; RDt=shapely.STRtree([x['m'] for x in RD])
cob=C.defaultdict(lambda:C.defaultdict(set)); tipoC=C.defaultdict(C.Counter); solto=C.Counter(); tot=C.Counter(); sent={}; LIV=[]
for a,g in OC:
    t=a['ctba_tipo_ciclovia']; run=[]
    n=max(1,round(g.length/8))
    for k in range(n+1):
        d=g.length*k/n; p=g.interpolate(d); r=rum(g,d); tot[t]+=g.length/(n+1)
        def acha(T,L,R):
            b=None
            for i in T.query(p.buffer(R)):
                h=L[i]['m']; e=h.distance(p)
                if e<=R and par(r,rum(h,h.project(p)))<30 and(b is None or e<b[0]): b=(e,i)
            return b
        c=acha(CYt,CY,14)
        if c: tipoC[c[1]][t]+=1; run.append(None); continue
        c=acha(RDt,RD,20)
        if c: h=RD[c[1]]['m']; cob[c[1]][(t,a['ctba_sentido_ciclovia'])].add(round(h.project(p)/8)); run.append(None)
        else: solto[t]+=g.length/(n+1); run.append(p)
    pc=[]
    for p in run+[None]:
        if p is not None: pc.append(((p.x/KX/M),p.y/M))
        else:
            if len(pc)>3: LIV.append((t,pc))
            pc=[]
for i,c in tipoC.items(): CY[i]['tip']=c.most_common(1)[0][0]
nl=0
for i,c in cob.items():
    (t,se),k=max(c.items(),key=lambda z:len(z[1]))
    todos=set().union(*c.values())
    if len(todos)*8>=.6*RD[i]['m'].length: RD[i]['lane']=(t,se); nl+=1
print('cicl oficial km',{k:round(v/1e3) for k,v in tot.items()},'sem par km',{k:round(v/1e3,1) for k,v in solto.items()},'ruas com faixa',nl,'livres',len(LIV))
names={'':0}; N=lambda s:names.setdefault(s,len(names))
of=C.Counter(); div=C.Counter(); nodes={}; out=[]; st=C.Counter(); km=C.Counter()
WALK={'footway','path','pedestrian','cycleway'}
RC=['cycleway','residential','living_street','unclassified','tertiary','secondary','primary','trunk','motorway','foot','service']
for x in S:
    c=x['class']; fw,bw,bl,bus,priv,bike=acc(x); v=vmax(x); tp=0; dv=0; n=nm(x); est=0; sub=x['subclass']
    if c in('steps','track','unknown','bridleway',None): continue
    # s: 0 ciclovia 1 compartilhada 2 livre 3 livre estimada 4 proibida 5 provavelmente proibida 6 vedada(onibus/rapida) 7 so empurrando
    if c=='cycleway':
        if bl and not bike: continue
        foot=any('foot' in ((r['when'] or {}).get('mode') or []) and r['access_type'] in('designated','allowed') for r in x['access_restrictions'] or [])
        s=1 if foot else 0; v=0; tp=x.get('tip',0); s=(1 if tp==5 else 0) if tp else s
    elif c in WALK:
        den=any(r['access_type']=='denied' and not ((r['when'] or {}).get('mode')) for r in x['access_restrictions'] or [])
        if den or priv: continue
        s=1 if bike and not bl else 7; v=0
    elif c=='service':
        if not bus: continue
        s=6
    elif bus or c in('trunk','motorway'): s=6
    elif bl or priv: continue
    elif oficial(x) or v:
        o=oficial(x); of[(bool(o),bool(v))]+=1
        if o and v and (o<=40)!=(v<=40): dv=1; div[(o,v)]+=1
        if o: s=2 if o<=40 else 4; s=5 if dv and v>40 else s; v=o
        else: s=2 if v<=40 else 4
    else:
        k=by.get(n,set()) if n else set()
        if k: s=3 if max(k)<=40 else 5
        else: s=3 if c in('residential','living_street','unclassified','tertiary') and not (sub=='link' and c!='tertiary') else 5
    if x.get('lane') and s in(2,3,4,5):
        tp,se=x['lane']; s=1 if tp==5 else 0
        if se==1: fw=bw=True
    g=x['g']; L=g.length; pts=[(g.project(shapely.Point(p)) if 0 else 0,p) for p in g.coords]
    d=0; pr=None; line=[]
    for p in g.coords:
        if pr: d+=((p[0]-pr[0])**2+(p[1]-pr[1])**2)**.5
        line.append([d,q(p),-1]); pr=p
    for k in x['connectors']:
        at=k['at']*L; nid=nodes.setdefault(k['connector_id'],len(nodes))
        j=min(range(len(line)),key=lambda i:abs(line[i][0]-at))
        if abs(line[j][0]-at)<3e-6 and line[j][2]<0: line[j][2]=nid
        else:
            i=next((i for i,l in enumerate(line) if l[0]>at),len(line)); p=g.interpolate(at); line.insert(i,[at,q((p.x,p.y)),nid])
    f=[line[0][1][0],line[0][1][1]]
    for a,b in zip(line,line[1:]): f+=[b[1][0]-a[1][0],b[1][1]-a[1][1]]
    nd=[z for i,l in enumerate(line) if l[2]>=0 for z in(i,l[2])]
    surf=(x['road_surface'] or [{}])[0].get('value') if x['road_surface'] else None
    pk=0
    if s<2:
        m=g.interpolate(.5,normalized=True); pk=int(any(parks[i].contains(m) for i in tree.query(m)))
    fl=(0 if fw else 1)|(0 if bw else 2)|(4 if surf in('unpaved','dirt','gravel') else 0)|(8 if pk else 0)|(16 if bike else 0)|(32 if bus else 0)|(64 if dv else 0)
    rid=next((z['record_id'] for z in x['sources'] if z['record_id']),'')
    m=re.match(r'w(\d+)',rid or ''); w=int(m[1]) if m else 0
    cc='foot' if c in WALK and c!='cycleway' else c
    out.append([w,N(n),s,int(v),RC.index(cc),fl,f,nd,tp]); st[s]+=1; km[s]+=g.length*100
print(st,{k:round(v) for k,v in km.items()},len(nodes),len(names))
def dump(fn,arr):
    with open('app/'+fn,'w') as h: h.write('[\n'+',\n'.join(json.dumps(r,separators=(',',':'),ensure_ascii=False) for r in arr)+'\n]')
print('oficial/osm',of,'divergem',div.most_common(12))
for t,pc in LIV:
    c=[q(p) for p in shapely.LineString(pc).simplify(.00003).coords]; f=[*c[0]]
    for a,b in zip(c,c[1:]): f+=[b[0]-a[0],b[1]-a[1]]
    out.append([0,0,1 if t==5 else 0,0,0,8 if any(parks[i].contains(shapely.Point(pc[len(pc)//2])) for i in tree.query(shapely.Point(pc[len(pc)//2]))) else 0,f,[],t])
dump('ruas.json',out); dump('nomes.json',list(names))
# fundo
bg=[]
def poly(g,k,n=''):
    g=g.intersection(FR).simplify(.00004)
    for p in getattr(g,'geoms',[g]):
        if p.geom_type=='Polygon' and p.area>4e-8: bg.append([k,n,[[z for c in r.coords for z in q(c)] for r in [p.exterior,*p.interiors]]])
for n,g in PK: poly(g,'p',n)
for x in pz('water'):
    g=wkb.loads(x['geometry'])
    if 'Polygon' in g.geom_type: poly(g,'a',nm(x))
    elif 'Line' in g.geom_type and x['subtype'] in('river','canal','stream') and nm(x) and near.intersects(g):
        for l in getattr(g.simplify(.00005),'geoms',[g.simplify(.00005)]): bg.append(['r',nm(x),[[z for c in l.coords for z in q(c)]]])
poly(city.simplify(.0001),'c','Curitiba'); dump('fundo.json',bg)
# lugares
pl=[];seen=set()
def add(n,k,p):
    key=(n.lower(),round(p.x,2),round(p.y,2))
    if n and key not in seen and city.contains(p): seen.add(key); pl.append([n,k,*q((p.x,p.y))])
for x in A:
    if x['subtype'] in('macrohood','neighborhood'): add(nm(x),'Bairro',wkb.loads(x['geometry']).representative_point())
for n,g in PK: add(n,'Parque ou praça',g.representative_point())

# categoria do Overture -> (nome em português, grupo). Grupos: c comer, m mercado, f farmácia, s saúde, o oficina e posto, l lazer, k compras, e educação, v serviços
G={'c':'restaurant:Restaurante casual_eatery:Lanchonete bar:Bar cafe:Café coffee_shop:Café fast_food_restaurant:Fast-food smoothie_juice_bar:Sucos food_and_drink:Comida_e_bebida brewery:Cervejaria lounge:Bar food_service:Comida food_truck_stand:Food_truck non_alcoholic_beverage_venue:Bebidas food_court:Praça_de_alimentação alcoholic_beverage_venue:Bar winery:Vinícola',
'm':'food_and_beverage_store:Alimentos_e_bebidas convenience_store:Conveniência warehouse_club_store:Atacado farmers_market:Feira market:Mercado superstore:Hipermercado grocery_store:Mercado supermarket:Supermercado',
'f':'pharmacy_and_drug_store:Farmácia',
's':'hospital:Hospital dental_clinic:Dentista diagnostics_imaging_or_lab_service:Laboratório_ou_exames primary_care_or_general_clinic:Clínica specialized_health_care:Clínica behavioral_or_mental_health_clinic:Psicologia outpatient_care_facility:Clínica physical_medicine_and_rehabilitation:Fisioterapia surgery:Clínica health_care:Saúde medical_service:Clínica vision_or_eye_care_clinic:Oftalmologia complementary_and_alternative_medicine:Terapias reproductive_perinatal_and_womens_care:Saúde_da_mulher pediatric_clinic:Pediatria emergency_department:Pronto-socorro emergency_or_urgent_care_facility:Pronto-socorro urgent_care_clinic:Pronto-atendimento specialized_medical_facility:Clínica wellness_service:Bem-estar',
'o':'gas_station:Posto_de_combustível fueling_station:Posto_ou_recarga automotive_service:Oficina vehicle_service:Oficina vehicle_parts_store:Peças_e_pneus auto_dealer:Loja_de_veículos vehicle_dealer:Loja_de_veículos parking:Estacionamento',
'l':'gym:Academia fitness_studio:Estúdio_de_treino sport_or_fitness_facility:Esporte sport_or_recreation_club:Clube sport_league:Esporte sport_field:Quadra_ou_campo sport_court:Quadra sports_and_recreation:Esporte stadium_arena:Estádio skate_park:Pista_de_skate swimming_pool:Piscina park:Parque public_plaza:Praça garden:Jardim playground:Parquinho zoo:Zoológico amusement_park:Parque_de_diversões event_venue:Eventos event_or_party_service:Eventos_e_festas music_venue:Casa_de_shows arts_and_entertainment:Arte_e_lazer museum:Museu art_gallery:Galeria_de_arte cultural_center:Centro_cultural theatre_venue:Teatro movie_theater:Cinema gaming_venue:Jogos dance_club:Balada nightlife_venue:Balada historic_site:Ponto_turístico monument:Monumento library:Biblioteca performing_arts_venue:Teatro hotel:Hotel lodging:Hospedagem bed_and_breakfast:Pousada travel_service:Turismo comedy_club:Comédia arcade:Jogos',
'k':'shopping:Loja shopping_mall:Shopping fashion_and_apparel_store:Roupas_e_calçados hardware_home_and_garden_store:Casa_e_construção electronics_store:Eletrônicos animal_and_pet_store:Pet_shop personal_care_and_beauty_store:Cosméticos flowers_and_gifts_store:Flores_e_presentes sporting_goods_store:Artigos_esportivos arts_crafts_and_hobby_store:Artesanato_e_hobby specialty_store:Loja department_store:Loja_de_departamentos books_music_and_video_store:Livraria second_hand_store:Brechó_ou_usados office_supply_store:Papelaria toys_and_games_store:Brinquedos musical_instrument_and_pro_audio_store:Instrumentos_musicais discount_store:Loja_popular wholesaler:Atacado',
'e':'place_of_learning:Ensino elementary_school:Escola high_school:Escola middle_school:Escola preschool:Educação_infantil college_university:Faculdade campus_building:Campus specialty_school:Curso education:Ensino educational_service:Ensino tutoring_service:Reforço_escolar',
'v':'personal_or_beauty_service:Beleza real_estate_service:Imobiliária attorney_or_law_firm:Advocacia legal_service:Serviço_jurídico financial_service:Serviço_financeiro bank_or_credit_union:Banco atm:Caixa_eletrônico home_service:Serviço_para_casa professional_service:Serviço technical_service:Assistência_técnica animal_or_pet_service:Veterinário_ou_pet laundry_service:Lavanderia printing_service:Gráfica design_service:Design media_service:Mídia corporate_or_business_office:Empresa manufacturer:Indústria supplier_or_distributor:Distribuidora b2b_service:Serviço_para_empresas building_or_construction_service:Construção rental_service:Aluguel shipping_or_delivery_service:Entregas storage_facility:Guarda-volumes christian_place_of_worship:Igreja religious_organization:Templo_ou_igreja place_of_worship:Templo buddhist_place_of_worship:Templo social_or_community_service:Serviço_social civic_organization:Associação community_center:Centro_comunitário senior_living_facility:Residencial_para_idosos government_office:Órgão_público government_department:Órgão_público community_and_government:Órgão_público courthouse:Fórum police_station:Polícia fire_station:Bombeiros embassy:Consulado public_utility:Serviço_público labor_union:Sindicato public_transit_facility_or_service:Transporte_público bus_station:Terminal train_station:Estação airport:Aeroporto travel_and_transportation:Transporte taxi_or_ride_share_service:Táxi'}
K={p.split(':')[0]:(p.split(':')[1].replace('_',' '),g) for g,l in G.items() for p in l.split()}
fixos=len(pl)
for x in sorted(pz('place'),key=lambda x:-x['confidence']):
    k=x['basic_category']; n=(nm(x) or '').strip()
    if k in K and x['confidence']>=.7 and x['operating_status'] in(None,'open') and 1<len(n)<=90:
        a=len(pl); add(n,K[k][0],wkb.loads(x['geometry']))
        if len(pl)>a: e=(x['addresses'] or [{}])[0].get('freeform') or ''; pl[-1]+=[K[k][1],e[:70]]
dump('lugares.json',pl[:fixos]); dump('estabelecimentos.json',pl[fixos:]); print(len(pl),C.Counter(p[1] for p in pl).most_common(8),len(bg))

import datetime
dump_v=datetime.date.today().strftime('%d/%m/%Y'); json.dump({'data':dump_v,'overture':open('data/versao.txt').read()},open('app/versao.json','w'))
