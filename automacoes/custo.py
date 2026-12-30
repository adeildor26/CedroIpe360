# V318: mede o custo do sistema de hora em hora. Sem senha no arquivo: o token fica em /opt/cedroipe/vigia/token
import sqlite3,json,re,os,shutil,datetime as dt,urllib.request as u,urllib.parse as q
D='/opt/cedroipe/vigia/'; EST=D+'custo.json'; DB='file:/var/lib/docker/volumes/cedroipe-evolution_n8n_data/_data/database.sqlite?mode=ro'
UUID={'b3e02226-6602-4775-8d7a-6155b2c0f993':'cedro-ipe','1cd6e553-95b9-475d-8cfe-bbde0719e831':'madami','792d5abb-57a7-4886-8dff-3bfdf5d5edfe':'eduardo-miguel','c085dca5-f697-48bc-bcee-6207e58a8e02':'plano-plano'}
NOME=[('Chat do site','Chat do site'),('Face e Insta','Redes sociais'),('WhatsApp das empresas','WhatsApp'),('Atendimento WhatsApp','WhatsApp'),('CI360-001','WhatsApp')]
def pega(url,b=None,h={}):
    r=u.Request(url,json.dumps(b).encode() if b is not None else None,{'Content-Type':'application/json','User-Agent':'ci360-custo',**h}); return json.load(u.urlopen(r,timeout=40))
try: e=json.load(open(EST))
except Exception: e={'ult':0,'ia':{},'sha':{}}
c=sqlite3.connect(DB,uri=True); nomes=dict(c.execute('select id,name from workflow_entity'))
corte=(dt.datetime.utcnow()-dt.timedelta(minutes=20)).strftime('%Y-%m-%d %H:%M:%S')
ate=c.execute('select max(id) from execution_entity where startedAt<?',(corte,)).fetchone()[0] or e['ult']
def usos(txt):
    try: L=json.loads(txt)
    except Exception: return []
    s={}
    for x in L if isinstance(L,list) else []:
        if not isinstance(x,dict): continue
        a,b=x.get('prompt_tokens',x.get('promptTokens')),x.get('completion_tokens',x.get('completionTokens'))
        if not isinstance(a,int) or not isinstance(b,int): continue
        k=0; d=x.get('prompt_tokens_details')
        if isinstance(d,str) and d.isdigit(): d=L[int(d)]
        if isinstance(d,dict) and isinstance(d.get('cached_tokens'),int): k=d['cached_tokens']
        s[(a,b)]=max(s.get((a,b),0),k)
    return [(a,k,b) for (a,b),k in s.items()]
for i,w,ini,txt in c.execute("select e.id,e.workflowId,e.startedAt,d.data from execution_entity e join execution_data d on d.executionId=e.id where e.id>? and e.id<=? and (d.data like '%prompt_tokens%' or d.data like '%promptTokens%')",(e['ult'],ate)):
    us=usos(txt)
    if not us: continue
    dia=(dt.datetime.fromisoformat(ini[:19])-dt.timedelta(hours=3)).date().isoformat()
    m=re.search(r'ci360-(?:site|social|homologacao):([a-z0-9-]+):',txt); s=m.group(1) if m else 'cedro-ipe'; s=UUID.get(s,s)
    n=nomes.get(w,'outro'); n=next((v for k,v in NOME if k in n),n[:40])
    t=e['ia'].setdefault('|'.join((dia,n,s,'gpt-4o-mini')),[0,0,0,0])
    for a,k,b in us: t[0]+=1; t[1]+=a; t[2]+=k; t[3]+=b
e['ult']=ate; hoje=(dt.datetime.utcnow()-dt.timedelta(hours=3)).date(); med=[]
def mede(k,v,d=None): med.append({'dia':(d or hoje.isoformat()),'chave':k,'valor':v})
g=shutil.disk_usage('/'); mede('disco_pct',round(g.used/g.total*100,1))
mi=dict((l.split(':')[0],int(l.split()[1])) for l in open('/proc/meminfo')); mede('memoria_pct',round(100-mi['MemAvailable']/mi['MemTotal']*100,1))
mede('execucoes',c.execute("select count(*) from execution_entity where startedAt>=?",(hoje.isoformat()+' 03:00:00',)).fetchone()[0])
try:
    f=lambda d:q.quote("'"+d.strftime('%m-%d-%Y')+"'")
    r=pega('https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@a,dataFinalCotacao=@b)?@a='+f(hoje-dt.timedelta(days=9))+'&@b='+f(hoje)+'&$top=1&$orderby='+q.quote('dataHoraCotacao desc')+'&$format=json')['value'][0]; mede('dolar',r['cotacaoVenda'])
except Exception as x: print('dolar',x)
# publicacoes do Cloudflare: cada envio ao GitHub gera uma por site. Leitura publica, sem senha
try:
    R='https://api.github.com/repos/adeildor26/CedroIpe360/'; ini=max(hoje.replace(day=1),dt.date(2026,12,31)); novos=[]
    if hoje>=dt.date(2026,12,31):
        for b in ('main','madami','eduardo','planoego'):
            for x in pega(R+'commits?per_page=100&sha='+b+'&since='+ini.isoformat()+'T03:00:00Z'):
                if e['sha'].get(x['sha'],{}).get('ok') is None: novos.append(x['sha'])
        for s in list(dict.fromkeys(novos))[:40]:
            L=[x for x in pega(R+'commits/'+s+'/check-runs?per_page=50')['check_runs'] if x['name'].startswith('Cloudflare')]
            e['sha'][s]={'n':len(L),'dia':(dt.datetime.fromisoformat(L[0]['started_at'][:19])-dt.timedelta(hours=3)).date().isoformat() if L and L[0].get('started_at') else hoje.isoformat(),'ok':True if L and all(x['status']=='completed' for x in L) else None}
        p={}
        for v in e['sha'].values(): p[v['dia']]=p.get(v['dia'],0)+v['n']
        for d,n in p.items(): mede('publicacoes',n,d)
except Exception as x: print('github',x)
lim=(hoje-dt.timedelta(days=62)).isoformat(); e['ia']={k:v for k,v in e['ia'].items() if k>=lim}; e['sha']={k:v for k,v in e['sha'].items() if v['dia']>=lim}
ia=[dict(zip(('dia','fluxo','slug','modelo'),k.split('|')),chamadas=v[0],entrada=v[1],cache=v[2],saida=v[3]) for k,v in e['ia'].items()]
CH=re.search(r"apikey['\"]?\s*:\s*['\"]([^'\"]+)",open(D+'vigia.py').read()); H={'apikey':CH.group(1)} if CH else {}
print('gravou',pega('https://wrumtnnumqnchbrjagil.supabase.co/rest/v1/rpc/ci360_custo_pulso',{'p_token':open(D+'token').read().strip(),'p_dados':{'ia':ia,'medidas':med}},H))
json.dump(e,open(EST+'.n','w')); os.replace(EST+'.n',EST)
for x in ia: print(x)
