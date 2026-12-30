// CI360_CATALOGO_V45 (V52: lista assina só a capa; galeria completa vem por ?id=)

const BASE='https://wrumtnnumqnchbrjagil.supabase.co';
const TENANT='b3e02226-6602-4775-8d7a-6155b2c0f993';
const BUCKET='ci360-catalogo-importado';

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

// V285: capas escolhidas à mão (começo do nome do arquivo). Só muda a ordem das fotos, nada é apagado.
const CAPAS=[
 '46f7b79a2b00a339', // Plano Bosque do Carmo: piscina
 '3de4275b4903861535', // Meu Plano Itaquera: piscina
 'de4c8e3d2a48f67f', // Mundopark: fachada
 'e07cc02a858d3626' // Plano&Mais Penha: fachada
];
// V287: foto de obra vai sempre para o fim da galeria. Estas 8 vieram marcadas como "Fachada" pela construtora.
const OBRAS=['d698ae523650bda3','cf34c30152548351','e876efeb5ef3c8ec','31073572fb4a258d','3cd0252ae47ea7c1','a4f51714b9b47b77','95cdca41654359da','8444c99586f390e2'];
const obra=m=>/^06-obra/i.test(m.categoria||'')||OBRAS.some(c=>String(m.storage_path).split('/').pop().startsWith(c));
// V296: cópia leve da capa (720 px) para as listas, em /capas/. Capa nova sem cópia usa a foto original.
const LEVES=new Set(('005282d7bb8d508b 006fc1efc92c1b38 029b31082d842e5b 0432cfc4f8595463 04db1068b83064e6 079837c8dad190a7 0c795bffcea92815 0d5f62eb64434876 0e397ef27ea19eea 0f5cb5c65a58a64b 10636b019616530e 1428e6d1e48e425b 174b5023977746c1 1b6ee3924882c29b 1c8754e962c4eb80 1eb0bf600f83bc7e 1edf5b4deb10767a 1fa1e4fcf98a5b09 20d151f52fa1467d 26ed576df399cec7 281cf652c888f86d 31f435ef30ea4502 326f0bd4ebbaaed3 344154ee46f9ac1c 36c5ff368e47fdc7 3b0d96229d23127c 3d80ce5fbfb48223 3de4275b49038615 443245a27ba1eaef 46f7b79a2b00a339 4bd552af27c42953 517039d364ae5f46 593af55e85ebd53c 5c0e622e1ab1509a 63262acc4c5c63eb 63a9c625c193009a 6c37a4448dc33002 8ac6d7878bec2078 922297e16b886767 953fd3cec50d9a13 960e022172ae8131 d210b79c7c5ac572 d9e66a957b492fe7 de4c8e3d2a48f67f e07cc02a858d3626 e1599545e1f93547 ea988c73bb809cf9').split(' '));
const leve=url=>{const n=String(url||'').split('?')[0].split('/').pop().slice(0,16);return LEVES.has(n)?'/capas/'+n+'.webp':null};
function priority(m){
 if(CAPAS.some(c=>String(m.storage_path).split('/').pop().startsWith(c)))return -1;
 if(obra(m)&&!video.test(m.storage_path))return 85;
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

 if(!key){
  const id=new URL(request.url).searchParams.get('id');
  if(id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return json({erro:'ID invalido'},400);
  const up='https://cedroipeimoveis.pages.dev/api/catalogo'+(id?'?id='+encodeURIComponent(id):'');
  const pr=await fetch(up,{headers:{accept:'application/json'}});
  if(!pr.ok)return json({erro:'Catalogo raiz indisponivel'},502);
  let rows=await pr.json();
  if(!Array.isArray(rows))return json({erro:'Formato invalido'},502);
  const flt={"construtoras": ["Plano&Plano"]};
  const k=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
  const fc=(flt.construtoras||[]).map(k),fb=(flt.bairros||[]).map(k),fi=(flt.imoveis||[]).map(v=>String(v||'').toLowerCase());
  if(fc.length||fb.length||fi.length){
    rows=rows.filter(r=>(!fc.length||fc.includes(k(r.construtora)))&&(!fb.length||fb.includes(k(r.bairro)))&&(!fi.length||fi.includes(String(r.id||'').toLowerCase())));
  }
  return json(rows,200,{'X-CI360-Catalogo-Origem':'matriz-filtrada'});
 }

 const id=new URL(request.url).searchParams.get('id');

 if(id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)){
  return json({erro:'ID invalido'},400);
 }

 const headers={
  apikey:key,
  ...(key.startsWith('sb_secret_') ? {} : {Authorization:'Bearer '+key}),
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

   return {
    row,
    media:id?media:media.filter(m=>image.test(m.storage_path)).slice(0,1)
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

  const result=selected.map(({row,media})=>{
   const midias=media
    .filter(m=>signed.has(m.storage_path))
    .map(m=>({
     categoria:obra(m)?'06-Obra':m.categoria,
     descricao:m.descricao,
     tipo:video.test(m.storage_path)?'video':'imagem',
     url:signed.get(m.storage_path)
    }));

   const imagens=midias
    .filter(m=>m.tipo==='imagem')
    .map(m=>m.url);

   return {
    ...row,
    midias,
    imagens,
    capa_url:imagens[0]||null,
    capa_leve:leve(imagens[0])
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