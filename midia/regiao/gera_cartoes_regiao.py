import json, math, re, sys
from PIL import Image, ImageDraw, ImageFont
W,H=1080,1920; NAVY=(16,44,80); NAVY2=(8,22,44); GOLD=(216,180,93); WHITE=(255,255,255); SOFT=(200,212,228)
F='/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf'
def f(s,w=700):
    ft=ImageFont.truetype(F,s)
    try: ft.set_variation_by_axes([w])
    except Exception: pass
    return ft
FIX=[(r'\bMetro\b','Metrô'),(r'\ba pe\b','a pé'),(r'\bEstacao\b','Estação'),(r'\bestacoes\b','estações'),(r'\bSacolao\b','Sacolão'),(r'\bQuimica\b','Química'),(r'\bSacoma\b','Sacomã'),(r'\bAutodromo\b','Autódromo'),(r'\bClinicas\b','Clínicas'),(r'\bPatio\b','Pátio'),(r'\bZoologico\b','Zoológico'),(r'\bBotanico\b','Botânico'),(r'\bColegio\b','Colégio'),(r'\bOlimpia\b','Olímpia')]
def norm(t):
    for a,b in FIX: t=re.sub(a,b,t)
    return t
def tipo(t):
    l=t.lower()
    if 'shopping' in l: return 'shopping'
    if 'metr' in l or 'estaç' in l or 'terminal' in l: return 'metro'
    if 'parque' in l: return 'parque'
    return 'ponto'
def parte(t):
    m=re.match(r'^(.*?)\s+(em frente|a poucos passos|a \d[\d,\.]*\s*(?:km|m))\b(.*)$',t)
    if m: return m.group(1).strip(), (m.group(2)+m.group(3)).strip()
    return t, ''
def fundo():
    im=Image.new('RGB',(W,H)); d=ImageDraw.Draw(im)
    for y in range(H):
        k=y/H; d.line([(0,y),(W,y)],fill=tuple(int(NAVY2[i]*(1-k)+NAVY[i]*k) for i in range(3)))
    return im
