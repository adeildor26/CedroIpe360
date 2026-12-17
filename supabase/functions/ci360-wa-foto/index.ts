// V162: recebe a foto mandada pelo WhatsApp (via n8n) e coloca no imóvel que a pessoa acabou de cadastrar.
// Recurso premium (módulo wa_fotos). Chamado só pelo n8n, com segredo do cofre.
const env=(n:string)=>Deno.env.get(n)||'';
const base=env('SUPABASE_URL'),sr=env('SUPABASE_SERVICE_ROLE_KEY');
const H={apikey:sr,Authorization:'Bearer '+sr,'Content-Type':'application/json'};
const rpc=async(n:string,b:unknown)=>{const r=await fetch(base+'/rest/v1/rpc/'+n,{method:'POST',headers:H,body:JSON.stringify(b)});const t=await r.text();if(!r.ok)throw Error(n+': '+t.slice(0,200));return t?JSON.parse(t):null};
const UUID=/^[0-9a-f-]{36}$/i;
// V162c: categorias (a IA do n8n escolhe uma; pasta no Storage e ordem das fotos)
const CATS=['01-fachada','02-area-de-lazer','03-sala','04-cozinha','05-quartos','06-banheiros','07-area-de-servico','08-varanda','09-vista','10-planta','11-localizacao','12-outros'];
const NOME_CAT:Record<string,string>={'01-fachada':'fachada','02-area-de-lazer':'área de lazer','03-sala':'sala','04-cozinha':'cozinha','05-quartos':'quarto','06-banheiros':'banheiro','07-area-de-servico':'área de serviço','08-varanda':'varanda','09-vista':'vista','10-planta':'planta','11-localizacao':'localização','12-outros':'outros'};
Deno.serve(async req=>{
 const ok=(v:unknown)=>Response.json(v);
 if(req.method!=='POST')return new Response(null,{status:405});
 try{
  const b=await req.json();
  if(!(await rpc('ci360_wa_foto_segredo_ok',{p:String(req.headers.get('x-ci360-foto')||'')})))return new Response(null,{status:403});
  const phone=String(b.phone||''),tenant=String(b.tenant||''),mid=String(b.messageId||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,80);
  if(!/^55\d{10,11}$/.test(phone)||!UUID.test(tenant)||!mid)return ok({erro:'dados inválidos'});
  const [d]=await rpc('ci360_wa_foto_destino',{p_tenant:tenant,p_phone:phone})||[];
  if(!d||!d.aceita)return ok({resposta:d?.resposta||null});
  const b64=String(b.base64||'');
  if(b64.length<200||b64.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))return ok({resposta:'Não consegui ler essa foto. Pode mandar de novo?'});
  const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  const mime=/^image\/(jpeg|png|webp)$/.test(String(b.mimetype))?String(b.mimetype):'image/jpeg';
  const ext=mime==='image/png'?'png':mime==='image/webp'?'webp':'jpg';
  const cat=CATS.includes(String(b.categoria))?String(b.categoria):'12-outros';
  const path='wa/'+d.imobiliaria_id+'/'+d.imovel_id+'/'+cat+'/'+mid+'.'+ext;
  const up=await fetch(base+'/storage/v1/object/imoveis/'+path,{method:'POST',headers:{apikey:sr,Authorization:'Bearer '+sr,'Content-Type':mime,'x-upsert':'true'},body:bin});
  if(!up.ok)return ok({resposta:'Não consegui guardar a foto agora. Tente de novo em instantes.',erro:(await up.text()).slice(0,200)});
  const url=base+'/storage/v1/object/public/imoveis/'+path;
  const n=await rpc('ci360_wa_foto_adicionar',{p_imovel:d.imovel_id,p_url:url});
  const total=typeof n==='number'?n:(Array.isArray(n)?n[0]:Number(n))||d.fotos+1;
  // não responde foto por foto (quem manda 10 fotos recebe 10 mensagens): só na 1ª, a cada 5 e na 20ª
  const fala=total===1||total%5===0||total>=20;
  return ok({resposta:fala?('📷 '+(total===1?'Foto recebida ('+NOME_CAT[cat]+') e colocada no imóvel. Pode mandar as outras (até 20); eu separo por fachada, sala, cozinha, quartos, banheiros… Quando terminar, é só aprovar na Central › Catálogo de imóveis.':total+' fotos já estão no imóvel, separadas por ambiente.')):null,url,total,categoria:cat});
 }catch(e){return ok({erro:String((e as Error).message||e)})}
});
