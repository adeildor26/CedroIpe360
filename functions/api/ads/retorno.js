// V149: retorno da autorização de contas de anúncios (Meta/Google) pelo domínio já liberado no app
export async function onRequestGet({request}){
  const q=new URL(request.url).searchParams;
  const p=new URLSearchParams({ads_state:q.get('state')||'',ads_code:q.get('code')||''});
  return new Response(null,{status:303,headers:{Location:'/central-v48#'+p,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
