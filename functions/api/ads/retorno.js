// V149: retorno da autorização de contas de anúncios (Meta/Google) pelo domínio já liberado no app
export async function onRequestGet({request}){
  const q=new URL(request.url).searchParams;
  const p=new URLSearchParams({ads_state:q.get('state')||'',ads_code:q.get('code')||''});
  const er=q.get('error_description')||q.get('error_message')||q.get('error_reason')||q.get('error');if(er)p.set('ads_erro',er.slice(0,300));
  return new Response(null,{status:303,headers:{Location:'/central-v48#'+p,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