def icone(d,cx,cy,r,t,cor=GOLD):
    d.ellipse((cx-r,cy-r,cx+r,cy+r),fill=cor,outline=WHITE,width=max(3,r//12))
    s=r*0.5; w=max(4,int(r/9))
    if t=='metro':
        d.rounded_rectangle((cx-s*0.75,cy-s,cx+s*0.75,cy+s*0.7),radius=int(s*0.3),outline=NAVY,width=w)
        d.line((cx-s*0.75,cy,cx+s*0.75,cy),fill=NAVY,width=w)
        d.ellipse((cx-s*0.45-w,cy+s*0.3-w,cx-s*0.45+w,cy+s*0.3+w),fill=NAVY); d.ellipse((cx+s*0.45-w,cy+s*0.3-w,cx+s*0.45+w,cy+s*0.3+w),fill=NAVY)
        d.line((cx-s*0.5,cy+s*0.7,cx-s*0.8,cy+s*1.05),fill=NAVY,width=w); d.line((cx+s*0.5,cy+s*0.7,cx+s*0.8,cy+s*1.05),fill=NAVY,width=w)
    elif t=='shopping':
        d.rounded_rectangle((cx-s*0.8,cy-s*0.4,cx+s*0.8,cy+s),radius=int(s*0.15),outline=NAVY,width=w)
        d.arc((cx-s*0.45,cy-s*1.0,cx+s*0.45,cy-s*0.1),180,360,fill=NAVY,width=w)
    elif t=='parque':
        d.ellipse((cx-s*0.8,cy-s*1.05,cx+s*0.8,cy+s*0.45),fill=NAVY)
        d.rectangle((cx-w*0.7,cy+s*0.3,cx+w*0.7,cy+s*1.05),fill=NAVY)
    else:
        d.ellipse((cx-s*0.6,cy-s*1.0,cx+s*0.6,cy+s*0.2),outline=NAVY,width=w)
        d.polygon([(cx-s*0.5,cy-s*0.2),(cx+s*0.5,cy-s*0.2),(cx,cy+s*1.0)],fill=NAVY)
        d.ellipse((cx-s*0.22,cy-s*0.62,cx+s*0.22,cy-s*0.18),fill=cor)
def ctext(d,y,t,ft,fill,maxw=W-140):
    while d.textbbox((0,0),t,font=ft)[2]>maxw and ft.size>24: ft=f(ft.size-2)
    b=d.textbbox((0,0),t,font=ft); d.text(((W-b[2])//2,y),t,font=ft,fill=fill); return b[3]
def wrap(d,t,ft,maxw):
    out=[];cur=''
    for p in t.split():
        x=(cur+' '+p).strip()
        if d.textbbox((0,0),x,font=ft)[2]>maxw and cur: out.append(cur); cur=p
        else: cur=x
    if cur: out.append(cur)
    return out
def rodape(d,txt='Mapa esquemático · sem escala · distâncias aproximadas'):
    ctext(d,H-300,txt,f(30,500),SOFT)

def mapa(nome,pts,dest):
    im=fundo(); d=ImageDraw.Draw(im,'RGBA')
    ctext(d,110,'LOCALIZAÇÃO',f(46,700),GOLD); ctext(d,175,nome.upper(),f(64,800),WHITE)
    cx,cy=W//2,880
    for r in (180,330,470): d.ellipse((cx-r,cy-r,cx+r,cy+r),outline=(216,180,93,90),width=3)
    n=len(pts)
    for i,(t,nm,ds) in enumerate(pts):
        ang=-math.pi/2+2*math.pi*i/n
        km=0.2
        m=re.search(r'(\d+(?:,\d+)?)\s*(km|m)\b',ds)
        if m: v=float(m.group(1).replace(',','.')); km=v if m.group(2)=='km' else v/1000
        rr=200+min(km,5)/5*260 if ds and 'frente' not in ds else 190
        px,py=cx+rr*math.cos(ang),cy+rr*math.sin(ang)
        d.line((cx,cy,px,py),fill=(216,180,93,160),width=4)
        icone(d,int(px),int(py),46,t)
        ft=f(28,700); lines=wrap(d,nm,ft,330)[:2]+([ds] if ds else [])
        ty=py+56 if py>=cy-40 else py-56-34*len(lines)
        for j,l in enumerate(lines):
            b=d.textbbox((0,0),l,font=ft if j<len(lines)-(1 if ds else 0) else f(26,500))
            x=max(30,min(W-30-b[2],px-b[2]/2))
            d.rounded_rectangle((x-10,ty+j*34-4,x+b[2]+10,ty+j*34+30),radius=8,fill=(8,22,44,200))
            d.text((x,ty+j*34),l,font=ft if j<len(lines)-(1 if ds else 0) else f(26,500),fill=WHITE if j<len(lines)-(1 if ds else 0) else GOLD)
    # pino central
    d.ellipse((cx-70,cy-70,cx+70,cy+70),fill=GOLD,outline=WHITE,width=6)
    d.polygon([(cx-30,cy+50),(cx+30,cy+50),(cx,cy+110)],fill=GOLD)
    d.ellipse((cx-24,cy-24,cx+24,cy+24),fill=NAVY)
    rodape(d); im.save(dest,quality=92)

def lista(nome,pts,dest):
    im=fundo(); d=ImageDraw.Draw(im,'RGBA')
    ctext(d,120,'O QUE TEM PERTO',f(50,800),GOLD); ctext(d,195,nome,f(52,700),WHITE)
    y=360; step=min(190,(H-760)//max(1,len(pts)))
    for t,nm,ds in pts[:7]:
        icone(d,150,y+60,58,t)
        ft=f(40,700); ls=wrap(d,nm,ft,760)[:2]
        for j,l in enumerate(ls): d.text((240,y+10+j*48),l,font=ft,fill=WHITE)
        if ds: d.text((240,y+10+len(ls)*48),ds,font=f(34,500),fill=GOLD)
        y+=step
    rodape(d,'Distâncias aproximadas · fonte: material da construtora'); im.save(dest,quality=92)

def ponto(nome,t,nm,ds,dest):
    im=fundo(); d=ImageDraw.Draw(im,'RGBA')
    ctext(d,150,'PERTO DO',f(44,600),SOFT); ctext(d,215,nome.upper(),f(58,800),WHITE)
    icone(d,W//2,820,230,t)
    y=1130
    for l in wrap(d,nm,f(70,800),W-160)[:3]: ctext(d,y,l,f(70,800),WHITE); y+=86
    if ds: ctext(d,y+30,ds.upper(),f(60,800),GOLD)
    rodape(d,'Distância aproximada · fonte: material da construtora'); im.save(dest,quality=92)

dados=json.load(open(sys.argv[1])); outdir=sys.argv[2]; idx={}
import os
for e in dados:
    pts=[]
    for r in e['regiao']:
        r=norm(r); nm,ds=parte(r); pts.append((tipo(r),nm,ds))
    slug=e['slug']; os.makedirs(f'{outdir}/{slug}',exist_ok=True); arqs=[]
    mapa(e['titulo'],pts[:6],f'{outdir}/{slug}/mapa.jpg'); arqs.append({'arq':'mapa.jpg','categoria':'06-Mapa'})
    lista(e['titulo'],pts,f'{outdir}/{slug}/perto.jpg'); arqs.append({'arq':'perto.jpg','categoria':'07-Perto'})
    vistos=set()
    for t,nm,ds in pts:
        if t in ('metro','shopping','parque') and t not in vistos:
            vistos.add(t); fn=f'ponto-{t}.jpg'; ponto(e['titulo'],t,nm,ds,f'{outdir}/{slug}/{fn}')
            arqs.append({'arq':fn,'categoria':'08-Ponto-'+t,'nome':nm,'dist':ds})
    idx[slug]=arqs
json.dump(idx,open(f'{outdir}/index.json','w'),ensure_ascii=False,indent=1)
print(json.dumps(idx,ensure_ascii=False)[:600])
