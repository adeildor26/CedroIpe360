const BUCKET='ci360-catalogo-importado';
const ROOT='imobiliaria/cedro-ipe';
const FOLDERS=[['fotos/01-fachadas','Fachadas'],['fotos/02-areas-de-lazer','Áreas de lazer'],['fotos/03-decorados','Decorados'],['fotos/05-localizacao','Localização'],['plantas','Plantas']];
const slugify=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const headers=key=>({apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'});

async function listFolder(url,key,prefix){
 const response=await fetch(`${url}/storage/v1/object/list/${BUCKET}`,{method:'POST',headers:headers(key),body:JSON.stringify({prefix,limit:1000,offset:0,sortBy:{column:'name',order:'asc'}})});
 if(!response.ok)throw Error(`LIST_${response.status}`);
 const rows=await response.json();return Array.isArray(rows)?rows.filter(row=>row?.id&&row?.name):[];
}

async function organizedMedia(url,key,item){
 const builder=slugify(item?.construtora),slug=slugify(item?.titulo||item?.empreendimento||item?.nome);if(!builder||!slug)return [];
 const base=`${ROOT}/${builder}/${slug}`;
 const groups=await Promise.all(FOLDERS.map(async([folder,categoria])=>{const prefix=`${base}/${folder}`;const files=await listFolder(url,key,prefix);return files.map(file=>({path:`${prefix}/${file.name}`,categoria}))}));
 const media=groups.flat();if(!media.length)return [];
 const response=await fetch(`${url}/storage/v1/object/sign/${BUCKET}`,{method:'POST',headers:headers(key),body:JSON.stringify({paths:media.map(x=>x.path),expiresIn:3600})});
 if(!response.ok)throw Error(`SIGN_${response.status}`);const signed=await response.json();
 return media.map((entry,index)=>{const path=signed[index]?.signedURL||signed[index]?.signedUrl||signed[index]?.signedPath;if(!path)return null;return{categoria:entry.categoria,storage_path:entry.path,url:path.startsWith('http')?path:`${url}/storage/v1${path}`}}).filter(Boolean);
}

export async function onRequestGet({request,env}){
 const supabaseUrl=env.SUPABASE_URL||'https://wrumtnnumqnchbrjagil.supabase.co';const serviceKey=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!serviceKey)return Response.json({erro:'Catálogo indisponível: configuração do servidor ausente.',codigo:'CI360_CONFIG'},{status:503,headers:{'Cache-Control':'no-store'}});
 let imovelId;try{imovelId=new URL(request.url).searchParams.get('id')}catch{return Response.json({erro:'URL inválida.',codigo:'CI360_URL'},{status:400})}
 if(imovelId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(imovelId))return Response.json({erro:'ID inválido.',codigo:'CI360_ID'},{status:400});
 try{
  const response=await fetch(`${supabaseUrl}/rest/v1/rpc/ci360_site_catalogo_v36`,{method:'POST',headers:headers(serviceKey),body:JSON.stringify({p_imovel:imovelId})});
  if(!response.ok){console.error('CI360_RPC_ERROR',response.status,(await response.text()).slice(0,300));return Response.json({erro:'Falha ao consultar o catálogo.',codigo:'CI360_RPC',status:response.status},{status:502,headers:{'Cache-Control':'no-store'}})}
  const result=await response.json();if(!Array.isArray(result))return Response.json({erro:'Resposta inválida do catálogo.',codigo:'CI360_RPC_FORMAT'},{status:502,headers:{'Cache-Control':'no-store'}});
  if(imovelId&&result.length){try{const media=await organizedMedia(supabaseUrl,serviceKey,result[0]);if(media.length)result[0].midias=media}catch(error){console.error('CI360_MEDIA_ERROR',String(error?.message||error).slice(0,200))}}
  return Response.json(result,{status:200,headers:{'Cache-Control':'no-store','X-Catalog-Count':String(result.length)}});
 }catch(error){console.error('CI360_API_ERROR',String(error?.message||error).slice(0,300));return Response.json({erro:'Erro de comunicação com o catálogo.',codigo:'CI360_API_ERROR'},{status:502,headers:{'Cache-Control':'no-store'}})}
}
