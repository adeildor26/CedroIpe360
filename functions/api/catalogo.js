// CI360_CATALOGO_V45 (V52: lista assina só a capa; galeria completa vem por ?id=)
// CI360_V136: na galeria (?id=) inclui os vídeos da biblioteca (ci360-publicacoes).

const BASE='https://wrumtnnumqnchbrjagil.supabase.co';
const TENANT='b3e02226-6602-4775-8d7a-6155b2c0f993';
const BUCKET='ci360-catalogo-importado';
const PUB='ci360-publicacoes'; // CI360_V136: vídeos da biblioteca (bucket público)
const PUB_URL=BASE+'/storage/v1/object/public/'+PUB+'/';

const image=/\.(jpg|jpeg|png|webp|avif|gif)$/i;
const video=/\.(mp4|webm|mov)$/i;

const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

function json(data,status=200,extra={}){
 return new Response(JSON.stringify(data),{
  status,
  headers:{
   'Content-Type':'application/json; charset=utf-8',
   'Cache-Control':'no-store',
   'X-Content-Type-Options':'nosniff',
   'X-CI360-Catalogo':'V45',
   ...extra
  }
 });
}

// V163: fotos mandadas pelo WhatsApp ficam no bucket público imoveis/wa/... (já têm url)
const WA_PUB=BASE+'/storage/v1/object/public/imoveis/wa/';
const waFoto=m=>m?.bucket==='imoveis'&&typeof m.url==='string'&&m.url.startsWith(WA_PUB)&&!m.url.includes('..')&&image.test(m.url);
function valid(m){
 if(waFoto(m))return true;
 const p=m?.storage_path;
 return m?.bucket===BUCKET
  &&typeof p==='string'
  &&!p.split('/').some(s=>s==='..'||s==='.')
  &&(
   p.startsWith(TENANT+'/')||
   p.startsWith('imobiliaria/cedro-ipe/')
  )
  &&(image.test(p)||video.test(p));
}

function pubVideo(m){
 const p=m?.storage_path;
 return m?.bucket===PUB&&typeof p==='string'&&video.test(p)
  &&!p.split('/').some(s=>s==='..'||s==='.')
  &&/^[0-9a-f-]{36}\//i.test(p);
}

function priority(m){
 const t=norm(m.categoria+' '+m.descricao);
 if(video.test(m.storage_path))return 90;
 if(/capa/.test(t))return 0;
 if(/fachada/.test(t))return 1;
 if(/portaria|perspectiva externa/.test(t))return 2;
 if(/lazer|piscina/.test(t))return 3;
 if(/decorado|internas/.test(t))return 4;
 if(/planta|localizacao/.test(t))return 8;
 return 5;
}

export async function onRequestGet({request,env}){
 const key=(env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY);

 if(!key)return json({erro:'Catalogo nao configurado'},503);

 const id=new URL(request.url).searchParams.get('id');

 if(id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)){
  return json({erro:'ID invalido'},400);
 }

 const headers={
  apikey:key,
  Authorization:'Bearer '+key,
  'Content-Type':'application/json'
 };

 try{
  const rpc=await fetch(BASE+'/rest/v1/rpc/ci360_site_catalogo_v45',{
   method:'POST',
   headers,
   body:JSON.stringify({p_imovel:id||null})
  });

  if(!rpc.ok)return json({erro:'Consulta V45 indisponivel'},502);

  const rows=await rpc.json();

  if(!Array.isArray(rows))return json({erro:'Formato invalido'},502);

  const selected=rows.map(({midias,...row})=>{
   const media=(Array.isArray(midias)?midias:[])
    .filter(valid)
    .sort((a,b)=>priority(a)-priority(b));

   const videos=(Array.isArray(midias)?midias:[]).filter(pubVideo);

   return {
    row,
    media:id?media:media.filter(m=>image.test(m.storage_path)).slice(0,1),
    videos:id?videos:[]
   };
  });

  const paths=[...new Set(selected.flatMap(x=>x.media.filter(m=>!waFoto(m)).map(m=>m.storage_path)))];
  const signed=new Map();
  for(const x of selected)for(const m of x.media)if(waFoto(m))signed.set(m.storage_path,m.url);

  for(let i=0;i<paths.length;i+=100){
   const batch=paths.slice(i,i+100);

   const res=await fetch(BASE+'/storage/v1/object/sign/'+BUCKET,{
    method:'POST',
    headers,
    body:JSON.stringify({
     paths:batch,
     expiresIn:3600
    })
   });

   if(!res.ok){
    console.warn('CI360_STORAGE_SIGN',res.status);
    continue;
   }

   for(const m of await res.json()){
    const raw=m.signedURL||m.signedUrl;

    if(!raw||m.error||!batch.includes(m.path))continue;

    try{
     const u=new URL(raw,BASE);

     if(u.origin!==BASE)continue;

     if(u.pathname.startsWith('/object/')){
      u.pathname='/storage/v1'+u.pathname;
     }

     if(!u.pathname.startsWith('/storage/v1/object/sign/'+BUCKET+'/'))continue;

     signed.set(m.path,u.href);
    }catch{}
   }
  }

  const result=selected.map(({row,media,videos})=>{
   const midias=media
    .filter(m=>signed.has(m.storage_path))
    .map(m=>({
     categoria:m.categoria,
     descricao:m.descricao,
     tipo:video.test(m.storage_path)?'video':'imagem',
     url:signed.get(m.storage_path)
    }));

   for(const v of videos){
    midias.push({
     categoria:'Vídeos',
     descricao:v.descricao,
     tipo:'video',
     url:PUB_URL+v.storage_path.split('/').map(encodeURIComponent).join('/')
    });
   }

   const imagens=midias
    .filter(m=>m.tipo==='imagem')
    .map(m=>m.url);

   return {
    ...row,
    midias,
    imagens,
    capa_url:imagens[0]||null
   };
  });

  return json(result,200,{
   'X-CI360-Midias-Solicitadas':String(paths.length),
   'X-CI360-Midias-Assinadas':String(signed.size)
  });

 }catch{
  return json({erro:'Falha ao consultar catalogo V45'},502);
 }
}