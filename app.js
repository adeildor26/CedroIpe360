import {URL_API,CHAVE} from './config.js';
const rpc=async(f,b,x={})=>{const r=await fetch(URL_API+'/rest/v1/rpc/'+f,{method:'POST',headers:{apikey:CHAVE,'content-type':'application/json'},body:JSON.stringify(b),...x});if(!r.ok)throw new Error(r.status);return r.status===204?null:r.json()},q=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
// A foto só acompanha a oferta se o código e o SKU da Magalu coincidirem.
const fotosMagalu = {
  "6625e0f11b": "https://a-static.mlcdn.com.br/800x560/ventilador-mondial-super-power-40cm-6-pas-3-velocidades-140w/magazineluiza/231203900/ab6e90496a4d9f602916d4ce7283772a.jpg",
  "feaaec6bc9": "https://a-static.mlcdn.com.br/800x560/ventilador-de-coluna-britania-bvc41a-48cm-6-pas-3-velocidades-preto/magazineluiza/242042400/2c2b7a0c8a2a1e5ed1ad956fb4997f23.jpg",
  "a51932461d": "https://a-static.mlcdn.com.br/800x560/ventilador-de-coluna-mondial-super-power-vsp-40c-nb-40cm-6-pas-3-velocidades-preto/magazineluiza/237990500/8608e7174aac67eae83049ee11bb0d07.jpg",
  "40ee6977e9": "https://a-static.mlcdn.com.br/800x560/ventilador-de-mesa-mondial-turbo-nvt-40-8p-b-40cm-8-pas-3-velocidades-preto-e-prata/magazineluiza/238534300/f0e906959fa3d5c629adbb9e71fd5568.jpg",
  "ad9fcb8fd7": "https://a-static.mlcdn.com.br/800x560/ventilador-de-mesa-e-parede-britania-bvt400-40cm-6-pas-3-velocidades-preto/magazineluiza/237756600/f4b86e192846f5ab594a836b5f7318fc.jpg",
  "2270a76e12": "https://a-static.mlcdn.com.br/800x560/caixa-de-som-amplificada-bluetooth-mondial-xsound-cm-300-n-300w-rms-usb/magazineluiza/241439700/bab759a1e78df401627a60319c6f7528.jpg",
  "d935accb8e": "https://a-static.mlcdn.com.br/800x560/fone-de-ouvido-bluetooth-jbl-wave-beam-2-jblwbeam2blk-intra-auricular-true-wireless-preto/magazineluiza/238896800/662417d261f1b28dff2bea5d782adfbe.jpg",
  "538a5f29fc": "https://a-static.mlcdn.com.br/800x560/fone-de-ouvido-bluetooth-samsung-buds-core-com-microfone-cancelamento-de-ruido-esportivo-intra-auricular-true-wireless-preto/magazineluiza/240580100/a4cdf4b39bb9bc19d9e7b9efa89b8a19.jpg",
  "e59ae4ca95": "https://a-static.mlcdn.com.br/800x560/air-fryer-britania-redstone-bfr50-preto-com-timer-55l/magazineluiza/238660700/2b476fb58b8835557b5093115435078d.jpg",
  "9ca3d694fb": "https://a-static.mlcdn.com.br/800x560/air-fryer-philco-paf65a-preto-65l/magazineluiza/240304100/e4af46f734613fdd8ac7ab1807228d46.jpg",
  "37974397e8": "https://a-static.mlcdn.com.br/800x560/jogo-de-panelas-rochedo-antiaderente-de-aluminio-vermelho-11-pecas-facilita/magazineluiza/240743000/a1f4687d25c18fbaeb8138a19df426e0.jpg"
};
function fotoDaOferta(o) {
  const src = fotosMagalu[o.codigo];
  if (typeof src !== 'string') return null;
  const sku = src.split('/magazineluiza/')[1].split('/')[0];
  try {
    const url = new URL(o.url);
    if (url.hostname !== 'www.magazinevoce.com.br' || !url.pathname.includes('/p/' + sku + '/')) return null;
  } catch { return null; }
  const foto = el('img','f');
  foto.alt = o.nome + ' — foto do anúncio no Magalu';
  foto.width = 800;
  foto.height = 600;
  foto.style.objectFit = 'contain';
  foto.style.objectPosition = 'center';
  foto.style.background = '#fff';
  foto.style.aspectRatio = '4 / 3';
  foto.referrerPolicy = 'no-referrer';
  foto.onerror = () => foto.remove();
  foto.src = src;
  return foto;
}
// ordem dos videos do TikTok: o ultimo publicado aparece primeiro na pagina /loja
const TT=[['2026-12-27T19:35','6625e0f11b'],['2026-12-28T19:00','9ca3d694fb'],['2026-12-29T19:00','538a5f29fc'],['2026-12-30T19:00','37974397e8'],['2026-12-31T19:00','2270a76e12'],['2027-01-01T19:00','a51932461d'],['2027-01-02T19:00','d935accb8e'],['2027-01-03T19:00','ad9fcb8fd7'],['2027-01-04T19:00','e59ae4ca95'],['2027-01-05T19:00','40ee6977e9'],['2027-01-06T19:00','feaaec6bc9']];
const cartao = o => {
  const a = el('article'), c = el('div','c'), foto = fotoDaOferta(o);
  if (foto) a.append(foto);
  const loja = /magazinevoce|magalu/i.test(o.url) ? 'no Magalu' : o.programa === 'Mercado Livre' ? 'no Mercado Livre' : 'na loja';
  const b = el('button','', 'Comprar ' + loja);
  b.type = 'button';
  c.append(el('h2','',o.nome));
  if (o.texto) c.append(el('p','',o.texto));
  if (o.preco) {
    const p = el('b','',o.preco+' ');
    p.style.display = 'block';
    const detalhe = el('small','', 'no Pix' + (o.preco_dia ? ' em ' + o.preco_dia : '') + ' · Confira o valor atual ' + loja + '.');
    detalhe.style.display = 'block';
    p.append(detalhe);
    c.append(p);
  } else {
    c.append(el('p','','Confira o preço atual ' + loja + '.'));
  }
  let ja = false;
  b.onclick = async () => {
    if (!/^https:\/\//.test(o.url)) return;
    if (!ja && location.origin === 'https://achadoscasanova.pages.dev') {
      ja = true;
      await Promise.race([
        rpc('mk360_oferta',{p_codigo:o.codigo,p_clique:true},{keepalive:true}).catch(()=>{}),
        new Promise(resolve=>setTimeout(resolve,1200))
      ]);
    }
    location.href = o.url;
  };
  c.append(b);
  a.append(c);
  return a;
};
try{const v=await rpc('mk360_vitrine',{p_site:'https://achadoscasanova.pages.dev'}),c=new URLSearchParams(location.search).get('c');let l=v?.ofertas||[];const T=q('l').dataset.temas;if(T)l=l.filter(o=>T.split(',').includes(o.tema));if(q('l').dataset.tiktok!=null){const sai=TT.filter(x=>Date.now()>=Date.parse(x[0]+':00-03:00')).map(x=>x[1]).reverse(),n=o=>{const i=sai.indexOf(o.codigo);return i<0?99:i};l=l.map((o,i)=>[o,i]).sort((a,b)=>n(a[0])-n(b[0])||a[1]-b[1]).map(x=>x[0])}const um=c&&l.find(o=>o.codigo===c);if(um){l=[um];document.body.classList.add('um');q('t').textContent='Achado do dia';q('v').hidden=false;document.title=um.nome+' | Achados Casa Nova'}else if(c)q('s').textContent='Esse achado saiu do ar. Veja os outros.';
 q('l').replaceChildren(...(l.length?l.map(cartao):[el('p','','Novos achados chegam em breve.')]))}catch{q('l').replaceChildren(el('p','','Não consegui carregar agora. Atualize a página.'))}
const rodape = document.querySelector('footer');
if (rodape) {
  const aviso = Array.from(rodape.childNodes).find(n => n.nodeType === 3 && n.textContent.includes('ilustrativas, feitas com IA'));
  if (aviso) aviso.textContent = aviso.textContent.replace(/(?:As|Algumas) imagens são ilustrativas, feitas com IA; confira a foto do produto na loja\./, 'Fotos dos anúncios da loja parceira. Confira modelo, voltagem e frete antes de pagar.');
}
